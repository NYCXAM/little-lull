"""Darkens the whole picture with the colour matrix that Windows keeps for its magnifier.

Nothing is drawn on top, so clicks, full screen and the start menu are unaffected, and Windows takes the matrix
back by itself when this process ends, however it ends. The matrix covers every monitor at once.
"""
import ctypes as c
import threading
import time
import winreg

DARKEST=.7
STEP_S=.04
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


class Dimmer:
    """`set` is cheap. `problem` is "", "filter" (something else colours the screen) or "failed"."""
    def __init__(self,mag=None,foreign=_filter_on):
        self.mag,self.foreign=mag,foreign
        self.problem=""
        self.level=0.  # what the screen shows
        self.goal=0.
        self.heard=time.monotonic()
        self.stopped=False
        self.wake=threading.Event()
        self.thread=threading.Thread(target=self._loop,name="dimmer",daemon=True)
        self.thread.start()

    def set(self,amount):
        self.heard=time.monotonic()
        amount=max(0.,min(1-DARKEST,float(amount)))
        if amount!=self.goal or self.problem:
            self.goal=amount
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

    def _loop(self):
        ready=False
        try:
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
                pace=max(.004,abs(self.goal-self.level)/20)  # a big change takes under a second
                while not self.stopped and self.level!=self.goal:
                    gap=self.goal-self.level
                    if not self._put(self.goal if abs(gap)<=pace else self.level+(pace if gap>0 else -pace)):break
                    if self.level!=self.goal:time.sleep(STEP_S)
                if self.problem and not self.goal:self.problem=""
        except (OSError,AttributeError):
            self.problem="failed"
        finally:
            if ready:
                if self.level and self._untouched():self.mag.MagSetFullscreenColorEffect(_matrix(1.))
                self.mag.MagUninitialize()
                self.level=0.
