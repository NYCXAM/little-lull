"""Live decision state. Only preferences, aggregate outcomes and usage totals persist."""
from datetime import datetime, timedelta
from pathlib import Path
import json
import os
from eyecare.demo import ROOT, read
from eyecare.engine import Usage, Policy, validate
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
    c.update(sound=True,all_apps=True,exclude=[],strategy="rotate",enabled=True)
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


def options(c,now):
    start,end=c["night_start"],c["night_end"]
    night=(now.hour-start)%24 < (end-start)%24
    return [a for a in c["activities"] if a["seconds"]<=c["max_break_s"]
            and (a["night"] if night else a.get("day",True))]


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
        self.prompt=self.rest=self.feedback=self.finished=None
        self.ctx="unknown"
        self.level="unknown"
        self.result=None
        self.idx=0
        self.rotate_pending=False

    @property
    def active(self):
        return {"fixed":0,"adaptive":1,"rotate":self.turn}[self.c["strategy"]]

    def snapshot(self):
        return dict(day=str(self.u.now.date()),daily=self.u.daily,last=self.u.last,
                    stats=self.stats,errors=self.errors,turn=self.turn,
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
        self.p=[Policy(False),Policy(True)]
        for p in self.p:
            p.running=self.rest is not None
            p.until=self.block

    def step(self,now,ctx,level,verify):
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
        reset=self.u.tick("rest" if self.rest else ctx,level,self.c)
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
            can_show=self.c["enabled"] and ctx in ELIGIBLE and not self.rest
            config=self.c if can_show else self.c | {"ceiling":"off"}
            prior=(p.due,p.until,p.counts["shown"])
            r=p.decide(self.t,self.u,ctx,level,None,reset,config)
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
            self.finished=None
            self.prompt=self.feedback=key
            self.idx=0
            self.add(key,"shown")
            self.block=self.t+self.c["minimum_s"]
            delivered=True
        return delivered

    def choice(self):
        choices=options(self.c,self.u.now)
        return choices[self.idx%len(choices)] if choices else None

    def timer_elapsed(self):
        """Stop crediting time away. Only explicit confirmation counts as completion."""
        if not self.rest:
            return False
        key,_,activity=self.rest
        self.finished,self.rest=self.rest,None
        for p in self.p:
            p.running=False
        # The monotonic alarm can precede the next 1 Hz usage sample.
        if activity["seconds"]>=self.c["effective_break_s"] and not self.rotate_pending:
            self.u.streak=self.u.high=self.u.late=0
            self.u.gap=False
            self.u.last=self.u.now.strftime("%m-%d %H:%M:%S")
            self.snooze=0
            self.rotate_pending=True
        self.add(key,"elapsed")
        self.block=max(self.block,self.t+self.c["minimum_s"])
        return True

    def action(self,what):
        if what=="start" and not self.rest and self.choice():
            self.finished=None
            key=self.prompt or "manual"
            self.snooze=0
            self.rest=(key,self.t,self.choice())
            self.add(key,"start")
            self.prompt=None
            for p in self.p:
                p.running=True
                p.due=None
                p.shown=False
                p.snoozed_until=0
        elif what in ("complete","interrupt") and (self.rest or self.finished):
            key,_,_=self.rest or self.finished
            self.add(key,what)
            self.rest=self.finished=None
            for p in self.p:
                p.running=False
        elif what in ("ignore","snooze") and self.prompt:
            self.add(self.prompt,what)
            p=self.p[self.active]
            p.shown=False
            if what=="snooze":
                p.due=self.t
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

    def estimate(self):
        c=self.c
        score=self.u.streak
        if self.active:
            score+=self.u.high*c["input_bonus"]+self.u.late*c["daily_bonus"]
        target=c["adaptive_s" if self.active else "fixed_s"]
        return max(0,int(target-score+.999),self.block-self.t,self.snooze-self.t)
