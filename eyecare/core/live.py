"""Live decision state. Only preferences, aggregate outcomes and usage totals persist."""
from datetime import datetime, timedelta
import json
import math
from eyecare.core.config import ROOT, read
from eyecare.core.engine import Usage, Policy, validate, load_seconds, suggested_seconds
from eyecare.core.daylight import options
from eyecare.core.habits import Habits
from eyecare.core.archive import Archive
from eyecare.core.focus import classify, LABEL

GAMES={"fight","fps","immersive"}
LABEL.update(immersive="沉浸保护",video="被动动态",other="其他应用", muted="应用例外", busy="全屏或演示", assistant="助手")
ELIGIBLE={"desktop","code","pdf","other"}
NAMES=("固定","自适应")


def save(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    temp=path.with_suffix(".tmp")
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding="utf-8")
    temp.replace(path)


def defaults():
    c=read(ROOT/"settings.json")
    c.update(startup=False,hotkeys=dict(rest="Ctrl+Alt+Shift+R",focus="Ctrl+Alt+Shift+F",pause="Ctrl+Alt+Shift+P"),
             game_keys_off=True,focus_minutes=30,volume=65,sound_preset="bell",quiet_night=False,audio_guide=False,dim_rest=True,
             pre_due=True,auto_end_rest=True,
             post_game=True,post_game_s=1200,post_game_settle_s=8,visual_percent=100,preferences_version=2,
             presence="tray",sound=True,all_apps=True,exclude=[],strategy="adaptive",idle_pause_s=120,away_reset_s=300,min_break_s=15,
             capture_games=False,capture_scope="foreground",capture_authorized=False,capture_start=False,enabled=True,capture_exclude=[],game_cue=False,sticky_s=90,max_defer_s=180,long_breaks=False,visual_trial=True)
    for a in c["activities"]:
        a["day"]=True
    return c


def category(exe,c):
    if not exe:
        return "unknown"
    if exe in c["exclude"]:
        return "muted"
    ctx=classify(exe,c["apps"])
    if ctx=="unknown":
        return "other" if c["all_apps"] else "unknown"
    if ctx=="desktop" and not c["all_apps"]:
        return "muted"
    return ctx


def upgrade(saved):
    c=defaults()
    catalog=c["activities"]
    # Legacy files stored the first three activities in catalog order.
    for item,old in zip(catalog,saved.get("activities",[])):
        item.update(old)
    c.update(saved,activities=catalog)
    if saved.get("preferences_version",1)<2:
        if c["strategy"]=="rotate":c["strategy"]="adaptive"
        c.update(visual_percent=100,preferences_version=2,capture_authorized=False,capture_start=False)
    if saved.get("capture_scope")!="foreground":
        c.update(capture_games=False,capture_scope="foreground",capture_authorized=False,capture_start=False)
    if not c["capture_authorized"]:c["capture_start"]=False
    if c["ceiling"]=="passive":c["ceiling"]="card"
    # A one-title opt-in does not authorize overlays on other games.
    c.pop("sf6_cue",None)
    c["min_break_s"]=min(c["min_break_s"],c["max_break_s"])
    return c


class Live:
    def __init__(self,c,now,history=None):
        validate(c)
        h=history or {}
        self.c=c
        self.archive=Archive(h,now)
        self.u=Usage(now,daily=h.get("daily",0) if h.get("day")==str(now.date()) else 0,
                     last=h.get("last","无记录"))
        saved_round=h.get("round")
        if saved_round:
            gap=max(0,int(now.timestamp()-saved_round["saved_at"]))
            if c["away_reset_s"] and gap>=c["away_reset_s"]:
                if saved_round["streak"]:
                    self.archive.today["away_reset"]+=1
                    self.u.away_reset+=1
            else:
                for key in ("streak","high","late","daily_s","input_s"):
                    setattr(self.u,key,saved_round[key])
                self.u.visual=saved_round["visual"].copy()
                if h.get("day")==str(now.date()):
                    self.archive.today["current_s"]=saved_round.get("segment_s",0)
                if gap:
                    self.u.missing+=gap
                    self.u.gap=True
        self.focus_until=h.get("focus_until",0)
        self.was_focused=self.focus_until>now.timestamp()
        self.game_session_s=self.game_high=self.settled=0
        self.debrief=""
        self.pre_due_note=""
        self.t=0
        self.p=[Policy(False),Policy(True)]
        self.stats=h.get("stats",{})
        self.errors=h.get("errors",[])
        self.turn=h.get("turn",1)
        self.block=max(0,int(h.get("block",0)-now.timestamp()))
        self.snooze=max(0,int(h.get("snooze",0)-now.timestamp()))
        self.prompt=self.rest=self.feedback=None
        self.milestone=False
        self.recovery=bool(h.get("recovery",False))
        self.after_long=False
        self.last_break=h.get("last_break")
        self.ctx="unknown"
        self.level="unknown"
        self.result=None
        self.habits=Habits(h.get("habits"))
        self.selected=None
        self.feedback_factor=self.rest_factor=self.feeling=None
        self.feedback_context=None
        self.offer_seconds=None
        self.rest_bonus=h.get("rest_bonus",0)
        if self.u.away_reset:
            self.rest_bonus=self.snooze=0
            self.recovery=False
        self.still_wait=False
        self.delivery="off"
        self.escalation=0
        self.prompt_prior=None

    @property
    def visual_bonus(self):
        return sum(self.u.visual.values())

    @property
    def active(self):
        return {"fixed":0,"adaptive":1,"rotate":self.turn}[self.c["strategy"]]

    @property
    def focus_left(self):
        return max(0,math.ceil(self.focus_until-self.u.now.timestamp()))

    def focus(self,minutes):
        self.focus_until=self.u.now.timestamp()+60*minutes
        if minutes:
            self.was_focused=True
            self.cancel()

    def track_game(self,ctx,level,elapsed):
        if ctx in GAMES:
            self.game_session_s+=int(elapsed==1)
            self.game_high+=int(level=="high" and elapsed==1)
            self.settled=0
        elif self.game_session_s:
            self.settled=self.settled+1 if ctx in ELIGIBLE and elapsed==1 else 0
            if self.settled>60 or ctx in ("locked","sleep"):
                self.game_session_s=self.game_high=self.settled=0

    def snapshot(self):
        current={key:getattr(self.u,key) for key in ("streak","high","late","daily_s","input_s")}
        current.update(saved_at=self.u.now.timestamp(),visual=self.u.visual.copy(),
                       segment_s=self.archive.today["current_s"])
        return dict(schema=2,focus_until=self.focus_until,round=current,days=self.archive.days,habits=self.habits.snapshot(),day=str(self.u.now.date()),daily=self.u.daily,last=self.u.last,
                    stats=self.stats,errors=self.errors,turn=self.turn,
                    recovery=self.recovery,last_break=self.last_break,rest_bonus=self.rest_bonus,
                    block=self.u.now.timestamp()+max(0,self.block-self.t),
                    snooze=self.u.now.timestamp()+max(0,self.snooze-self.t))

    def add(self,key,field,n=1):
        if field in ("early","late","ok","rating","rated","tired","better","missed","ignore","snooze"):
            self.archive.feedback(field,n)
        row=self.stats.setdefault(key,{})
        row[field]=row.get(field,0)+n

    def longest(self,key,wait):
        row=self.stats.setdefault(key,{})
        row["wait"]=max(row.get("wait",0),wait)

    def cancel(self):
        self.debrief=""
        self.pre_due_note=""
        self.selected=self.prompt=self.offer_seconds=self.prompt_prior=None
        for p in self.p:
            p.shown=False

    def withdraw(self,settle=2):
        if not self.prompt:return
        self.add(self.prompt,"withdrawn")
        if self.prompt_prior:
            old_block,old_until,old_due=self.prompt_prior
            self.block=max(old_block,self.t+settle)
            p=self.p[self.active]
            p.until=max(old_until,self.t+settle)
            p.due=old_due
        self.cancel()
        self.feedback=None

    def correct(self,actual,observed):
        key=f"{self.active}/{observed}"
        self.errors=(self.errors+[dict(day=str(self.u.now.date()),key=key,actual=actual)])[-30:]
        self.cancel()

    def change_settings(self,c):
        validate(c)
        self.cancel()
        self.c=c
        self.p=[Policy(False),Policy(True)]
        for p in self.p:
            p.running=self.rest is not None
            p.until=self.block

    def step(self,now,ctx,level,verify,*,rates=None,still=0,effort=None,typing=False,passive=None,frame=None,resumed=None,game_exited=False,boundary=None):
        elapsed=int((now-self.u.now).total_seconds())
        if elapsed<=0:
            if elapsed<0:
                self.u.now=now
                self.cancel()
            return False
        threshold=self.c["away_reset_s"]
        long_gap=elapsed>3 and threshold and elapsed>=threshold
        self.t+=elapsed
        if elapsed>1:
            if not long_gap:
                self.u.missing+=elapsed-1
                self.u.gap=True
            self.u.away=0
            if (now-timedelta(seconds=1)).date()!=self.u.now.date():self.u.daily=0
            self.u.now=now-timedelta(seconds=1)
            if elapsed>3:ctx,level=("sleep" if long_gap else "missing"),"unknown"
        self.ctx,self.level=ctx,level
        limit=self.c["idle_pause_s"]
        # An outage cannot prove that an already idle viewer has returned.
        hold=bool(limit and self.u.idle_paused and resumed is False and ctx in ELIGIBLE|{"missing","unknown"})
        self.still_wait=hold or bool(limit and still>=min(10,limit) and elapsed==1 and ctx in ELIGIBLE and not self.rest)
        if self.rest and (long_gap or ctx in ("sleep","locked")):
            self.action("interrupt",max(0,self.t-elapsed-self.rest[1]))
        if self.rest:
            self.u.idle_paused=False
            if now.date()!=self.u.now.date():self.u.daily=0
            self.u.now=now
            self.archive.advance(now)
            self.u.away=0
            return False
        if long_gap:self.u.away=threshold-1
        idle=hold or self.still_wait and still>=limit
        visual_context=ctx in ELIGIBLE|{"video","immersive","busy"} or (ctx in GAMES and self.c["capture_games"])
        if elapsed!=1 or not visual_context or not self.c["visual_trial"]:rates=None
        if effort is None:effort={"normal":.25,"elevated":.65,"high":1}.get(level,0)
        before=load_seconds(self.u,self.c)
        when=self.u.now
        reset=self.u.tick(ctx,level,self.c,idle=idle,rates=self.habits.scale(rates,self.c["visual_percent"]/100),
                          effort=effort*self.habits.weights["input"])
        self.archive.second(when,load_seconds(self.u,self.c)-before if not reset else 0,
                            idle,reset,frame if elapsed==1 else None)
        self.archive.advance(now)
        if reset:
            self.rest_bonus=0
            self.recovery=False
            self.selected=None
            self.cancel()
            self.snooze=0
        if self.prompt and ctx not in ELIGIBLE and ctx!="assistant":
            self.withdraw(settle=0)
        self.track_game(ctx,level,elapsed)
        if reset:self.game_session_s=self.game_high=self.settled=0
        pending=self.game_session_s and self.c["post_game"] and ctx in ELIGIBLE
        if pending and game_exited:self.settled=self.c["post_game_settle_s"]
        ready=pending and self.settled>=self.c["post_game_settle_s"]
        if self.focus_left:self.was_focused=True
        elif self.was_focused and ctx in ELIGIBLE and not typing and level!="high":
            self.was_focused=False
            self.block=max(self.block,self.t+2)
        delivered=False
        for i,p in enumerate(self.p):
            key=f"{i}/{ctx}"
            active=i==self.active
            # Keep a delivered suggestion actionable while the status page is open.
            if active and self.prompt and not reset:
                continue
            if active:
                p.until=max(p.until,self.block)
                p.snoozed_until=self.snooze
                p.user_pending=bool(self.snooze and p.due is not None)
            config=self.policy_config()
            wait=self.t-p.due if p.due is not None else 0
            busy=typing or level=="high" and config["defer_high"]
            debrief=active and ready and (self.game_session_s>=config["post_game_s"] or self.load_value()>=config["adaptive_s" if active else "fixed_s"])
            if debrief and self.t>=max(self.block,p.until,self.snooze):
                p.user_pending=True
                if p.due is None:p.due=self.t
            score_now=load_seconds(self.u,self.c)
            pre_due=(active and self.active and config.get("pre_due",True) and bool(boundary)
                     and not busy and not self.still_wait and not debrief and not pending
                     and not self.was_focused and ctx in ELIGIBLE
                     and self.t>=max(self.block,p.until,self.snooze)
                     and .85*config["adaptive_s"]<=score_now<config["adaptive_s"])
            if pre_due:
                p.user_pending=True
                if p.due is None:p.due=self.t
            fallback=not pending and (busy or ctx=="video") and wait>=config["max_defer_s"]
            subtle=config["ceiling"]=="subtle" or fallback
            can_show=not self.was_focused and not (pending and not ready) and config["enabled"] and (ctx in ELIGIBLE or ctx=="video" and fallback)
            if fallback:config=config | {"defer_high":False}
            elif busy:
                config=config | {"typing_wait":True}
            if self.still_wait:config=config | {"still_wait":True}
            if not can_show:config=config | {"ceiling":"off"}
            prior=(p.due,p.until,p.counts["shown"])
            r=p.decide(self.t,self.u,"other" if fallback and ctx=="video" else ctx,level,None,reset,config,visual_seconds=self.visual_bonus)
            if active:
                self.result=r
                if ctx in ELIGIBLE or ctx in GAMES|{"busy","video"}:
                    self.longest(key,r["wait"])
            if p.counts["shown"]==prior[2]:
                if pre_due:
                    p.user_pending=False
                    p.due=prior[0]
                continue
            if not active:
                self.add(key,"shadow")
                continue
            seconds=suggested_seconds(self.u,self.c,r["wait"])
            offer=self.choice(seconds=seconds, fresh=True)
            if debrief:
                seconds=min(config["max_break_s"],max(seconds,90 if self.game_high>=300 else 60))
                ranked=self.habits.rank(self.c,now,seconds)
                offer=next((a for a in ranked if a["name"] in ("室内闭眼静坐","室内远眺","看窗外远处")),offer)
                if offer and offer["seconds"]>=60:offer=offer | {"seconds":seconds}
            if not can_show or not verify() or (subtle and not (passive and offer and passive(offer))):
                p.shown=False
                p.due=prior[0] if prior[0] is not None else self.t
                if pre_due:
                    p.user_pending=False
                    p.due=prior[0]
                p.until=prior[1]
                p.counts["shown"]=prior[2]
                self.result=r | {"state":"前台变化，已推迟"}
                continue
            self.delivery="subtle" if subtle else "card"
            ratio=load_seconds(self.u,self.c)/config["adaptive_s"]
            self.escalation=(int(ratio>=1.3)+int(ratio>=1.6)) if config["ceiling"]=="escalate" and self.active else 0
            self.prompt_prior=(self.block,prior[1],prior[0] if prior[0] is not None else self.t)
            self.pre_due_note=""
            if debrief:
                self.debrief=f"刚结束约 {max(1,round(self.game_session_s/60))} 分钟游戏，适合闭眼或远眺片刻。"
                self.escalation=0
                self.game_session_s=self.game_high=self.settled=0
            elif pre_due:
                early_s=max(1,round(config["adaptive_s"]-score_now))
                span=f"{early_s//60} 分 {early_s%60} 秒" if early_s>=60 else f"{early_s} 秒"
                label={"switch":"趁刚切换窗口的空档","pause":"趁刚停手的工作空档",
                       "exit_immersive":"趁刚结束全屏或动态画面的空档"}.get(boundary,"趁当前任务空档")
                self.pre_due_note=f"{label}，提前约 {span} 温和提醒。"
                self.add(key,"pre_due")
            self.prompt=self.feedback=key
            self.offer_seconds=seconds
            self.selected=offer["name"]
            self.habits.record(self.selected,"offer")
            self.feedback_factor=self.dominant()
            self.feedback_context=ctx
            self.add(key,"shown")
            self.snooze=0
            self.block=self.t+self.c["minimum_s"]
            if subtle:
                self.add(key,"subtle")
                self.cancel()
            delivered=True
        return delivered

    def policy_config(self):
        c=self.c.copy()
        for key in ("fixed_s","adaptive_s"):
            base=c[key]
            if key=="adaptive_s":
                base=max(min(base,c["minimum_s"]),round(base/self.habits.sensitivity))
            c[key]=min(900,base) if self.recovery and c["long_breaks"] else base+self.rest_bonus
        return c

    def reset_learning(self):
        self.habits=Habits()
        self.feedback=self.feeling=self.feedback_factor=self.rest_factor=None

    def dominant(self):
        parts=self.u.visual | {"input":self.u.input_s}
        return max(parts,key=parts.get) if any(parts.values()) else None

    def choice(self,now=None,*,seconds=None,fresh=False):
        seconds=seconds or self.offer_seconds or suggested_seconds(self.u,self.c)
        choices=self.habits.rank(self.c,now or self.u.now,seconds)
        if not choices:return None
        a=next((x for x in choices if not fresh and x["name"]==self.selected),choices[0])
        if a.get("blink") or a["name"]=="短暂闭眼":seconds=min(seconds,a["seconds"])
        duration=seconds if a["seconds"]>=60 else min(seconds,a["seconds"])
        return a | {"seconds":duration}

    def replace(self,name=None):
        current=self.choice()
        if not current or self.rest:return
        target=self.offer_seconds or suggested_seconds(self.u,self.c)
        choices=self.habits.rank(self.c,self.u.now,target)
        other=next((a for a in choices if a["name"]!=current["name"]
                    and (not name or a["name"]==name)),None)
        if not other:return
        self.habits.record(current["name"],"replace")
        self.selected=other["name"]
        self.habits.record(self.selected,"offer")
        if self.prompt:self.add(self.prompt,"replace")

    def eye_feedback(self,tired):
        if not self.feeling:return
        answer="tired" if tired else "better"
        self.add(self.feeling,answer)
        self.habits.tune(answer,self.rest_factor)
        self.feeling=None

    def timer_elapsed(self):
        """The chime is a milestone, not an implicit return to the screen."""
        if not self.rest or self.milestone:return False
        self.milestone=True
        self.add(self.rest[0],"elapsed")
        return True

    def game_cue(self,show):
        p=self.p[self.active]
        if (self.focus_left or self.was_focused or self.ctx not in GAMES or not self.c["game_cue"] or not self.c["enabled"]
                or self.c["ceiling"]=="off" or self.rest or self.prompt or p.due is None
                or self.t<max(p.until,self.block,self.snooze) or not self.choice()):
            return None
        offer=self.choice(seconds=suggested_seconds(self.u,self.c,self.t-p.due),fresh=True)
        if not show(offer):return False
        self.habits.record(offer["name"],"offer")
        self.add(f"{self.active}/{self.ctx}","shown")
        p.due=None
        p.user_pending=False
        self.snooze=0
        self.block=p.until=self.t+max(self.c["minimum_s"],self.c["cooldown_s"])
        return True

    def action(self,what,elapsed=None):
        if what=="start" and not self.rest and self.choice():
            self.milestone=False
            self.game_session_s=self.game_high=self.settled=0
            self.debrief=""
            self.pre_due_note=""
            self.after_long=self.c["long_breaks"] and self.u.streak>=3600
            key=self.prompt or "manual"
            self.snooze=0
            self.archive.today["start"]+=1
            self.rest=(key,self.t,self.choice())
            self.rest_factor=self.dominant()
            self.u.idle_paused=False
            self.feeling=None
            self.habits.record(self.rest[2]["name"],"start")
            if self.prompt and self.feedback_context:
                self.habits.comfort(self.feedback_context)
            self.add(key,"start")
            self.add("activity/"+self.rest[2]["name"],"start")
            self.prompt=self.prompt_prior=None
            for p in self.p:
                p.running=True
                p.due=None
                p.shown=False
                p.snoozed_until=0
        elif what in ("complete","interrupt") and self.rest:
            key,start,a=self.rest
            seconds=max(0,self.t-start if elapsed is None else int(elapsed))
            effective=what=="complete" and seconds>=self.c["effective_break_s"]
            self.archive.finish(self.u.now,seconds,what,effective,a["name"])
            self.last_break=dict(seconds=seconds,effective=effective,after_long=self.after_long)
            if effective:
                self.u.reset_round()
                self.recovery=self.after_long and seconds<90
                baseline=max(90 if self.after_long else 0,self.c["effective_break_s"])
                self.rest_bonus=min(5,max(0,seconds-baseline)//30)*60
                self.u.last=self.u.now.strftime("%m-%d %H:%M:%S")
                self.turn=1-self.turn
                self.snooze=0
                self.block=max(self.block,self.t+self.c["minimum_s"])
            self.habits.record(a["name"],what)
            self.selected=None
            if what=="complete":self.feeling=key
            self.add("activity/"+a["name"],what)
            self.add(key,what)
            self.offer_seconds=None
            self.rest=None
            self.milestone=False
            for p in self.p:
                p.running=False
        elif what in ("ignore","snooze") and self.prompt:
            self.debrief=""
            self.add(self.prompt,what)
            if what=="snooze" or self.level=="high" or self.ctx in GAMES:
                self.habits.inconvenience(self.ctx)
            p=self.p[self.active]
            p.shown=False
            if what=="snooze":
                p.due=self.t
                p.user_pending=True
                p.snoozed_until=self.t+self.c["snooze_s"]
                self.snooze=p.snoozed_until
            else:
                self.block=max(self.block,self.t+self.c["cooldown_s"])
            self.selected=self.prompt=self.offer_seconds=self.prompt_prior=None
        elif what=="replace" and not self.rest:
            self.replace()

    def rate(self,timing,score):
        if self.feedback:
            self.habits.tune(timing,self.feedback_factor)
            if self.feedback_context:
                if score>=4:self.habits.inconvenience(self.feedback_context)
                elif score<=2:self.habits.comfort(self.feedback_context)
            self.add(self.feedback,timing)
            self.add(self.feedback,"rating",score)
            self.add(self.feedback,"rated")
            self.feedback=None

    def comparison(self):
        def remaining(inputs,visual_seconds=0):
            score=load_seconds(self.u,self.c,inputs=inputs,visual_seconds=visual_seconds)
            return max(0,math.ceil(self.policy_config()["adaptive_s"]-score))
        return remaining(False),remaining(True),remaining(True,visual_seconds=self.visual_bonus)

    def load_value(self):
        return int(load_seconds(self.u,self.c)) if self.active else self.u.streak

    def estimate(self):
        left=self.comparison()[-1] if self.active else self.policy_config()["fixed_s"]-self.u.streak
        return max(0,left,self.block-self.t,self.snooze-self.t)
