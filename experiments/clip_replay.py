"""Decode a public MDN example in isolated Edge. No user window or desktop capture."""
import base64
from collections import Counter
from datetime import datetime,timedelta
import struct
import subprocess
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from PySide6.QtGui import QImage
from eyecare.platforms.windows.capture import BENCH
from eyecare.core.vision import Frame, Signals
from eyecare.core.inputs import Summary

SOURCE="https://developer.mozilla.org/shared-assets/videos/flower.webm"


def run(page,proc,scale):
    page.evaluate("s=>document.querySelector('video').style.width=s+'vw'",scale)
    now=datetime.now().replace(microsecond=0)
    obs=Signals(now.date())
    duration=page.evaluate("document.querySelector('video').duration")
    for moving in (True,False):
        scenes=Counter()
        changes=[]
        for step in range(int(duration)):
            if moving:
                page.evaluate("""t=>new Promise(resolve=>{
                    const video=document.querySelector('video')
                    video.onseeked=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))
                    video.currentTime=t
                })""",step+.05)
            image=QImage.fromData(page.screenshot()).convertToFormat(QImage.Format_RGB32)
            proc.stdin.write(struct.pack("<II",image.width(),image.height())+bytes(image.constBits()))
            proc.stdin.flush()
            f=Frame.parse(proc.stdout.readline().decode())
            now+=timedelta(seconds=1)
            obs.tick(now,"other","low",Summary(0,0,0,1,1),-1,0,(now.timestamp(),f,""),"匿名")
            changes.append((round(f.change,2),int(f.cluster),f.text))
            scenes[obs.scene[0]]+=1
        print(scale,moving,changes,dict(scenes),flush=True)


if __name__=="__main__":
    with urlopen(SOURCE,timeout=20) as stream:
        data=stream.read(5000000)
        assert data.startswith(b"\x1a\x45\xdf\xa3")
    with sync_playwright() as pw,subprocess.Popen([str(BENCH/"bench.exe"),"--fixtures"],
            stdin=subprocess.PIPE,stdout=subprocess.PIPE) as proc:
        browser=pw.chromium.launch(channel="msedge",headless=True)
        try:
            page=browser.new_page(offline=True,viewport={"width":1920,"height":1080})
            page.set_content('<body style="margin:0;background:#20242a"><video muted style="display:block;margin:auto" src="data:video/webm;base64,'+
                             base64.b64encode(data).decode()+'"></video>')
            page.wait_for_function("document.querySelector('video').readyState>=2",timeout=5000)
            for size in [100,65,45]:run(page,proc,size)
        finally:
            browser.close()
            proc.stdin.close()
