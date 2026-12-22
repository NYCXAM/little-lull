"""Render our synthetic page in a disposable offline Edge context, never the desktop."""
import struct
import subprocess
from datetime import datetime,timedelta
from experiments.browser_trial import guided_page

from PySide6.QtGui import QImage
from playwright.sync_api import sync_playwright
from eyecare.core.inputs import Summary
from eyecare.platforms.windows.capture import BENCH
from eyecare.core.vision import Frame, Signals


def probe(page,proc,width,zoom):
    page.set_viewport_size({"width":width,"height":1440 if width==3440 else 900})
    page.goto(guided_page(1700000000000,12))
    page.evaluate("(zoom)=>document.body.style.zoom=zoom",zoom)
    obs=Signals(datetime.now().date())
    base=datetime.now().replace(microsecond=0)
    for step in range(12):
        phase=step//4
        page.evaluate("(s)=>{Date.now=()=>1700000000000+s*1000; tick()}",phase*12+step%4)
        if phase==0 and step:
            page.mouse.wheel(0,240)
            page.wait_for_timeout(150)
            assert page.evaluate("window.scrollY")>0,"reading page cannot scroll"
        if phase==1:
            page.keyboard.type("aaaa")
            dots=page.locator("output")
            assert dots.is_visible() and dots.inner_text().strip().startswith("●")
            assert dots.bounding_box()["y"]<60
        if phase==2:
            page.wait_for_timeout(950)
            assert page.locator("video").evaluate("v=>v.videoWidth>0")
        # PNG is produced only from this generated fixture and decoded in memory.
        image=QImage.fromData(page.screenshot()).convertToFormat(QImage.Format_RGB32)
        proc.stdin.write(struct.pack("<II",image.width(),image.height())+bytes(image.constBits()))
        proc.stdin.flush()
        f=Frame.parse(proc.stdout.readline().decode())
        keys=4 if phase==1 else 0
        obs.tick(base+timedelta(seconds=step),"other","normal" if keys else "low",
                 Summary(keys,0,0,1,1),-1,int(phase==0 and step>0),(step+1,f,""),"未提供应用名")
        print(width,zoom,step,f.text,f.density,f.height,f.change,obs.scene[0])
        if step%4==3:
            yield obs.scene[0]


def main():
    with sync_playwright() as pw, subprocess.Popen([str(BENCH/"bench.exe"),"--fixtures"],
            stdin=subprocess.PIPE,stdout=subprocess.PIPE) as proc:
        browser=pw.chromium.launch(channel="msedge",headless=True)
        try:
            for size,zoom in [(3440,1),(1600,1),(3440,.85),(3440,1.25)]:
                page=browser.new_page(offline=True)
                page.add_init_script("Date.now=()=>1700000000000")
                result=list(probe(page,proc,size,zoom))
                print("end of each segment",result)
                assert result==["疑似阅读","疑似编辑","疑似视频"]
                page.close()
        finally:
            browser.close()
            proc.stdin.close()


if __name__=="__main__":main()
