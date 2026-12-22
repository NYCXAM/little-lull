"""Bounded Windows silent trial. No screenshot API, UI, notification or disk logging."""
import argparse
from collections import Counter
import ctypes as ct
from datetime import datetime, timedelta
import time

from eyecare.core.config import ROOT, read
from eyecare.core.engine import Usage, Policy, validate
from eyecare.core.focus import classify
from .focus import foreground_exe
from eyecare.core.inputs import Baselines
from .inputs import Summary, library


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
            before=classify(foreground_exe(), config["apps"])
            s=Summary()
            lib.sample(ct.byref(s))
            s.session_slots=lib.sessionInputSlots()
            s.turns=lib.mouseTurns()
            after=classify(foreground_exe(), config["apps"])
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


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--seconds",type=int,required=True)
    args=parser.parse_args()
    if not 1<=args.seconds<=86400:
        parser.error("use 1..86400 seconds")
    run(args.seconds)
