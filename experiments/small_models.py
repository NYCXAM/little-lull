"""Offline CPU comparison. Uses only generated textures, never the desktop."""
import os
os.environ["OPENBLAS_NUM_THREADS"]="1"
import argparse
import subprocess
import time
import numpy as np
import psutil
from PySide6.QtGui import QGuiApplication,QImage
from PySide6.QtCore import Qt
from experiments.fetch_mobileclip import ROOT
from experiments.vision import render
from eyecare.core.vision import Frame, recognize
from eyecare.platforms.windows.capture import BENCH

LABELS=["疑似阅读","疑似编辑","疑似视频","未知"]
PROMPTS=["a screenshot of a document with paragraphs of text",
         "a screenshot of a source code editor",
         "a frame from a movie playing on a computer",
         "a blank screen with no text"]
clock=time.perf_counter
proc=psutil.Process()


def rss():
    return proc.memory_info().rss/1048576


def session(kind,fp32=False):
    import onnxruntime as ort
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=1
    opts.inter_op_num_threads=1
    opts.add_session_config_entry("session.intra_op.allow_spinning","0")
    file=kind+("_model.onnx" if fp32 else "_model_quantized.onnx")
    return ort.InferenceSession(str(ROOT/file),opts,providers=["CPUExecutionProvider"])


def normalized(v):
    return v/np.linalg.norm(v,axis=-1,keepdims=True)


def text_vectors():
    from tokenizers import Tokenizer
    tokenizer=Tokenizer.from_file(str(ROOT/"tokenizer.json")).compile()
    ids=np.zeros((len(PROMPTS),77),dtype=np.int64)
    for i,prompt in enumerate(PROMPTS):
        tokens=tokenizer.encode(prompt).ids
        ids[i,:len(tokens)]=tokens
    return normalized(session("text").run(None,{"input_ids":ids})[0])


def pixels(raw):
    w,h=np.frombuffer(raw,dtype="<u4",count=2).tolist()
    source=QImage(memoryview(raw)[8:],w,h,QImage.Format_RGB32)
    image=source.copy((w-h)//2,0,h,h).scaled(256,256,Qt.IgnoreAspectRatio,Qt.SmoothTransformation)
    rgb=np.frombuffer(image.constBits(),np.uint8).reshape(256,256,4)[:,:,2::-1]
    return np.ascontiguousarray(rgb.transpose(2,0,1)[None],dtype=np.float32)/255


def cases(test):
    # Reading code and typing into a document deliberately share identical pixels.
    for size in ((13,19,24) if test else (12,16,20,26)):
        for kind in (("wide_chinese","wide_table","wide_code") if test else ("paper","code","chinese")):
            for typing in (False,True):
                yield kind,size,typing,int(typing)
        for kind in (("wide_subtitles","wide_bright_movie") if test else ("video","bright_movie")):
            yield kind,size,False,2
        for kind in (("wide_blank","wide_grass") if test else ("grass","blank")):
            yield kind,size,False,3


def dataset(pipe,test,vision,text):
    rows=[]
    for kind,size,typing,label in cases(test):
        frames=[]
        for i in range(3):
            raw=render(kind,size,i if label==2 else 0,.27 if test else .12,1.7 if test else 1.5)
            pipe.stdin.write(raw)
            pipe.stdin.flush()
            frames.append(Frame.parse(pipe.stdout.readline().decode()))
        f=frames[-1]
        base=[f.median,f.bright,f.saturation,f.contrast,f.text,f.height/30,f.density,
              np.mean([v.change for v in frames[1:]]),float(typing)]
        similarities=normalized(vision.run(None,{"pixel_values":pixels(raw)})[0])[0]@text.T
        rule=LABELS.index(recognize(frames,typing,False,False)[0])
        rows.append((base,similarities,label,rule))
    return tuple(map(np.asarray,zip(*rows)))


def fit(x,y):
    # Multi-output ridge on normalized scalar statistics. Fold normalization into weights.
    mean=x.mean(0)
    scale=x.std(0).clip(.001)
    z=(x-mean)/scale
    target=np.eye(4)[y]
    weights=np.linalg.solve(z.T@z+np.eye(x.shape[1]),z.T@target)/scale[:,None]
    bias=target.mean(0)-mean@weights
    print("head bytes",weights.nbytes+bias.nbytes)
    return lambda data:np.argmax(data@weights+bias,axis=-1)


def bench(name,fn,n):
    times=[]
    cpu=time.process_time()
    for _ in range(n):
        t=clock()
        fn()
        times.append(1000*(clock()-t))
    print(name,"ms p50/p95/p99",np.percentile(times,[50,95,99]).round(4),
          "CPU ms/call",round(1000*(time.process_time()-cpu)/n,4))


def main(fp32):
    app=QGuiApplication([])
    raw=render("wide_paper")
    x=pixels(raw)
    before=rss()
    start=clock()
    vision=session("vision",fp32)
    infer=lambda:vision.run(None,{"pixel_values":x})[0]
    infer()
    print("ORT import + vision load + first ms",round(1000*(clock()-start),2),
          "RSS delta MiB",round(rss()-before,2))
    start=clock()
    text=text_vectors()
    print("text setup ms",round(1000*(clock()-start),2),"RSS delta MiB",round(rss()-before,2))
    for _ in range(8):infer()
    bench("inference",infer,150)
    bench("crop+convert+infer+score",lambda:normalized(vision.run(None,{"pixel_values":pixels(raw)})[0])@text.T,150)
    with subprocess.Popen([str(BENCH/"bench.exe"),"--fixtures"],stdin=subprocess.PIPE,stdout=subprocess.PIPE) as pipe:
        train,extra,y,_=dataset(pipe,False,vision,text)
        test,clip,truth,rules=dataset(pipe,True,vision,text)
        pipe.stdin.close()
    basic=fit(train,y)
    hybrid=fit(np.c_[train,extra],y)
    bench("summary head",lambda:basic(test[0]),50000)
    for name,pred in [("rules",rules),("summary",basic(test)),("image only",clip.argmax(1)),
                      ("summary+image",hybrid(np.c_[test,clip]))]:
        matrix=np.zeros((4,4),dtype=int)
        np.add.at(matrix,(truth,pred),1)
        print(name,int(np.trace(matrix)),len(truth),matrix.tolist())


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--fp32",action="store_true",help="use float32 vision encoder, keep the same text vectors")
    main(parser.parse_args().fp32)
