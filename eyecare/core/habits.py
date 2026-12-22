"""Aggregate local preferences. Eligibility is always evaluated before scoring."""
from eyecare.core.daylight import options

FACTORS={"input":"输入","bright":"亮区","detail":"细节","motion":"动态","color":"颜色"}


def bound(value,low=.75,high=1.35):
    return round(max(low,min(high,value)),3)


class Habits:
    def __init__(self,saved=None):
        saved=saved or {}
        self.sensitivity=bound(saved.get("sensitivity",1.))
        self.weights={k:bound(saved.get("weights",{}).get(k,1.),0 if k=="color" else .5)
                      for k in FACTORS}
        self.delay=saved.get("delay",{})
        self.activities=saved.get("activities",{})
        self.recent=saved.get("recent",[])[-3:]

    def snapshot(self):
        return dict(sensitivity=self.sensitivity,weights=self.weights,delay=self.delay,
                    activities=self.activities,recent=self.recent)

    def reset_order(self):
        self.activities.clear()
        self.recent.clear()

    def record(self,name,event):
        counts=self.activities.setdefault(name,{})
        counts[event]=counts.get(event,0)+1
        if event in ("offer","start","complete"):
            self.recent=([v for v in self.recent if v!=name]+[name])[-3:]

    def rank(self,c,now,seconds,*,dominant_dim=None,night=False,long_session=False,short_burst=False,preferred=None):
        def affinity(a):
            name=a["name"]
            bonus=0.
            if preferred and name in preferred:
                idx=preferred.index(name)
                bonus+=max(.4,1.6-.35*idx)
            if dominant_dim=="near" and ("远眺" in name or "窗外" in name):
                bonus+=1.2
            elif dominant_dim=="glare":
                if "闭眼静坐" in name:bonus+=1.35 if night else .85
                elif "闭眼" in name:bonus+=.45
            elif dominant_dim in ("cumulative","dynamic") and (long_session or seconds>=90):
                if "走动" in name:bonus+=1.35
                elif "肩颈" in name:bonus+=1.0
            if long_session:
                if "走动" in name:bonus+=1.1
                elif "肩颈" in name:bonus+=.8
            if short_burst:
                if "肩颈" in name:bonus+=1.1
                elif "眨眼" in name or "短暂闭眼" in name:bonus+=.85
            return bonus

        def score(a):
            name=a["name"]
            row=self.activities.get(name,{})
            starts=row.get("start",0)
            offered=row.get("offer",0)
            history=min(1,(starts+1)/(offered+2))+(row.get("complete",0)+1)/(starts+2)
            history-=min(1.5,row.get("replace",0)/(offered+1)*2)
            penalty=(1,2,6)[self.recent.index(name)-len(self.recent)] if name in self.recent else 0
            match=abs(min(60,seconds)-a["seconds"])/20
            return history+2*a.get("preference",0)+affinity(a)-match-penalty
        return sorted(options(c,now),key=score,reverse=True)

    def tune(self,response,dominant):
        direction={"early":-1,"late":1,"tired":1}.get(response,0)
        self.sensitivity=bound(self.sensitivity+.03*direction)
        if dominant in self.weights:
            low=0 if dominant=="color" else .5
            self.weights[dominant]=bound(self.weights[dominant]+.04*direction,low)

    def inconvenience(self,context):
        self.delay[context]=min(60,self.delay.get(context,0)+5)

    def comfort(self,context):
        if context in self.delay:
            value=self.delay[context]-5
            if value>0:self.delay[context]=value
            else:del self.delay[context]

    def scale(self,rates,sensitivity=1.):
        scaled={k:v*self.weights[k]*sensitivity for k,v in (rates or {}).items()}
        divisor=max(1,sum(scaled.values())/.45)
        return {k:v/divisor for k,v in scaled.items()}

    def summary(self):
        favorite=max(self.activities,key=lambda k:self.activities[k].get("complete",0),default=None)
        note="常完成 "+favorite if favorite and self.activities[favorite].get("complete") else "偏好学习中"
        weights="  ".join(f"{v} ×{self.weights[k]:.2f}" for k,v in FACTORS.items())
        from eyecare.core.focus import LABEL
        delays=" · ".join(f"{LABEL.get(k,k)}多等 {v} 秒" for k,v in self.delay.items())
        if delays:note+=" · "+delays
        return f"个人灵敏度 ×{self.sensitivity:.2f} · {note}\n{weights}"
