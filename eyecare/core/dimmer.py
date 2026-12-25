"""How much darker the whole screen should be right now. Decides only; the platform does the dimming."""
from eyecare.core.vision import unit

DIM_MAX=50  # percent; the most the user may choose, 30 until then
DARKER,LIGHTER=.004,.006  # change per second while the same app stays in front: unnoticed
QUICK=.025  # after a change to another app, for QUICK_S
LAMP,RETURN=.02,.03  # when a lamp has just gone out; back from an app that is left alone
SOAK_S,DRY_S=120,300  # a bright screen counts after this long, and is forgotten after this long without one
STAY_S,ARRIVE_S,QUICK_S=20,3,12  # a change of apps counts when the last one was in front for so long and the new one stays
BLIND_S=20  # without a picture for this long the last one says nothing any more
AVERAGE=.015  # weight of a new second in the average brightness: about a minute
PAGE,MONITOR=.5,.55  # what an unknown picture and an unknown monitor count as: little rather than too much
PREVIEW_S=4


def wanted(*,night,dark,load,page=None,monitor=None,room=None,eyes=None):
    """0-1. `page` is the mean brightness of the undimmed picture, `monitor` its own setting, both 0-1. With a camera
    (`room`: 0 dark to 1 as light as usual) it is how far the screen outshines the room, at any hour. Without one the
    clock stands for the room: nothing by day, and in the evening a bright picture on a bright monitor. `load`, relative
    to the target, and `eyes` (0-1, how strained they look) add a little to that and are never a reason by themselves.
    Also returns what speaks for it: room, night, tired."""
    evening=1. if night else .7 if dark else 0.
    page=PAGE if page is None else page
    if room is None:
        need=evening*unit((page-.3)/.45)*unit(((MONITOR if monitor is None else monitor)-.3)/.45)
    else:
        need=unit((page*(MONITOR if monitor is None else monitor)-(.12+.75*room-.08*evening))/.5)
    tired=unit((load-.6)/.6)
    if eyes is not None:tired=.6*tired+.4*unit((eyes-.4)/.5)
    causes=dict(room=need if room is not None else 0,night=need if room is None else 0,tired=tired if need else 0)
    return min(1.,need*(1+.25*tired)),causes


class Dimming:
    """Follows what is wanted slowly enough not to be seen. `shown` is the share of light taken away (0-0.5)."""
    def __init__(self):
        self.level=self.target=self.shown=0.
        self.page=None  # average brightness of what was in front lately
        self.state="off"  # off, paused, app, full, idle, soon, on
        self.why=[]
        self.unknown=[]  # what had to be guessed: page, monitor
        self.preview=0
        self.room=None
        self.lamp=0  # seconds left of catching up with a lamp that was switched on or off
        self.quick=0  # and with another app
        self.soak=0.  # 0-1, how long the screen has been too bright; dimming begins at 1 and goes on until 0
        self.ready=False
        self.app,self.stay,self.left=None,0,0  # what is in front, for how long, and how long what was there before had been
        self.fresh=False  # another app has come and may start an average of its own
        self.back=None  # the app before that and its average, for coming straight back
        self.blind=0

    def _look(self,page,app):
        """Average the brightness. A film that keeps changing or apps in quick turns are one average; settling in
        another app starts a new one."""
        if app and app!=self.app:
            if self.stay>=ARRIVE_S:self.left=self.stay  # something that only flashed up does not count
            home=self.back and self.back[0]==app and self.stay<STAY_S
            self.fresh=self.left>=STAY_S and not home
            self.quick=QUICK_S if home else 0
            if home:self.page=self.back[1]
            self.back=(self.app,self.page) if self.fresh and self.stay>=STAY_S else None
            self.app,self.stay=app,0
        self.stay+=1
        if page is None:
            self.blind+=1
            if self.blind>=BLIND_S:self.page=None
            return
        self.blind=0
        if self.page is None:self.page=page
        elif not self.fresh:self.page+=AVERAGE*(page-self.page)
        elif self.stay>=ARRIVE_S:  # before that it may only be passing through
            self.page,self.quick,self.fresh=page,QUICK_S,False

    def tick(self,c,*,hold="",page=None,app=None,**seen):
        """Once a second. `app` is what `page` was read from. `hold` names what forbids dimming at the moment; the
        level waits for it to pass."""
        most=min(DIM_MAX,c["dim_max"])/100
        room=seen.get("room")
        self.lamp=30 if room is not None and self.room is not None and abs(room-self.room)>.3 else max(0,self.lamp-1)
        self.quick=max(0,self.quick-1)
        self.room=room
        self._look(page,app)
        self.unknown=[k for k,v in (("page",self.page),("monitor",seen.get("monitor"))) if v is None]
        if hold!="off":
            need,causes=wanted(page=self.page,**seen)
            self.soak=min(1.,self.soak+1/SOAK_S) if need>=.1 else max(0.,self.soak-1/DRY_S)
            if self.lamp and need>=.1:self.soak=1.
            self.ready=self.soak>=.999 or self.ready and self.soak>0
            soon=need>=.1 and not self.ready
            if not self.ready:need=0.
            if need<=0 or need>=1 or abs(need*most-self.target)>.02:self.target=need*most
            self.why=[k for k,v in causes.items() if v>0] if self.ready else []
            self.target=min(self.target,most)
        else:
            self.level=self.target=self.soak=0.
            self.ready=soon=False
            self.why=[]
        if not hold:
            fast=RETURN if self.level>most else LAMP if self.lamp else QUICK if self.quick else 0
            self.level=min(self.target,self.level+(fast or DARKER)) if self.level<self.target else max(self.target,self.level-(fast or LIGHTER))
        if self.preview:
            self.preview-=1
            self.shown=most
        else:
            self.shown=0. if hold else min(self.level,self.shown+RETURN)
        self.state=hold or ("on" if self.shown>=.005 else "soon" if soon else "idle")
        return self.shown
