"""Live decision state. Only preferences, aggregate outcomes and usage totals persist."""
from datetime import timedelta
import json
import math
from eyecare.core.config import ROOT, read
from eyecare.core.camera import AWAY_S
from eyecare.core.engine import Usage, Policy, validate, limits, load_seconds, strained_seconds, SHORTEST, LONGEST, suggested_seconds, apply_recovery
from eyecare.core.daylight import CITY_ZONE, options
from eyecare.core.habits import Habits
from eyecare.core.archive import Archive
from eyecare.core.focus import classify, LABEL
from eyecare.core.timing import TimingStats, TRIGGERS
from eyecare.core.game_session import GameSession, PostGameHistory
from eyecare.core.insights import dominant, dominant_dimension_label
from eyecare.core.timeline import Timeline, classify_coarse_task
from eyecare.core.checkin import Checkin
from eyecare.core.scenes import COARSE, Scenes
from eyecare.core.ml import BehaviorModels, extract_accept_features, extract_threshold_features

GAMES={"fight","fps","immersive"}
UNSAFE_PROMPT={"locked","sleep","muted","missing"}
LULL_S=10  # hands off for this long is a lull in a game
PASSED_S=(120,300,600,900)  # a card nobody touched comes back after this long, later each time until there is a break
CALM_S,REPEAT_S=10,300  # a reminder taken back returns after a calm moment, and once in five minutes at most
LABEL.update(immersive="沉浸保护",video="被动动态",other="其他应用", muted="应用例外", busy="全屏或演示", assistant="助手")
ELIGIBLE={"desktop","code","pdf","other"}
REMINDED=ELIGIBLE|GAMES|{"busy","video"}  # full screen, films and games too, unless the app is set to be left alone
NAMES=("固定","自适应")


def save(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    temp=path.with_suffix(".tmp")
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding="utf-8")
    temp.replace(path)


def defaults():
    c=read(ROOT/"settings.json")
    c.update(startup=False,focus_minutes=30,volume=65,sound_preset="bell",quiet_night=False,audio_guide=False,dim_rest=True,
             pre_due=True,auto_end_rest=True,return_prompt_s=300,hourly_adapt=False,ml_assist=False,pom_remind="smart",
             post_game=True,post_game_s=1200,post_game_settle_s=8,visual_percent=100,preferences_version=4,
             presence="tray",sound=True,rest_sound=True,all_apps=True,app_off={},auto_dim=False,dim_by="picture",dim_max=30,dim_games=False,strategy="adaptive",idle_pause_s=120,away_reset_s=300,min_break_s=15,
             capture_games=False,capture_scope="foreground",capture_authorized=False,capture_start=False,enabled=True,game_cue=True,sticky_s=90,max_defer_s=180,long_breaks=False,visual_trial=True,
             camera=False,camera_auto=True,camera_tips=True,near_cm=45,camera_scene=True,camera_apps=False,camera_cal={},camera_cals={},camera_edges=[],
             checkin=True,backlight="auto",game_kind=True,sky=True,pet=True,zone="",ui_sky=True,home_layout="even",app_kinds={},fps=60,widget_fullscreen="show",
             update_check=False,lang="",toured=False)  # "": the interface follows the system's language
    for a in c["activities"]:
        a["day"]=True
    return c


def category(exe,c):
    if not exe:
        return "unknown"
    ctx=classify(exe,c["apps"])
    kind=c.get("app_kinds",{}).get(exe)  # what the user says this app is wins over any guess
    if kind=="游戏":
        return ctx if ctx in GAMES else "immersive"
    if kind or "watch" in c["app_off"].get(exe,()) and ctx not in GAMES:
        return ctx if kind and ctx in ELIGIBLE else "other"
    if ctx=="unknown":
        return "other" if c["all_apps"] else "unknown"
    if ctx=="desktop" and not c["all_apps"]:
        return "muted"
    return ctx


def upgrade(saved):
    c=defaults()
    catalog=c["activities"]
    # Legacy files stored the first three activities in catalog order.
    for item,old in zip(catalog,saved.get("activities",[])):
        item.update(old)
    c.update(dict(lang="zh",toured=True)|saved,activities=catalog)  # files from before English and the tour
    # Two lists became one, with switches for each app. An app on the first got no reminders and no analysis.
    for exe in map(str.casefold,c.pop("exclude",[])):
        c["app_off"].setdefault(exe,["remind","watch"])
    for exe in map(str.casefold,c.pop("capture_exclude",[])):
        c["app_off"].setdefault(exe,["watch"])
    if saved.get("preferences_version",1)<2:
        if c["strategy"]=="rotate":c["strategy"]="adaptive"
        c.update(visual_percent=100,preferences_version=2,capture_authorized=False,capture_start=False)
    if saved.get("preferences_version",1)<3:
        if saved.get("max_break_s")==90:
            c["max_break_s"]=120
        c["preferences_version"]=3
    if saved.get("preferences_version",1)<4:
        if saved.get("snooze_s")==600:
            c["snooze_s"]=300
        c["preferences_version"]=4
    if saved.get("capture_scope")!="foreground":
        c.update(capture_games=False,capture_scope="foreground",capture_authorized=False,capture_start=False)
    if not c["capture_authorized"]:c["capture_start"]=False
    if c["ceiling"]=="passive":c["ceiling"]="card"
    # A one-title opt-in does not authorize overlays on other games.
    c.pop("sf6_cue",None)
    c.pop("home_time",None)
    if city:=c.pop("city",""):c["zone"]=CITY_ZONE.get(city,"")  # the sun goes by time zone now
    c["min_break_s"]=min(c["min_break_s"],c["max_break_s"])
    return c


class Live:
    def __init__(self,c,now,history=None):
        validate(c)
        h=history or {}
        self.c=c
        self.paused=False
        self.archive=Archive(h,now)
        self.u=Usage(now,daily=h.get("daily",0) if h.get("day")==str(now.date()) else 0,
                     last=h.get("last","无记录"))
        saved_round=h.get("round")
        if saved_round:
            gap=max(0,int(now.timestamp()-saved_round["saved_at"]))
            if c["away_reset_s"] and gap>=c["away_reset_s"]:
                if saved_round["streak"]:
                    self.archive.today["away_reset"]+=1
                    self.u.away_reset+=1
                saved_debt=float(saved_round.get("debt",0.0))
                if saved_debt>0:
                    decayed=round(saved_debt*math.exp(-gap/150.0),1)
                    if decayed>=45.0:
                        self.u.debt=decayed
                        self.u.debt_reason=saved_round.get("debt_reason","")
            else:
                for key in ("streak","high","late","input_s"):
                    setattr(self.u,key,saved_round[key])
                self.u.ease_s=float(saved_round.get("ease_s",.2*self.u.streak))
                self.u.debt=float(saved_round.get("debt",0.0))
                self.u.debt_reason=saved_round.get("debt_reason","")
                self.u.relief_s=float(saved_round.get("relief_s",0.0))
                self.u.visual=saved_round["visual"].copy()
                if h.get("day")==str(now.date()):
                    self.archive.today["current_s"]=saved_round.get("segment_s",0)
                if gap:
                    self.u.missing+=gap
                    self.u.gap=True
        self.focus_until=h.get("focus_until",0)
        self.was_focused=self.focus_until>now.timestamp()
        self.game_session=GameSession(h.get("game_session"))
        self.post_game_history=PostGameHistory(h.get("post_game_history"))
        self.timing=TimingStats(h.get("timing"))
        self.timeline=Timeline(now.date(),h.get("timeline"))
        self.ml=BehaviorModels(h.get("ml_models"))
        self.scenes=Scenes(h.get("scenes"))
        self.scene_memory={}  # timeline segment -> page numbers, for corrections; not saved
        self.checkin=Checkin(h.get("checkin"))
        self.micro_breaks=[list(x) for x in h.get("micro_breaks",[]) if isinstance(x,(list,tuple)) and len(x)==2]
        self._prune_micro_breaks(now)
        self.debrief=""
        self.pre_due_note=""
        self.hourly_note=""
        self.ml_note=""
        self.debt_note=h.get("debt_note","") if self.u.debt>=60 else ""
        self.prompt_trigger=None
        self.prompt_extended=False
        self.prompt_accept_x=None
        self.prompt_threshold_x=None
        self.prompt_load_ratio=1.0
        self.rest_was_post_game=False
        self.rest_proactive=False
        self.pom_rest=""  # this rest is the break of the pomodoro: "asked" for, or begun by itself as the hands were "quiet"
        self.rest_dim=None
        self.rest_threshold_x=None
        self.rest_load_ratio=1.0
        self.idle_away_s=0
        self.gone=False  # this absence was seen by the camera, not guessed from a still mouse
        self.idle_after_game=False
        self.away_run_s=0
        self.pending_return=None
        self.last_natural_note=""
        self.t=0
        self.p=[Policy(False),Policy(True)]
        self.stats=h.get("stats",{})
        self.errors=h.get("errors",[])
        self.turn=h.get("turn",1)
        self.block=max(0,int(h.get("block",0)-now.timestamp()))
        self.snooze=max(0,int(h.get("snooze",0)-now.timestamp()))
        self.passed=int(h.get("passed",0))  # cards in a row that nobody touched, since the last break
        self.prompt=self.rest=self.feedback=None
        self.milestone=False
        self.recovery=bool(h.get("recovery",False))
        self.after_long=False
        self.pulled,self.calm,self.repeated=False,0,None  # a reminder was taken back; seconds since; when it last came again
        self.last_break=h.get("last_break")
        self.ctx="unknown"
        self.level="unknown"
        self.result=None
        self.habits=Habits(h.get("habits"))
        self.selected=None
        self.feedback_factor=self.rest_factor=self.feeling=None
        self.feedback_context=None
        self.offer_seconds=None
        self.rest_bonus=h.get("rest_bonus",0)
        if self.u.away_reset:
            self.rest_bonus=self.snooze=self.passed=0
            self.recovery=False
        self.still_wait=False
        self.pom_hold=False  # set by the host while a focus round keeps reminders back
        self.quiet_app=False  # set by the host while the app in front is to be left without reminders
        self.faded_until=0  # a card nobody answered in a game: no other one in the game before this
        self.rung=None  # when the sound last stood in for the card
        self.sealed=False  # set by the host while Windows lets no window appear over what is on the screen
        self.delivery="off"
        self.escalation=0
        self.prompt_prior=None

    @property
    def visual_bonus(self):
        return sum(self.u.visual.values())

    @property
    def active(self):
        return {"fixed":0,"adaptive":1,"rotate":self.turn}[self.c["strategy"]]

    @property
    def focus_left(self):
        return max(0,math.ceil(self.focus_until-self.u.now.timestamp()))

    @property
    def game_session_s(self):
        return self.game_session.duration_s

    @game_session_s.setter
    def game_session_s(self,value):
        self.game_session.duration_s=int(value)

    @property
    def game_high(self):
        return self.game_session.high_s

    @game_high.setter
    def game_high(self,value):
        self.game_session.high_s=int(value)

    @property
    def settled(self):
        return self.game_session.settled

    @settled.setter
    def settled(self,value):
        self.game_session.settled=int(value)

    def _prune_micro_breaks(self,now=None):
        ts=(now or self.u.now).timestamp()
        self.micro_breaks=[[t,s] for t,s in self.micro_breaks if 0<=ts-t<=1800 and s>0][-20:]

    @property
    def micro_break_total(self):
        self._prune_micro_breaks()
        return sum(int(s) for _,s in self.micro_breaks)

    def _record_micro_break(self,seconds):
        if seconds<15:return 0.0
        self._prune_micro_breaks()
        used=sum(int(s) for _,s in self.micro_breaks)
        budget=max(0,130-used)  # ~90s equivalent credit at 0.7x efficiency within 30 min
        credited=min(int(seconds),budget)
        if credited>0:
            self.micro_breaks.append([self.u.now.timestamp(),credited])
            eff=round(credited*0.7)
            res=apply_recovery(self.u,self.c,max(15,eff),dominant_dim=self.u.dominant_dimension())
            return res["relieved_s"]
        return 0.0

    def _is_night(self,now=None):
        t=now or self.u.now
        start,end=self.c["night_start"],self.c["night_end"]
        return (t.hour-start)%24 < (end-start)%24

    def focus(self,minutes):
        self.focus_until=self.u.now.timestamp()+60*minutes
        if minutes:
            self.was_focused=True
            self.cancel()

    def track_game(self,ctx,level,elapsed,*,active=None,due_waiting=False,visual_delta=0.0):
        if ctx in GAMES:
            self.game_session.tick_game(level,elapsed,active=active,due_waiting=due_waiting,visual_delta=visual_delta)
        elif self.game_session.duration_s:
            outcome=self.game_session.tick_outside(ctx,elapsed,ELIGIBLE)
            if outcome=="natural_rest":
                away_s=self.game_session.away_after_s
                self.mark_rested(away_s,source="post_game_away")

    def snapshot(self):
        current={key:getattr(self.u,key) for key in ("streak","high","late","input_s")}
        current.update(saved_at=self.u.now.timestamp(),visual=self.u.visual.copy(),
                       segment_s=self.archive.today["current_s"],
                       debt=round(self.u.debt,1),debt_reason=self.u.debt_reason,
                       relief_s=round(self.u.relief_s,1),ease_s=round(self.u.ease_s,1))
        self._prune_micro_breaks()
        return dict(schema=3,focus_until=self.focus_until,round=current,days=self.archive.days,habits=self.habits.snapshot(),
                    timing=self.timing.snapshot(),timeline=self.timeline.snapshot(),ml_models=self.ml.snapshot(),scenes=self.scenes.snapshot(),checkin=self.checkin.snapshot(),
                    game_session=self.game_session.snapshot(),
                    post_game_history=self.post_game_history.snapshot(),micro_breaks=self.micro_breaks,
                    debt_note=self.debt_note,
                    day=str(self.u.now.date()),daily=self.u.daily,last=self.u.last,
                    passed=self.passed,stats=self.stats,errors=self.errors,turn=self.turn,
                    recovery=self.recovery,last_break=self.last_break,rest_bonus=self.rest_bonus,
                    block=self.u.now.timestamp()+max(0,self.block-self.t),
                    snooze=self.u.now.timestamp()+max(0,self.snooze-self.t))

    def add(self,key,field,n=1):
        if field in ("early","late","ok","rating","rated","tired","better","missed","ignore","snooze"):
            self.archive.feedback(field,n,when=self.u.now)
        row=self.stats.setdefault(key,{})
        row[field]=row.get(field,0)+n

    def longest(self,key,wait):
        row=self.stats.setdefault(key,{})
        row["wait"]=max(row.get("wait",0),wait)

    def cancel(self):
        self.debrief=""
        self.pre_due_note=""
        self.prompt_trigger=None
        self.prompt_extended=False
        self.prompt_accept_x=None
        self.pulled=False
        self.selected=self.prompt=self.offer_seconds=self.prompt_prior=None
        for p in self.p:
            p.shown=False

    def withdraw(self,settle=2):
        if not self.prompt:return
        self.add(self.prompt,"withdrawn")
        if self.prompt_trigger:
            self.timing.record(self.prompt_trigger,"withdrawn")
            self.archive.record_prompt(self.u.now,self.prompt_trigger,"withdrawn")
        if self.prompt_prior:
            old_block,old_until,old_due=self.prompt_prior
            again=self.t+settle if self.repeated is None else max(self.t+settle,self.repeated+REPEAT_S)
            self.block=max(old_block,again)
            p=self.p[self.active]
            p.until=max(old_until,again)
            p.due=old_due
        self.cancel()
        self.pulled,self.calm=True,0
        self.feedback=None

    def fade(self):
        """The card went away untouched. Nobody may have seen it, so it is no refusal and nothing is learned from
        it: it comes back soon, and later every time until there is a break. If a game goes on it keeps away for
        the usual pause and comes at once when the game ends."""
        if not self.prompt:return
        if self.prompt_trigger:
            self.timing.record(self.prompt_trigger,"withdrawn")
            self.archive.record_prompt(self.u.now,self.prompt_trigger,"withdrawn")
        in_game=self.feedback_context in GAMES
        self.add(self.prompt,"faded" if in_game else "ignore")
        self.feedback=None
        if in_game:
            p=self.p[self.active]
            self.block,p.until,_=self.prompt_prior
            p.due=self.t
            self.cancel()
            self.faded_until=self.t+self.c["cooldown_s"]
            return
        wait=PASSED_S[min(self.passed,len(PASSED_S)-1)]
        self.passed+=1
        self.timeline.add_event(self.u.now,"ignore","没有点提醒",f"{wait//60} 分钟后会再提醒。")
        self._later(wait)

    def _later(self,seconds):
        """Put the card away and bring it back after this long, whatever pause would have followed it."""
        p=self.p[self.active]
        if self.prompt_prior:self.block,p.until,_=self.prompt_prior
        self.cancel()
        self.snooze=p.snoozed_until=self.t+seconds
        p.due=self.snooze  # counted as late only from then on
        p.user_pending=True

    def correct(self,actual,observed):
        key=f"{self.active}/{observed}"
        self.errors=(self.errors+[dict(day=str(self.u.now.date()),key=key,actual=actual)])[-30:]
        self.cancel()

    def change_settings(self,c):
        validate(c)
        self.cancel()
        self.c=c
        self.p=[Policy(False),Policy(True)]
        for p in self.p:
            p.running=self.rest is not None
            p.until=self.block

    def step(self,now,ctx,level,verify,*,rates=None,still=0,effort=None,typing=False,passive=None,frame=None,resumed=None,game_exited=False,boundary=None,dense=None,active_input=None,scene=("未知","不足",""),local_density=0.0,logical_h=-1.0,is_small=False,wheel=False,pad_engaged=False,quiet_s=0,fine=None,presence="",away_s=0,camera=None):
        elapsed=int((now-self.u.now).total_seconds())
        if elapsed<=0:
            if elapsed<0:
                self.u.now=now
                self.cancel()
            return False
        threshold=self.c["away_reset_s"]
        long_gap=elapsed>3 and threshold and elapsed>=threshold
        self.t+=elapsed
        if elapsed>1:
            if not long_gap:
                self.u.missing+=elapsed-1
                self.u.gap=True
            self.u.away=0
            if (now-timedelta(seconds=1)).date()!=self.u.now.date():self.u.daily=0
            self.u.now=now-timedelta(seconds=1)
            if elapsed>3:ctx,level=("sleep" if long_gap else "missing"),"unknown"
        self.ctx,self.level=ctx,level
        if self.pulled:
            self.calm=0 if ctx in UNSAFE_PROMPT or self.quiet_app or self.sealed else self.calm+elapsed
            if 0<self.calm<CALM_S:self.block=max(self.block,self.t+1)
        limit=self.c["idle_pause_s"]
        gone=presence=="away" and not self.rest  # the camera sees an empty chair
        present=presence in ("here","body")
        if present:still=0  # somebody is looking, however little moves: a page being read, or something else on the desk
        # An outage cannot prove that an already idle viewer has returned.
        hold=bool(limit and self.u.idle_paused and resumed is False and not present and ctx in ELIGIBLE|{"missing","unknown"})
        self.still_wait=hold or bool(limit and still>=min(10,limit) and elapsed==1 and ctx in ELIGIBLE and not self.rest) or gone
        if self.rest and not self.pom_rest and (long_gap or ctx in ("sleep","locked")):
            self.action("interrupt",max(0,self.t-elapsed-self.rest[1]))
        if self.rest:
            self.u.idle_paused=False
            if now.date()!=self.u.now.date():self.u.daily=0
            self.u.now=now
            self.archive.advance(now)
            self.timeline.advance_day(now)
            self.u.away=0
            return False
        if long_gap:self.u.away=threshold-1
        idle=hold or self.still_wait and still>=limit
        idle=idle or gone
        if self.paused:idle=False  # a pause is not an absence; the round is frozen further down
        # Tier 2 natural rest: track unlocked idle duration; ask on return instead of assuming away from phone.
        if idle:
            if gone and not self.gone:self.idle_away_s+=max(AWAY_S,away_s-1)  # what it took to be sure
            self.gone=self.gone or gone
            if elapsed==1:self.idle_away_s+=1
            if self.game_session.duration_s>=600:self.idle_after_game=True
        elif self.idle_away_s>0:
            if ctx in ELIGIBLE or self.gone and ctx in ("assistant","video"):  # seen coming back: no need to wait for another app
                gate=self.c["effective_break_s"] if self.gone else 180 if self.idle_after_game else self.c.get("return_prompt_s",300)
                if gate and self.idle_away_s>=gate and (self.u.streak>=(60 if self.gone else 300) or self.u.debt>=60 or self.idle_after_game):
                    self.pending_return=dict(seconds=self.idle_away_s,post_game=self.idle_after_game,seen=self.gone)
                self.idle_away_s=0
                self.gone=False
                self.idle_after_game=False
            elif ctx in ("locked","sleep"):
                self.gone=False
                self.idle_away_s=0
                self.idle_after_game=False
        # Tier 1 + Tier 4 natural rest: track verified lock/display-off runs for partial micro-break recovery.
        if ctx in ("locked","sleep"):
            self.away_run_s+=elapsed
        elif self.away_run_s>0:
            prev_away=self.away_run_s
            self.away_run_s=0
            if 20<=prev_away<(threshold or 999999) and self.u.streak>0:
                if prev_away>=self.c["effective_break_s"]:
                    self.mark_rested(prev_away,source="away_partial")
                else:
                    relieved=self._record_micro_break(prev_away)
                    if relieved>0:
                        self.last_natural_note=f"离开了 {prev_away} 秒，眼睛稍微歇了一下。"
        visual_context=ctx in ELIGIBLE|{"video","immersive","busy","assistant"} or (ctx in GAMES and self.c["capture_games"])
        if elapsed!=1 or not visual_context or not self.c["visual_trial"]:rates=None
        if effort is None:effort={"normal":.25,"elevated":.65,"high":1}.get(level,0)
        before=self._recorded()  # the records stay what they are without a camera
        before_vis=self.visual_bonus
        before_dims=self.u.dimensions()
        when=self.u.now
        is_night=self._is_night(when)
        idle=idle or self.paused
        reset=self.u.tick(ctx,level,self.c,idle=idle,rates=self.habits.scale(rates,self.c["visual_percent"]/100*self.checkin.gain),
                          effort=effort*self.habits.weights["input"],track_debt=bool(self.active),camera=camera)
        if self.paused:self.u.idle_paused=False
        after_dims=self.u.dimensions()
        deltas={k:max(0.0,after_dims[k]-before_dims[k]) for k in after_dims} if not reset else {}
        self.archive.second(when,max(0.0,self._recorded()-before) if not reset else 0,
                            idle,reset,frame if elapsed==1 else None,dense=dense,night=is_night)
        self.archive.advance(now)
        # Update local TaskClassifier (Markov-smoothed) & Timeline segment.
        if elapsed==1:
            scene_name=scene[0] if isinstance(scene,(tuple,list)) and scene else "未知"
            scene_conf=scene[1] if isinstance(scene,(tuple,list)) and len(scene)>1 else "中"
            if ctx not in ("assistant","locked","sleep","missing","unknown") and not idle:
                f_vec=[
                    float(frame.text) if frame else 0.0,
                    float(local_density) if frame else 0.0,
                    1.0 if is_small else 0.0,
                    float(frame.bright) if frame else 0.0,
                    float(frame.contrast) if frame else 0.0,
                    max(0.0,float(frame.change)) if frame else 0.0,
                    min(1.0,max(0.0,float(frame.cluster))/6.0) if frame else 0.0,
                    1.0 if typing else 0.0,
                    1.0 if wheel else 0.0,
                    1.0 if active_input else 0.0,
                    float(effort or 0.0),
                    1.0 if pad_engaged else 0.0,
                    1.0 if ctx=="code" else 0.0,
                    1.0 if ctx=="pdf" else 0.0,
                    1.0 if ctx in GAMES else 0.0,
                ]
                ml_task,ml_conf,ml_prob=self.ml.task.predict_smooth(f_vec)
                self.ml.last_task_pred=(ml_task,ml_conf,ml_prob)
                rule_task=classify_coarse_task(ctx,scene_name)
                use_ml_task=(self.c.get("ml_assist",False) and self.ml.task.labeled>=5 and ml_prob>=0.58)
                # Untaught, the model calls a scrolling page a game; whether one runs is judged elsewhere.
                guess=rule_task=="其他" and ml_prob>=0.65 and frame is not None and ml_task!="游戏"
                chosen_task=ml_task if use_ml_task or guess else rule_task
                chosen_conf=ml_conf if chosen_task==ml_task and use_ml_task else ("较强" if ctx in GAMES|{"code","pdf"} else scene_conf)
            else:
                chosen_task=classify_coarse_task(ctx,scene_name)
                chosen_conf="高" if idle or ctx in ("locked","sleep") else scene_conf
            name=""
            if ctx in ELIGIBLE|{"video","busy"} and fine and fine[1]!="弱":
                name,chosen_conf=fine
                chosen_task=COARSE[name]
            if not idle and ctx in ELIGIBLE|GAMES|{"video","busy"} and self.archive.today["current_s"]:
                self.archive.scene(when,name or chosen_task)
            self.timeline.tick(when,ctx=ctx,task=chosen_task,confidence=chosen_conf,load_deltas=deltas,
                               frame=frame,local_density=local_density,logical_h=logical_h,is_small=is_small,
                               night=is_night,level=level,effort=effort,active=bool(active_input),
                               typing=typing,wheel=wheel,pad=pad_engaged,idle=idle,scene=name)
            if name and self.scenes.last and self.timeline.entries:
                self.scene_memory[self.timeline.entries[-1]["id"]]=self.scenes.last
                if len(self.scene_memory)>150:del self.scene_memory[min(self.scene_memory)]
            tx=extract_threshold_features(dimensions=after_dims,debt_ratio=self.u.debt/max(1.0,self.c["adaptive_s"]),
                                          hour=when.hour,night=is_night,daily_s=self.u.daily,
                                          is_text_task=chosen_task in ("阅读","编程编辑"))
            self.ml.last_threshold_mult=self.ml.threshold.effective_multiplier(tx)
        if reset:
            self.rest_bonus=0
            self.recovery=False
            self.selected=None
            self.cancel()
            self.snooze=self.passed=0
            self.away_run_s=0
            self.timeline.add_event(now,"natural_rest","离开电脑","锁屏或息屏较久，用眼时间已重新计算。")
            self.timeline.start_new_round()
            if self.u.debt<60:self.debt_note=""
        if self.prompt and (ctx in UNSAFE_PROMPT or self.quiet_app or self.sealed):
            self.withdraw(settle=0)
        due_waiting=self.p[self.active].due is not None
        self.track_game(ctx,level,elapsed,active=active_input,due_waiting=due_waiting,
                        visual_delta=max(0.0,self.visual_bonus-before_vis))
        if reset:self.game_session.reset()
        pending=self.game_session_s and self.c["post_game"] and ctx in ELIGIBLE
        if pending and game_exited:self.settled=self.c["post_game_settle_s"]
        ready=pending and self.settled>=self.c["post_game_settle_s"]
        if self.focus_left:self.was_focused=True
        elif self.was_focused and ctx in REMINDED and not typing and level!="high":
            self.was_focused=False
            self.block=max(self.block,self.t+2)
        delivered=False
        hour_prior=self.archive.peak_profile(7)["accept_rate"][now.hour]
        for i,p in enumerate(self.p):
            key=f"{i}/{ctx}"
            active=i==self.active
            # Keep a delivered suggestion actionable while the status page is open.
            if active and self.prompt and not reset:
                continue
            if active:
                p.until=max(p.until,self.block)
                p.snoozed_until=self.snooze
                p.user_pending=bool(self.snooze and p.due is not None)
            config=self.policy_config()
            wait=self.t-p.due if p.due is not None else 0
            # Routine keyboard typing only holds a due desktop reminder for a short courtesy gap (<=10s),
            # rather than blocking for minutes; high-intensity bursts still honor defer_high.
            busy=(typing and wait<10) or (level=="high" and config["defer_high"])
            if ctx in GAMES:
                busy=self.t<self.faded_until or self.in_the_thick(quiet_s,min(wait,self.t-self.faded_until))
                config=config | {"defer_high":False}
            debrief=active and ready and (self.game_session_s>=config["post_game_s"] or self.load_value()>=config["adaptive_s" if active else "fixed_s"])
            if debrief and self.t>=max(self.block,p.until,self.snooze):
                p.user_pending=True
                if p.due is None:p.due=self.t
            score_now=self.load_s()
            load_ratio=score_now/max(1.0,config["adaptive_s"])
            bound_trigger={"switch":"window_switch","pause":"code_pause" if ctx=="code" else "work_pause",
                           "code_pause":"code_pause","work_pause":"work_pause",
                           "video_pause":"video_pause","exit_immersive":"exit_immersive"}.get(boundary) if boundary else None
            pre_gate=self.timing.pre_due_threshold(bound_trigger) if bound_trigger else 0.85
            if active and bound_trigger and self.c.get("ml_assist",False) and self.ml.accept.ready:
                ax_cand=extract_accept_features(load_ratio=load_ratio,streak_s=self.u.streak,daily_s=self.u.daily,
                                                hour=now.hour,trigger=bound_trigger,effort=effort or 0.0,
                                                quiet_s=quiet_s,hour_accept_prior=hour_prior)
                p_cand=self.ml.accept.predict(ax_cand)
                if p_cand>=0.60:pre_gate=min(pre_gate,0.82)
                elif p_cand<0.30:pre_gate=1.01
            pre_due=(active and self.active and config.get("pre_due",True) and bool(bound_trigger)
                     and not busy and not self.still_wait and not debrief and not pending
                     and not self.was_focused and not self.pom_hold and not self.quiet_app and ctx in ELIGIBLE
                     and self.t>=max(self.block,p.until,self.snooze)
                     and pre_gate<=load_ratio<1.0)
            if pre_due:
                p.user_pending=True
                if p.due is None:p.due=self.t
            # Learned timing hold: if raw threshold acceptance is proven low, briefly wait for a higher-acceptance boundary.
            wait_better=False
            wait_better_reason=""
            if (active and self.active and not pre_due and not debrief and not pending
                    and not busy and not self.still_wait and not self.pom_hold
                    and ctx in ELIGIBLE and score_now>=config["adaptive_s"]
                    and self.t>=max(self.block,p.until,self.snooze)):
                wait_better,wait_better_reason=self.timing.should_wait_for_better(ctx,load_ratio,wait,config["max_defer_s"])
                if not wait_better and self.c.get("ml_assist",False) and self.ml.accept.ready and wait<min(45,config["max_defer_s"]//2) and load_ratio<1.06:
                    ax_th=extract_accept_features(load_ratio=load_ratio,streak_s=self.u.streak,daily_s=self.u.daily,
                                                  hour=now.hour,trigger="threshold",effort=effort or 0.0,
                                                  quiet_s=quiet_s,hour_accept_prior=hour_prior)
                    if self.ml.accept.predict(ax_th)<0.28:
                        wait_better=True
                        wait_better_reason="现在提醒你多半不想休息，先等你停一停"
                if wait_better:
                    if p.due is None:p.due=self.t
                    self.timeline.add_note(now,wait_better_reason)
            fallback=not pending and busy and ctx not in GAMES and wait>=config["max_defer_s"]
            subtle=config["ceiling"]=="subtle" or fallback and ctx in ELIGIBLE  # in an ordinary app the hands do pause; the card waits for that
            can_show=not self.was_focused and not self.quiet_app and not self.sealed and not (pending and not ready) and config["enabled"] and ctx in REMINDED and not (ctx in GAMES and self.t<self.faded_until)
            if fallback:config=config | {"defer_high":False}
            elif busy or wait_better:
                config=config | {"typing_wait":True}
            if self.still_wait:config=config | {"still_wait":True}
            if self.pom_hold:config=config | {"pom_wait":True}
            if not can_show:config=config | {"ceiling":"off"}
            prior=(p.due,p.until,p.counts["shown"])
            r=p.decide(self.t,self.u,"other" if can_show and ctx not in ELIGIBLE else ctx,level,None,reset,config,visual_seconds=self.visual_bonus)
            if active:
                self.result=r
                if r["state"].startswith("推迟") and r["wait"] in (10,60):
                    self.timeline.add_note(now,f"该休息了，因为「{r['timing']}」先没提醒（已等 {r['wait']} 秒）")
                if ctx in ELIGIBLE or ctx in GAMES|{"busy","video"}:
                    self.longest(key,r["wait"])
            if p.counts["shown"]==prior[2]:
                if pre_due:
                    p.user_pending=False
                    p.due=prior[0]
                continue
            if not active:
                self.add(key,"shadow")
                continue
            seconds=suggested_seconds(self.u,self.c,r["wait"])
            plan=None
            if debrief:
                plan=self.game_session.recovery_plan(config,seconds,self.post_game_history)
                seconds=plan["seconds"]
                ranked=self.habits.rank(self.c,now,seconds,dominant_dim=self.u.dominant_dimension(),
                                        night=self._is_night(now),long_session=plan["mins"]>=50,
                                        preferred=plan["preferred"])
                offer=next((a for a in ranked if a["name"] in plan["preferred"]),ranked[0] if ranked else None)
                if offer and offer["seconds"]>=60:offer=offer | {"seconds":seconds}
            else:
                offer=self.choice(seconds=seconds,fresh=True)
            if not can_show or not verify() or (subtle and not (passive and offer and passive(offer))):
                p.shown=False
                p.due=prior[0] if prior[0] is not None else self.t
                if pre_due:
                    p.user_pending=False
                    p.due=prior[0]
                p.until=prior[1]
                p.counts["shown"]=prior[2]
                self.result=r | {"state":"前台变化，已推迟"}
                continue
            self.delivery="subtle" if subtle else "card"
            ratio=self.load_s()/config["adaptive_s"]
            self.escalation=(int(ratio>=1.3)+int(ratio>=1.6)) if config["ceiling"]=="escalate" and self.active else 0
            self.prompt_prior=(self.block,prior[1],prior[0] if prior[0] is not None else self.t)
            self.pre_due_note=""
            self.prompt_extended=seconds>config["max_break_s"]
            if debrief and plan:
                self.debrief=plan["summary"]
                if plan["debt_add"]>0:
                    cap=config["adaptive_s"]*0.55
                    self.u.debt=round(min(cap,max(self.u.debt,plan["debt_add"])),1)
                    self.u.debt_reason=f"刚玩了约 {plan['mins']} 分钟游戏"
                self.escalation=0
                self.game_session.reset()
                trigger="post_game"
            elif pre_due and bound_trigger:
                early_s=max(1,round(config["adaptive_s"]-score_now))
                span=f"{early_s//60} 分 {early_s%60} 秒" if early_s>=60 else f"{early_s} 秒"
                trigger=bound_trigger
                label={"window_switch":"你刚切换了窗口","code_pause":"你刚停下打字",
                       "work_pause":"你刚停下操作","video_pause":"视频刚暂停",
                       "exit_immersive":"你刚退出全屏"}.get(trigger,"现在正好有空")
                self.pre_due_note=f"{label}，离该休息还差约 {span}，不如现在歇一会儿。"
                self.add(key,"pre_due")
            elif ctx in GAMES and self.c["game_cue"] and r["wait"] and quiet_s>=LULL_S:
                trigger="game_lull"
            else:
                trigger="threshold"
            self.prompt_trigger=trigger
            self.prompt_accept_x=extract_accept_features(load_ratio=load_ratio,streak_s=self.u.streak,daily_s=self.u.daily,
                                                         hour=now.hour,trigger=trigger,effort=effort or 0.0,
                                                         quiet_s=quiet_s,hour_accept_prior=hour_prior)
            self.ml.last_accept_pred=self.ml.accept.predict(self.prompt_accept_x)
            self.ml.last_accept_explain=self.ml.accept.explain(self.prompt_accept_x)
            self.prompt_threshold_x=extract_threshold_features(dimensions=self.u.dimensions(),
                                                               debt_ratio=self.u.debt/max(1.0,self.c["adaptive_s"]),
                                                               hour=now.hour,night=is_night,daily_s=self.u.daily,
                                                               is_text_task=ctx in ("code","pdf"))
            self.prompt_load_ratio=load_ratio
            self.timing.record(trigger,"shown")
            self.archive.record_prompt(now,trigger,"shown")
            ev_detail=(self.debrief or self.pre_due_note or f"用眼负荷达到目标的 {load_ratio:.0%}。")
            if r["wait"]>=10:ev_detail+=f"为了不打扰你，晚了 {r['wait']} 秒才提醒。"
            self.timeline.add_note(now,ev_detail)
            self.timeline.add_event(now,"prompt",f"建议{offer['name']} {seconds} 秒",ev_detail,
                                    meta=dict(trigger=trigger,load_pct=round(load_ratio*100),wait_s=r["wait"]))
            self.prompt=self.feedback=key
            self.offer_seconds=seconds
            self.selected=offer["name"]
            self.habits.record(self.selected,"offer")
            self.feedback_factor=self.dominant()
            self.feedback_context=ctx
            self.add(key,"shown")
            self.snooze=0
            self.block=self.t+self.c["minimum_s"]
            if self.pulled:self.repeated,self.pulled=self.t,False
            if subtle:
                self.add(key,"subtle")
                self.cancel()
            delivered=True
        return delivered

    def _recorded(self):
        return load_seconds(self.u,self.c)-self.u.camera_s+self.u.ease_s

    def load_s(self):
        return load_seconds(self.u,self.policy_config())

    def policy_config(self):
        c=self.c.copy()
        self.hourly_note=""
        self.ml_note=""
        for key in ("fixed_s","adaptive_s"):
            base=c[key]
            if key=="adaptive_s":
                sens=self.habits.sensitivity
                if c.get("hourly_adapt",False):
                    h_scale,h_note=self.archive.hour_sensitivity(self.u.now.hour)
                    sens*=h_scale
                    self.hourly_note=h_note
                if c.get("ml_assist",False) and self.ml.threshold.ready:
                    ml_mult=self.ml.last_threshold_mult
                    if abs(ml_mult-1.0)>=0.03:
                        sens/=ml_mult
                        self.ml_note=f"根据你的习惯，这轮会{'早' if ml_mult<1 else '晚'}一些提醒。"
                sens=max(.75,min(1.35,sens))
                base=max(min(base,c["minimum_s"]),round(base/sens))
                c["learned_s"]=base
                if self.u.debt>=60:
                    penalty=min(max(0,base-c["minimum_s"]),round(self.u.debt))
                    c[key]=max(c["minimum_s"],base-penalty)
                    continue
            c[key]=min(900,base) if self.recovery and c["long_breaks"] else base+self.rest_bonus
        shortest,longest=limits(self.c["adaptive_s"])
        if self.recovery and c["long_breaks"]:shortest=min(shortest,c["adaptive_s"])
        c["adaptive_s"]=max(shortest,min(longest,c["adaptive_s"]))
        c["learned_s"]=max(shortest,min(longest,c["learned_s"]))
        c["span"]=(shortest,longest)
        return c

    def reset_learning(self):
        self.habits=Habits()
        self.timing.reset()
        self.post_game_history.reset()
        self.ml.reset()
        self.scenes.reset()
        self.scene_memory.clear()
        self.checkin.reset()
        self.feedback=self.feeling=self.feedback_factor=self.rest_factor=None

    def annotate_timeline(self,entry_id,label):
        res=self.timeline.annotate(entry_id,label)
        if res is None:return False
        vec,true_label=res
        self.ml.task.observe(vec,true_label)
        entry=next(e for e in self.timeline.entries if e["id"]==entry_id)
        numbers,app=self.scene_memory.get(entry_id,([],""))
        self.scenes.learn(numbers,app,entry.get("scene") if label=="correct" else label)
        return True

    def correct_scene(self,label):
        """The user says what the current app is being used for."""
        if not self.scenes.last:return False
        self.scenes.learn(*self.scenes.last,label)
        return True

    def ask_eyes(self,quiet_s):
        """Offer the one-tap question at a calm moment. Returns True when it should appear."""
        self.checkin.tick()
        calm=(self.c["checkin"] and self.c["enabled"] and self.ctx in ELIGIBLE and not (self.prompt or self.rest or self.feeling
              or self.focus_left or self.pom_hold or self.quiet_app or self.pending_return or self.u.idle_paused or self.paused))
        if not calm:
            self.checkin.withdraw()
            return False
        ratio=self.load_s()/max(1,self.policy_config()["adaptive_s"])
        if self.checkin.pending is not None or self.u.streak<300 or not 3<=quiet_s<=20 or not self.checkin.due(self.u.now,ratio):
            return False
        gain=self.checkin.gain*self.c["visual_percent"]/100
        self.checkin.ask(self.u.now,dict(day=str(self.u.now.date()),hour=self.u.now.hour,ratio=round(ratio,3),
                                         base=self.u.streak,input=round(self.u.input_s,1),
                                         visual=round(self.visual_bonus/max(.1,gain),1),debt=round(self.u.debt,1)))
        return True

    def dominant(self):
        parts=self.u.visual | {"input":self.u.input_s}
        return max(parts,key=parts.get) if any(parts.values()) else None

    def choice(self,now=None,*,seconds=None,fresh=False):
        when=now or self.u.now
        seconds=seconds or self.offer_seconds or suggested_seconds(self.u,self.c)
        dom_dim=self.u.dominant_dimension()
        base_target=self.c["adaptive_s"]
        long_session=self.u.streak>=3000 or self.u.debt>=120 or seconds>self.c["max_break_s"]
        short_burst=dom_dim=="interaction" and 0<self.u.streak<base_target*0.65
        choices=self.habits.rank(self.c,when,seconds,dominant_dim=dom_dim,
                                 night=self._is_night(when),long_session=long_session,short_burst=short_burst)
        if not choices:return None
        a=next((x for x in choices if not fresh and x["name"]==self.selected),choices[0])
        if a.get("blink") or a["name"]=="短暂闭眼":seconds=min(seconds,a["seconds"])
        duration=seconds if a["seconds"]>=60 else min(seconds,a["seconds"])
        return a | {"seconds":duration}

    def replace(self,name=None):
        current=self.choice()
        if not current or self.rest:return
        target=self.offer_seconds or suggested_seconds(self.u,self.c)
        choices=self.habits.rank(self.c,self.u.now,target,dominant_dim=self.u.dominant_dimension(),
                                 night=self._is_night())
        other=next((a for a in choices if a["name"]!=current["name"]
                    and (not name or a["name"]==name)),None)
        if not other:return
        self.habits.record(current["name"],"replace")
        self.selected=other["name"]
        self.habits.record(self.selected,"offer")
        if self.prompt:self.add(self.prompt,"replace")

    def eye_feedback(self,tired):
        if not self.feeling:return
        answer="tired" if tired else "better"
        self.add(self.feeling,answer)
        self.habits.tune(answer,self.rest_factor)
        if self.rest_threshold_x:
            target=self.rest_load_ratio-0.10 if tired else self.rest_load_ratio
            self.ml.threshold.observe(self.rest_threshold_x,target,weight=1.0 if tired else 0.7)
            self.rest_threshold_x=None
        self.feeling=None

    def timer_elapsed(self):
        """The chime is a milestone, not an implicit return to the screen."""
        if not self.rest or self.milestone:return False
        self.milestone=True
        self.add(self.rest[0],"elapsed")
        return True

    def ring(self,quiet_s,show):
        """Where no card can appear, a sound says that a break is due. The card follows when the game is left.
        Returns None when nothing is to be said, else whether it was heard."""
        p=self.p[self.active]
        if (not self.sealed or self.still_wait or self.focus_left or self.was_focused or self.pom_hold or self.quiet_app or self.ctx not in GAMES or not self.c["enabled"]
                or self.c["ceiling"]=="off" or self.rest or self.prompt or p.due is None
                or self.t<max(p.until,self.block,self.snooze) or self.in_the_thick(quiet_s,self.t-p.due)
                or self.rung is not None and self.rung>=p.due and self.t-self.rung<self.c["cooldown_s"]):
            return None
        self.rung=self.t
        return show()

    def in_the_thick(self,quiet_s,wait):
        """In a game the reminder waits for the hands to rest, though not for long."""
        return self.c["game_cue"] and quiet_s<LULL_S and wait<self.c["max_defer_s"]

    def mark_rested(self,seconds,*,source="manual_natural"):
        """Credit a user-marked or verified natural rest using continuous recovery."""
        seconds=max(15,int(seconds))
        prev_debt=self.u.debt
        prev_reason=self.u.debt_reason
        res=apply_recovery(self.u,self.c,seconds,dominant_dim=self.u.dominant_dimension())
        effective=res["effective"]
        self.archive.record_natural_rest(self.u.now,seconds,effective=effective)
        self.last_break=dict(seconds=seconds,effective=effective,after_long=False,natural=True)
        self.add(source,"complete" if effective else "partial")
        self.pending_return=None
        self.idle_away_s=0
        self.idle_after_game=False
        self.game_session.reset()
        self.cancel()
        if effective:
            self.u.last=self.u.now.strftime("%m-%d %H:%M:%S")
            self.snooze=self.passed=0
            self.block=max(self.block,self.t+self.c["minimum_s"])
            self.recovery=False
            if self.u.debt>=60:
                base=max(min(self.c["adaptive_s"],self.c["minimum_s"]),round(self.c["adaptive_s"]/self.habits.sensitivity))
                pen=min(max(0,base-self.c["minimum_s"]),round(self.u.debt))
                self.debt_note=f"{prev_reason or '之前用眼较久'}，休息 {seconds} 秒还没完全缓过来，下一轮会提前约 {max(1,round(pen/60))} 分钟提醒。"
                self.rest_bonus=0
            else:
                self.debt_note=""
                self.rest_bonus=min(5,max(0,seconds-self.c["effective_break_s"])//30)*60
            for p in self.p:
                p.due=None
                p.user_pending=False
                p.snoozed_until=0
            note=f"已记下你休息了 {seconds} 秒，用眼时间重新开始计算。"
            self.timeline.add_event(self.u.now,"natural_rest",f"自然休息 {seconds} 秒",note,duration_s=seconds,meta=dict(proactive=True,effective=True))
            self.timeline.start_new_round()
        else:
            self._record_micro_break(seconds)
            note=f"已记下你歇了 {seconds} 秒，时间较短，用眼时间会接着算。"
            self.timeline.add_event(self.u.now,"natural_rest",f"短暂离开 {seconds} 秒",note,duration_s=seconds,meta=dict(effective=False))
        self.last_natural_note=note
        return note

    def confirm_return(self,rested):
        pending=self.pending_return
        self.pending_return=None
        if not pending:return ""
        if rested:
            return self.mark_rested(pending["seconds"],source="idle_return")
        self.add("idle_return","not_rested")
        self.last_natural_note="好的，用眼时间接着算。"
        return self.last_natural_note

    def action(self,what,elapsed=None,wait=None):
        if what=="start" and not self.rest and self.choice():
            self.milestone=False
            self.rest_was_post_game=bool(self.debrief or self.prompt_trigger=="post_game")
            self.rest_dim=self.u.dominant_dimension()
            was_pre_due=bool(self.pre_due_note) and self.prompt_load_ratio<1.0
            target_now=max(1.0,self.policy_config()["adaptive_s"])
            ratio_now=self.load_s()/target_now
            tx_now=extract_threshold_features(dimensions=self.u.dimensions(),
                                              debt_ratio=self.u.debt/max(1.0,self.c["adaptive_s"]),
                                              hour=self.u.now.hour,night=self._is_night(),daily_s=self.u.daily,
                                              is_text_task=self.ctx in ("code","pdf"))
            self.rest_threshold_x=self.prompt_threshold_x or tx_now
            self.rest_load_ratio=self.prompt_load_ratio if self.prompt else ratio_now
            if self.prompt_accept_x:
                self.ml.accept.observe(self.prompt_accept_x,1.0)
                self.prompt_accept_x=None
            if self.prompt_trigger:
                self.timing.record(self.prompt_trigger,"accept")
                self.archive.record_prompt(self.u.now,self.prompt_trigger,"accept")
            proactive=was_pre_due or (not self.prompt and ratio_now<1.0)
            if self.pom_rest:proactive=False  # the clock chose the moment, so it tells nothing about the user
            self.rest_proactive=proactive
            if proactive:
                self.archive.record_proactive(self.u.now)
                if not self.prompt and 0.55<=ratio_now<=1.20:
                    self.ml.threshold.observe(tx_now,ratio_now,weight=1.0)
            self.game_session.reset()
            self.debrief=""
            self.pre_due_note=""
            self.prompt_trigger=None
            self.prompt_extended=False
            self.pending_return=None
            self.after_long=self.c["long_breaks"] and self.u.streak>=3600
            key=self.prompt or "manual"
            self.snooze=0
            self.archive.today["start"]+=1
            self.rest=(key,self.t,self.choice())
            self.rest_factor=self.dominant()
            self.u.idle_paused=False
            self.feeling=None
            self.habits.record(self.rest[2]["name"],"start")
            if self.prompt and self.feedback_context:
                self.habits.comfort(self.feedback_context)
            self.add(key,"start")
            self.add("activity/"+self.rest[2]["name"],"start")
            self.prompt=self.prompt_prior=None
            self.pulled=False
            for p in self.p:
                p.running=True
                p.due=None
                p.shown=False
                p.snoozed_until=0
        elif what in ("complete","interrupt") and self.rest:
            key,start,a=self.rest
            seconds=max(0,self.t-start if elapsed is None else int(elapsed))
            effective=what=="complete" and seconds>=self.c["effective_break_s"]
            self.archive.finish(self.u.now,seconds,what,effective,a["name"])
            self.last_break=dict(seconds=seconds,effective=effective,after_long=self.after_long)
            if what=="complete":
                ev_note="休息充分，用眼时间重新开始计算。" if effective else "休息较短，用眼时间接着算。"
                self.timeline.add_event(self.u.now,"rest",f"{a['name']} {seconds} 秒",ev_note,
                                        duration_s=seconds,meta=dict(proactive=self.rest_proactive,effective=effective))
            else:
                self.timeline.add_event(self.u.now,"rest",f"{a['name']}中断（{seconds} 秒）","休息没做完，用眼时间接着算。",
                                        duration_s=seconds,meta=dict(effective=False))
            if effective:
                if self.rest_was_post_game:
                    self.post_game_history.record(seconds,a["name"])
                prev_debt=self.u.debt
                prev_reason=self.u.debt_reason
                apply_recovery(self.u,self.c,seconds,activity_name=a["name"],dominant_dim=self.rest_dim)
                if self.u.debt>=60:
                    self.recovery=False
                    self.rest_bonus=0
                    base=max(min(self.c["adaptive_s"],self.c["minimum_s"]),round(self.c["adaptive_s"]/self.habits.sensitivity))
                    pen=min(max(0,base-self.c["minimum_s"]),round(self.u.debt))
                    self.debt_note=(f"{prev_reason or '之前用眼较久'}，休息 {seconds} 秒还没完全缓过来，"
                                    f"下一轮会提前约 {max(1,round(pen/60))} 分钟提醒。")
                else:
                    self.debt_note=""
                    self.recovery=self.after_long and seconds<90 and prev_debt<60
                    baseline=max(90 if self.after_long else 0,self.c["effective_break_s"])
                    self.rest_bonus=min(5,max(0,seconds-baseline)//30)*60
                self.u.last=self.u.now.strftime("%m-%d %H:%M:%S")
                self.turn=1-self.turn
                self.snooze=0
                self.block=max(self.block,self.t+self.c["minimum_s"])
                self.timeline.start_new_round()
            elif what=="complete" and 15<=seconds<self.c["effective_break_s"]:
                # Partial continuous relief for genuine short breaks (< effective_break_s) without resetting streak.
                apply_recovery(self.u,self.c,seconds,activity_name=a["name"],dominant_dim=self.rest_dim)
                self._prune_micro_breaks()
                self.micro_breaks.append([self.u.now.timestamp(),seconds])
            self.habits.record(a["name"],what)
            if what=="complete":self.passed=0
            self.selected=None
            if what=="complete":self.feeling=key
            self.add("activity/"+a["name"],what)
            self.add(key,what)
            self.drop_rest()
        elif what=="snooze" and self.prompt:
            wait=wait or self.c["snooze_s"]
            if self.prompt_accept_x:
                self.ml.accept.observe(self.prompt_accept_x,0.25)
            if self.prompt_threshold_x:
                self.ml.threshold.observe(self.prompt_threshold_x,min(1.25,self.prompt_load_ratio+0.08),weight=0.5)
            if self.prompt_trigger:
                self.timing.record(self.prompt_trigger,what)
                self.archive.record_prompt(self.u.now,self.prompt_trigger,what)
            self.timeline.add_event(self.u.now,what,"稍后提醒",f"{max(1,round(wait/60))} 分钟后会再提醒。")
            self.add(self.prompt,what)
            self.habits.inconvenience(self.ctx)
            self._later(wait)
        elif what=="replace" and not self.rest:
            self.replace()

    def pomodoro_rest(self,seconds,how,since=0):
        """The break of the pomodoro is a rest like any other, only as long as that break. One already running becomes it."""
        self.pom_rest=how
        if not self.rest:self.action("start")
        if not self.rest:
            self.pom_rest=""
            return
        key,start,a=self.rest
        if a["seconds"]<60:  # a blink of 15 seconds is no way to spend minutes
            a=next((x for x in self.habits.rank(self.c,self.u.now,120,night=self._is_night(),long_session=True) if x["seconds"]>=60),a)
        self.rest=(key,start-since,a | {"seconds":seconds})
        self.milestone=False
        self.idle_away_s=0  # no question about it afterwards

    def end_pomodoro_rest(self,back=0):
        """Count what there was of it. `back`: seconds since the hands returned. Returns the seconds, 0 when it was too short to count."""
        seconds=self.t-self.rest[1]-back
        if seconds>=15:
            self.action("complete",elapsed=seconds)
            return seconds
        self.archive.today["start"]=max(0,self.archive.today["start"]-1)
        self.drop_rest()
        return 0

    def drop_rest(self):
        self.rest=self.offer_seconds=self.rest_dim=None
        self.rest_was_post_game=self.rest_proactive=self.milestone=False
        self.pom_rest=""
        for p in self.p:
            p.running=False

    def stamina_state(self):
        cfg=self.policy_config()
        key="adaptive_s" if self.active else "fixed_s"
        eff_target=max(1,cfg[key])
        base_target=max(eff_target,self.c[key]+self.rest_bonus)
        if self.active:
            base_target=max(eff_target,max(min(self.c["adaptive_s"],self.c["minimum_s"]),
                                           round(self.c["adaptive_s"]/self.habits.sensitivity))+self.rest_bonus)
        debt_penalty=max(0,base_target-eff_target) if self.u.debt>=60 else 0
        load=float(self.load_value())
        remaining=max(0.0,eff_target-load)
        overtime=max(0.0,load-eff_target)
        return dict(
            base_target=base_target,
            effective_target=eff_target,
            debt_penalty=debt_penalty,
            debt=round(self.u.debt,1),
            relief_s=round(self.u.relief_s,1),
            load=load,
            remaining=remaining,
            overtime=overtime,
            remaining_ratio=max(0.0,min(1.0,remaining/base_target)),
            cap_ratio=max(0.15,min(1.0,eff_target/base_target)),
            stamina_pct=round(100.0*max(0.0,min(1.0,remaining/eff_target))),
            dominant_dim=self.u.dominant_dimension(),
            dominant_label=dominant_dimension_label(self.u),
            micro_break_s=self.micro_break_total,
            debt_note=self.debt_note,
            dimensions=self.u.dimensions(),
        )

    def pace_state(self):
        """How hard the eyes work right now, and how far this round has moved from the time set and why.
        The time used plus the countdown plus "shift_s" is always the time set."""
        speed=max(1/LONGEST,min(1/SHORTEST,self.u.pace))
        out=dict(speed=round(speed,3),fixed=not self.active,set_s=self.c["adaptive_s" if self.active else "fixed_s"],shift_s=None,parts=[],why="")
        if not self.active or self.prompt or self.rest or self.load_value()>=self.policy_config()["adaptive_s"]:return out
        cfg=self.policy_config()
        strained=strained_seconds(self.u,cfg)
        shift=out["set_s"]-self.u.streak-self.estimate()
        parts=[("eyes",strained-self.u.streak),("relief",self.load_s()-strained),("habit",out["set_s"]-cfg["learned_s"]),
               ("debt" if self.u.debt>=60 else "long" if self.recovery and self.c["long_breaks"] else "rested",cfg["learned_s"]-cfg["adaptive_s"])]
        parts=[(k,round(s)) for k,s in parts]
        parts.append(("wait",shift-sum(s for _,s in parts)))  # a card put off, or the least time between two
        why=dict(eyes=(dominant(self.u) or "有几项都比较费眼") if strained>self.u.streak else "整体比较轻松",relief="中途歇了一会儿",habit="按你的习惯",
                 debt=self.u.debt_reason or "之前用眼较久",long="上一轮用眼很久却没歇够",rested="上次休息得不错",
                 wait="你选了稍后提醒" if self.snooze>self.t else "两次提醒要隔一段时间")
        said=[f"{why[k]}，{'提前' if s>0 else '推后'}约 {max(1,round(abs(s)/60))} 分钟。" for k,s in parts if abs(s)>=30]
        return out | dict(shift_s=shift,parts=[dict(key=k,seconds=s) for k,s in parts if s],why="".join(said))

    def rate(self,timing,score):
        if self.feedback:
            self.habits.tune(timing,self.feedback_factor)
            if self.prompt_threshold_x:
                delta={"early":0.12,"late":-0.12,"ok":0.0}.get(timing,0.0)
                self.ml.threshold.observe(self.prompt_threshold_x,self.prompt_load_ratio+delta,weight=1.0 if delta else 0.8)
                self.prompt_threshold_x=None
            if self.feedback_context:
                if score>=4:self.habits.inconvenience(self.feedback_context)
                elif score<=2:self.habits.comfort(self.feedback_context)
            self.add(self.feedback,timing)
            self.add(self.feedback,"rating",score)
            self.add(self.feedback,"rated")
            self.feedback=None

    def comparison(self):
        def remaining(inputs,visual_seconds=0):
            c=self.policy_config()
            return max(0,math.ceil(c["adaptive_s"]-load_seconds(self.u,c,inputs=inputs,visual_seconds=visual_seconds)))
        return remaining(False),remaining(True),remaining(True,visual_seconds=self.visual_bonus)

    def load_value(self):
        return int(self.load_s()) if self.active else self.u.streak

    def estimate(self):
        """Seconds until the next reminder can come; 0 while one is on the screen."""
        if self.prompt:return 0
        left=self.comparison()[-1] if self.active else self.policy_config()["fixed_s"]-self.u.streak
        if self.snooze and self.p[self.active].user_pending:left=0  # a card put off comes back when it said
        return max(0,left,self.block-self.t,self.snooze-self.t)
