"""Prototype only: does each method cover the Start menu when it opens after the dimming began, and the taskbar afterwards?
Opens Start twice per method for a moment. Works on a grid of points in memory; nothing is kept."""
import ctypes as c,pathlib,subprocess,sys,time
here=pathlib.Path(__file__).resolve().parent
u=c.WinDLL("user32");g=c.WinDLL("gdi32");u.SetProcessDpiAwarenessContext(c.c_void_p(-4))
u.GetForegroundWindow.restype=c.c_void_p;u.SetForegroundWindow.argtypes=[c.c_void_p];u.GetDC.restype=c.c_void_p
class L(c.Structure):_fields_=[("n",c.c_uint),("t",c.c_uint)]
def idle():
    l=L(8);u.GetLastInputInfo(c.byref(l));return ((c.windll.kernel32.GetTickCount()&0xffffffff)-l.t)/1000
def win():u.keybd_event(0x5B,0,0,0);u.keybd_event(0x5B,0,2,0);time.sleep(1)
def front():
    n=c.create_unicode_buffer(80);u.GetClassNameW(c.c_void_p(u.GetForegroundWindow()),n,80);return n.value
W,H=u.GetSystemMetrics(0),u.GetSystemMetrics(1);N,M=60,24
g.CreateCompatibleDC.restype=g.CreateCompatibleBitmap.restype=c.c_void_p
g.CreateCompatibleDC.argtypes=[c.c_void_p];g.CreateCompatibleBitmap.argtypes=[c.c_void_p,c.c_int,c.c_int];g.SelectObject.argtypes=[c.c_void_p]*2
g.StretchBlt.argtypes=[c.c_void_p]+[c.c_int]*4+[c.c_void_p]+[c.c_int]*4+[c.c_uint32];g.SetStretchBltMode.argtypes=[c.c_void_p,c.c_int]
g.GetPixel.argtypes=[c.c_void_p,c.c_int,c.c_int];g.GetPixel.restype=c.c_uint32
screen=u.GetDC(None);mem=g.CreateCompatibleDC(screen);g.SelectObject(mem,g.CreateCompatibleBitmap(screen,N,M));g.SetStretchBltMode(mem,4)
def grid():
    g.StretchBlt(mem,0,0,N,M,screen,0,0,W,H,0x40CC0020)
    return [((p:=g.GetPixel(mem,x,y))&255)/3+(p>>8&255)/3+(p>>16&255)/3 for y in range(M) for x in range(N)]
def ratio(a,b,at):return sum(b[i] for i in at)/max(1,sum(a[i] for i in at))
if idle()<8:sys.exit("someone is using the computer, skipped")
bar=range((M-1)*N,M*N)
for method in ("overlay","color"):
    old=u.GetForegroundWindow();base=grid();win();name=front();opened=grid();win()
    menu=[i for i in range(N*(M-1)) if abs(opened[i]-base[i])>6]
    d=subprocess.Popen([str(here/"dim.exe"),method,"40","5"]+(["--tame"] if method=="overlay" else []),stdout=subprocess.DEVNULL);time.sleep(.7)
    first=grid();win();again,seen=grid(),front();win();last=grid();d.wait();time.sleep(.3)
    if u.GetForegroundWindow()!=old:u.SetForegroundWindow(old)
    print(f"{method}: Start covers {len(menu)} points ({name}, reopened={seen==name}); 0.60 means dimmed. Start {ratio(opened,again,menu) if menu else -1:.2f}, "
          f"taskbar before Start {ratio(base,first,bar):.2f}, taskbar after Start {ratio(base,last,bar):.2f}, rest of the screen {ratio(base,first,range(N*(M-1))):.2f}")
