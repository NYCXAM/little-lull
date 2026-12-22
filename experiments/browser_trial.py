"""Opt-in, silent 90 s comparison. Persist only totals for each planned task."""
from collections import Counter
from pathlib import Path
import ctypes as ct
from datetime import datetime
from statistics import median
import time
from eyecare.platforms.windows import DATA
from eyecare.core.live import defaults, read, category, save
from eyecare.platforms.windows.focus import foreground_exe
from eyecare.platforms.windows.inputs import Summary, library
from eyecare.core.inputs import Baselines
from eyecare.platforms.windows.capture import BENCH, Monitor
from eyecare.core.vision import Signals
from eyecare.platforms.windows.focus import BROWSERS


def guided_page(start_ms,duration):
    # Shell file handlers may discard URL queries/fragments. Share the exact clock in the fixture.
    assert duration in (12,30) and isinstance(start_ms,int)
    template=Path(__file__).with_name("browser.html").read_text(encoding="utf8")
    token="const duration=30, start=Date.now()+8000"
    if template.count(token)!=1:raise RuntimeError("invalid guided page")
    page=BENCH.parent/"local"/f"guided-{duration}.html"
    page.parent.mkdir(exist_ok=True)
    page.write_text(template.replace(token,f"const duration={duration}, start={start_ms}"),encoding="utf8")
    return page.as_uri()


def trial(guided=False,duration=30):
    config=read(DATA/"preferences.json") if (DATA/"preferences.json").exists() else defaults()
    lib=library()
    levels=Baselines()
    signals=Signals(datetime.now().date())
    if guided:
        import webbrowser
        deadline=time.time()+12
        if not webbrowser.open(guided_page(int(deadline*1000),duration)):
            raise RuntimeError("Browser could not open")
        if time.time()>deadline:raise TimeoutError("Browser launch took too long")
        time.sleep(max(0,deadline-time.time()))
    until=time.monotonic()+(0 if guided else 90)
    while foreground_exe() not in BROWSERS:
        if time.monotonic()>until:raise TimeoutError("No browser in foreground")
        time.sleep(.1)
    browser=foreground_exe()
    if not lib.beginProbe():raise RuntimeError("Input unavailable")
    monitor=None
    results=[]
    try:
        start=time.monotonic()
        monitor=Monitor(config,duration*3)
        for i,name in enumerate(("reading","editing","video")):
            counts=Counter()
            metrics={k:[] for k in ("bright","density","height","change","cost","saturation","contrast","text")}
            first=None
            while time.monotonic()-start<duration*(i+1)-.5:
                s=Summary()
                before=foreground_exe()
                lib.sample(ct.byref(s))
                exe=foreground_exe()
                if before!=browser or exe!=browser or s.session!=1:
                    counts["unconfirmed"]+=1
                    signals.clear()
                    continue
                now=datetime.now().replace(microsecond=0)
                pad=lib.controllerChanges()
                level=levels.level("other",s,pad)
                signals.tick(now,category(exe,config),level,s,pad,lib.scrollSlots(),monitor.sample(),"浏览器")
                counts[signals.scene[0]]+=1
                counts["keyboard_seconds"]+=int(s.valid and s.releases>0)
                counts["scroll_seconds"]+=int(lib.scrollSlots()>0)
                if not first and signals.scene[0]==("疑似阅读","疑似编辑","疑似视频")[i]:
                    first=round(time.monotonic()-start-i*duration,1)
                if signals.frame:
                    for key,values in metrics.items():
                        v=getattr(signals.frame,key)
                        if v>=0:values.append(v)
                else:counts[signals.status]+=1
            results.append(dict(task=name,counts=dict(counts),valid=len(metrics["cost"]),
                                first_match=first,medians={k:median(v) if v else None for k,v in metrics.items()}))
    finally:
        if monitor:monitor.close()
        lib.endProbe()
    path=BENCH.parent/"local"/datetime.now().strftime("browser-%Y%m%d-%H%M%S.json")
    save(path,results)
    print(path,results)


if __name__=="__main__":
    import sys
    if sys.argv[1:]==["--allow-primary-90s"]:trial()
    elif sys.argv[1:]==["--allow-primary-90s","--guided"]:trial(True)
    elif sys.argv[1:]==["--allow-primary-36s","--guided"]:trial(True,12)
    else:raise SystemExit("Explicit trial duration and consent required")
