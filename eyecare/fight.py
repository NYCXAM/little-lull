"""Per-day SF6 totals. No event stream, input identities or foreground history."""
from collections import Counter

SF6="streetfighter6.exe"


class Fight:
    def __init__(self,day,totals=None):
        self.day=day
        self.counts=Counter(totals or {})
        self.last=None
        self.reset()

    def reset(self):
        self.quiet=0
        self.since_press=None
        self.slot=None
        self.sent=False

    def tick(self,now,eligible,s,pad,slot):
        if self.day!=now.date():
            self.day=now.date()
            self.counts.clear()
        if not self.last or (now-self.last).total_seconds()!=1 or slot!=self.slot:
            self.reset()
        self.last=now
        if not eligible:
            self.reset()
            return False
        self.counts["foreground"]+=1
        active=getattr(s,"pad_active",-1)
        other=getattr(s,"other_active",-1)
        if slot<0 or pad<0 or active<0:
            self.counts["unavailable"]+=1
            self.reset()
            return False
        self.slot=slot
        self.counts["connected"]+=1
        self.counts["active"]+=int(bool(active or pad))
        self.counts["changes"]+=pad
        if not s.valid or other<0:
            self.reset()
            return False
        if active or pad:
            self.since_press=0
            self.quiet=0
            self.sent=False
            return False
        if self.since_press is None:return False
        self.since_press+=1
        if self.since_press>60:
            self.reset()
            return False
        self.quiet=0 if other else self.quiet+1
        if self.quiet==10:self.counts["pauses"]+=1
        return self.quiet>=10 and not self.sent

    def summary(self):
        c=self.counts
        if not c["foreground"]:return "街霸 6 · 尚无新版前台记录"
        return (f"街霸 6 · 今日前台 {c['foreground']} 秒，XInput 可用 {c['connected']} 秒，"
                f"有操作 {c['active']} 秒，按键状态变化 {c['changes']} 次（每秒上限 30）\n"
                f"停手满 10 秒 {c['pauses']} 次，到期后提示 {c['shown']} 次，安全检查未通过 {c['blocked']} 次")
