"""How much darker the whole screen should be right now. Decides only; the platform does the dimming."""
from eyecare.core.vision import unit

DIM_MAX=50  # percent; the most the user may choose, 30 until then
# One curve for everything, like the slow start of a network connection: the speed begins low, but high enough to see that
# something is happening, doubles again and again, and stays the same from MOST_SPEED on, which it reaches after about 5 s.
# By then 8 % are gone; 0 to 40 % takes about 18 s.
FIRST_SPEED=.006  # share of light per second
MOST_SPEED=.03
LAST_SPEED=.001  # the slowest it gets when it lands
DARKER_S,LIGHTER_S=2.,1.6  # until the speed has doubled
SUDDEN_S=1.25  # the same after a lamp was switched, or back from an app that is left alone
EASE_S=1.  # the last bit of the way slows down over about this long
SETTLE_S=3  # the first pictures of another app may still show the one before
BLIND_S=20  # without a picture for this long the last one says nothing any more
AVERAGE,RESTLESS=.12,.015  # weight of a new second in the average brightness of an app: about 8 s, or a minute in a film
JUMP,JUMPS=.12,1  # a change of the picture this large, and more than this many within about a minute, make it a film
PAGE,MONITOR=.5,.55  # what an unknown picture and an unknown monitor count as: little rather than too much
NEAR,NEAR_LAMP=.02,.05  # a goal this close to the last one is not worth a change; the lamp of a monitor is changed less often
PREVIEW_S=4
STAYS,STAYS_S=.01,12  # but a difference of this much that stays this long is
# A level that was decided for a screen stays until there is a reason to decide again: a glance elsewhere or a click on
# another window is none. A reason is: its picture as a whole changed by this much, the light of the room did, evening came, or
# the same window has been in use for so long that small things (tiredness, the room) may count.
CHANGED,FOLLOW_S=.08,20
LAMP,LAMP_IDLE,LAMP_S=.25,.35,75  # a screen that nobody uses waits for more than one reading of the room
STEADY_S=120
FOCUS=1.5  # the window in use counts for this much more than its area says


def whole(f):
    """The mean brightness of the screen, the same whichever window on it is in use."""
    if f.whole>=0:return f.whole
    own=(f.p10+f.median+f.p90)/3
    return own if f.rest<0 else f.share*own+(1-f.share)*f.rest


def parts_of(f,share=1.):
    """What the screen of this picture shows as [(share, brightness)], [] without one: the window in use and, if it leaves room,
    the rest of the screen."""
    if not f:return []
    own=(f.p10+f.median+f.p90)/3
    if f.rest<0 or not 0<f.share<1:return [(share,own)]
    part=FOCUS*f.share/(FOCUS*f.share+1-f.share)
    return [(share*part,own),(share*(1-part),f.rest)]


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


class Glide:
    """The curve. A goal that moves on in the same direction keeps the speed, one the other way starts from the slowest
    again: so nothing ever jumps, and changes back and forth every few seconds move it only a little."""
    def __init__(self):
        self.at=self.speed=0.
        self.sudden=False

    def step(self,goal,seconds=1.,parts=20):
        dt=seconds/parts
        for _ in range(parts):
            gap=goal-self.at
            if abs(gap)<.0003:
                self.at,self.speed,self.sudden=goal,0.,False
                break
            if gap*self.speed<=0:speed=FIRST_SPEED
            else:speed=min(MOST_SPEED,abs(self.speed)*2**(dt/(SUDDEN_S if self.sudden else DARKER_S if gap>0 else LIGHTER_S)))
            speed=min(speed,max(LAST_SPEED,abs(gap)/EASE_S))
            self.speed=speed if gap>0 else -speed
            self.at+=max(-abs(gap),min(abs(gap),self.speed*dt))
        return self.at


class Dimming:
    """Follows what is wanted slowly enough not to be seen. `shown` is the share of light taken away (0-0.5)."""
    def __init__(self):
        self.glide=Glide()
        self.target=self.shown=0.
        self.parts=[]  # what the screen shows: [(share, average brightness)], [] when unknown
        self.app=None
        self.settle=0
        self.last,self.jumps=None,0.  # the picture a second ago, and how often it changed a lot lately
        self.blind=0
        self.room=None
        self.state="off"  # off, paused, app, full, idle, soon, on
        self.why=[]
        self.unknown=[]  # what had to be guessed: page, monitor
        self.preview=0
        self.need=None  # 0-1, what the target was decided from
        self.whole=None  # the picture it was decided for
        self.whose=self.day=None  # the program in use then, and whether it was evening
        self.room_then,self.moved=None,0  # the light of the room then, and for how many seconds it has been another one
        self.open=0  # seconds a change is still followed
        self.app_now=None
        self.steady=self.gone=0  # seconds the same window has been in use here; seconds without a picture
        self.cause=""  # why the level was decided anew, "" while it is kept
        self.apart=0  # seconds the target has been a little off
        self.lamp=self.frozen=False  # the lamps of the monitors do it; they should be left alone for a while

    @property
    def page(self):
        return sum(s*v for s,v in self.parts) if self.parts else None

    def _look(self,parts,app):
        """The average brightness of the app in front. A new page is followed soon, a picture that keeps changing, such as
        a film, only by the average of a whole minute. Another app starts anew."""
        if app and app!=self.app:
            self.app,self.settle,self.jumps=app,SETTLE_S,0.
        if not parts:
            self.blind+=1
            if self.blind>=BLIND_S:self.parts=[]
            return
        self.blind=0
        if len(parts)!=len(self.parts) or self.settle==SETTLE_S:self.parts=parts
        else:
            k=.7 if self.settle else RESTLESS if self.jumps>JUMPS else AVERAGE
            self.parts=[(s0+k*(s-s0),v0+k*(v-v0)) for (s0,v0),(s,v) in zip(self.parts,parts)]
        page=sum(s*v for s,v in parts)
        self.jumps=self.jumps*(1-1/60)+(self.last is not None and not self.settle and abs(page-self.last)>JUMP)
        self.last=page
        self.settle=max(0,self.settle-1)

    def _reason(self,whole,app,used,room,day):
        """Why the level has to be decided anew, "" to keep it."""
        self.steady=self.steady+1 if used and app==self.app_now else 0
        self.app_now=app
        self.gone=0 if whole is not None else self.gone+1
        far=0 if room is None or self.room_then is None else abs(room-self.room_then)
        self.moved=self.moved+1 if far>LAMP_IDLE else 0
        why=("first" if self.need is None else "picture" if whole is not None and (self.whole is None or abs(whole-self.whole)>=CHANGED)
             else "evening" if used and day!=self.day
             else "room" if used and far>LAMP or self.moved>=LAMP_S else "")
        if why:self.open,self.cause=FOLLOW_S,why
        elif used and self.gone>=BLIND_S and app!=self.whose:
            self.parts=[]
            return "nothing to see"
        elif self.open and (whole is not None or self.cause in ("room","first")):self.open-=1  # never on without a look at it
        else:return "" if self.open else "long in use" if self.steady>=STEADY_S and whole is not None else ""
        return self.cause

    def tick(self,c,*,hold="",page=None,app=None,small=False,whole=None,used=True,keep=False,**seen):
        """Once a second. `page` is the brightness shown, or the parts of it: a bright half asks for its share of dimming whatever
        is beside it, though the average of both may ask for none. `app` is what `page` was read from; a `small` window, such as our own widget, says little about
        the light of the screen, and what was there before it still counts. `keep`: a level that
        was decided stays without a reason to change it, and `whole` is the brightness of all of the screen, None without a
        reading that is surely from it; `used`: it is the screen in use. `hold` names what forbids dimming at the
        moment; afterwards the light goes down again from full."""
        glide,most=self.glide,min(DIM_MAX,c["dim_max"])/100
        room=seen.get("room")
        if room is not None and self.room is not None and abs(room-self.room)>.25:glide.sudden=True
        self.room=room
        day=seen["night"],seen["dark"]
        why=self._reason(whole,app,used,room,day) if keep and hold!="off" else "always"
        kept=not why
        if not small and not kept:
            parts=page if isinstance(page,list) else [] if page is None else [(1.,page)]
            self._look(parts,app)
            if parts and self.open and abs(sum(s*v for s,v in parts)-self.page)>.03:self.open=max(self.open,2)  # not there yet
        if not kept:
            self.cause,self.whose,self.day,self.room_then,self.moved=why,app,day,room,0
            if whole is not None:self.whole=whole
        self.unknown=[k for k,v in (("page",self.page),("monitor",seen.get("monitor"))) if v is None]
        need,causes=0.,{}
        for share,value in self.parts or [(1.,None)]:
            more,why=wanted(page=value,**seen)
            need+=share*more
            causes={k:max(v,causes.get(k,0)) for k,v in why.items()}
        if hold=="off":need,causes=0.,{}
        if kept:need,causes=self.need,dict.fromkeys(self.why,1)
        far=abs(need*most-self.target)
        # From nothing the first step is a small one: otherwise the same page would be dimmed or not by what was seen before it.
        near=NEAR_LAMP if self.lamp and self.target else NEAR
        self.apart=self.apart+1 if far>STAYS else 0
        if hold=="off" or (need<=0 or not self.frozen) and (far>near or self.apart>=STAYS_S or far and (need<=0 or need>=1)):
            self.target,self.apart=need*most,0
        self.target=self.need*most if kept else min(self.target,most)
        if not kept:self.need=None if hold=="off" else self.target/most
        self.why=[k for k,v in causes.items() if v>0]
        glide.at=min(glide.at,most)  # the user turned it down
        if hold:
            glide.at=glide.speed=0.
            glide.sudden=hold!="off"
            if self.frozen:self.need=self.target=0.  # the way back down would be one more
        else:glide.step(self.target)
        self.shown=most if self.preview else glide.at
        self.preview=max(0,self.preview-1)
        self.state=hold or ("on" if self.shown>=.005 else "soon" if self.target>=.005 else "idle")
        return self.shown
