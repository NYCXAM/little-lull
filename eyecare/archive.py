"""Daily aggregate buckets only. Keep a rolling 180 local calendar days."""
from datetime import timedelta


def blank():
    return dict(use_s=0,idle_s=0,high_s=0,bright_s=0,dense_s=0,dynamic_s=0,
                visual_s=0,away_reset=0,start=0,complete=0,effective=0,interrupt=0,
                rest_s=0,segments=0,current_s=0,longest_s=0,hours=[0.]*24,
                activities={},feedback={})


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
        self.today=self.days.setdefault(str(self.date),blank())

    def second(self,when,load,idle,reset,frame):
        self.advance(when)
        row=self.today
        if reset:
            row["away_reset"]+=1
            row["current_s"]=0
        if idle:row["idle_s"]+=1
        if load<=0:return
        row["use_s"]+=1
        row["segments"]+=int(not row["current_s"])
        row["current_s"]+=1
        row["longest_s"]=max(row["longest_s"],row["current_s"])
        row["hours"][when.hour]+=load
        row["high_s"]+=int(load>=1.3)
        if frame:
            row["visual_s"]+=1
            row["bright_s"]+=int(frame.bright>=.6)
            row["dense_s"]+=int(frame.density>=.2)
            row["dynamic_s"]+=int(frame.change>=.35)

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

    def feedback(self,event,value):
        counts=self.today["feedback"]
        counts[event]=counts.get(event,0)+value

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
