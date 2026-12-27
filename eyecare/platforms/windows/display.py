"""How bright the monitor itself is set. Read rarely, in the background; lamps.py is what changes it."""
import ctypes as c
from ctypes import wintypes as w
import subprocess
import threading
import time

user=c.WinDLL("user32")
user.MonitorFromWindow.argtypes,user.MonitorFromWindow.restype=[w.HWND,w.DWORD],w.HANDLE
user.GetForegroundWindow.restype=w.HWND
bus=threading.Lock()  # one question at a time on the cable
held={}  # screen: the user's own setting (0-1) while lamps.py has turned the monitor down


class _Physical(c.Structure):
    _fields_=[("handle",w.HANDLE),("name",w.WCHAR*128)]


def _external(monitor):
    """Ask a desktop monitor over its cable (DDC/CI). Returns 0-1 or None."""
    dx=c.WinDLL("dxva2")
    count=w.DWORD()
    if not dx.GetNumberOfPhysicalMonitorsFromHMONITOR(w.HANDLE(monitor),c.byref(count)) or not count.value:
        return None
    items=(_Physical*count.value)()
    if not dx.GetPhysicalMonitorsFromHMONITOR(w.HANDLE(monitor),count.value,items):return None
    try:
        for item in items:
            low,now,high=w.DWORD(),w.DWORD(),w.DWORD()
            # A constant 0 is what screens that do not really answer report, so it counts as unknown.
            if (dx.GetMonitorBrightness(w.HANDLE(item.handle),c.byref(low),c.byref(now),c.byref(high))
                    and low.value<now.value<=high.value):
                return (now.value-low.value)/(high.value-low.value)
    finally:
        dx.DestroyPhysicalMonitors(count.value,items)
    return None


def _laptop():
    """Built-in panels answer through WMI instead."""
    try:
        out=subprocess.run(["powershell","-NoProfile","-NonInteractive","-Command",
                            "(Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightness"
                            " -ErrorAction Stop | Select-Object -First 1).CurrentBrightness"],
                           capture_output=True,text=True,timeout=15,creationflags=subprocess.CREATE_NO_WINDOW)
        return min(100,int(out.stdout.strip()))/100
    except (OSError,ValueError,subprocess.SubprocessError):
        return None


_no_panel=False


def read_level(monitor):
    global _no_panel
    level=_external(monitor)
    if level is None and not _no_panel:
        level=_laptop()
        _no_panel=level is None  # a desktop has no built-in panel; do not ask again
    return level


class Backlight:
    """`level` is the setting (0-1) of the monitor under the foreground window, None if unknown."""
    REFRESH=180  # seconds between questions; monitors answer slowly

    def __init__(self,read=None):
        self.read=read or read_level
        self.known={}
        self.monitor=None
        self.others=()
        self.stopped=threading.Event()
        self.wake=threading.Event()
        self.thread=threading.Thread(target=self._loop,name="backlight",daemon=True)
        self.thread.start()

    @property
    def level(self):
        return self.known.get(self.monitor,(0,None))[1]

    def of(self,screen):
        return self.known.get(screen,(0,None))[1]

    def look(self,window_id,others=()):
        """Cheap; called every second with the foreground window and the screens that matter besides its own."""
        self.monitor=user.MonitorFromWindow(w.HWND(window_id or 0),2)
        self.others=others
        if self.monitor not in self.known or any(m not in self.known for m in others):self.wake.set()

    def _loop(self):
        while not self.stopped.is_set():
            for monitor in {self.monitor,*self.others}:self._ask(monitor)
            self.wake.wait(5)
            self.wake.clear()

    def _ask(self,monitor):
        if monitor and time.monotonic()-self.known.get(monitor,(-1e9,))[0]>=self.REFRESH:
            try:
                with bus:level=held[monitor] if monitor in held else self.read(monitor)
            except OSError:level=None
            self.known[monitor]=(time.monotonic(),level)

    def close(self):
        self.stopped.set()
        self.wake.set()
