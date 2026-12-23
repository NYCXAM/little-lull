"""How much darker the whole screen should be right now. Decides only; the platform does the dimming."""
from eyecare.core.vision import unit

DIM_MAX=50  # percent; the most the user may choose, 30 until then
DARKER,LIGHTER,RETURN=.004,.01,.03  # change per second: unnoticed, a little quicker, back from an app that is left alone
PREVIEW_S=4


def wanted(*,night,dark,load,page=None,monitor=None,room=None,eyes=None):
    """0-1. `load` is relative to the target, `page` the mean brightness of the undimmed picture, `monitor` its
    own setting. A camera can add how light the room is (`room`, 0-1) and how strained the eyes look (`eyes`, 0-1):
    the room counts for more than the clock, the eyes for less than the load."""
    evening=1. if night else .5 if dark else 0.
    if room is not None:evening=.3*evening+.7*(1-unit(room))
    tired=unit((load-.6)/.6)
    if eyes is not None:tired=.6*tired+.4*unit((eyes-.4)/.5)
    need=unit(.7*evening+.6*tired)
    if page is not None:need*=.35+.65*unit(page/.6)  # a dark page has little to take away
    else:need*=.8
    if monitor is not None:need*=.4+.6*unit((monitor-.1)/.5)  # as has a monitor that is already turned down
    return need,evening,tired


class Dimming:
    """Follows what is wanted slowly enough not to be seen. `shown` is the share of light taken away (0-0.5)."""
    def __init__(self):
        self.level=self.target=self.shown=0.
        self.page=None
        self.state="off"  # off, paused, app, full, idle, on
        self.why=[]
        self.preview=0
        self.room=None
        self.hurry=0  # seconds left of catching up with a lamp that was switched on

    def tick(self,c,*,hold="",page=None,**seen):
        """Once a second. `hold` names what forbids dimming at the moment; the level waits for it to pass."""
        most=min(DIM_MAX,c["dim_max"])/100
        room=seen.get("room")
        self.hurry=20 if room is not None and self.room is not None and room-self.room>.3 else max(0,self.hurry-1)
        self.room=room
        if page is not None:
            self.page=page if self.page is None else self.page+.08*(page-self.page)
        if hold!="off":
            need,evening,tired=wanted(page=self.page,**seen)
            if need<=0 or abs(need*most-self.target)>.02:self.target=need*most
            self.why=[k for k,v in (("night",evening),("tired",tired)) if v>0]
            self.target=min(self.target,most)
        else:
            self.level=self.target=0.
            self.why=[]
        if not hold:
            self.level=min(self.target,self.level+DARKER) if self.level<self.target else max(self.target,self.level-(RETURN if self.hurry else LIGHTER))
        if self.preview:
            self.preview-=1
            self.shown=most
        else:
            self.shown=0. if hold else min(self.level,self.shown+RETURN)
        self.state=hold or ("on" if self.shown>=.005 else "idle")
        return self.shown
