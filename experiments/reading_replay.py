"""Calibrate sparse line-band sampling across text size, layout and scroll position."""
from statistics import median
import subprocess
import struct
from playwright.sync_api import sync_playwright
from PySide6.QtGui import QImage
from eyecare.platforms.windows.capture import BENCH
from eyecare.core.vision import Frame, recognize
from experiments.task_replay import PAGE


def readings(page,pipe):
    page.goto(PAGE+"?replay#article")
    for width,zoom,spacing in [(780,1,1.8),(780,1.25,1.8),(780,1.5,1.8),(600,1,1.6),
                               (650,1.25,2.2),(960,1.5,1.5),(1100,.85,1.6)]:
        page.evaluate("""([w,z,s])=>{
            const a=document.querySelector('article')
            a.style.maxWidth=w+'px'
            a.style.lineHeight=s
            a.style.zoom=z
            document.querySelector('header').style.height='168px'
        }""",[width,zoom,spacing])
        frames=[]
        for i in range(7):
            page.evaluate("y=>scrollTo(0,y)",i*291)
            image=QImage.fromData(page.screenshot()).convertToFormat(QImage.Format_RGB32)
            pipe.stdin.write(struct.pack("<II",image.width(),image.height())+bytes(image.constBits()))
            pipe.stdin.flush()
            frames.append(Frame.parse(pipe.stdout.readline().decode()))
        hits=sum(recognize([f],False,True,False)[0]=="疑似阅读" for f in frames)
        print(width,zoom,spacing,hits,[round(median(getattr(f,k) for f in frames),3)
                                       for k in ("text","height","density","change")],flush=True)
        yield hits


if __name__=="__main__":
    with sync_playwright() as pw,subprocess.Popen([str(BENCH/"bench.exe"),"--fixtures"],
            stdin=subprocess.PIPE,stdout=subprocess.PIPE) as proc:
        browser=pw.chromium.launch(channel="msedge",headless=True)
        try:
            page=browser.new_page(offline=True,viewport={"width":3440,"height":1440})
            hits=list(readings(page,proc))
            print("reading hits",sum(hits),"/ 49")
            assert hits[1]>=6 and sum(hits)>=40,hits
        finally:
            browser.close()
            proc.stdin.close()
