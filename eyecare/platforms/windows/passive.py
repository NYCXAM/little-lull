"""Shared, non-activating Win32 corner surface with foreground and display guards."""
import ctypes as c
from ctypes import wintypes as w
from dataclasses import dataclass
import time
from PySide6.QtCore import Qt,QTimer
from PySide6.QtWidgets import QApplication,QWidget,QVBoxLayout,QLabel
from .inputs import library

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

dpi_for=api("GetDpiForWindow",w.UINT,w.HWND)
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
    monitor_bounds:tuple=()
    window_style:int=0
    dpi:int=0

    @property
    def full(self):
        return self.bounds==self.monitor_bounds

    @property
    def confined(self):
        x,y,r,b=self.cursor
        l,t,right,bottom=self.bounds
        area=user.GetSystemMetrics(78)*user.GetSystemMetrics(79)
        return l<=x<r<=right and t<=y<b<=bottom and (r-x)*(b-y)<.98*area

    @property
    def borderless(self):
        return self.full and self.dpi>0 and bool(self.window_style & 0x80000000) and not self.window_style & 0xc40000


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
    return State(h,box(b),box(a),m.device,(d.width,d.height,d.hz,d.bits,d.display[2]),
                 box(m.monitor),style(h,-16),dpi_for(h))


def regression(base,current):
    if current is None:return "state_unavailable"
    for key in ("hwnd","bounds","cursor","display","resolution","monitor_bounds","window_style","dpi"):
        if getattr(base,key)!=getattr(current,key):return key+"_changed"
    return ""


def corner_position(area,width,height):
    """Qt screen coordinates are already device-independent, including mixed DPI."""
    if width+48>area.width() or height+48>area.height():return None
    return area.x()+area.width()-width-24,area.top()+24


def match_screen(base,screens=None):
    """Match Win32 monitor metadata to QScreen even when Qt reports monitor model names."""
    screens=QApplication.screens() if screens is None else screens
    for s in screens:
        if s.name().casefold()==base.display.casefold():return s
    if len(base.monitor_bounds)==4:
        ml,mt,mr,mb=base.monitor_bounds
        mw,mh=mr-ml,mb-mt
        for s in screens:
            g=s.geometry()
            dpr=s.devicePixelRatio() or 1.
            if (g.x(),g.y(),g.width(),g.height())==(ml,mt,mw,mh):return s
            if ((g.x(),g.y())==(ml,mt) and abs(round(g.width()*dpr)-mw)<=2
                    and abs(round(g.height()*dpr)-mh)<=2):
                return s
        for s in screens:
            g=s.geometry()
            if (g.x(),g.y())==(ml,mt):return s
    return None


class Corner(QWidget):
    def __init__(self):
        super().__init__(None,Qt.Tool|Qt.FramelessWindowHint|Qt.WindowStaysOnTopHint|
                         Qt.WindowDoesNotAcceptFocus|Qt.WindowTransparentForInput)
        self.setAttribute(Qt.WA_ShowWithoutActivating)
        self.setAttribute(Qt.WA_TransparentForMouseEvents)
        self.setFixedWidth(320)
        self.setObjectName("corner")
        self.setStyleSheet("QWidget#corner{background:#f8fbf8;border:2px solid #2b7a64;border-radius:10px}")
        layout=QVBoxLayout(self)
        layout.setContentsMargins(18,14,18,14)
        self.title=QLabel("歇一会  ·  提示测试")
        self.title.setObjectName("big")
        self.note=QLabel("继续练习即可，提示将自动消失。")
        self.note.setWordWrap(True)
        layout.addWidget(self.title)
        layout.addWidget(self.note)
        self.adjustSize()
        self.setWindowOpacity(.02)
        h=int(self.winId())
        setstyle(h,-20,style(h,-20)|REQUIRED)

    def safe(self):
        return style(int(self.winId()),-20)&REQUIRED==REQUIRED


class GameCorner(Corner):
    def __init__(self):
        super().__init__()
        self.watch=QTimer(self)
        self.watch.setTimerType(Qt.PreciseTimer)
        self.watch.setInterval(20)
        self.watch.timeout.connect(self.poll)
        self.disabled=set()
        self.game=True
        self.guard=lambda:True
        self.base=None
        self.lib=library()

    def stop(self):
        self.watch.stop()
        self.hide()

    def show_for(self,activity,slot,*,game=True,guard=lambda:True):
        if self.isVisible() or slot < -1:return False
        base=snapshot()
        if not base or base.hwnd in self.disabled or not guard():return False
        if game and base.full and (base.dpi<=0 or bool(base.window_style & 0xc40000)):return False
        if not game and (base.full or base.confined):return False
        screen=match_screen(base)
        if not screen:return False
        if not self.safe():
            self.disabled.add(base.hwnd)
            return False
        self.game=game
        self.guard=guard
        self.setScreen(screen)
        self.title.setText("歇一会")
        self.note.setText(f'有空时可以{activity["name"]}，建议 {activity["seconds"]} 秒。')
        self.adjustSize()
        g=screen.availableGeometry()
        pos=corner_position(g,self.width(),self.height())
        if pos is None:return False
        self.move(*pos)
        self.setWindowOpacity(.02)
        if snapshot()!=base or not self.safe() or not guard():
            self.disabled.add(base.hwnd)
            return False
        if game and (not self.lib.desktopQuiet() or self.lib.singleController()!=slot or slot>=0 and not self.lib.padIdle(slot)):return False
        self.base=base
        self.slot=slot
        self.started=time.monotonic()
        self.show()
        if snapshot()!=base or not self.safe() or not guard():
            self.disabled.add(base.hwnd)
            self.stop()
            return False
        self.watch.start()
        return True

    def poll(self):
        age=time.monotonic()-self.started
        current=snapshot()
        if current!=self.base or not self.safe() or not self.guard():
            # Switching to another real window is user Alt+Tab, not a focus regression.
            if not current or current.hwnd==0 or current.hwnd==self.base.hwnd or not self.safe():
                self.disabled.add(self.base.hwnd)
            self.stop()
        elif age>=5 or self.game and not self.lib.desktopQuiet() or self.slot>=0 and not self.lib.padIdle(self.slot):
            self.stop()
        else:
            self.setWindowOpacity(max(.02,min(.94,age/.3,(5-age)/.6)))
