"""How much darker the whole screen should be right now. Decides only; the platform does the dimming."""
from eyecare.core.vision import unit

DIM_MAX=50  # percent; the most the user may choose, 30 until then
DARKER,LIGHTER,RETURN=.004,.01,.03  # change per second: unnoticed, a little quicker, back from an app that is left alone
LAMP=.02  # and when a lamp has just gone out
PREVIEW_S=4


def wanted(*,night,dark,load,page=None,monitor=None,room=None,eyes=None):
    """0-1. `load` is relative to the target, `page` the mean brightness of the undimmed picture, `monitor` its
    own setting. A camera can add how light the room is (`room`, 0-1) and how strained the eyes look (`eyes`, 0-1):
    without a lamp on everything is wanted, whatever the hour and the page; in a lit room the clock counts for little.
    Also returns what speaks for it: room, night, tired."""
    evening=1. if night else .5 if dark else 0.
    gloom=0.
    if room is not None:
        gloom=1-unit((room-.2)/.6)  # below .2 the camera calls the room dark
        evening*=.3
    tired=unit((load-.6)/.6)
    if eyes is not None:tired=.6*tired+.4*unit((eyes-.4)/.5)
    need=unit(.7*evening+.6*tired)
    need*=.35+.65*unit(page/.6) if page is not None else .8  # a dark page has little to take away
    need=1-(1-need)*(1-gloom)
    if monitor is not None:need*=.4+.6*unit((monitor-.1)/.5)  # as has a monitor that is already turned down
    return need,dict(room=gloom if gloom>=.5 else 0,night=evening if gloom<.5 else 0,tired=tired)


class Dimming:
    """Follows what is wanted slowly enough not to be seen. `shown` is the share of light taken away (0-0.5)."""
    def __init__(self):
        self.level=self.target=self.shown=0.
        self.page=None
        self.state="off"  # off, paused, app, full, idle, on
        self.why=[]
        self.preview=0
        self.room=None
        self.hurry=0  # seconds left of catching up with a lamp that was switched on or off

    def tick(self,c,*,hold="",page=None,**seen):
        """Once a second. `hold` names what forbids dimming at the moment; the level waits for it to pass."""
        most=min(DIM_MAX,c["dim_max"])/100
        room=seen.get("room")
        self.hurry=30 if room is not None and self.room is not None and abs(room-self.room)>.3 else max(0,self.hurry-1)
        self.room=room
        if page is not None:
            self.page=page if self.page is None else self.page+.08*(page-self.page)
        if hold!="off":
            need,causes=wanted(page=self.page,**seen)
            if need<=0 or need>=1 or abs(need*most-self.target)>.02:self.target=need*most
            self.why=[k for k,v in causes.items() if v>0]
            self.target=min(self.target,most)
        else:
            self.level=self.target=0.
            self.why=[]
        if not hold:
            self.level=min(self.target,self.level+(LAMP if self.hurry else DARKER)) if self.level<self.target else max(self.target,self.level-(RETURN if self.hurry else LIGHTER))
        if self.preview:
            self.preview-=1
            self.shown=most
        else:
            self.shown=0. if hold else min(self.level,self.shown+RETURN)
        self.state=hold or ("on" if self.shown>=.005 else "idle")
        return self.shown
