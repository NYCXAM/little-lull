"""Bounded Windows silent trial. No screenshot API, UI, notification or disk logging."""
import argparse
from collections import Counter, defaultdict, deque
import ctypes as ct
from datetime import datetime, timedelta
from pathlib import Path
from statistics import median
import time

from eyecare.demo import ROOT, read
from eyecare.engine import Usage, Policy, validate
from eyecare.focus import foreground


class Summary(ct.Structure):
    _fields_ = [(k,ct.c_int) for k in ("releases","clicks","moving","valid","session")]


def library():
    lib=ct.CDLL(str(ROOT.parent/"silent"/"aggregate_v4.dll"))
    lib.sample.argtypes=[ct.POINTER(Summary)]
    lib.sample.restype=lib.endProbe.restype=None
    return lib


class Baselines:
    def __init__(self):
        self.history=defaultdict(lambda:deque(maxlen=180))
        self.recent=deque(maxlen=5)
        self.previous=None
        self.effort=0.

    def level(self,ctx,s,pad=-1):
        self.effort=0.
        if ctx!=self.previous or not s.valid:
            self.recent.clear()
        self.previous=ctx
        if not s.valid:
            return "unknown"
        # Each source contributes at most one point per second.
        score=min(1,s.releases/5)+min(1,s.clicks/3)+min(1,s.moving/16)
        # Use the stronger signal, avoiding additive double counting from remappers.
        if pad>=0:
            score=max(score,min(1,pad/6))
        self.recent.append(score)
        past=self.history[ctx]
        threshold=max(.85,1.25*median(past)) if len(past)>=30 else .85
        past.append(score)
        if len(self.recent)<3:
            return "unknown"
        smooth=sum(self.recent)/len(self.recent)
        self.effort=min(1,smooth/threshold)
        return "high" if self.effort>=1 else "elevated" if self.effort>=.65 else "low" if smooth<.15 else "normal"


def run(seconds):
    config=read(ROOT/"settings.json")
    validate(config)
    lib=library()
    levels=Baselines()
    state=Usage(datetime.now().replace(microsecond=0))
    policies=[Policy(False),Policy(True)]
    contexts,classes=Counter(),Counter()
    started=time.monotonic()
    cpu=time.process_time()
    registered=lib.beginProbe()
    try:
        while time.monotonic()-started<seconds:
            before=foreground(config["apps"])
            s=Summary()
            lib.sample(ct.byref(s))
            after=foreground(config["apps"])
            now=datetime.now().replace(microsecond=0)
            elapsed=int((now-state.now).total_seconds())
            if elapsed<0 or elapsed>86400:
                raise RuntimeError("clock discontinuity")
            if not elapsed:
                continue
            if elapsed>1:
                # A timer gap alone cannot establish sleep or a completed break.
                state.now+=timedelta(seconds=elapsed-1)
                if (state.now-timedelta(seconds=elapsed-1)).date()!=state.now.date():
                    state.daily=0
                state.missing+=elapsed-1
                state.away=0
                state.gap=True
                contexts["missing"]+=elapsed-1
                s.valid=0
            ctx={0:"locked",1:after if before==after else "unknown"}.get(s.session,"missing")
            if before!=after or ctx in ("locked","missing"):
                s.valid=0
            intensity=levels.level(ctx,s,lib.controllerChanges())
            contexts[ctx]+=1
            classes[intensity]+=1
            reset=state.tick(ctx,intensity,config)
            t=sum(contexts.values())
            for policy in policies:
                policy.decide(t,state,ctx,intensity,None,reset,config)
    finally:
        lib.endProbe()
    duration=time.monotonic()-started
    print(f"elapsed_s={duration:.2f} cpu_core_pct={100*(time.process_time()-cpu)/duration:.3f} raw_registered={bool(registered)}")
    print("context_seconds",dict(contexts),"input_seconds",dict(classes))
    print("estimated_use_s",state.daily,"missing_s",state.missing)
    for name,p in zip(("fixed","adaptive"),policies):
        print(name,"predicted",p.counts["shown"],"max_wait_s",p.counts["longest"])


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--seconds",type=int,required=True)
    args=parser.parse_args()
    if not 1<=args.seconds<=86400:
        parser.error("use 1..86400 seconds")
    run(args.seconds)
