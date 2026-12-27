"""Turns the lamp behind the picture down, like the buttons of the monitor do: white stays white, only with less light.

A darkened picture turns a white page grey, and on some monitors grey looks grainy or gets bright edges around text; the
lamp has no such trouble, darkens the pointer too and costs a game no time. But a monitor keeps what it was told when this
process ends. So the user's own setting is written down before the first change, and put back on leaving, after
a silence, and, should all that fail, at the next start.
"""
import ctypes as c
from ctypes import wintypes as w
import json
import time

from . import DATA
from .display import _Physical, bus, held, user

LAMP=0x10  # the VCP code for brightness
GAMMA=2.2
FLOOR=.2  # the light left at setting 0, as a share of the most: monitors do not go out. A usual value, not measured
GAP_S=.25  # between two changes; one takes about .06 s
STEP,WIDE=5,10  # of 100
# Some monitors may keep every change in a memory that wears out (said of old ones, nobody publishes a number). So each monitor
# has this many changes in reserve and gets this many more an hour, 72 a day, also across restarts: never more than 192 in one
# day, 26,000 a year. Wider steps when it runs low, then no new goals for a while.
RESERVE,PER_HOUR,LOW,EMPTY=120,3,40,15
RESTED=25  # as many again, and it goes on


def light(setting):
    return FLOOR+(1-FLOOR)*setting


def split(base,amount):
    """How to take `amount` (of the picture's values, as the matrix counts) from a monitor set to `base` (0-1).
    Returns the new setting and what is left for the matrix to take."""
    goal=light(base)*(1-amount)**GAMMA
    setting=min(base,max(0.,(goal-FLOOR)/(1-FLOOR)))
    return setting,max(0.,1-(goal/light(setting))**(1/GAMMA))


def _of(amount,screen):
    """`amount`: one for all, or {screen: amount}."""
    return amount.get(screen,0.) if isinstance(amount,dict) else amount


class Cable:
    """The monitors that are plugged in, each by a name that stays the same. Call with `bus` held."""
    def __init__(self):
        self.dx=c.WinDLL("dxva2")
        self.open={}

    def look(self):
        """{name: (screen, handle or None)}; None for one that shares its cable or cannot be asked."""
        self.close()
        screens=[]
        proc=c.WINFUNCTYPE(w.BOOL,w.HANDLE,w.HDC,c.c_void_p,w.LPARAM)
        user.EnumDisplayMonitors(None,None,proc(lambda m,*_:(screens.append(m),1)[1]),0)
        for screen in screens:
            count=w.DWORD()
            ok=self.dx.GetNumberOfPhysicalMonitorsFromHMONITOR(w.HANDLE(screen),c.byref(count)) and count.value
            items=(_Physical*max(1,count.value))()
            ok=ok and self.dx.GetPhysicalMonitorsFromHMONITOR(w.HANDLE(screen),count.value,items)
            if ok and count.value>1:self.dx.DestroyPhysicalMonitors(count.value,items)
            self.open[self._name(screen)]=(screen,items[0].handle if ok and count.value==1 else None)
        return dict(self.open)

    @staticmethod
    def _name(screen):
        class Info(c.Structure):
            _fields_=[("size",w.DWORD),("all",w.RECT),("work",w.RECT),("flags",w.DWORD),("device",w.WCHAR*32)]
        class Device(c.Structure):
            _fields_=[("size",w.DWORD),("name",w.WCHAR*32),("text",w.WCHAR*128),("state",w.DWORD),("id",w.WCHAR*128),("key",w.WCHAR*128)]
        info,device=Info(),Device()
        info.size,device.size=c.sizeof(info),c.sizeof(device)
        user.GetMonitorInfoW(w.HANDLE(screen),c.byref(info))
        i=0
        while user.EnumDisplayDevicesW(info.device,i,c.byref(device),1):  # monitors that were plugged in here before come too
            if device.state&1 and device.id:return device.id
            i+=1
        return info.device

    def get(self,handle):
        """(setting, highest), or None. A constant 0 is what screens that do not really answer report."""
        for _ in range(3):
            now,most=w.DWORD(),w.DWORD()
            if self.dx.GetVCPFeatureAndVCPFeatureReply(w.HANDLE(handle),LAMP,None,c.byref(now),c.byref(most)):
                return (now.value,most.value) if 0<=now.value<=most.value and most.value else None
            time.sleep(.05)
        return None

    def put(self,handle,value):
        return bool(self.dx.SetVCPFeature(w.HANDLE(handle),LAMP,int(value)))

    def close(self):
        for _,handle in self.open.values():
            if handle is not None:self.dx.DestroyPhysicalMonitor(w.HANDLE(handle))
        self.open={}


class Lamps:
    """Used by the thread of the dimmer only. `on` while the lamps are the way chosen."""
    def __init__(self,cable=None,path=None,clock=time.monotonic,sleep=time.sleep,wall=time.time):
        self.cable,self.path,self.clock,self.sleep,self.wall=cable,path or DATA/"backlight.json",clock,sleep,wall
        self.on=False
        self.now={}  # name: [screen, handle, own setting, highest, setting now]
        self.bad=set()  # said yes and did nothing
        self.owed=self._read()  # name: own setting, for monitors not put back yet
        self.wrote=-1e9
        self.heard=set()  # listened already, no need to try again
        self.spent=self._read_spent()  # name: [changes in reserve, when that was]
        self.frozen=set()  # screens to be left alone for a while

    def _read(self):
        try:
            data=json.loads(self.path.read_text(encoding="utf-8"))
            return {k:v for k,v in data.items() if isinstance(v,int) and 0<=v<=65535}
        except (OSError,ValueError,AttributeError):
            return {}

    def _read_spent(self):
        try:
            data=json.loads(self.path.with_name("backlight-changes.json").read_text(encoding="utf-8"))
            return {k:[float(n),float(at)] for k,(n,at) in data.items() if 0<=n<=RESERVE}
        except (OSError,ValueError,AttributeError,TypeError):
            return {}

    def _note(self):
        if self.owed:
            self.path.parent.mkdir(parents=True,exist_ok=True)
            temp=self.path.with_suffix(".tmp")
            temp.write_text(json.dumps(self.owed),encoding="utf-8")
            temp.replace(self.path)
        else:self.path.unlink(missing_ok=True)

    def count(self,name,screen,spent=0):
        """Returns the changes this monitor has left."""
        t=self.wall()
        left,at=self.spent.get(name,(RESERVE,t))
        left=max(0.,min(RESERVE,left+max(0.,t-at)*PER_HOUR/3600)-spent)
        self.spent[name]=[left,t]
        (self.frozen.add if left<(RESTED if screen in self.frozen else EMPTY) else self.frozen.discard)(screen)
        if spent:
            try:self.path.with_name("backlight-changes.json").write_text(json.dumps(self.spent),encoding="utf-8")
            except OSError:pass
        return left

    def _put(self,name,m,value):
        self.count(name,m[0],1)
        if self.cable.put(m[1],value):m[4]=value
        self.wrote=self.clock()

    def start(self):
        """Before the first change: whether every monitor can do it. One that cannot would stay bright beside the others."""
        self.back()  # what an earlier run still owes
        self.on=False
        try:
            with bus:
                self.cable=self.cable or Cable()
                seen=self.cable.look()
                if not seen or self.bad&seen.keys() or any(h is None for _,h in seen.values()):return False
                now={}
                for name,(screen,handle) in seen.items():
                    got=self.cable.get(handle)
                    if not got or not got[0]:return False
                    now[name]=[screen,handle,got[0],got[1],got[0]]
                self.owed|={name:m[2] for name,m in now.items()}
                self._note()
                new={name:m for name,m in now.items() if name not in self.heard}
                for name,m in new.items():  # does it really listen?
                    self._put(name,m,m[2]-1)
                if new:self.sleep(.15)
                for name,m in new.items():
                    got=self.cable.get(m[1])
                    if not got or got[0]!=m[2]-1:self.bad.add(name)
                    else:self.heard.add(name)
                self.now=now
                for m in now.values():held[m[0]]=m[2]/m[3]
        except OSError:
            self.bad.add("")
        if self.bad&(self.now.keys()|{""}):
            self.back()
            return False
        self.on=True
        return True

    def ask(self,amount):
        """After a pause: the user may have used the buttons meanwhile. What they chose is what `amount` was taken from."""
        if self.clock()-self.wrote<3:return
        with bus:
            for name,m in self.now.items():
                got=self.cable.get(m[1])
                if not got or abs(got[0]-m[4])<=1:continue
                own=(light(got[0]/m[3])/(1-_of(amount,m[0]))**GAMMA-FLOOR)/(1-FLOOR)
                m[2],m[4]=max(got[0],min(m[3],round(own*m[3]))),got[0]
                self.owed[name],held[m[0]]=m[2],m[2]/m[3]
            self._note()

    def show(self,amount,last=False):
        """Returns what the matrix still has to take: it covers all screens, so only what every one of them wants. `last`: no
        more to come, so be exact; True or the screens this is true of."""
        rest=1.
        early=self.clock()-self.wrote<GAP_S
        for name,m in self.now.items():
            reserve=self.count(name,m[0])
            step=STEP if reserve>LOW else WIDE
            setting,left=split(m[2]/m[3],_of(amount,m[0]))
            rest=min(rest,left)
            value=round(setting*m[3])
            done=last if isinstance(last,bool) else m[0] in last
            if value<m[4] and reserve<1:continue  # brighter is always possible
            if done and value!=m[2] and abs(value-m[4])<=1:continue  # nobody sees it
            if value!=m[4] and (done or not early and abs(value-m[4])>=step*m[3]/100):
                with bus:self._put(name,m,value)
        return rest if self.now else 0.

    def back(self):
        """Every monitor to its own setting. One that is asleep or unplugged stays owed."""
        if self.owed:
            try:
                with bus:
                    self.cable=self.cable or Cable()
                    seen=self.cable.look()
                    for name,own in list(self.owed.items()):
                        screen,handle=seen.get(name,(None,None))
                        if handle is None:continue
                        for n in range(4):
                            got=self.cable.get(handle)  # it may be there already
                            if n<3 and not(got and got[0]==own):
                                self.count(name,screen,1)
                                self.cable.put(handle,own)
                                self.sleep(.08)
                                got=self.cable.get(handle)
                            if got and got[0]==own:
                                del self.owed[name]
                                held.pop(screen,None)
                                break
                    self._note()
            except OSError:pass
        for m in self.now.values():held.pop(m[0],None)
        self.now,self.on={},False

    def close(self):
        self.back()
        if self.cable:
            with bus:self.cable.close()
