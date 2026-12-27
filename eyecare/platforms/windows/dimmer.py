"""Darkens the screen: the whole picture with the colour matrix that Windows keeps for its magnifier or, if the user chose
that and every monitor can do it, the lamps of the monitors (lamps.py).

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

from .lamps import Lamps

DARKEST=.5
STEP_S=.025
STEP=.0008  # a fifth of what one of the 256 shades of a screen is worth: no step to be seen
OVER_S,SUDDEN_S=1.1,.6  # a new goal is reached in this time: they come once a second, so the way goes on without a stop
SUDDEN=.06  # a goal this far away is no part of a slow way: a preview, or a game that wants its light back
ROUND_S=.15  # rounds the corners where the speed changes
OWED_S=30  # between two tries to give a monitor its own setting back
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
    def __init__(self,mag=None,foreign=_filter_on,pointer=None,lamps=None):
        self.mag,self.foreign=mag,foreign
        self.pointer=pointer or Pointer()
        self.drawn=False  # the pointer is darkened too
        self.draw=True
        self.problem=""
        self.lamps=lamps or Lamps()
        self.level=0.  # what the screen shows
        self.matrix=0.  # the part of it that the matrix takes; all of it without the lamps
        self.by_lamp=self.tried=False  # what the user chose, and what it was when the present dimming began
        self.refused=False  # the lamps were chosen and a monitor does not let us
        self.goal=0.
        self.each=None  # {screen: amount} for the lamps, None when all get the same
        self.shown={}  # what each lamp shows; `level` is the most of it
        self.began=None  # the screens there were when the lamps were taken over
        self.heard=time.monotonic()
        self.stopped=False
        self.wake=threading.Event()
        self.thread=threading.Thread(target=self._loop,name="dimmer",daemon=True)
        self.thread.start()

    def set(self,amount,pointer=True,lamp=False,each=None):
        """`pointer`: darken the mouse pointer too. It then moves with the picture, a frame or so later, so not in games.
        `each`: {screen: amount}, all screens, when every lamp goes its own way. The matrix has only one `amount`."""
        self.heard=time.monotonic()
        fair=lambda v:max(0.,min(1-DARKEST,float(v)))
        each={k:fair(v) for k,v in each.items()} if lamp and each else None
        amount=max(each.values()) if each else fair(amount)
        if amount!=self.goal or self.problem or pointer!=self.draw or lamp!=self.by_lamp or each!=self.each:
            self.goal,self.draw,self.by_lamp,self.each=amount,pointer,lamp,each
            self.wake.set()

    def close(self):
        self.stopped=True
        self.wake.set()
        self.thread.join(3)

    @property
    def lamp(self):
        """The lamps do it at the moment."""
        return self.lamps.on

    @property
    def frozen(self):
        """The screens whose lamps were changed so often lately that they should be left as they are for a while."""
        return set(self.lamps.frozen) if self.lamps.on else set()

    # Windows ties the matrix to the thread that asked for it, so everything below stays on one.
    def _untouched(self):
        """Whether the matrix is still the one we left there."""
        now=Matrix()
        return bool(self.mag.MagGetFullscreenColorEffect(now)) and all(abs(a-b)<.003 for a,b in zip(now,_matrix(1-self.matrix)))

    def _put(self,level,part=None):
        """`part` is what the matrix takes of `level`, all of it without the lamps."""
        lamps,part=part is not None,level if part is None else part
        if part or self.matrix:
            if not self._untouched() or (not self.matrix and self.foreign()):
                self.matrix=0.  # someone else's now: leave it alone
                self.level=level if lamps else 0.  # the lamps do most of it without the matrix
                self.problem="" if lamps else "filter"
                return lamps
            if not self.mag.MagSetFullscreenColorEffect(_matrix(1-part)):
                self.problem="failed"
                return False
            self.matrix=part
        self.level,self.problem=level,""
        return True

    def _point(self):
        want=self.draw and self.matrix>0
        if want!=self.drawn:
            self.pointer.draw(want)
            self.drawn=want

    def _glide(self):
        if not self.by_lamp:self.refused=False
        if self.level and self._other_way():
            self._put(0.)
            self.lamps.back()
        if not self.level:
            if not self.goal:return
            self.tried,self.began,self.shown=self.by_lamp,self._screens(),{}
            self.refused=self.tried and not self.lamps.start()
        if self.lamps.on:return self._turn()
        if self.level==self.goal:return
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

    def _screens(self):
        return self.each and set(self.each)

    def _other_way(self):
        """The user chose the other way of dimming, or a screen came or went: begin anew."""
        return self.by_lamp!=self.tried or self.lamps.on and self.began!=self._screens()

    def _turn(self):
        """Every lamp to its own goal. They move in steps, so a straight line does for each second."""
        ways={}  # screen: (from, to, since, over)
        aim=lambda screen:self.goal if self.each is None else self.each.get(screen,0.)
        if self.level and all(self.shown.get(m[0],0.)==aim(m[0]) for m in self.lamps.now.values()):return
        self.lamps.ask(self.shown)
        while not self.stopped and not self._other_way():
            now,done=time.monotonic(),set()
            for screen in [m[0] for m in self.lamps.now.values()]:
                goal=aim(screen)
                at=self.shown.get(screen,0.)
                if screen not in ways or ways[screen][1]!=goal:
                    ways[screen]=at,goal,now,SUDDEN_S if abs(goal-at)>SUDDEN else OVER_S
                start,goal,since,over=ways[screen]
                part=min(1.,(now-since)/over) if goal!=at else 1.
                self.shown[screen]=start+(goal-start)*part if part<1 else goal
                if part==1:done.add(screen)
            if not self._put(max(self.shown.values(),default=0.),self.lamps.show(self.shown,done)):return
            self._point()
            if len(done)==len(self.shown):break
            time.sleep(2*STEP_S)
        else:self.wake.set()
        if not self.level:self.lamps.back()

    def _loop(self):
        ready=False
        try:
            self.pointer.draw(False)  # left behind when the last run was killed
            self.lamps.back()
            while not self.stopped:
                self.wake.wait(5 if self.level or self.goal else OWED_S if self.lamps.owed else None)
                self.wake.clear()
                if self.lamps.owed and not self.level and not self.goal:self.lamps.back()  # it was asleep or unplugged
                if not ready:
                    if not self.goal:continue  # never asked for: nothing is loaded
                    self.mag=self.mag or c.WinDLL("Magnification.dll")
                    if not self.mag.MagInitialize():
                        self.problem="failed"
                        continue
                    ready=True
                if time.monotonic()-self.heard>SILENT_S:self.goal,self.each=0.,self.each and dict.fromkeys(self.each,0.)
                self._glide()
                self._point()
                if self.problem and not self.goal:self.problem=""
        except (OSError,AttributeError):
            self.problem="failed"
        finally:
            self.lamps.close()
            if self.drawn:self.pointer.draw(False)
            if ready:
                if self.matrix and self._untouched():self.mag.MagSetFullscreenColorEffect(_matrix(1.))
                self.mag.MagUninitialize()
                self.level=self.matrix=0.
