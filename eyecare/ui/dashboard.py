"""Display-only, bounded observations. Never used to credit visual load."""
from collections import deque
from dataclasses import dataclass
from datetime import datetime

from eyecare.core.live import GAMES, LABEL
from eyecare.core.vision import fmt


@dataclass(frozen=True)
class Reading:
    stamp: datetime
    title: str
    evidence: str
    source: str
    level: str
    input_text: str
    values: tuple
    detail: str


class Dashboard:
    def __init__(self):
        self.latest=None
        self.history=deque(maxlen=60)
        self.immersive_reason=""

    def clear(self):
        self.latest=None
        self.history.clear()
        self.immersive_reason=""

    def observe(self,m,signals,s,pad,controller,state):
        ctx=m.ctx
        if ctx=="assistant":return
        if ctx in {"locked","sleep","missing"} or m.rest:
            self.clear()
            return
        now=m.u.now
        if self.latest:
            gap=int((now-self.latest.stamp).total_seconds())
            if gap<=0:return
            self.history.extend([(None,)*4]*min(60,gap-1))
        frame=signals.exposure
        title,confidence,why=signals.scene
        source=signals.status
        if frame:
            source=frame.source+" · "+frame.mode+(" · 静态沿用" if signals.frame is None else "")
        if ctx!="immersive":self.immersive_reason=""
        if ctx in GAMES:
            if ctx=="immersive":
                if controller:self.immersive_reason="检测到手柄操作"
                elif state and (state.full or state.confined) and not self.immersive_reason:
                    self.immersive_reason=("全屏" if state.full else "鼠标限制在窗口内")+" · 已启用沉浸保护"
                why=self.immersive_reason or "近期检测到沉浸式操作，继续保护"
                title="沉浸模式"
            else:
                title=LABEL[ctx]+"游戏"
                why="前台匹配游戏名单"
            title+="  ·  "+fmt(m.game_session_s)
            why+=f"  ·  本段高强度输入 {fmt(m.game_high)}"
        elif ctx in {"busy","muted","unknown"}:
            title,why={
                "busy":("全屏或演示保护","系统限制通知或前台占满屏幕，暂缓提醒"),
                "muted":("应用例外","前台匹配静默规则"),
                "unknown":("正在确认前台","窗口正在切换或无法验证"),
            }[ctx]
        elif ctx=="video":
            title,why="疑似视频",signals.motion+"，近期输入较少"
        elif title=="未知":
            title=signals.front if signals.front!="未知" else "等待识别"
            why=("已获得画面，暂未识别出稳定的使用模式" if frame else "按前台类别和输入估算")
        else:
            why=f"证据{confidence} · {why}"
        fallback=getattr(s,"session_slots",0) if s.valid else 0
        turns=max(0,getattr(s,"turns",0)) if s.valid else 0
        mouse=min(1.25,.45*min(1,s.moving/18)+.80*min(1,turns/7))
        keyboard=(min(1,(fallback/20.)**2.2*1.35) if fallback>0 else
                  min(1,s.releases/8+s.clicks/4+mouse)) if s.valid else None
        gamepad=min(1,pad/8) if pad>=0 else None
        activity=max((v for v in (keyboard,gamepad) if v is not None),default=None)
        level={"low":"低","normal":"常规","elevated":"偏高","high":"高"}.get(m.level,"校准中" if s.valid else "不可用")
        if not s.valid:input_text="键鼠数据不可用"
        elif fallback>0:input_text=f"受限前景 · 会话活动 {fallback*50} ms（仅时段统计）"
        else:input_text=f"键盘 {s.releases} 次 · 点击 {s.clicks} 次 · 移动 {s.moving*50} ms"
        if pad>=0:input_text+=f" · 手柄{'操作中' if controller else '已连接'}（变化 {pad} 次）"
        values=(activity,frame.bright if frame else None,frame.text if frame else None,
                frame.change if frame and frame.change>=0 else None)
        self.history.append(values)
        detail=""
        if frame and frame.height>0:detail=f"文字行高约 {frame.height:.0f} px"
        if frame and signals.delta is not None:detail+=f"  亮区较基线 {signals.delta:+.0%}"
        self.latest=Reading(now,title,why,source,level,input_text,values,detail.strip())
