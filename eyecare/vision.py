"""Local scalar summaries. Nothing here reads a title, key identity or image."""
from collections import Counter,deque
from dataclasses import dataclass,replace
import os
import re
from pathlib import Path
import subprocess
import threading
import time

BENCH=Path(__file__).resolve().parents[1]/"benchmark"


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
    mode:str="SDR"

    @classmethod
    def parse(cls,line):
        return cls(*map(float,line.split()))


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
        return ("交互密集","中","持续高输入") if high else ("未知","不足","缺少有效画面")
    f=frames[-1]
    moving=sustained_motion(frames)
    if scroll and not typing and f.text>=.12 and f.height>0 and len(frames)>=2:
        prev=frames[-2]
        if prev.text>=.12 and prev.height>0 and abs(prev.height-f.height)<=max(3,f.height*.25):
            return "疑似阅读","中","滚动前后均有相近大小的成行文字"
    if moving and not scroll and not high and (not typing or f.text<.08):
        return "疑似视频","中","连续大范围变化，输入较少"
    if not (scroll or high or typing) and local_motion(frames):
        return "疑似视频","弱","同一区域连续变化，文字少，可能是动画"
    # Narrow editor panes on ultrawide displays can fill just one patch column.
    if typing and f.height>0 and f.text>=.08 and not moving:
        return "疑似编辑","较强" if f.text>=.12 else "中","局部成行文字与连续键入"
    if f.text>=.12 and f.height>0:
        if high and not scroll:return "交互密集","中","成行文字与高输入"
        if not typing and not moving and f.change<0 and not scroll:
            return "疑似阅读","弱","成行文字，尚无连续画面"
        if not moving and (scroll and f.change<.35 or 0<=f.change<.15):
            return "疑似阅读","中","成行文字，"+("近期滚动" if scroll else "画面稳定")
    if high:return "交互密集","中","持续高输入"
    return "未知","不足","文字或动态证据不足"


def unit(x):
    return max(0.,min(1.,x))


def visual_rate(f,night,delta,changes):
    """Extra load seconds per second. Contrast shares the highlight budget."""
    area=.6*f.bright+.25*unit((f.median-.35)/.65)+.15*unit((f.p90-.7)/.3)
    glare=unit((f.contrast-.65)/.35)
    bright=(.14 if night else .09)*area+.03*unit(delta or 0)+.02*glare*(.3+.7*area)
    small=unit((15-f.height)/10) if f.height>0 else 0
    detail=(.095*unit(f.density/.32)+.055*unit(f.text/.55))*(.7+.3*small)
    motion=.09*unit((.8*sum(changes)/len(changes)+.2*max(changes)-.12)/.65)
    color=.012*unit((f.saturation-.5)*2)+.008*night*area*unit(-4*f.tint)
    return dict(bright=bright,detail=detail,motion=motion,color=color)


REASONS={"switching":"等待前台屏幕稳定","hdr_fallback":"HDR 暂不可用 · 输入与时间估算，自动重试","system_busy":"系统忙碌或演示，采样暂停","locked":"桌面锁定",
         "no_update":"桌面未更新，沿用同窗口静态特征",
         "trial_focus":"测试窗口已切走或未在主屏最大化","duplicate":"没有新样本",
         "restarting":"显示切换，正在恢复","timeout":"超时或无新帧","other_monitor":"前台不在主屏，观看屏幕未知",
         "black":"全黑或保护画面","shared_display":"排除窗口或无法隔离",
         "protected_content":"受保护内容","hdr_or_unknown":"HDR 或色彩空间未确认",
         "capture_disabled":"已停止采样","sustained_overhead":"处理超时，已停止",
         "display_changed":"显示器已改变","off":"采样关闭","waiting":"等待样本"}


class Monitor:
    """Explicitly authorized local monitor. A single latest-value slot, no frame queue."""
    def __init__(self,c,seconds=0,*,trial_pid=None):
        env=os.environ.copy()
        if trial_pid is None:env["EYE_FOLLOW"]="1"
        env["EYE_LOCAL_MOTION"]="1"
        env["EYE_SCOPE_WINDOW"]="1"
        if trial_pid is not None:env["EYE_TRIAL_PID"]=str(trial_pid)
        else:env["EYE_FULLSCREEN"]="1"
        excluded=set(c["exclude"]+c.get("capture_exclude",[]))
        if trial_pid is not None or not c.get("capture_games"):
            excluded.update(c["apps"]["fps"]+c["apps"]["fight"])
        env["EYE_EXCLUSIONS"]="|".join(sorted(excluded))
        self.latest=(0,None,"waiting",None)
        self.proc=subprocess.Popen([str(BENCH/("bench_follow.exe" if trial_pid is None else "bench.exe")),"--enable","dxgi","0","1",
                                    str(seconds),"1000","--features"],cwd=BENCH,env=env,
                                   stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,
                                   creationflags=subprocess.CREATE_NO_WINDOW)
        self.thread=threading.Thread(target=self.consume,daemon=True)
        self.thread.start()

    def consume(self):
        try:
            for line in self.proc.stdout:
                code=line.strip()
                owner=None
                if code.startswith("@"):
                    token,code=code.split(" ",1)
                    owner=int(token[1:])
                mode="SDR"
                if code.startswith(("hdr_","sdr_")) and " " in code:
                    tag,code=code.split(" ",1)
                    mode=("HDR（相对估算）" if tag.startswith("hdr") else "SDR")+(" · 前台区域" if tag.endswith("roi") else " · 整屏回退")
                f=None if code in REASONS else replace(Frame.parse(code),mode=mode)
                self.latest=(time.monotonic(),f,"" if f else code,owner)
            error=self.proc.stderr.read().strip().removeprefix("blocked: ")
            if re.fullmatch(r"HRESULT [0-9A-F]{8}",error):
                reason="图形接口异常 · "+error
            elif error in REASONS:reason=error
            elif error or self.proc.wait():reason="采样异常 · "+str(self.proc.returncode)
            else:reason="本次采样结束"
            self.latest=(0,None,reason,None)
        except (ValueError,OSError,TypeError):
            self.latest=(0,None,"采样协议异常，请重建 benchmark",None)
            if self.proc.poll() is None:self.proc.terminate()
            self.proc.wait()

    def sample(self,hwnd=None):
        stamp,f,reason,owner=self.latest
        if hwnd is not None and (f or reason=="no_update") and owner!=hwnd:
            return stamp,None,"前台窗口已切换，等待新帧"
        if stamp and (f or reason=="no_update") and time.monotonic()-stamp>1.65:return stamp,None,"timeout"
        return stamp,f,reason

    def close(self):
        if self.proc.poll() is None:self.proc.terminate()
        self.proc.wait()
        self.thread.join()
        self.proc.stdout.close()
        self.proc.stderr.close()


def fmt(n):
    return f"{int(n)//60}:{int(n)%60:02d}"


class Signals:
    """Credit each observed second once. No backfilling over missing samples."""
    def __init__(self,day,history=None):
        self.day=str(day)
        self.today=Counter(history or {})
        self.round=Counter()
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

    def tick(self,now,ctx,level,s,pad,scroll,sample,front,night=False,reset=False,*,allow_full=False):
        if self.last==now:return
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
        if ctx in {"locked","sleep","missing","rest","assistant"}:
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
        valid=bool(s.valid)
        self.input_text=(f"键盘释放 {s.releases}   点击 {s.clicks}   移动 {s.moving*50} ms   "
                         + (f"滚轮 {scroll*50} ms" if scroll>=0 else "滚轮未知")
                         + (f"   手柄变化 {pad}" if pad>=0 else "")) if valid else "输入未知"
        active=valid and bool(s.releases or s.clicks or s.moving or scroll>0 or pad>0 or getattr(s,"pad_active",0)>0)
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
            counts.update(coverage=1,bright=int(f.bright>=.60),dense=int(f.density>=.20),
                          overlap=int(f.bright>=.60 and f.density>=.20),
                          small=int(0<f.height<=12),dynamic=int(f.change>=.35),
                          measured_size=int(f.height>0),measured_change=int(f.change>=0))
            n,total=self.baseline.get(night,(0,0.))
            self.delta=f.bright-total/n if n>=30 else None
            self.baseline[night]=(n+1,total+f.bright)
            self.cached=f
        elif held:
            counts["held"]+=1
            self.frames.clear()
            self.motion="静态沿用"
        elif not transient:
            self.frames.clear()
            self.since=None
        self.exposure=f
        if held:
            self.exposure=replace(self.cached,change=0,cluster=0,unchanged=1)
        if f or held:
            self.changes.append(max(0,f.change) if f else 0)
            raw=visual_rate(self.cached,night,self.delta,self.changes)
            self.rates={k:.75*self.rates.get(k,0)+.25*v for k,v in raw.items()}
        self.stamp=stamp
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
                counts["fine_text"]+=int(0<f.height<=12)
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
            height=f"{f.height:.0f} px" if f.height>0 else "未知"
            change=f"{f.change:.0%}" if f.change>=0 else "未知"
            delta=f"{self.delta*100:+.0f} 个百分点" if self.delta is not None else "学习中（至少 30 帧）"
            coverage+=f"   {self.since:%H:%M:%S} – {self.last_valid:%H:%M:%S}   DXGI · {f.mode}"
            detail=(f"亮度 P10/50/90   {f.p10:.0%} / {f.median:.0%} / {f.p90:.0%}   亮区 {f.bright:.0%}   "
                    f"{'浅底' if f.median>.65 else '深底' if f.median<.35 else '混合'}   同时段基线差 {delta}\n"
                    f"局部明暗差 {f.contrast:.0%}   饱和度 {f.saturation:.0%}   红蓝差 {f.tint:+.2f}   变化块 {change} · {self.motion}\n"
                    f"类文字块 {f.text:.0%}   行带占比 {f.density:.0%}   行带中位高度 {height}")
        else:
            detail="画面未知 · "+self.status
            if self.last_valid:detail+=f"   上次有效 {self.last_valid:%H:%M:%S}"
        level={"unknown":"未知","low":"低","normal":"常规","elevated":"偏高","high":"高"}[self.level]
        recent=("有滚动" if any(w for _,w in self.recent) else "未见滚动") if self.recent and self.level!="unknown" else "未知"
        inputs=(f"输入 {level}   高输入 {duration('high','input')}   连续操作 {self.run} 秒   "
                f"滚动 {duration('wheel','input')}（近一分钟{recent}）\n"
                f"停顿 ≤3 秒 / 更长   {c['short_pause']} / {c['long_pause']} 次   XInput {self.pad}")
        inputs+="\n"+self.input_text+f"   手柄操作 {duration('pad_engaged','pad_observed')}"
        if self.still:inputs+=f"   静止无操作 {self.still} 秒"
        if c["coverage"]:
            coverage+="\n"+"   ".join(k.removeprefix("疑似")+" "+fmt(c["covered_"+k])
                                for k in ("疑似阅读","疑似编辑","疑似视频","交互密集","未知"))
        return [f"{scene} · 证据{confidence}   {why}   |   前台 {self.front}",
                coverage,detail,exposure,inputs]

BROWSERS={"chrome.exe","msedge.exe","firefox.exe","brave.exe","vivaldi.exe","opera.exe","arc.exe","zen.exe"}
