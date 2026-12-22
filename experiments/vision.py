"""Offline calibration using generated textures and the production D3D11 shader."""
import random
import struct
import subprocess
from statistics import median
from PySide6.QtGui import QImage,QPainter,QColor,QFont,QGuiApplication
from eyecare.platforms.windows.capture import BENCH
from eyecare.core.vision import Frame, recognize


def render(kind,size=16,phase=0,margin=.12,spacing=1.5,*,variant=False):
    wide=kind.startswith("wide_")
    if wide:kind=kind[5:]
    w,h=(3440,1440) if wide else (1600,900)
    if variant:w,h=2560,1080
    image=QImage(w,h,QImage.Format_RGB32)
    image.fill(QColor("#192032" if kind=="code" else "white"))
    if variant:
        image.fill(QColor("#242733" if kind=="paper" else "#faf6e9"))
    p=QPainter(image)
    font=QFont("Consolas" if kind=="code" else "Microsoft YaHei UI")
    if variant:font.setFamily("SimSun" if kind=="chinese" else "Georgia")
    font.setPixelSize(size)
    p.setFont(font)
    p.setPen(QColor("#e7ecff" if kind=="code" else "#252527"))
    if variant:p.setPen(QColor("#efefed" if kind=="paper" else "#323745"))
    if kind in ("paper","chinese","code","table"):
        line={"paper":"Text and layout vary between reading tasks. ",
              "chinese":"很多文字可以排列成一行，用不同字号和行间距比较检测结果。",
              "code":"    def record(index, value):  return values[index] + offset",
              "table":" 123.45      678.91      234.56      890.12  "}[kind]
        p.setClipRect(int(w*margin),0,int(w*(1-2*margin)),h)
        for y in range(size-phase,h,int(size*spacing)):
            if wide and kind=="code":
                line=["def process(values, limit):", "    records = [value for value in values if value > limit]",
                      "    return sorted(records, reverse=True)  # Keep the most recent observations",""][int((y-size)/int(size*spacing))%4]
            p.drawText(int(w*margin),y,line*(1 if kind=="code" else 8))
    if kind in ("video","subtitles","bright_movie"):
        for i in range(12):
            v=(i*19+phase*81)%180
            color=QColor(v,120+v//2,220-v) if kind!="bright_movie" else QColor(255,180+v//3,210)
            stride=(w+11)//12 if variant else 134
            p.fillRect(i*stride,0,stride,h,color)
        if kind=="subtitles":
            p.setPen(QColor("white"))
            p.drawText(430,835,"An isolated subtitle should not be dense text."*2)
    if kind in ("grass","texture"):
        rng=random.Random(size+87 if variant else 42)
        p.fillRect(0,0,w,h,QColor("#487126" if kind=="grass" else "#403424"))
        for _ in range(30000):
            x,y=rng.randrange(w),rng.randrange(h)
            p.setPen(QColor(60,rng.randrange(50,245),25) if kind=="grass" else QColor(rng.randrange(80,220),125,66))
            p.drawLine(x,y,x+rng.randrange(-5,6),y-12)
    p.end()
    return struct.pack("<II",w,h)+bytes(image.constBits())


def measure():
    app=QGuiApplication.instance() or QGuiApplication([])
    with subprocess.Popen([str(BENCH/"bench.exe"),"--fixtures"],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE) as proc:
        for name,args in [
            ("blank",("blank",)),("paper12",("paper",12)),("paper18",("paper",18)),
            ("paper26",("paper",26)),("spaced",("paper",16,0,.12,2.3)),
            ("margins",("paper",16,0,.33)),("中文",("chinese",18)),
            ("code",("code",16)),("wide_code",("wide_code",17,0,.1,1.48)),
            ("narrow_14_code",("wide_code",14,0,.1,1.48)),("narrow_21_code",("wide_code",21,0,.1,1.48)),
            ("column_code",("wide_code",17,0,.466,1.48)),
            ("wide_paper",("wide_paper",18,0,.32,1.6)),("table",("table",16)),("grass",("grass",)),
            ("video",("video",)),("subtitles",("subtitles",)),("bright_movie",("bright_movie",))]:
            frames=[]
            for i in range(4):
                params=args if args[0] not in ("video","subtitles","bright_movie") else (args[0],22,i)
                proc.stdin.write(render(*params))
                proc.stdin.flush()
                frames.append(Frame.parse(proc.stdout.readline().decode()))
            yield name,frames[1:]
        proc.stdin.close()
        if proc.wait()!=0:raise RuntimeError("shader failed")


if __name__=="__main__":
    costs=[]
    for name,frames in measure():
        costs.extend(f.cost for f in frames)
        f=frames[-1]
        print(name, f, recognize(frames, name.endswith("code"),False,False))
    print("shader + readback + aggregation ms",median(costs),sorted(costs)[int(.95*len(costs))])
