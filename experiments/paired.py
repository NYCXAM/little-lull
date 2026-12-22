"""Paired silent experiment. Never imports the tray, shows a cue or writes pixels."""
from collections import Counter
from datetime import datetime
import argparse
import ctypes as ct
import json
import os
from pathlib import Path
import subprocess
import threading
import time

from eyecare.core.engine import Policy, Usage, validate
from eyecare.platforms.windows import DATA
from eyecare.core.live import category, defaults, read, save
from eyecare.platforms.windows.focus import foreground_exe
from eyecare.platforms.windows.inputs import library, Summary
from eyecare.core.inputs import Baselines

ROOT=Path(__file__).resolve().parents[1]
BENCH=ROOT/"benchmark"


class Pair:
    def __init__(self,config,now):
        validate(config)
        self.config=config
        self.u=Usage(now)
        self.t=0
        self.bonus=0.0
        self.compared=0
        self.policies=[Policy(True),Policy(True)]
        self.outcomes=[dict(first_due=None,first_cue=None) for _ in self.policies]
        self.contexts=Counter()
        self.different=0

    def tick(self,ctx,level,indicators):
        self.t+=1
        self.contexts[ctx]+=1
        reset=self.u.tick(ctx,level,self.config)
        if reset or indicators not in (0,1,2,3) or ctx in ("missing","locked","sleep","muted","unknown","rest"):
            self.bonus=0.
        else:
            self.compared+=1
            self.bonus+=indicators*.04
        states=[]
        for i,(p,r) in enumerate(zip(self.policies,self.outcomes)):
            d=p.decide(self.t,self.u,ctx,level,None,reset,self.config,visual_seconds=self.bonus if i else 0)
            if r["first_due"] is None and "产生建议" in d["event"]:r["first_due"]=self.t
            if r["first_cue"] is None and "模拟轻提示" in d["event"]:r["first_cue"]=self.t
            states.append(d["state"])
        self.different+=states[0]!=states[1]

    def report(self):
        return dict(seconds=self.t,valid_feature_seconds=self.compared,
                    context_seconds=dict(self.contexts),different_state_seconds=self.different,
                    input_only=self.outcomes[0],with_visual=self.outcomes[1])


class Stream:
    def __init__(self,seconds,config):
        self.latest=None
        self.total=self.valid=0
        self.error=""
        env=os.environ.copy()
        env["EYE_EXCLUSIONS"]="|".join(config["exclude"]+config.get("capture_exclude",[]))
        self.proc=subprocess.Popen([str(BENCH/"bench.exe"),"--enable","dxgi","0","1",
                                    str(seconds),"2000","--shadow-monitor"],
                                   cwd=BENCH,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,
                                   text=True,creationflags=subprocess.CREATE_NO_WINDOW)
        self.thread=threading.Thread(target=self.consume,daemon=True)
        self.thread.start()

    def consume(self):
        for line in self.proc.stdout:
            value=int(line)
            self.latest=(time.monotonic(),value)
            self.total+=1
            self.valid+=0<=value<=3
        self.error=self.proc.stderr.read().strip()[:100]
        if self.error:self.latest=None

    def value(self):
        sample=self.latest
        return sample[1] if sample and time.monotonic()-sample[0]<2.6 else None

    def close(self):
        if self.proc.poll() is None:self.proc.terminate()
        self.proc.wait()
        self.thread.join(timeout=3)
        self.proc.stdout.close()
        self.proc.stderr.close()


def run(seconds):
    cfg=read(DATA/"preferences.json") if (DATA/"preferences.json").exists() else defaults()
    pair=Pair(cfg,datetime.now().replace(microsecond=0))
    lib=library()
    levels=Baselines()
    directory=ROOT/"local"
    path=directory/datetime.now().strftime("paired-%Y%m%d-%H%M%S.json")
    stream=Stream(seconds,cfg)
    start=time.monotonic()
    next_report=30
    def report():
        result=pair.report()|dict(samples=stream.total,valid_samples=stream.valid,
                                  error=stream.error,elapsed=round(time.monotonic()-start,2))
        save(path,result)
        print(json.dumps(result),flush=True)
    try:
        lib.beginProbe()
        while pair.t<seconds:
            before=foreground_exe()
            s=Summary()
            lib.sample(ct.byref(s))
            exe=foreground_exe()
            ctx=category(exe,cfg) if exe==before else "unknown"
            if s.session!=1:ctx="locked" if s.session==0 else "missing"
            if before!=exe:s.valid=0
            level=levels.level(ctx,s,lib.controllerChanges())
            target=min(seconds,int(time.monotonic()-start))
            if target-pair.t>2:
                while pair.t<target-1:pair.tick("missing","unknown",None)
            while pair.t<target:pair.tick(ctx,level,stream.value())
            if pair.t>=next_report:
                report()
                next_report=pair.t+60
            if stream.error:
                report()
                raise RuntimeError(stream.error)
    finally:
        lib.endProbe()
        stream.close()
    report()


def synthetic():
    result={}
    for name,n in (("neutral",0),("one_indicator",1),("three_indicators",3),("unknown",None)):
        pair=Pair(defaults(),datetime(2026,1,1,12))
        for _ in range(1500):pair.tick("pdf","low",n)
        result[name]=pair.report()
    return result


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--primary-monitor-seconds",type=int)
    args=parser.parse_args()
    seconds=args.primary_monitor_seconds
    if seconds is None:print(json.dumps(synthetic(),indent=2))
    elif 5<=seconds<=3600:run(seconds)
    else:parser.error("duration must be 5..3600 seconds")
