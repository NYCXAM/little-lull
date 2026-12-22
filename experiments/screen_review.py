"""Fit only on generated 1600x900 fixtures, then test on different sizes/layouts."""
import argparse
from collections import Counter
import json
import subprocess
import time
from PySide6.QtGui import QGuiApplication
from experiments.vision import render
from eyecare.platforms.windows.capture import BENCH
from eyecare.core.vision import Frame, recognize
from experiments.screen_model import MODEL,features,review

LABELS=["疑似阅读","疑似编辑","疑似视频","未知"]


def samples(pipe,cases,margin,spacing,variant=False):
    for kind,size,typing,label in cases:
        frames=[]
        for i in range(3):
            raw=render(kind,size,i if label==2 else 0,margin,spacing,variant=variant)
            pipe.stdin.write(raw)
            pipe.stdin.flush()
            frames.append(Frame.parse(pipe.stdout.readline().decode()))
        yield frames,typing,label,kind


def train(pipe):
    import numpy as np
    from experiments.small_models import cases
    rows=list(samples(pipe,cases(False),.12,1.5))
    x=np.array([features(fs,t) for fs,t,_,_ in rows])
    y=np.eye(4)[[label for _,_,label,_ in rows]]
    mean=x.mean(0)
    scale=x.std(0).clip(.001)
    z=(x-mean)/scale
    weights=np.linalg.solve(z.T@z+np.eye(x.shape[1]),z.T@y)/scale[:,None]
    bias=y.mean(0)-mean@weights
    MODEL.write_text(json.dumps(np.c_[weights.T,bias].round(9).tolist(),indent=2)+"\n",encoding="utf8")


def holdout():
    for size in (15,18,22,27):
        for kind in ("wide_paper","wide_chinese","wide_code","wide_table"):
            for typing in (False,True):
                yield kind,size,typing,int(typing)
        for kind in ("wide_video","wide_subtitles"):
            yield kind,size,False,2
        for kind in ("wide_grass","wide_texture"):
            yield kind,size,False,3


def evaluate(rows):
    baseline=Counter()
    revised=Counter()
    costs=[]
    for frames,typing,label,kind in rows:
        r=recognize(frames,typing,False,False)
        start=time.perf_counter_ns()
        updated=review(frames,typing,False,r)
        costs.append((time.perf_counter_ns()-start)/1000)
        baseline[label,LABELS.index(r[0])]+=1
        revised[label,LABELS.index(updated[0])]+=1
        if updated!=r:print("changed",kind,label,r[0],updated[0])
    for c in (baseline,revised):
        print(sum(c[i,i] for i in range(4)),len(costs),[[c[i,j] for j in range(4)] for i in range(4)])
    print("review p95 us",sorted(costs)[int(len(costs)*.95)])


def run():
    parser=argparse.ArgumentParser()
    parser.add_argument("--train",action="store_true")
    args=parser.parse_args()
    app=QGuiApplication([])
    with subprocess.Popen([str(BENCH/"bench.exe"),"--fixtures"],stdin=subprocess.PIPE,stdout=subprocess.PIPE) as pipe:
        if args.train:train(pipe)
        from experiments.small_models import cases
        evaluate(samples(pipe,cases(True),.27,1.7))
        evaluate(samples(pipe,holdout(),.19,1.38,True))
        pipe.stdin.close()
        if pipe.wait():raise RuntimeError("fixture process failed")


if __name__=="__main__":run()
