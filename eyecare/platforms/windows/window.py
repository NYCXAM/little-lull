"""Read-only facts about the foreground window and the screen it is on."""
import ctypes as c
from ctypes import wintypes as w
from dataclasses import dataclass
from math import atan
import time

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
where=api("GetCursorPos",w.BOOL,c.POINTER(w.POINT))
under=api("MonitorFromPoint",w.HANDLE,w.POINT,w.DWORD)
each=c.WINFUNCTYPE(w.BOOL,w.HANDLE,w.HDC,c.POINTER(w.RECT),w.LPARAM)
every=api("EnumDisplayMonitors",w.BOOL,w.HDC,c.POINTER(w.RECT),each,w.LPARAM)
shcore=c.WinDLL("shcore")
style=api("GetWindowLongPtrW",c.c_ssize_t,w.HWND,c.c_int)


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
    pitch:int=0  # pixels per inch of the screen itself, from what the monitor says about its size
    primary:bool=True
    screen:int=0

    @property
    def part(self):
        """How much of its screen it covers, 0-1."""
        l,t,r,b=self.bounds
        x,y,right,bottom=self.monitor_bounds or self.bounds
        whole=(right-x)*(bottom-y)
        return min(1.,max(0,min(r,right)-max(l,x))*max(0,min(b,bottom)-max(t,y))/whole) if whole>0 else 1.

    @property
    def full(self):
        """Covers its screen. Some games overshoot it by their hidden frame; so does any maximised window, which is not full screen.
        With the task bar hidden, a maximised window that draws its own title bar (ChatGPT) fits the screen exactly. It still
        has the frame to resize it by, which programs take off for full screen."""
        if self.window_style & 0x01040000==0x01040000:return False
        if self.bounds==self.monitor_bounds:return True
        if not self.monitor_bounds or self.window_style & 0x01000000:return False
        l,t,r,b=self.bounds
        x,y,right,bottom=self.monitor_bounds
        return l<=x and t<=y and r>=right and b>=bottom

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


def pitch_of(screen):
    x,y=w.UINT(),w.UINT()
    ok=shcore.GetDpiForMonitor(w.HANDLE(screen),2,c.byref(x),c.byref(y))==0  # MDT_RAW_DPI
    return y.value if ok and 40<=y.value<=600 else 0


def pointer_on_main():
    at=w.POINT()
    if not where(c.byref(at)):return None
    m=Monitor()
    m.size=c.sizeof(m)
    return bool(m.flags&1) if info(under(at,2),c.byref(m)) else None


def edge(main,other,cm=70):
    """Where the main screen ends on the way to the other one: 0 in the middle of the main screen, 1 in the middle of
    the other, measured in the angles a head turns through. Each screen is (left, right, pixels per inch). A wide main
    screen reaches far: halfway to the other one is still on it. At most .7, as the head turns a little less than the
    eyes: a look at the other screen often stops at .75. .5 when they are not side by side."""
    (l,r,pitch),(l2,r2,pitch2)=main,other
    if min(r,r2)>max(l,l2) or not pitch or not pitch2:return .5
    half,half2=(r-l)/pitch*1.27,(r2-l2)/pitch2*1.27
    return round(min(.7,max(.5,atan(half/cm)/atan((half+half2)/cm))),3)


def _screens():
    found=[]
    @each
    def add(screen,*_):
        m=Monitor()
        m.size=c.sizeof(m)
        if info(screen,c.byref(m)):found.append((not m.flags&1,m.monitor.left,m.monitor.right,pitch_of(screen) or 96,screen))
        return True
    every(None,None,add,0)
    return [s[1:] for s in sorted(found)]  # the main one first


def beside(main,other):
    return "left" if other[1]<=main[0] else "right" if other[0]>=main[1] else ""


_border=[-60.,(.5,""),()]
def _look():
    """Every ten seconds, how the screens stand."""
    if time.monotonic()-_border[0]>=10:
        found=_screens()
        screens=[s[:3] for s in found]
        _border[:]=time.monotonic(),(edge(*screens),beside(*screens)) if len(screens)==2 else (.5,""),tuple(s[3] for s in found)


def border():
    """`edge` and `beside` for the screens as they stand."""
    _look()
    return _border[1]


def screens(used):
    """All screens, the main one first. `used`: one of them; if it is new, so may be the others."""
    if used not in _border[2]:_border[0]=-60.
    _look()
    return _border[2]


def snapshot():
    h=fg()
    a,b=w.RECT(),w.RECT()
    m=Monitor()
    m.size=c.sizeof(m)
    d=Mode()
    d.size=c.sizeof(d)
    screen=monitor(h,0) if h else None
    if (not h or mini(h) or not clip(c.byref(a)) or not rect(h,c.byref(b))
        or not info(screen,c.byref(m)) or not mode(m.device,0xffffffff,c.byref(d))
        or h!=fg()):
        return None
    return State(h,box(b),box(a),m.device,(d.width,d.height,d.hz,d.bits,d.display[2]),
                 box(m.monitor),style(h,-16),dpi_for(h),pitch_of(screen),bool(m.flags&1),screen)
