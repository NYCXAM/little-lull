"""Live decision state. Only preferences, aggregate outcomes and usage totals persist."""
from datetime import datetime, timedelta
from pathlib import Path
import json
import math
import os
from eyecare.demo import ROOT, read
from eyecare.engine import Usage, Policy, validate, load_seconds
from eyecare.daylight import options
from eyecare.focus import classify, LABEL

LABEL.update(other="其他应用", muted="应用例外", busy="全屏或演示", assistant="助手")
ELIGIBLE={"desktop","code","pdf","other"}
NAMES=("固定","自适应")
DATA=Path(os.getenv("LOCALAPPDATA",ROOT))/"AdaptiveEyeCare"


def save(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    temp=path.with_suffix(".tmp")
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding="utf-8")
    temp.replace(path)


def defaults():
    c=read(ROOT/"settings.json")
    c.update(sound=True,all_apps=True,exclude=[],strategy="rotate",enabled=True,capture_exclude=[],sf6_cue=False,long_breaks=False,visual_trial=True)
    for a in c["activities"]:
        a["day"]=True
    return c


def category(exe,c):
    if not exe:
        return "unknown"
    if exe in c["exclude"]:
        return "muted"
    if exe=="streetfighter6.exe":return "fight"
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
    return c | saved | {"activities":catalog}


class Live:
    def __init__(self,c,now,history=None):
        validate(c)
        h=history or {}
        self.c=c
        self.u=Usage(now,daily=h.get("daily",0) if h.get("day")==str(now.date()) else 0,
                     last=h.get("last","无记录"))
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
        self.idx=0
        self.rotate_pending=False
        self.visual_ticks=0
        self.rest_bonus=h.get("rest_bonus",0)
        self.still_wait=False

    @property
    def visual_bonus(self):
        if not self.c.get("visual_trial"):return 0
        return min(120,self.policy_config()["adaptive_s"]//10,self.visual_ticks//10)

    @property
    def active(self):
        return {"fixed":0,"adaptive":1,"rotate":self.turn}[self.c["strategy"]]

    def snapshot(self):
        return dict(day=str(self.u.now.date()),daily=self.u.daily,last=self.u.last,
                    stats=self.stats,errors=self.errors,turn=self.turn,
                    recovery=self.recovery,last_break=self.last_break,rest_bonus=self.rest_bonus,
                    block=self.u.now.timestamp()+max(0,self.block-self.t),
                    snooze=self.u.now.timestamp()+max(0,self.snooze-self.t))

    def add(self,key,field,n=1):
        row=self.stats.setdefault(key,{})
        row[field]=row.get(field,0)+n

    def longest(self,key,wait):
        row=self.stats.setdefault(key,{})
        row["wait"]=max(row.get("wait",0),wait)

    def cancel(self):
        self.prompt=None
        for p in self.p:
            p.shown=False

    def correct(self,actual,observed):
        key=f"{self.active}/{observed}"
        self.errors=(self.errors+[dict(day=str(self.u.now.date()),key=key,actual=actual)])[-30:]
        self.cancel()

    def change_settings(self,c):
        validate(c)
        self.cancel()
        self.c=c
        if not c.get("visual_trial"):self.visual_ticks=0
        self.p=[Policy(False),Policy(True)]
        for p in self.p:
            p.running=self.rest is not None
            p.until=self.block

    def step(self,now,ctx,level,verify,*,qualified=False,still=False):
        elapsed=int((now-self.u.now).total_seconds())
        if elapsed<=0:
            if elapsed<0:
                self.u.now=now
                self.cancel()
            return False
        if elapsed>1:
            self.u.missing+=elapsed-1
            self.u.gap=True
            self.u.away=0
            if (now-timedelta(seconds=1)).date()!=self.u.now.date():
                self.u.daily=0
            self.u.now=now-timedelta(seconds=1)
            if elapsed>3:
                ctx,level="missing","unknown"
        self.t+=elapsed
        self.ctx,self.level=ctx,level
        self.still_wait=bool(still and elapsed==1 and ctx in ELIGIBLE and not self.rest)
        if self.rest:
            # Use the actual monotonic duration at user exit, never rounded 1 Hz ticks.
            if now.date()!=self.u.now.date():self.u.daily=0
            self.u.now=now
            self.u.away=0
            return False
        previous=self.u.streak
        reset=self.u.tick(ctx,level,self.c)
        if reset:self.visual_ticks=self.rest_bonus=0
        elif (qualified and elapsed==1 and ctx in ELIGIBLE and level in ("low","normal")
              and self.c.get("visual_trial")):
            self.visual_ticks+=1
        if reset:
            self.recovery=self.c["long_breaks"] and previous>=3600
        if self.u.away>=90:self.recovery=False
        if reset:
            self.prompt=None
            self.rotate_pending=True
            self.snooze=0
        if self.rotate_pending and not self.rest:
            self.rotate_pending=False
            self.turn=1-self.turn
        if self.prompt and ctx not in ELIGIBLE and ctx!="assistant":
            self.prompt=None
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
            can_show=self.c["enabled"] and ctx in ELIGIBLE and not self.rest
            config=self.policy_config()
            if self.still_wait:config=config | {"still_wait":True}
            if not can_show:config=config | {"ceiling":"off"}
            prior=(p.due,p.until,p.counts["shown"])
            r=p.decide(self.t,self.u,ctx,level,None,reset,config,visual_seconds=self.visual_bonus)
            if active:
                self.result=r
                if ctx in ELIGIBLE or ctx in ("fight","fps","busy"):
                    self.longest(key,r["wait"])
            if p.counts["shown"]==prior[2]:
                continue
            if not active:
                self.add(key,"shadow")
                continue
            if not can_show or not verify():
                p.shown=False
                p.due=prior[0] if prior[0] is not None else self.t
                p.until=prior[1]
                p.counts["shown"]=prior[2]
                self.result=r | {"state":"前台变化，已推迟"}
                continue
            self.prompt=self.feedback=key
            self.idx=0
            self.add(key,"shown")
            self.block=self.t+self.c["minimum_s"]
            delivered=True
        return delivered

    def policy_config(self):
        if self.recovery and self.c["long_breaks"]:
            return self.c | {key:min(900,self.c[key]) for key in ("fixed_s","adaptive_s")}
        if self.rest_bonus:
            return self.c | {key:self.c[key]+self.rest_bonus for key in ("fixed_s","adaptive_s")}
        return self.c

    def choice(self,now=None):
        choices=options(self.c,now or self.u.now)
        if not choices:return None
        a=choices[self.idx%len(choices)]
        if self.c["long_breaks"] and self.u.streak>=3600 and a["seconds"]==60:
            return a | {"seconds":min(90,self.c["max_break_s"])}
        return a

    def timer_elapsed(self):
        """The chime is a milestone, not an implicit return to the screen."""
        if not self.rest or self.milestone:return False
        self.milestone=True
        self.add(self.rest[0],"elapsed")
        return True

    def game_cue(self,show):
        p=self.p[self.active]
        if (self.ctx!="fight" or not self.c["sf6_cue"] or not self.c["enabled"]
                or self.c["ceiling"]!="passive" or self.rest or self.prompt or p.due is None
                or self.t<max(p.until,self.block,self.snooze) or not self.choice()):
            return None
        if not show(self.choice()):return False
        self.add(f"{self.active}/fight","shown")
        p.due=None
        p.user_pending=False
        self.snooze=0
        self.block=p.until=self.t+max(self.c["minimum_s"],self.c["cooldown_s"])
        return True

    def action(self,what,elapsed=None):
        if what=="start" and not self.rest and self.choice():
            self.milestone=False
            self.after_long=self.c["long_breaks"] and self.u.streak>=3600
            key=self.prompt or "manual"
            self.snooze=0
            self.rest=(key,self.t,self.choice())
            self.add(key,"start")
            self.add("activity/"+self.rest[2]["name"],"start")
            self.prompt=None
            for p in self.p:
                p.running=True
                p.due=None
                p.shown=False
                p.snoozed_until=0
        elif what in ("complete","interrupt") and self.rest:
            key,start,a=self.rest
            seconds=max(0,self.t-start if elapsed is None else int(elapsed))
            effective=seconds>=self.c["effective_break_s"]
            self.last_break=dict(seconds=seconds,effective=effective,after_long=self.after_long)
            if effective:
                self.visual_ticks=0
                self.recovery=self.after_long and seconds<90
                baseline=90 if self.after_long else 60
                self.rest_bonus=min(5,max(0,seconds-baseline)//30)*60
                self.u.streak=self.u.high=self.u.late=0
                self.u.gap=False
                self.u.last=self.u.now.strftime("%m-%d %H:%M:%S")
                self.turn=1-self.turn
                self.rotate_pending=False
                self.snooze=0
                self.block=max(self.block,self.t+self.c["minimum_s"])
            self.add("activity/"+a["name"],what)
            self.add(key,what)
            self.rest=None
            self.milestone=False
            for p in self.p:
                p.running=False
        elif what in ("ignore","snooze") and self.prompt:
            self.add(self.prompt,what)
            p=self.p[self.active]
            p.shown=False
            if what=="snooze":
                p.due=self.t
                p.user_pending=True
                p.snoozed_until=self.t+self.c["snooze_s"]
                self.snooze=p.snoozed_until
            else:
                self.block=max(self.block,self.t+self.c["cooldown_s"])
            self.prompt=None
        elif what=="replace" and not self.rest:
            self.idx+=1
            if self.prompt:
                self.add(self.prompt,what)

    def rate(self,timing,score):
        if self.feedback:
            self.add(self.feedback,timing)
            self.add(self.feedback,"rating",score)
            self.add(self.feedback,"rated")
            self.feedback=None

    def comparison(self):
        def remaining(inputs,visual_seconds=0):
            score=load_seconds(self.u,self.c,inputs=inputs,visual_seconds=visual_seconds)
            return max(0,math.ceil(self.policy_config()["adaptive_s"]-score))
        return remaining(False),remaining(True),remaining(True,visual_seconds=self.visual_bonus)

    def estimate(self):
        left=self.comparison()[-1] if self.active else self.policy_config()["fixed_s"]-self.u.streak
        return max(0,left,self.block-self.t,self.snooze-self.t)
