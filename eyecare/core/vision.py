"""Local scalar summaries. Nothing here reads a title, key identity or image."""
from collections import Counter,deque
from dataclasses import dataclass,replace


@dataclass(frozen=True)
class Frame:
    p10:float
    median:float
    p90:float
    bright:float
    saturation:float
    tint:float
    contrast:float
    text:float
    height:float
    change:float
    density:float
    cost:float
    cluster:float=-1
    unchanged:float=-1
    faint:float=0.  # share of patches with low-contrast text
    aim:float=-1  # size of a fixed mark in the exact middle, 0 none, -1 unknown
    mid:float=0.  # how much the middle and the rim of the picture moved
    rim:float=0.
    layout:tuple=()  # 28 coarse layout numbers, see features.h
    mode:str="SDR"
    source:str="屏幕"
    rest:float=-1  # mean brightness of the screen beside the window, -1 when it fills the screen or nobody measured
    share:float=1.  # how much of the screen the window covers
    whole:float=-1  # mean brightness of the whole screen, whichever window on it is in front

    @classmethod
    def parse(cls,line):
        numbers=list(map(float,line.split()))
        rest,share,whole=(numbers[46:49]+[-1])[:3] if len(numbers)>=48 else (-1,1.,-1)
        return cls(*numbers[:18],layout=tuple(numbers[18:46]),rest=rest,share=share,whole=whole)


def sustained_motion(frames):
    return bool(frames and frames[-1].change>=.15 and sum(f.change>=.35 for f in frames)>=2)

def local_motion(frames):
    return len(frames)>=3 and frames[-1].cluster>=4 and all(v.text<.08 for v in frames)


def motion_label(frames,scroll):
    if not frames:return "未知"
    if scroll:return "近期滚动"
    if frames[-1].change<0:return "等待对照帧"
    if sustained_motion(frames):return "持续大范围变化"
    if local_motion(frames):return "持续局部变化"
    if frames[-1].change>=.35:return "单次切换"
    if frames[-1].change<.15:return "相对静态"
    return "局部变化"


def recognize(frames,typing,scroll,high):
    if not frames:
        return ("交互密集","中","一直在密集操作") if high else ("未知","不足","还没有看到画面")
    f=frames[-1]
    moving=sustained_motion(frames)
    if scroll and not typing and f.text>=.12 and f.height>0 and len(frames)>=2:
        prev=frames[-2]
        if prev.text>=.12 and prev.height>0 and abs(prev.height-f.height)<=max(3,f.height*.25):
            return "疑似阅读","中","一边滚动一边看成行的文字"
    if moving and not scroll and not high and (not typing or f.text<.08):
        return "疑似视频","中","画面一直在变，操作很少"
    if not (scroll or high or typing) and local_motion(frames):
        return "疑似视频","弱","有一块画面一直在变，可能是视频或动画"
    # Narrow editor panes on ultrawide displays can fill just one patch column.
    if typing and f.height>0 and f.text>=.08 and not moving:
        return "疑似编辑","较强" if f.text>=.12 else "中","看着文字，一直在打字"
    if f.text>=.12 and f.height>0:
        if high and not scroll:return "交互密集","中","有文字，操作很密集"
        if not typing and not moving and f.change<0 and not scroll:
            return "疑似阅读","弱","画面上是成行的文字，还在继续观察"
        if not moving and (scroll and f.change<.35 or 0<=f.change<.15):
            return "疑似阅读","中","画面上是成行的文字，"+("刚滚动过" if scroll else "没怎么变化")
    if high:return "交互密集","中","一直在密集操作"
    return "未知","不足","暂时看不出在做什么"


def unit(x):
    return max(0.,min(1.,x))


def logical_height(height,dpi=96):
    if height<=0:return -1.
    scale=max(.75,min(4.,(dpi or 96)/96.))
    return height/scale


def local_text_density(f):
    if not f or f.text<.08:return 0.
    return min(1.,f.density/max(.08,f.text))


class TextBaseline:
    """Personal reading font-size and local text-density baseline (numeric bins only)."""
    READY_FRAMES=180
    MEASURE=2  # line height now includes the tall and hanging parts of Latin letters

    def __init__(self,saved=None):
        saved=saved or {}
        if saved.get("measure")!=self.MEASURE:saved={}
        self.count=int(saved.get("count",0))
        self.heights={int(k):float(v) for k,v in saved.get("heights",{}).items() if 5<=int(k)<=42 and v>0}
        self.density_mean=float(saved.get("density_mean",0.))
        self.local_mean=float(saved.get("local_mean",0.))

    def snapshot(self):
        return dict(
            measure=self.MEASURE,
            count=self.count,
            heights={str(k):round(v,2) for k,v in sorted(self.heights.items()) if v>=.1},
            density_mean=round(self.density_mean,4),
            local_mean=round(self.local_mean,4),
        )

    def reset(self):
        self.count=0
        self.heights.clear()
        self.density_mean=self.local_mean=0.

    @property
    def ready(self):
        return self.count>=self.READY_FRAMES and bool(self.heights)

    def percentile(self,q):
        total=sum(self.heights.values())
        if total<=0:return None
        target=total*q
        acc=0.
        for h in sorted(self.heights):
            acc+=self.heights[h]
            if acc>=target:return float(h)
        return float(max(self.heights))

    @property
    def median_height(self):
        return self.percentile(.5)

    def observe(self,f,dpi=96):
        if not f or f.text<.12 or f.height<=0:return
        lh=logical_height(f.height,dpi)
        if not (5<=lh<=42):return
        bucket=max(5,min(42,round(lh)))
        # Gentle decay after ~1 hour of reading keeps the baseline responsive to display/zoom changes.
        if sum(self.heights.values())>=3600:
            for k in list(self.heights):
                self.heights[k]*=.995
                if self.heights[k]<.05:del self.heights[k]
        self.heights[bucket]=self.heights.get(bucket,0.)+1.
        self.count+=1
        alpha=1./min(self.count,600)
        ld=local_text_density(f)
        if self.count==1:
            self.density_mean=f.density
            self.local_mean=ld
        else:
            self.density_mean=(1-alpha)*self.density_mean+alpha*f.density
            self.local_mean=(1-alpha)*self.local_mean+alpha*ld

    def classify(self,f,dpi=96):
        """Return (is_dense, is_small, small_score, dense_score, relative_small)."""
        if not f:return False,False,0.,0.,False
        lh=logical_height(f.height,dpi)
        ld=local_text_density(f)
        abs_small=0<lh<=12.
        abs_small_score=unit((15.-lh)/10.) if lh>0 else 0.
        rel_small=False
        rel_small_score=0.
        med=self.median_height if self.ready else None
        if med is not None and lh>0:
            small_gate=min(med*.85,med-1.5)
            rel_small=lh<=small_gate
            rel_small_score=unit((med-lh)/max(2.5,med*.25))
        is_small=abs_small or rel_small
        small_score=max(abs_small_score,rel_small_score) if rel_small else (.65*abs_small_score+.35*rel_small_score if med else abs_small_score)

        # Calibrated ultrawide-safe absolute dense gate + personal relative density gate.
        abs_dense=(f.density>=.14 or (f.text>=.22 and ld>=.34) or (f.text>=.25 and is_small))
        rel_dense=False
        if self.ready and f.text>=.18:
            rel_dense=(ld>=max(.30,self.local_mean*1.15)
                       or f.density>=max(.11,self.density_mean*1.25)
                       or rel_small)
        is_dense=abs_dense or rel_dense
        # Normalized detail pressure: combines overall density, text-area local density, and coverage.
        global_score=unit(f.density/.26)
        local_score=unit((ld-.18)/.32)*unit(f.text/.35)
        dense_score=max(global_score,local_score)
        if self.ready and self.local_mean>0 and f.text>=.18:
            rel_d_score=unit((ld-self.local_mean*.95)/max(.12,self.local_mean*.35))*unit(f.text/.30)
            dense_score=max(dense_score,.85*rel_d_score)
        return is_dense,is_small,small_score,dense_score,rel_small


def glow(level):
    """How strongly the monitor setting (0-1) carries a bright page. Unknown counts as a typical 70 %."""
    return .3+.9*(.7 if level is None else level)


def visual_rate(f,night,delta,changes,*,baseline=None,dpi=96,backlight=None):
    """Extra load seconds per second. The hardest pages reach about .5, plain ones stay under .05."""
    area=.6*f.bright+.25*unit((f.median-.35)/.65)+.15*unit((f.p90-.7)/.3)
    glare=unit((f.contrast-.65)/.35)
    bright=((.19 if night else .115)*area+.03*unit(delta or 0)+.025*glare*(.3+.7*area))*glow(backlight)
    if baseline is not None:
        _,_,small,dense_score,_=baseline.classify(f,dpi)
    else:
        lh=logical_height(f.height,dpi)
        small=unit((15-lh)/10) if lh>0 else 0
        ld=local_text_density(f)
        dense_score=max(unit(f.density/.28),unit((ld-.20)/.32)*unit(f.text/.38))
    detail=(.16*dense_score+.06*unit(f.text/.50))*(.6+.6*small)+.10*unit(f.faint/.4)
    motion=.15*unit((.8*sum(changes)/len(changes)+.2*max(changes)-.12)/.65)
    color=.015*unit((f.saturation-.5)*2)+.01*night*area*unit(-4*f.tint)
    return dict(bright=bright,detail=detail,motion=motion,color=color)


REASONS={"switching":"等待前台屏幕稳定","hdr_fallback":"HDR 暂不可用 · 输入与时间估算，自动重试","system_busy":"系统忙碌或演示，采样暂停","locked":"桌面锁定",
         "no_update":"桌面未更新，沿用同窗口静态特征",
         "trial_focus":"测试窗口已切走或未在主屏最大化","duplicate":"没有新样本",
         "restarting":"显示切换，正在恢复","timeout":"超时或无新帧","other_monitor":"前台不在主屏，观看屏幕未知",
         "black":"全黑或保护画面","shared_display":"排除窗口或无法隔离",
         "protected_content":"受保护内容","hdr_or_unknown":"HDR 或色彩空间未确认",
         "capture_disabled":"已停止采样","sustained_overhead":"处理超时，已停止",
         "screen_permission":"没有录屏权限，其他功能照常",
         "display_changed":"显示器已改变","off":"采样关闭","waiting":"等待样本"}


def fmt(n):
    return f"{int(n)//60}:{int(n)%60:02d}"


class Signals:
    """Credit each observed second once. No backfilling over missing samples."""
    def __init__(self,day,history=None,text_baseline=None):
        self.day=str(day)
        self.today=Counter(history or {})
        self.round=Counter()
        self.text_baseline=TextBaseline(text_baseline)
        self.last_dpi=96
        self.last_dense=False
        self.last_small=False
        self.last_rel_small=False
        self.frames=deque(maxlen=3)
        self.recent=deque(maxlen=60)
        self.scene=("未知","不足","等待检测")
        self.status="采样关闭"
        self.frame=None
        self.stamp=self.last=None
        self.run=self.pause=0
        self.baseline={}
        self.delta=None
        self.front="未知"
        self.level="unknown"
        self.since=None
        self.last_valid=None
        self.pad="未知"
        self.input_text="等待输入"
        self.motion="未知"
        self.still=0
        self.changes=deque(maxlen=10)
        self.clear()

    def clear(self):
        self.still=0
        self.anchor=False
        self.cached=self.exposure=None
        self.rates={}
        self.changes.clear()
        self.misses=0
        self.frames.clear()
        self.recent.clear()
        self.run=self.pause=0
        self.stamp=self.frame=self.since=None
        self.motion="未知"

    def tick(self,now,ctx,level,s,pad,scroll,sample,front,night=False,reset=False,*,allow_full=False,dpi=96,backlight=None):
        if self.last==now:return
        self.last_dpi=dpi or 96
        if str(now.date())!=self.day:
            self.day=str(now.date())
            self.today.clear()
        if reset:self.round.clear()
        if (reset or front!=self.front or self.last is None or
                (now-self.last).total_seconds()!=1):
            self.clear()
        self.last=now
        self.front=front
        self.level=level
        if ctx in {"locked","sleep","missing","rest"}:
            self.clear()
            self.scene=("未知","不足","休息或观测暂停")
            self.status="暂停观测"
            return
        stamp,f,reason=sample
        if f and stamp==self.stamp:
            f,reason=None,"duplicate"
        if ctx in {"unknown","muted"} or (ctx in {"fps","fight","busy"} and not allow_full):
            stamp,f,reason=0,None,"前台未确认或已排除"
        if not f and reason=="no_update" and stamp==self.stamp:reason="duplicate"
        held=not f and reason=="no_update" and self.cached is not None
        self.misses=0 if f or held else self.misses+1
        transient=reason in ("timeout","duplicate") and self.misses<=2
        if not (f or held or transient):
            self.cached=None
            self.motion="未知"
            self.changes.clear()
            self.rates={}
        self.frame=f
        self.status="有效" if f else "无更新，等待首帧" if reason=="no_update" and not held else REASONS.get(reason,reason)
        self.pad="已连接" if pad>=0 else "不可用"
        own=ctx=="assistant"  # our own window: a picture like any other, but it says nothing about the user's habits
        valid=bool(s.valid)
        fallback=getattr(s,"session_slots",0) if valid else 0
        if not valid:
            self.input_text="输入未知"
        elif fallback>0:
            self.input_text=(f"受限前景 · 会话活动 {fallback*50} ms（管理员窗口）"
                             + (f"   手柄变化 {pad}" if pad>=0 else ""))
        else:
            self.input_text=(f"键盘释放 {s.releases}   点击 {s.clicks}   移动 {s.moving*50} ms   "
                             + (f"滚轮 {scroll*50} ms" if scroll>=0 else "滚轮未知")
                             + (f"   手柄变化 {pad}" if pad>=0 else ""))
        active=valid and bool(s.releases or s.clicks or s.moving or scroll>0 or fallback>0 or pad>0 or getattr(s,"pad_active",0)>0)
        static_frame=bool(f and (f.unchanged==1 or (f.change==0 and f.cluster<=0)))
        stationary=self.anchor and (static_frame or (reason=="no_update" and stamp!=self.stamp))
        quiet=(valid and not active and scroll==0 and getattr(s,"other_active",-1)==0
               and (pad==0 and getattr(s,"pad_active",-1)==0 or getattr(s,"no_pad",False)))
        self.still=self.still+1 if stationary and quiet else self.still if transient and quiet else 0
        self.anchor=bool(f or held or (transient and self.anchor))
        counts=Counter(observed=1,input=int(valid),high=int(level=="high"),
                       pad_observed=int(pad>=0),pad_engaged=int(pad>0 or getattr(s,"pad_active",0)>0),
                       wheel=int(valid and scroll>0),controller=int(pad>=0))
        if active and self.pause:
            counts["short_pause" if self.pause<=3 else "long_pause"]+=1
        self.run=self.run+1 if active else 0
        self.pause=self.pause+1 if valid and not active else 0
        self.recent.append((valid and s.releases>=1,valid and scroll>0))
        typing=sum(k for k,_ in list(self.recent)[-5:])>=2
        wheel=any(w for _,w in list(self.recent)[-3:])
        if f:
            self.frames.append(f)
            self.motion=motion_label(self.frames,wheel)
            counts["motion_"+self.motion]+=1
            self.since=self.since or now
            self.last_valid=now
            is_dense,is_small,_,_,rel_small=self.text_baseline.classify(f,self.last_dpi)
            self.last_dense=is_dense
            self.last_small=is_small
            self.last_rel_small=rel_small
            counts.update(coverage=1,bright=int(f.bright>=.60),dense=int(is_dense),
                          overlap=int(f.bright>=.60 and is_dense),
                          small=int(is_small),rel_small=int(rel_small),
                          dynamic=int(f.change>=.35),
                          measured_size=int(f.height>0),measured_change=int(f.change>=0))
            if not own:self.text_baseline.observe(f,self.last_dpi)
            n,total=self.baseline.get(night,(0,0.))
            self.delta=f.bright-total/n if n>=30 else None
            if not own:self.baseline[night]=(n+1,total+f.bright)
            self.cached=f
        elif held:
            counts["held"]+=1
            self.frames.clear()
            self.motion="静态沿用"
            if self.cached:
                is_dense,is_small,_,_,rel_small=self.text_baseline.classify(self.cached,self.last_dpi)
                self.last_dense=is_dense
                self.last_small=is_small
                self.last_rel_small=rel_small
        elif not transient:
            self.frames.clear()
            self.since=None
            self.last_dense=False
            self.last_small=False
            self.last_rel_small=False
        self.exposure=f
        if held:
            self.exposure=replace(self.cached,change=0,cluster=0,unchanged=1)
        if f or held:
            self.changes.append(max(0,f.change) if f else 0)
            raw=visual_rate(self.cached,night,self.delta,self.changes,baseline=self.text_baseline,dpi=self.last_dpi,backlight=backlight)
            self.rates={k:.75*self.rates.get(k,0)+.25*v for k,v in raw.items()}
        self.stamp=stamp
        if own:
            self.scene=("未知","不足","正在看歇一会")
            return
        evidence=(self.exposure,) if held else self.frames
        self.scene=recognize(evidence,typing,wheel,level=="high")
        if f and (not valid or scroll<0):
            self.scene=("未知","不足","输入缺失，无法区分滚动与画面运动")
        counts["scene_"+self.scene[0]]+=1
        if f:counts["covered_"+self.scene[0]]+=1
        if f and valid and scroll>=0:
            counts["joint"]+=1
            text_task=self.scene[0] in ("疑似阅读","疑似编辑") and self.scene[1]!="弱"
            if text_task:
                counts["reading_writing"]+=1
                counts["fine_text"]+=int(is_small)
                counts["active_text"]+=int(active)
                counts["bright_text"]+=int(f.bright>=.60)
            if self.scene[0]!=recognize(self.frames,False,False,False)[0]:
                counts["input_changed_scene"]+=1
        self.round.update(counts)
        self.today.update(counts)

    def joint_summary(self,today=False,brief=False):
        c=self.today if today else self.round
        if not c["joint"]:return ""
        scope="今日" if today else "本轮"
        line=f"{scope}联合检测 {fmt(c['joint'])}，疑似读写 {fmt(c['reading_writing'])}"
        if brief:return line
        return (line+f"（有操作 {fmt(c['active_text'])} · 小行高 {fmt(c['fine_text'])} · "
                f"大面积亮底 {fmt(c['bright_text'])}）\n"
                f"加入输入后，场景判断与仅看画面不同的时间为 {fmt(c['input_changed_scene'])}")

    def lines(self,today=False):
        c=self.today if today else self.round
        f=self.frame or self.exposure
        scene,confidence,why=self.scene
        def duration(k,base="coverage"):
            return fmt(c[k]) if c[base] else "未知"
        exposure=(f"亮区占主导 {duration('bright')}   密集行带 {duration('dense')}   重叠 {duration('overlap')}"
                  f"   小行高 {duration('small','measured_size')}   大幅变化 {duration('dynamic','measured_change')}")
        coverage=f"前台屏幕有效 {fmt(c['coverage'])} · 静态沿用 {fmt(c['held'])} / 观测 {fmt(c['observed'])}"
        if f:
            lh=logical_height(f.height,self.last_dpi)
            med=self.text_baseline.median_height if self.text_baseline.ready else None
            height=f"{lh:.0f} px" if lh>0 else "未知"
            if lh>0 and med is not None:
                tag=" · 相对偏小" if self.last_rel_small else ""
                height+=f"（个人常态 {med:.0f} px{tag}）"
            ld=local_text_density(f)
            change=f"{f.change:.0%}" if f.change>=0 else "未知"
            delta=f"{self.delta*100:+.0f} 个百分点" if self.delta is not None else "学习中（至少 30 帧）"
            coverage+=f"   {self.since:%H:%M:%S} – {self.last_valid:%H:%M:%S}   {f.source} · {f.mode}"
            detail=(f"亮度 P10/50/90   {f.p10:.0%} / {f.median:.0%} / {f.p90:.0%}   亮区 {f.bright:.0%}   "
                    f"{'浅底' if f.median>.65 else '深底' if f.median<.35 else '混合'}   同时段基线差 {delta}\n"
                    f"局部明暗差 {f.contrast:.0%}   饱和度 {f.saturation:.0%}   红蓝差 {f.tint:+.2f}   变化块 {change} · {self.motion}\n"
                    f"类文字块 {f.text:.0%}   全局行带 {f.density:.0%} · 文字区内部密度 {ld:.0%}   行高 {height}")
        else:
            detail="画面未知 · "+self.status
            if self.last_valid:detail+=f"   上次有效 {self.last_valid:%H:%M:%S}"
        level={"unknown":"未知","low":"低","normal":"常规","elevated":"偏高","high":"高"}[self.level]
        recent=("有滚动" if any(w for _,w in self.recent) else "未见滚动") if self.recent and self.level!="unknown" else "未知"
        inputs=(f"输入 {level}   高输入 {duration('high','input')}   连续操作 {self.run} 秒   "
                f"滚动 {duration('wheel','input')}（近一分钟{recent}）\n"
                f"停顿 ≤3 秒 / 更长   {c['short_pause']} / {c['long_pause']} 次   手柄 {self.pad}")
        inputs+="\n"+self.input_text+f"   手柄操作 {duration('pad_engaged','pad_observed')}"
        if self.still:inputs+=f"   静止无操作 {self.still} 秒"
        if c["coverage"]:
            coverage+="\n"+"   ".join(k.removeprefix("疑似")+" "+fmt(c["covered_"+k])
                                for k in ("疑似阅读","疑似编辑","疑似视频","交互密集","未知"))
        return [f"{scene} · 证据{confidence}   {why}   |   前台 {self.front}",
                coverage,detail,exposure,inputs]
