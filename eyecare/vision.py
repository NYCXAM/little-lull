"""Local scalar summaries. Nothing here reads a title, key identity or image."""
from collections import Counter,deque
from dataclasses import dataclass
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

    @classmethod
    def parse(cls,line):
        return cls(*map(float,line.split()))


def recognize(frames,typing,scroll,high):
    if not frames:
        return ("交互密集","中","持续高输入") if high else ("未知","不足","缺少有效画面")
    f=frames[-1]
    moving=sum(v.change>=.35 for v in frames)>=2
    if moving and not scroll and not high and (not typing or f.text<.08):
        return "疑似视频","中","连续大范围变化，输入较少"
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


REASONS={"restarting":"显示切换，正在恢复","timeout":"超时或无新帧","other_monitor":"前台不在主屏，观看屏幕未知",
         "black":"全黑或保护画面","shared_display":"排除窗口或无法隔离",
         "protected_content":"受保护内容","hdr_or_unknown":"HDR 或色彩空间未确认",
         "capture_disabled":"已停止采样","sustained_overhead":"处理超时，已停止",
         "display_changed":"显示器已改变","off":"采样关闭","waiting":"等待样本"}


class Monitor:
    """One finite, explicitly started trial. A single latest-value slot, no frame queue."""
    def __init__(self,c,seconds=3600):
        env=os.environ.copy()
        excluded=set(c["exclude"]+c.get("capture_exclude",[])+c["apps"]["fps"]+c["apps"]["fight"])
        env["EYE_EXCLUSIONS"]="|".join(sorted(excluded))
        self.latest=(0,None,"waiting")
        self.proc=subprocess.Popen([str(BENCH/"bench.exe"),"--enable","dxgi","0","1",
                                    str(seconds),"1000","--features"],cwd=BENCH,env=env,
                                   stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,
                                   creationflags=subprocess.CREATE_NO_WINDOW)
        self.thread=threading.Thread(target=self.consume,daemon=True)
        self.thread.start()

    def consume(self):
        try:
            for line in self.proc.stdout:
                code=line.strip()
                f=None if code in REASONS else Frame.parse(code)
                self.latest=(time.monotonic(),f,"" if f else code)
            error=self.proc.stderr.read().strip().removeprefix("blocked: ")
            if re.fullmatch(r"HRESULT [0-9A-F]{8}",error):
                reason="图形接口异常 · "+error
            elif error in REASONS:reason=error
            elif error or self.proc.wait():reason="采样异常 · "+str(self.proc.returncode)
            else:reason="本次采样结束"
            self.latest=(0,None,reason)
        except (ValueError,OSError):
            self.latest=(0,None,"采样协议异常，请重建 benchmark")
            self.proc.terminate()

    def sample(self):
        stamp,f,reason=self.latest
        if stamp and time.monotonic()-stamp>1.65:return stamp,None,"timeout"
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

    def clear(self):
        self.frames.clear()
        self.recent.clear()
        self.run=self.pause=0
        self.stamp=self.frame=self.since=None

    def tick(self,now,ctx,level,s,pad,scroll,sample,front,night=False,reset=False):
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
        if ctx in {"unknown","muted","fps","fight"}:
            stamp,f,reason=0,None,"前台未确认或已排除"
        self.frame=f
        self.status=REASONS.get(reason,reason)
        self.pad="已连接" if pad>=0 else "不可用"
        valid=bool(s.valid)
        self.input_text=(f"键盘释放 {s.releases}   点击 {s.clicks}   移动 {s.moving*50} ms   "
                         + (f"滚轮 {scroll*50} ms" if scroll>=0 else "滚轮未知")
                         + (f"   手柄变化 {pad}" if pad>=0 else "")) if valid else "输入未知"
        active=valid and bool(s.releases or s.clicks or s.moving or scroll>0 or pad>0)
        counts=Counter(observed=1,input=int(valid),high=int(level=="high"),
                       wheel=int(valid and scroll>0),controller=int(pad>=0))
        if active and self.pause:
            counts["short_pause" if self.pause<=3 else "long_pause"]+=1
        self.run=self.run+1 if active else 0
        self.pause=self.pause+1 if valid and not active else 0
        self.recent.append((valid and s.releases>=1,valid and scroll>0))
        typing=sum(k for k,_ in list(self.recent)[-5:])>=2
        wheel=any(w for _,w in list(self.recent)[-3:])
        if f:
            if stamp!=self.stamp:self.frames.append(f)
            self.since=self.since or now
            self.last_valid=now
            counts.update(coverage=1,bright=int(f.bright>=.60),dense=int(f.density>=.20),
                          overlap=int(f.bright>=.60 and f.density>=.20),
                          small=int(0<f.height<=12),dynamic=int(f.change>=.35),
                          measured_size=int(f.height>0),measured_change=int(f.change>=0))
            n,total=self.baseline.get(night,(0,0.))
            self.delta=f.bright-total/n if n>=30 else None
            if stamp!=self.stamp:self.baseline[night]=(n+1,total+f.bright)
        else:
            self.frames.clear()
            self.since=None
        self.stamp=stamp
        self.scene=recognize(self.frames,typing,wheel,level=="high")
        counts["scene_"+self.scene[0]]+=1
        self.round.update(counts)
        self.today.update(counts)

    def lines(self,today=False):
        c=self.today if today else self.round
        f=self.frame
        scene,confidence,why=self.scene
        def duration(k,base="coverage"):
            return fmt(c[k]) if c[base] else "未知"
        exposure=(f"亮区占主导 {duration('bright')}   密集行带 {duration('dense')}   重叠 {duration('overlap')}"
                  f"   小行高 {duration('small','measured_size')}   大幅变化 {duration('dynamic','measured_change')}")
        coverage=f"主屏有效 {fmt(c['coverage'])} / 观测 {fmt(c['observed'])}"
        if f:
            height=f"{f.height:.0f} px" if f.height>0 else "未知"
            change=f"{f.change:.0%}" if f.change>=0 else "未知"
            delta=f"{self.delta*100:+.0f} 个百分点" if self.delta is not None else "学习中（至少 30 帧）"
            coverage+=f"   {self.since:%H:%M:%S} – {self.last_valid:%H:%M:%S}   DXGI · SDR"
            detail=(f"亮度 P10/50/90   {f.p10:.0%} / {f.median:.0%} / {f.p90:.0%}   亮区 {f.bright:.0%}   "
                    f"{'浅底' if f.median>.65 else '深底' if f.median<.35 else '混合'}   同时段基线差 {delta}\n"
                    f"局部明暗差 {f.contrast:.0%}   饱和度 {f.saturation:.0%}   红蓝差 {f.tint:+.2f}   变化块 {change}\n"
                    f"类文字块 {f.text:.0%}   行带占比 {f.density:.0%}   行带中位高度 {height}")
        else:
            detail="画面未知 · "+self.status
            if self.last_valid:detail+=f"   上次有效 {self.last_valid:%H:%M:%S}"
        level={"unknown":"未知","low":"低","normal":"常规","high":"高"}[self.level]
        recent=("有滚动" if any(w for _,w in self.recent) else "未见滚动") if self.recent and self.level!="unknown" else "未知"
        inputs=(f"输入 {level}   高输入 {duration('high','input')}   连续操作 {self.run} 秒   "
                f"滚动 {duration('wheel','input')}（近一分钟{recent}）\n"
                f"停顿 ≤3 秒 / 更长   {c['short_pause']} / {c['long_pause']} 次   XInput {self.pad}")
        inputs+="\n"+self.input_text
        return [f"{scene} · 证据{confidence}   {why}   |   前台 {self.front}",
                coverage,detail,exposure,inputs]

BROWSERS={"chrome.exe","msedge.exe","firefox.exe","brave.exe","vivaldi.exe","opera.exe","arc.exe","zen.exe"}
