"""Offline Edge tabs. Only our fixtures are rendered, no desktop capture."""
from datetime import datetime,timedelta
from pathlib import Path
import struct
import subprocess

from playwright.sync_api import sync_playwright
from PySide6.QtGui import QImage
from eyecare.core.inputs import Baselines, Summary
from eyecare.platforms.windows.capture import BENCH
from eyecare.core.vision import Frame, Signals

PAGE=Path(__file__).with_name("tasks.html").as_uri()
TASKS=("article","editor","motion","paused","blank")


def replay(browser,proc,width,height):
    ctx=browser.new_context(offline=True,viewport={"width":width,"height":height})
    obs=Signals(datetime.now().date())
    levels=Baselines()
    now=datetime.now().replace(microsecond=0)
    answers=[]
    for task in TASKS:
        page=ctx.new_page()
        page.goto(PAGE+"?replay#"+task,wait_until="domcontentloaded")
        page.bring_to_front()
        labels=[]
        values=[]
        for i in range(6):
            scroll=task=="article" and i in (1,3,4)
            keys=5 if task=="editor" else 0
            if scroll:
                page.mouse.wheel(0,318)
                page.wait_for_timeout(140)
                assert page.evaluate("scrollY")>0
            if keys:
                page.keyboard.type("xxxxx")
                assert "●" in page.locator("output").inner_text()
            if task in ("motion","paused"):
                page.evaluate("t=>paint(t)",
                              i*1000 if task=="motion" else 0)
                page.wait_for_timeout(160)
                assert page.locator("video").evaluate("v=>v.videoWidth>0")
            image=QImage.fromData(page.screenshot()).convertToFormat(QImage.Format_RGB32)
            proc.stdin.write(struct.pack("<II",width,height)+bytes(image.constBits()))
            proc.stdin.flush()
            f=Frame.parse(proc.stdout.readline().decode())
            s=Summary(keys,0,0,1,1)
            now+=timedelta(seconds=1)
            obs.tick(now,"other",levels.level("other",s),s,-1,int(scroll),(now.timestamp(),f,""),"匿名")
            values.append((round(f.text,2),round(f.change,2)))
            labels.append(obs.scene[0])
        print(width,task,values,labels,flush=True)
        answers.append(labels[-1])
    ctx.close()
    return answers


if __name__=="__main__":
    with sync_playwright() as pw,subprocess.Popen([str(BENCH/"bench.exe"),"--fixtures"],
            stdin=subprocess.PIPE,stdout=subprocess.PIPE) as proc:
        browser=pw.chromium.launch(channel="msedge",headless=True)
        try:
            for dims in [(1600,900),(3440,1440)]:
                result=replay(browser,proc,*dims)
                assert result==["疑似阅读","疑似编辑","疑似视频","未知","未知"],result
        finally:
            browser.close()
            proc.stdin.close()
