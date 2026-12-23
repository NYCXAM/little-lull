"""Daily aggregate buckets only. Keep a rolling 180 local calendar days."""
from datetime import timedelta


def blank():
    return dict(use_s=0,idle_s=0,high_s=0,bright_s=0,dense_s=0,dynamic_s=0,
                visual_s=0,night_visual_s=0,night_bright_s=0,
                away_reset=0,natural_rests=0,proactive_rests=0,
                start=0,complete=0,effective=0,interrupt=0,
                rest_s=0,segments=0,current_s=0,longest_s=0,
                hours=[0.]*24,hour_use_s=[0]*24,hour_high_s=[0]*24,
                hour_proactive=[0]*24,hour_prompt=[0]*24,hour_accept=[0]*24,
                hour_fb={},triggers={},scenes={},checks=[],
                activities={},feedback={})


def _ensure_fields(row):
    defaults=blank()
    for k,v in defaults.items():
        if k not in row:
            row[k]=v.copy() if isinstance(v,(list,dict)) else v
    return row


class Archive:
    def __init__(self,saved,now):
        self.days=saved.get("days",{})
        if "days" not in saved and saved.get("day"):
            # Old policy outcomes are lifetime totals, never attribute them to a day.
            row=blank()
            row["legacy"]=True
            row["use_s"]=saved.get("daily",0)
            for k in ("bright","dense","dynamic"):
                row[k+"_s"]=saved.get("signals",{}).get(k,0)
            self.days[saved["day"]]=row
        self.date=None
        self.advance(now)
        self.today["current_s"]=0

    def advance(self,now):
        if self.date==now.date():return
        self.date=now.date()
        first=str(self.date-timedelta(days=179))
        self.days={k:v for k,v in self.days.items() if first<=k<=str(self.date)}
        self.today=_ensure_fields(self.days.setdefault(str(self.date),blank()))

    def second(self,when,load,idle,reset,frame,*,dense=None,night=False):
        self.advance(when)
        row=_ensure_fields(self.today)
        if reset:
            row["away_reset"]+=1
            row["current_s"]=0
        if idle:row["idle_s"]+=1
        if load<=0:return
        h=when.hour
        row["use_s"]+=1
        row["hour_use_s"][h]+=1
        row["segments"]+=int(not row["current_s"])
        row["current_s"]+=1
        row["longest_s"]=max(row["longest_s"],row["current_s"])
        row["hours"][h]+=load
        is_high=int(load>=1.3)
        row["high_s"]+=is_high
        row["hour_high_s"][h]+=is_high
        if frame:
            row["visual_s"]+=1
            is_bright=int(frame.bright>=.6)
            row["bright_s"]+=is_bright
            if night:
                row["night_visual_s"]+=1
                row["night_bright_s"]+=is_bright
            if dense is None:
                ld=frame.density/max(.08,frame.text) if frame.text>=.08 else 0.
                is_dense=int(frame.density>=.14 or (frame.text>=.22 and ld>=.34)
                             or (frame.text>=.25 and 0<frame.height<=12))
            else:
                is_dense=int(bool(dense))
            row["dense_s"]+=is_dense
            row["dynamic_s"]+=int(frame.change>=.35)

    def scene(self,when,name):
        """Seconds per activity and hour. Names of activities only, never of apps."""
        row=_ensure_fields(self.today)
        hours=row["scenes"].setdefault(name,{})
        hours[str(when.hour)]=hours.get(str(when.hour),0)+1

    def finish(self,when,seconds,action,effective,name):
        row=self.today
        row[action]+=1
        if action=="complete":
            row["activities"][name]=row["activities"].get(name,0)+1
        if effective:
            row["effective"]+=1
            row["current_s"]=0
        # Split the actually measured duration at local midnight.
        end=when
        while seconds>0:
            start=end-timedelta(seconds=seconds)
            boundary=end.replace(hour=0,minute=0,second=0,microsecond=0)
            if boundary==end:boundary-=timedelta(days=1)
            part=max(start,boundary)
            day=self.days.get(str(part.date()))
            if day is None:break
            span=int((end-part).total_seconds())
            day["rest_s"]+=span
            seconds-=span
            end=part

    def feedback(self,event,value,when=None):
        row=_ensure_fields(self.today)
        counts=row["feedback"]
        counts[event]=counts.get(event,0)+value
        if when is not None and event in ("tired","better","early","late","ok","ignore","snooze"):
            hb=row["hour_fb"].setdefault(str(when.hour),{})
            hb[event]=hb.get(event,0)+value

    def record_prompt(self,when,trigger,outcome):
        self.advance(when)
        row=_ensure_fields(self.today)
        h=when.hour
        if outcome=="shown":
            row["hour_prompt"][h]+=1
        elif outcome=="withdrawn":  # taken back before an answer: says nothing about willingness
            row["hour_prompt"][h]=max(0,row["hour_prompt"][h]-1)
        elif outcome=="accept":
            row["hour_accept"][h]+=1
        if trigger:
            tb=row["triggers"].setdefault(trigger,{})
            tb[outcome]=tb.get(outcome,0)+1

    def record_proactive(self,when):
        self.advance(when)
        row=_ensure_fields(self.today)
        row["proactive_rests"]+=1
        row["hour_proactive"][when.hour]+=1

    def record_natural_rest(self,when,seconds,effective=False):
        self.advance(when)
        row=_ensure_fields(self.today)
        row["natural_rests"]+=1
        if effective:
            row["effective"]+=1
            row["current_s"]=0
        if seconds>0:
            row["rest_s"]+=int(seconds)

    def series(self,n,key):
        values=[]
        for ago in reversed(range(n)):
            row=self.days.get(str(self.date-timedelta(days=ago)))
            value=None
            if row and (not row.get("legacy") or key=="use_s"):
                if key=="average":
                    if row["segments"]:value=row["use_s"]/row["segments"]
                elif key=="rate":
                    resolved=row["complete"]+row["interrupt"]
                    if resolved:value=row["effective"]/resolved
                else:value=row[key]
            values.append(value)
        return values

    def peak_profile(self,n=7):
        """Read-only hourly fatigue recap & preview sensitivity. Never alters reminder timing."""
        totals=[0.]*24
        known_totals=[0.]*24  # load in hours whose real duration was also recorded
        use_totals=[0]*24
        high_totals=[0]*24
        proactive_totals=[0]*24
        prompt_totals=[0]*24
        accept_totals=[0]*24
        hour_tired=[0]*24
        hour_fb_total=[0]*24
        active_days=0
        visual_s=bright_s=dense_s=0
        better=tired=ignored=complete=effective=interrupt=0
        for ago in range(n):
            row=self.days.get(str(self.date-timedelta(days=ago)))
            if not row:continue
            hours=row.get("hours",[0.]*24)
            h_use=row.get("hour_use_s",[0]*24)
            h_high=row.get("hour_high_s",[0]*24)
            h_pro=row.get("hour_proactive",[0]*24)
            h_prm=row.get("hour_prompt",[0]*24)
            h_acc=row.get("hour_accept",[0]*24)
            if row.get("use_s",0)>0 or any(hours):
                active_days+=1
                for h in range(24):
                    totals[h]+=hours[h]
                    if h_use[h]:known_totals[h]+=hours[h]
                    use_totals[h]+=h_use[h]
                    high_totals[h]+=h_high[h]
                    proactive_totals[h]+=h_pro[h]
                    prompt_totals[h]+=h_prm[h]
                    accept_totals[h]+=h_acc[h]
            for hk,hfb in row.get("hour_fb",{}).items():
                try:hi=int(hk)
                except ValueError:continue
                if 0<=hi<24:
                    t_cnt=hfb.get("tired",0)+hfb.get("late",0)
                    b_cnt=hfb.get("better",0)+hfb.get("early",0)+hfb.get("ok",0)
                    hour_tired[hi]+=t_cnt
                    hour_fb_total[hi]+=t_cnt+b_cnt
            visual_s+=row.get("visual_s",0)
            bright_s+=row.get("bright_s",0)
            dense_s+=row.get("dense_s",0)
            complete+=row.get("complete",0)
            effective+=row.get("effective",0)
            interrupt+=row.get("interrupt",0)
            fb=row.get("feedback",{})
            better+=fb.get("better",0)
            tired+=fb.get("tired",0)
            ignored+=fb.get("ignore",0)
        denom=max(1,active_days)
        avg=[v/denom for v in totals]
        avg_use_s=[v/denom for v in use_totals]
        extra=[max(0.,known_totals[h]-use_totals[h])/denom for h in range(24)]
        intensity=[known_totals[h]/use_totals[h] if use_totals[h]>=60 else None for h in range(24)]
        accept_rate=[accept_totals[h]/prompt_totals[h] if prompt_totals[h]>0 else None for h in range(24)]
        proactive_rate=[proactive_totals[h]/max(1,proactive_totals[h]+prompt_totals[h])
                        if (proactive_totals[h]+prompt_totals[h])>0 else None for h in range(24)]
        tired_rate=[hour_tired[h]/hour_fb_total[h] if hour_fb_total[h]>0 else None for h in range(24)]
        nonzero=[v for v in avg if v>0]
        mean_h=sum(nonzero)/len(nonzero) if nonzero else 0.
        known_int=[v for v in intensity if v is not None]
        mean_int=sum(known_int)/len(known_int) if known_int else 0.
        preview=[]
        normalized_preview=[]
        peaks=set()
        for h,v in enumerate(avg):
            if v>=180 and mean_h>0:
                scale=round(max(.90,min(1.20,.85+.15*(v/mean_h))),2)
            else:
                scale=1.0
            preview.append(scale)
            # Empirical-Bayes normalized sensitivity using unit-time intensity & subjective fatigue.
            if intensity[h] is not None and mean_int>0 and use_totals[h]>=600:
                weight=use_totals[h]/(use_totals[h]+1800.)
                raw_norm=1.0+.5*(intensity[h]/mean_int-1.0)
                if tired_rate[h] is not None and hour_fb_total[h]>=2:
                    raw_norm+=.12*(tired_rate[h]-.4)
                norm_scale=round(max(.88,min(1.22,1.0+weight*(raw_norm-1.0))),2)
            else:
                norm_scale=1.0
            normalized_preview.append(norm_scale)
            if v>=max(300,1.25*mean_h) and mean_h>0:
                peaks.add(h)
        ranges=[]
        for h in sorted(peaks):
            if ranges and ranges[-1][1]==h:
                ranges[-1][1]=h+1
            else:
                ranges.append([h,h+1])
        peak_text="、".join(f"{a:02d}:00–{b:02d}:00" for a,b in ranges)
        max_preview=max((preview[h] for h in peaks),default=1.0)
        return dict(avg_hours=avg,avg_use_s=avg_use_s,avg_extra_s=extra,intensity=intensity,
                    accept_rate=accept_rate,proactive_rate=proactive_rate,
                    tired_rate=tired_rate,preview=preview,
                    normalized_preview=normalized_preview,
                    peaks=peaks,peak_text=peak_text,
                    max_preview=max_preview,active_days=active_days,
                    bright_ratio=bright_s/visual_s if visual_s else None,
                    dense_ratio=dense_s/visual_s if visual_s else None,
                    better=better,tired=tired,ignore=ignored,
                    complete=complete,effective=effective,interrupt=interrupt)

    def hour_sensitivity(self,hour,n=14):
        """Return (scale, note) for optional opt-in hourly sensitivity adaptation."""
        prof=self.peak_profile(n)
        if prof["active_days"]<5 or not (0<=hour<24):
            return 1.0,""
        scale=prof["normalized_preview"][hour]
        if abs(scale-1.0)<.03:
            return 1.0,""
        return scale,("这个时段你通常更费眼，提醒会早一些。" if scale>1.0
                      else "这个时段你通常比较轻松，提醒会晚一些。")
