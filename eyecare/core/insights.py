"""Round contributions and a bounded, in-memory night highlight detector."""
from datetime import timedelta

LABELS=("基础时长","当日累积","键鼠输入","亮区","文字细节","画面变化","颜色","摄像头")
REASONS=("今天用眼已经很久","键鼠操作较多","画面偏亮","小字或文字较密","画面变化频繁","颜色较鲜艳","眨眼少或坐得近")
DIM_LABELS=dict(near="小字阅读",glare="画面偏亮",dynamic="画面变化",interaction="持续操作",cumulative="用眼时间")
ADVICE="夜间亮区持续偏高，可尝试调低显示器亮度或切换深色模式。"

def shares(usage):
    values=list(usage.contributions().values())
    total=sum(values) or 1
    return [(name,value/total) for name,value in zip(LABELS,values)]

def dominant(usage):
    values=list(usage.contributions().values())[1:]
    ranked=sorted(zip(values,REASONS),reverse=True)
    return "、".join(name for v,name in ranked[:2] if v>=max(1,sum(values)*.15))

def dominant_dimension_label(usage):
    dim=usage.dominant_dimension()
    return DIM_LABELS.get(dim,"用眼时间")


class Highlights:
    def __init__(self):
        self.count=0
        self.mean=0.
        self.last=None
        self.sent=None
        self.reset()

    def reset(self):
        self.run=0
        self.area=0.
        self.reference=None

    def tick(self,now,night,frame):
        if self.last is None or now-self.last!=timedelta(seconds=1):self.reset()
        self.last=now
        if not night or not frame:
            self.reset()
            return
        value=frame.bright
        if self.reference is None and self.count>=30:self.reference=self.mean
        if self.reference is not None and value>=max(.70,self.reference+.15):
            self.run+=1
            self.area+=(value-self.area)/self.run
        else:self.reset()
        self.count=min(3600,self.count+1)
        self.mean+=(value-self.mean)/self.count

    @property
    def label(self):
        return f"夜间高亮 · 已持续 {self.run//60} 分钟，平均亮区 {self.area:.0%}" if self.run>=180 else ""

    def advice(self,now):
        night=(now-timedelta(hours=12)).date()
        if self.label and self.last==now and self.sent!=night:
            self.sent=night
            return ADVICE
        return ""
