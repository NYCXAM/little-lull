"""One explicitly armed, capture-free trial. Never activates or modifies the target."""
import argparse
import ctypes as c
from ctypes import wintypes as w
from dataclasses import dataclass
from datetime import datetime
import json
from pathlib import Path
import time
import sys

from PySide6.QtCore import Qt,QTimer
from PySide6.QtWidgets import QApplication,QWidget,QVBoxLayout
from eyecare.desktop import STYLE,label,Probe
from eyecare.focus import foreground_exe
from eyecare.silent_trial import library

TARGETS={"sf6":"streetfighter6.exe","cs2":"cs2.exe","valorant":"valorant-win64-shipping.exe",
         "overwatch":"overwatch.exe","vlc":"vlc.exe","mpv":"mpv.exe","teams":"ms-teams.exe",
         "zoom":"zoom.exe","edge":"msedge.exe","chrome":"chrome.exe"}
FPS={"cs2","valorant","overwatch"}

user=c.WinDLL("user32",use_last_error=True)
def api(name,result,*args):
    fn=getattr(user,name)
    fn.argtypes,fn.restype=args,result
    return fn

class Monitor(c.Structure):
    _fields_=[("size",w.DWORD),("monitor",w.RECT),("work",w.RECT),
              ("flags",w.DWORD),("device",w.WCHAR*32)]


class Mode(c.Structure):
    _fields_=[("device",w.WCHAR*32),("spec",w.WORD),("driver",w.WORD),
              ("size",w.WORD),("extra",w.WORD),("fields",w.DWORD),
              ("display",w.DWORD*4),("print",w.WORD*5),("form",w.WCHAR*32),
              ("log",w.WORD),("bits",w.DWORD),("width",w.DWORD),("height",w.DWORD),
              ("flags",w.DWORD),("hz",w.DWORD),("tail",w.DWORD*8)]

fg=api("GetForegroundWindow",w.HWND)
clip=api("GetClipCursor",w.BOOL,c.POINTER(w.RECT))
rect=api("GetWindowRect",w.BOOL,w.HWND,c.POINTER(w.RECT))
mini=api("IsIconic",w.BOOL,w.HWND)
monitor=api("MonitorFromWindow",w.HANDLE,w.HWND,w.DWORD)
info=api("GetMonitorInfoW",w.BOOL,w.HANDLE,c.POINTER(Monitor))
mode=api("EnumDisplaySettingsW",w.BOOL,w.LPCWSTR,w.DWORD,c.POINTER(Mode))
style=api("GetWindowLongPtrW",c.c_ssize_t,w.HWND,c.c_int)
setstyle=api("SetWindowLongPtrW",c.c_ssize_t,w.HWND,c.c_int,c.c_ssize_t)
REQUIRED=0x08000000|0x20|0x80000  # NOACTIVATE, TRANSPARENT, LAYERED


@dataclass(frozen=True)
class State:
    hwnd:int
    bounds:tuple
    cursor:tuple
    display:str
    resolution:tuple


def box(r):
    return (r.left,r.top,r.right,r.bottom)


def snapshot():
    h=fg()
    a,b=w.RECT(),w.RECT()
    m=Monitor()
    m.size=c.sizeof(m)
    d=Mode()
    d.size=c.sizeof(d)
    if (not h or mini(h) or not clip(c.byref(a)) or not rect(h,c.byref(b))
        or not info(monitor(h,0),c.byref(m)) or not mode(m.device,0xffffffff,c.byref(d))
        or h!=fg()):
        return None
    return State(h,box(b),box(a),m.device,(d.width,d.height,d.hz,d.bits,d.display[2]))


def regression(base,current):
    if current is None:return "state_unavailable"
    for key in ("hwnd","bounds","cursor","display","resolution"):
        if getattr(base,key)!=getattr(current,key):return key+"_changed"
    return ""


class Corner(QWidget):
    def __init__(self):
        super().__init__(None,Qt.Tool|Qt.FramelessWindowHint|Qt.WindowStaysOnTopHint|
                         Qt.WindowDoesNotAcceptFocus|Qt.WindowTransparentForInput)
        self.setAttribute(Qt.WA_ShowWithoutActivating)
        self.setAttribute(Qt.WA_TransparentForMouseEvents)
        self.setFixedWidth(312)
        layout=QVBoxLayout(self)
        layout.setContentsMargins(18,14,18,14)
        layout.addWidget(label("歇一会  ·  提示测试","big"))
        layout.addWidget(label("继续练习即可，提示将自动消失。"))
        self.adjustSize()
        self.setWindowOpacity(.02)
        h=int(self.winId())
        setstyle(h,-20,style(h,-20)|REQUIRED)

    def safe(self):
        return style(int(self.winId()),-20)&REQUIRED==REQUIRED


class Pad:
    def __init__(self):
        self.lib=library()
        self.index=self.lib.singleController()
        self.get=c.WinDLL("xinput1_4").XInputGetState
        self.get.argtypes=[w.DWORD,c.c_void_p]
        self.get.restype=w.DWORD
        self.last=None

    def change(self):
        if self.index<0:return None
        data=c.create_string_buffer(16)
        if self.get(self.index,data):return None
        held=c.c_ushort.from_buffer(data,4).value.bit_count()
        c.memset(data,0,16)
        changed=self.last is not None and self.last!=held
        self.last=held
        return changed


class Trial:
    def __init__(self,app,target,seconds,require_pad,save_result=True,require_mouse=False):
        self.app,self.target,self.seconds=app,target,seconds
        self.pad=Pad() if require_pad else None
        self.mouse=Probe() if require_mouse else None
        self.mouse_ready=False
        self.mouse_during=False
        if self.mouse:
            self.mouse.sampleReady.connect(self.mouse_sample)
            self.mouse.start()
        self.cue=Corner()
        self.base=None
        self.start=time.monotonic()
        self.since=self.start
        self.shown=None
        self.last=self.start
        self.peak=0
        self.changes=0
        self.samples=0
        self.motion=False
        self.save_result=save_result
        self.result=None
        self.timer=QTimer()
        self.timer.setTimerType(Qt.PreciseTimer)
        self.timer.timeout.connect(self.tick)
        self.timer.start(20)

    def mouse_sample(self,data):
        _,before,after,s,_,_=data
        if before==after==self.target and s.valid and s.moving>=3:
            if self.shown is None:
                self.mouse_ready=True
            elif 1.1<time.monotonic()-self.shown<3:
                self.mouse_during=True

    def finish(self,reason):
        self.timer.stop()
        self.cue.hide()
        if self.mouse:
            self.mouse.requestInterruption()
            self.mouse.wait()
        self.result=dict(status=reason,attempted=self.shown is not None,
                         mouse_during_cue=self.mouse_during if self.mouse else None,
                         checks=self.samples,peak_poll_ms=round(self.peak*1000,1),
                         controller_during_cue=self.motion if self.pad else None,
                         mode=self.base.resolution if self.base else None,
                         time=datetime.now().isoformat(timespec="seconds"))
        print(json.dumps(self.result),flush=True)
        if self.save_result:
            folder=Path(__file__).resolve().parents[1]/"local"
            folder.mkdir(exist_ok=True)
            (folder/datetime.now().strftime("cue-%Y%m%d-%H%M%S.json")).write_text(
                json.dumps(self.result,indent=2),encoding="utf-8")
        self.app.quit()

    def tick(self):
        try:self.poll()
        except Exception:
            self.finish("probe_error")
            raise

    def poll(self):
        now=time.monotonic()
        if self.shown is None and now-self.start>=self.seconds:return self.finish("timeout")
        current=snapshot()
        if self.shown is None:
            if not current or foreground_exe()!=self.target or current!=self.base:
                self.base=current if current and foreground_exe()==self.target else None
                self.since=now
                self.changes=0
                self.mouse_ready=False
                return
            if self.pad:
                changed=self.pad.change()
                if changed is None:return self.finish("controller_unavailable")
                self.changes+=int(changed)
            if self.mouse and not self.mouse_ready:return
            if now-self.since<5 or (self.pad and self.changes<4):return
            m=Monitor()
            m.size=c.sizeof(m)
            if not info(monitor(current.hwnd,0),c.byref(m)):return self.finish("monitor_lost")
            screen=next((s for s in self.app.screens() if
                         (s.geometry().x(),s.geometry().y())==(m.monitor.left,m.monitor.top)),None)
            if not screen or not self.cue.safe():return self.finish("unsafe_surface")
            g=screen.availableGeometry()
            self.cue.move(g.right()-self.cue.width()-24,g.top()+24)
            if self.pad and self.pad.lib.singleController()!=self.pad.index:return self.finish("controller_changed")
            if foreground_exe()!=self.target or snapshot()!=self.base:return self.finish("preflight_changed")
            self.shown=now
            self.last=now
            self.cue.show()
            print("cue active",flush=True)
            current=snapshot()
        reason=regression(self.base,current)
        if reason:return self.finish(reason)
        if not self.cue.safe():return self.finish("style_changed")
        self.peak=max(self.peak,now-self.last)
        self.last=now
        self.samples+=1
        age=now-self.shown
        if self.pad and age<3:
            changed=self.pad.change()
            if changed is None:return self.finish("controller_lost")
            self.motion|=changed
        if age<3:
            self.cue.setWindowOpacity(max(.02,min(.94,age/.3,(3-age)/.55)))
        elif self.cue.isVisible():
            self.cue.hide()
        if age>=5:
            return self.finish("observed_stable" if self.peak<.15 else "poll_gap")


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--arm",required=True,choices=list(TARGETS))
    parser.add_argument("--timeout",type=int,default=150)
    args=parser.parse_args()
    if not 10<=args.timeout<=600:parser.error("timeout must be 10..600")
    app=QApplication([])
    app.setStyleSheet(STYLE)
    app.setQuitOnLastWindowClosed(False)
    t=Trial(app,TARGETS[args.arm],args.timeout,args.arm=="sf6",require_mouse=args.arm in FPS)
    print("waiting for stable target foreground and required input",flush=True)
    app.exec()
    return 0 if t.result and t.result["status"]=="observed_stable" else 2

if __name__=="__main__":sys.exit(main())
