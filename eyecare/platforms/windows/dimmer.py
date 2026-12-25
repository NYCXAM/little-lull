"""Darkens the whole picture with the colour matrix that Windows keeps for its magnifier.

Nothing is drawn on top, so clicks, full screen and the start menu are unaffected, and Windows takes the matrix
back by itself when this process ends, however it ends. The matrix covers every monitor at once.

The graphics card lays the mouse pointer over the finished picture, so the matrix misses it: an arrow stays as bright as
ever, and a text pointer, which inverts what is below it, inverts the darkened picture and all but vanishes (white at
half its light, inverted, is the same grey). `Pointer` has Windows draw it into the picture meanwhile.
"""
import ctypes as c
from math import exp
import threading
import time
import winreg

DARKEST=.5
STEP_S=.025
STEP=.0008  # a fifth of what one of the 256 shades of a screen is worth: no step to be seen
OVER_S,SUDDEN_S=1.1,.6  # a new goal is reached in this time: they come once a second, so the way goes on without a stop
SUDDEN=.06  # a goal this far away is no part of a slow way: a preview, or a game that wants its light back
ROUND_S=.15  # rounds the corners where the speed changes
SILENT_S=15  # without a word from the app for this long the picture goes back to normal
Matrix=c.c_float*25


def _matrix(k):
    m=Matrix()
    m[0]=m[6]=m[12]=k
    m[18]=m[24]=1.
    return m


def _filter_on():
    """The colour filters of Windows use the same matrix."""
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER,r"Software\Microsoft\ColorFiltering") as key:
            return bool(winreg.QueryValueEx(key,"Active")[0])
    except OSError:
        return False


class Pointer:
    """Mouse trails of no length: no trail, but Windows draws the pointer itself. Only for this session and never written
    to the user's settings. It outlives this process, so the shell takes it back too (lib.rs) and so does the next start."""
    OURS=-1

    def __init__(self):
        self.info=c.WinDLL("user32").SystemParametersInfoW
        self.info.argtypes=[c.c_uint,c.c_uint,c.c_void_p,c.c_uint]

    def now(self):
        n=c.c_int()
        return n.value if self.info(0x5E,0,c.byref(n),0) else None

    def saved(self):
        """What the user chose in the mouse settings."""
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER,r"Control Panel\Mouse") as key:
                return int(winreg.QueryValueEx(key,"MouseTrails")[0])
        except (OSError,ValueError):
            return 0

    def put(self,n):
        self.info(0x5D,n&0xffffffff,None,0)

    def draw(self,on):
        now=self.now()
        if on and now in (0,1):self.put(self.OURS)  # with real trails it is drawn already
        elif not on and now==self.OURS!=self.saved():self.put(self.saved())


class Dimmer:
    """`set` is cheap. `problem` is "", "filter" (something else colours the screen) or "failed"."""
    def __init__(self,mag=None,foreign=_filter_on,pointer=None):
        self.mag,self.foreign=mag,foreign
        self.pointer=pointer or Pointer()
        self.drawn=False  # the pointer is darkened too
        self.draw=True
        self.problem=""
        self.level=0.  # what the screen shows
        self.goal=0.
        self.heard=time.monotonic()
        self.stopped=False
        self.wake=threading.Event()
        self.thread=threading.Thread(target=self._loop,name="dimmer",daemon=True)
        self.thread.start()

    def set(self,amount,pointer=True):
        """`pointer`: darken the mouse pointer too. It then moves with the picture, a frame or so later, so not in games."""
        self.heard=time.monotonic()
        amount=max(0.,min(1-DARKEST,float(amount)))
        if amount!=self.goal or self.problem or pointer!=self.draw:
            self.goal,self.draw=amount,pointer
            self.wake.set()

    def close(self):
        self.stopped=True
        self.wake.set()
        self.thread.join(3)

    # Windows ties the matrix to the thread that asked for it, so everything below stays on one.
    def _untouched(self):
        """Whether the matrix is still the one we left there."""
        now=Matrix()
        return bool(self.mag.MagGetFullscreenColorEffect(now)) and all(abs(a-b)<.003 for a,b in zip(now,_matrix(1-self.level)))

    def _put(self,level):
        if not self._untouched() or (not self.level and self.foreign()):
            self.level=0.  # someone else's now: leave it alone
            self.problem="filter"
            return False
        if not self.mag.MagSetFullscreenColorEffect(_matrix(1-level)):
            self.problem="failed"
            return False
        self.level,self.problem=level,""
        return True

    def _point(self):
        want=self.draw and self.level>0
        if want!=self.drawn:
            self.pointer.draw(want)
            self.drawn=want

    def _glide(self):
        at=way=start=self.level
        goal=None
        now=time.monotonic()
        while not self.stopped and self.level!=self.goal:
            if goal!=self.goal:
                start,since,goal=way,now,self.goal
                over=SUDDEN_S if abs(goal-at)>SUDDEN else OVER_S
            last,now=now,time.monotonic()
            way=start+(goal-start)*min(1.,(now-since)/over)
            at+=(way-at)*(1-exp((last-now)/ROUND_S))
            done=way==goal and abs(goal-at)<STEP
            if (done or abs(at-self.level)>=STEP) and not self._put(goal if done else at):return
            self._point()
            if not done:time.sleep(STEP_S)

    def _loop(self):
        ready=False
        try:
            self.pointer.draw(False)  # left behind when the last run was killed
            while not self.stopped:
                self.wake.wait(5 if self.level or self.goal else None)
                self.wake.clear()
                if not ready:
                    if not self.goal:continue  # never asked for: nothing is loaded
                    self.mag=self.mag or c.WinDLL("Magnification.dll")
                    if not self.mag.MagInitialize():
                        self.problem="failed"
                        continue
                    ready=True
                if time.monotonic()-self.heard>SILENT_S:self.goal=0.
                self._glide()
                self._point()
                if self.problem and not self.goal:self.problem=""
        except (OSError,AttributeError):
            self.problem="failed"
        finally:
            if self.drawn:self.pointer.draw(False)
            if ready:
                if self.level and self._untouched():self.mag.MagSetFullscreenColorEffect(_matrix(1.))
                self.mag.MagUninitialize()
                self.level=0.
