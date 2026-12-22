"""Explicit 48-second local Edge trial, aggregate results only."""
from collections import Counter
import ctypes as ct
from datetime import datetime
from statistics import median
import sys
import time

from playwright.sync_api import sync_playwright
from eyecare.platforms.windows import DATA
from eyecare.core.live import defaults, read, save
from eyecare.platforms.windows.inputs import Summary, library
from eyecare.core.inputs import Baselines
from eyecare.platforms.windows.capture import BENCH, Monitor
from eyecare.core.vision import Signals, REASONS, recognize
from experiments.task_replay import PAGE

STEPS={"article":"阅读文章，偶尔滚动","editor":"连续敲英文字母，看上方圆点",
       "motion":"看移动的图案，停止操作","paused":"图案静止，继续观看"}
DURATION=12


def prepare(browser,dry):
    context=browser.new_context(offline=True,no_viewport=True)
    pages={}
    for task,message in STEPS.items():
        page=context.new_page()
        page.goto(PAGE+"#"+task,wait_until="domcontentloaded")
        page.evaluate("msg=>promptTask(msg)",message)
        pages[task]=page
    intro=context.new_page()
    intro.set_content("""<meta charset=utf-8><style>body{font:22px/1.8 'Microsoft YaHei UI';color:#183735;
    background:#f7f5ee;margin:15vh auto;max-width:760px}button{background:#145e50;color:white;
    font:inherit;border:none;border-radius:12px;padding:12px 28px;cursor:pointer}</style>
    <h1>屏幕与输入对照 · 48 秒</h1><p>请将此窗口在主屏最大化，保持在前台。每 12 秒自动换页。</p>
    <p>先读文章并滚动，再连续敲英文字母。看到移动图案后停手，保持观看直到窗口自动关闭。</p>
    <p>仅在本机分析主屏和输入次数，只保存各段汇总。切走窗口会停止。</p>
    <button onclick="this.disabled=true">开始测试</button>""")
    intro.bring_to_front()
    if dry:intro.locator("button").click()
    intro.wait_for_function("document.querySelector('button').disabled",timeout=150000)
    return pages


def run(browser,dry):
    pid=next(p["id"] for p in browser.new_browser_cdp_session().send("SystemInfo.getProcessInfo")["processInfo"]
             if p["type"]=="browser")
    pages=prepare(browser,dry)
    if dry:
        for task,page in pages.items():
            page.bring_to_front()
            page.wait_for_function("document.hasFocus()")
            if task=="editor":
                page.keyboard.type("abc")
                assert page.locator("output").inner_text()=="●●●"
            if task in ("motion","paused"):page.wait_for_function("document.querySelector('video').videoWidth>0")
        print("offline tab switching passed")
        return
    config=read(DATA/"preferences.json") if (DATA/"preferences.json").exists() else defaults()
    lib=library()
    levels=Baselines()
    obs=Signals(datetime.now().date())
    results=[]
    monitor=None
    if not lib.beginProbe():raise RuntimeError("Input unavailable")
    try:
        for task,page in pages.items():
            if monitor and monitor.proc.poll() is not None:break
            page.bring_to_front()
            page.wait_for_function("document.hasFocus()",timeout=2000)
            counts=Counter()
            screen=Counter()
            inputs=Counter()
            first={}
            expected={"article":"疑似阅读","editor":"疑似编辑","motion":"疑似视频","paused":"未知"}[task]
            metrics={k:[] for k in ("text","density","height","bright","change","cost")}
            if monitor is None:
                monitor=Monitor(config,48,trial_pid=pid)
            opened=time.monotonic()
            for i in range(DURATION):
                page.evaluate("msg=>promptTask(msg)",STEPS[task]+"　剩余 "+str(DURATION-i)+" 秒")
                s=Summary()
                lib.sample(ct.byref(s))
                stamp,f,reason=monitor.sample()
                if monitor.proc.poll() is not None or s.session!=1 or not page.evaluate("document.hasFocus()"):
                    counts[REASONS.get(reason,reason) or "停止"]+=1
                    break
                if stamp<opened:f,reason=None,"waiting"
                pad=lib.controllerChanges()
                scroll=lib.scrollSlots()
                now=datetime.now().replace(microsecond=0)
                obs.tick(now,"other",levels.level("other",s,pad),s,pad,scroll,(stamp,f,reason),"匿名")
                counts[obs.scene[0]]+=1
                visual=recognize(obs.frames,False,False,False)[0]
                # Give input-only the same key and wheel windows as the joint rule.
                recent=list(obs.recent)
                keyboard=("疑似编辑" if sum(k for k,_ in recent[-5:])>=2 else
                          "疑似阅读" if any(w for _,w in recent[-3:]) else
                          "交互密集" if obs.level=="high" else "未知")
                screen[visual]+=1
                inputs[keyboard]+=1
                for mode,label in (("joint",obs.scene[0]),("screen",visual),("input",keyboard)):
                    if label==expected and obs.frame and mode not in first:
                        first[mode]=round(time.monotonic()-opened,2)
                counts["keyboard_s"]+=int(s.valid and s.releases>0)
                counts["scroll_s"]+=int(s.valid and scroll>0)
                if obs.frame:
                    for k,values in metrics.items():
                        val=getattr(obs.frame,k)
                        if val>=0:values.append(val)
                else:counts[obs.status]+=1
            results.append(dict(task=task,counts=dict(counts),valid=len(metrics["cost"]),
                                screen_only=dict(screen),input_only=dict(inputs),first_s=first,
                                medians={k:median(v) if v else None for k,v in metrics.items()}))
            print(results[-1],flush=True)
            if s.session!=1 or not page.evaluate("document.hasFocus()"):break
    finally:
        if monitor:monitor.close()
        lib.endProbe()
    save(BENCH.parent/"local"/datetime.now().strftime("tabs-%Y%m%d-%H%M%S.json"),results)


if __name__=="__main__":
    if sys.argv[1:] not in (["--offline-check"],["--allow-primary-48s"]):
        raise SystemExit("Choose --offline-check or --allow-primary-48s")
    dry=sys.argv[1]=="--offline-check"
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="msedge",headless=dry,args=["--start-maximized"])
        try:run(browser,dry)
        finally:browser.close()
