"""Static native Qt surfaces. The controller owns all refresh decisions."""
from collections import Counter
from PySide6.QtCore import Qt,QEvent,QObject,QRectF,QPointF
from PySide6.QtGui import QColor,QPainter,QPainterPath,QLinearGradient,QPen
from PySide6.QtWidgets import (QWidget,QDialog,QApplication,QVBoxLayout,QHBoxLayout,
                               QLabel,QPushButton,QProgressBar,QComboBox,QToolTip,QAbstractSpinBox,
                               QTabWidget,QFrame,QTableWidget,QTableWidgetItem,QHeaderView,QAbstractItemView)
from eyecare.core.daylight import daylight
from eyecare.core.recap import daily_recap, weekly_recap
from eyecare.core.vision import fmt
from eyecare.ui.timeline import TimelineWidget


class SignalChart(QWidget):
    """One minute, one column per second. Missing observations leave gaps."""
    labels=("输入强度","屏幕亮区","类文字块","画面变化")
    colors=("#237865","#b27a22","#755ba0","#3271a0")

    def __init__(self):
        super().__init__()
        self.setFixedHeight(93)
        self.samples=[]
        self.values=["—"]*4
        self.setToolTip("近 60 秒，每秒一列。空白表示无样本。输入强度按键鼠与手柄中较强的一项估计。")

    def sync(self,model):
        self.samples=list(model.history)
        current=model.latest
        self.values=["—" if v is None else f"{v:.0%}" for v in (current.values if current else [None]*4)]
        if current:self.values[0]=current.level
        self.setAccessibleName("，".join(k+" "+v for k,v in zip(self.labels,self.values)))
        self.update()

    def paintEvent(self,event):
        p=QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w=(self.width()+8)/4
        for i,(name,color) in enumerate(zip(self.labels,self.colors)):
            x=w*i
            p.setPen(Qt.NoPen)
            p.setBrush(QColor("#f2f6f5"))
            p.drawRoundedRect(QRectF(x,0,w-8,92),9,9)
            font=p.font()
            font.setPixelSize(12)
            font.setBold(False)
            p.setFont(font)
            p.setPen(QColor("#486660"))
            p.drawText(QRectF(x+10,6,w-24,18),Qt.AlignVCenter,name)
            font.setPixelSize(19)
            font.setBold(True)
            p.setFont(font)
            p.setPen(QColor(color))
            p.drawText(QRectF(x+10,24,w-24,28),Qt.AlignVCenter,self.values[i])
            dx=(w-27)/60
            p.fillRect(QRectF(x+10,81,w-28,1),QColor("#d2e2dd"))
            for j,values in enumerate(self.samples,60-len(self.samples)):
                if values[i] is None:continue
                height=1+min(1,max(0,values[i]))*26
                p.fillRect(QRectF(x+10+j*dx,82-height,max(1,dx-.35),height),QColor(color))
        p.end()


class LoadChart(QWidget):
    """Proportional strip and aligned legend, also exposed as accessible text."""
    colors=("#43786e","#bc8750","#5778a9","#d49e42","#8673a9","#54939f","#ad6a72")

    def __init__(self):
        super().__init__()
        self.setFixedHeight(59)
        self.data=[]

    def sync(self,usage):
        from eyecare.core.insights import shares
        self.data=shares(usage)
        self.setAccessibleName("负荷占比 "+"，".join(f"{k} {v:.1%}" for k,v in self.data))
        self.setToolTip(self.accessibleName())
        self.update()

    def paintEvent(self,event):
        p=QPainter(self)
        width=self.width()
        p.fillRect(0,0,width,7,QColor("#e2ebe8"))
        x=0.
        font=p.font()
        font.setPixelSize(12)
        p.setFont(font)
        for i,(name,ratio) in enumerate(self.data):
            color=QColor(self.colors[i])
            p.fillRect(QRectF(x,0,width*ratio,7),color)
            x+=width*ratio
            cell=width/len(self.data)
            pos=cell*i
            p.fillRect(QRectF(pos,18,7,7),color)
            p.setPen(self.palette().windowText().color())
            p.drawText(QRectF(pos+10,10,cell-9,23),Qt.AlignVCenter,name)
            p.drawText(QRectF(pos+10,31,cell-9,23),Qt.AlignVCenter,f"{ratio:.0%}")
        p.end()


class Landscape(QWidget):
    palettes={
        "清晨":("#b6d9dc","#fff0d0","#90b9a6","#547e77","#ffe4a6"),
        "白天":("#a1d5e1","#e4f4eb","#83b7a4","#417d72","#fff4be"),
        "黄昏":("#bcaec7","#ffdfb3","#b79794","#705f78","#ffdf94"),
        "夜晚":("#223858","#53667e","#3d576b","#233f51","#f5edcf")}

    def __init__(self):
        super().__init__()
        self.setFixedHeight(88)
        self.period="白天"

    def sync(self,c,now):
        light=daylight(c,now)[0]
        period=("清晨" if now.hour<9 else "黄昏" if now.hour>=16 else "白天") if light else (
            "黄昏" if 16<=now.hour<19 and not c.get("dark_date")==str(now.date()) else "夜晚")
        if self.period!=period:
            self.period=period
            self.update()

    def paintEvent(self,event):
        p=QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w,h=self.width(),self.height()
        sky,haze,far,near,orb=map(QColor,self.palettes[self.period])
        gradient=QLinearGradient(0,0,0,h)
        gradient.setColorAt(0,sky)
        gradient.setColorAt(1,haze)
        path=QPainterPath()
        path.addRoundedRect(QRectF(self.rect()),14,14)
        p.setClipPath(path)
        p.fillRect(self.rect(),gradient)
        p.setPen(Qt.NoPen)
        p.setBrush(orb)
        p.drawEllipse(QPointF(w*.76,h*(.3 if self.period in ("夜晚","白天") else .57)),15,15)
        for color,y,dy in ((far,.55,.35),(near,.77,-.26)):
            ridge=QPainterPath(QPointF(0,h*y))
            ridge.cubicTo(w*.24,h*(y+dy),w*.44,h*(y-dy),w*.65,h*y)
            ridge.quadTo(w*.84,h*(y+dy),w,h*(y-.12))
            ridge.lineTo(w,h)
            ridge.lineTo(0,h)
            ridge.closeSubpath()
            p.fillPath(ridge,color)
        p.end()


class StaminaGauge(QWidget):
    """Game-style eye stamina bar with residual fatigue cap lock and dominant-cause pill."""

    def __init__(self,compact=False):
        super().__init__()
        self.compact=compact
        self.setFixedHeight(16 if compact else 44)
        self.state=None

    def sync(self,state):
        self.state=state
        if state:
            dims=state["dimensions"]
            tip=(f"用眼体力 {state['stamina_pct']}% · 主因：{state['dominant_label']}\n"
                 f"近距文字 {dims['near']:.0f}s · 亮度刺激 {dims['glare']:.0f}s · "
                 f"动态画面 {dims['dynamic']:.0f}s · 持续交互 {dims['interaction']:.0f}s")
            if state["debt"]>=45:
                tip+=f"\n残余深层疲劳 {state['debt']:.0f}s（压低本轮体力上限 {state['debt_penalty']}s）"
            if state["micro_break_s"]>0:
                tip+=f"\n近 30 分钟累计短暂离屏 {state['micro_break_s']}s"
            if state["debt_note"]:
                tip+="\n"+state["debt_note"]
            self.setToolTip(tip)
            self.setAccessibleName(f"用眼体力 {state['stamina_pct']}% · 主因 {state['dominant_label']}")
        self.update()

    def paintEvent(self,event):
        p=QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w,h=self.width(),self.height()
        st=self.state
        rem_ratio=st["remaining_ratio"] if st else 1.0
        cap_ratio=st["cap_ratio"] if st else 1.0
        pct=st["stamina_pct"] if st else 100
        overtime=st["overtime"] if st else 0.0
        if not self.compact:
            font=p.font()
            font.setPixelSize(12)
            font.setBold(True)
            p.setFont(font)
            if overtime>0:
                left_text=f"体力已透支 +{fmt(overtime)}"
                p.setPen(QColor("#a83838"))
            else:
                left_text=f"用眼体力 {pct}%"
                if st and st["debt_penalty"]>0:
                    cap_pct=round(cap_ratio*100)
                    left_text+=f"（残余疲劳压低上限至 {cap_pct}%）"
                elif st and st["micro_break_s"]>=15:
                    left_text+=f" · 短暂离屏已缓释"
                p.setPen(QColor("#1e5449"))
            p.drawText(QRectF(0,0,w-110,20),Qt.AlignVCenter|Qt.AlignLeft,left_text)
            pill=f"主因：{st['dominant_label']}" if st and st["load"]>=1 else "状态充沛"
            font.setPixelSize(11)
            font.setBold(False)
            p.setFont(font)
            p.setPen(QColor("#3c6259"))
            p.drawText(QRectF(w-128,0,128,20),Qt.AlignVCenter|Qt.AlignRight,pill)
        bar_y=2 if self.compact else 24
        bar_h=12 if self.compact else 15
        bar_rect=QRectF(0,bar_y,w,bar_h)
        radius=bar_h/2
        p.setPen(Qt.NoPen)
        p.setBrush(QColor("#e1ece8"))
        p.drawRoundedRect(bar_rect,radius,radius)
        # Draw locked residual-fatigue zone on the right side (stamina cap reduction).
        if cap_ratio<0.999:
            lock_x=w*cap_ratio
            lock_rect=QRectF(lock_x,bar_y,max(2.,w-lock_x),bar_h)
            clip=QPainterPath()
            clip.addRoundedRect(bar_rect,radius,radius)
            p.save()
            p.setClipPath(clip)
            p.setBrush(QColor("#c7d1ce"))
            p.drawRect(lock_rect)
            p.setPen(QPen(QColor("#9aa8a4"),1.2))
            x=lock_x-bar_h
            while x<w+bar_h:
                p.drawLine(QPointF(x,bar_y+bar_h),QPointF(x+bar_h,bar_y))
                x+=7
            p.restore()
        # Draw active remaining stamina fill.
        if rem_ratio>0:
            fill_w=max(bar_h*0.7,w*min(rem_ratio,cap_ratio))
            if pct>50:color="#268068"
            elif pct>20:color="#c88d2c"
            else:color="#d96b38"
            p.setPen(Qt.NoPen)
            p.setBrush(QColor(color))
            p.drawRoundedRect(QRectF(0,bar_y,min(w,fill_w),bar_h),radius,radius)
        elif overtime>0:
            p.setPen(Qt.NoPen)
            p.setBrush(QColor("#c24646"))
            p.drawRoundedRect(QRectF(0,bar_y,min(w,max(10.,w*0.08)),bar_h),radius,radius)
        # Subtle divider at the cap lock boundary.
        if cap_ratio<0.999:
            p.setPen(QPen(QColor("#7d8d88"),1.5))
            p.drawLine(QPointF(w*cap_ratio,bar_y+1),QPointF(w*cap_ratio,bar_y+bar_h-1))
        p.end()


class Mini(QWidget):
    def __init__(self,start):
        super().__init__(None,Qt.Tool|Qt.FramelessWindowHint|Qt.WindowStaysOnTopHint|Qt.WindowDoesNotAcceptFocus)
        self.setAttribute(Qt.WA_ShowWithoutActivating)
        self.setFixedWidth(252)
        box=QVBoxLayout(self)
        self.note=QLabel()
        self.bar=StaminaGauge(compact=True)
        line=QHBoxLayout()
        line.addWidget(self.note,1)
        self.begin=QPushButton("休息")
        self.begin.setFocusPolicy(Qt.NoFocus)
        self.begin.clicked.connect(start)
        line.addWidget(self.begin)
        box.addLayout(line)
        box.addWidget(self.bar)
        self.adjustSize()
        area=QApplication.primaryScreen().availableGeometry()
        self.move(area.right()-self.width()-24,area.top()+32)

    def mousePressEvent(self,event):
        if event.button()==Qt.LeftButton:self.windowHandle().startSystemMove()

    def sync(self,m,enabled):
        st=m.stamina_state()
        self.bar.sync(st)
        self.note.setText("计时已暂停" if m.u.idle_paused else "提醒已暂停" if not enabled else
                          f"体力 {st['stamina_pct']}% · 距休息 "+fmt(m.estimate()) if m.estimate() else "可以休息了")
        self.begin.setEnabled(bool(m.choice()))


class NoWheelFilter(QObject):
    """Allow mouse wheel only on numeric spinboxes; block accidental wheel edits on dropdowns."""
    def eventFilter(self,obj,event):
        if event.type()==QEvent.Wheel and not isinstance(obj,QAbstractSpinBox):
            event.ignore()
            return True
        return False


class Bars(QWidget):
    def __init__(self):
        super().__init__()
        self.setMinimumHeight(84)
        self.values=[]
        self.highlights=set()
        self.extra_tips=[]
        self.setMouseTracking(True)

    def series(self,title,values,labels,unit,scale=1,*,highlights=None,extra_tips=None):
        self.title,self.values,self.labels,self.unit,self.scale=title,values,labels,unit,scale
        self.highlights=set(highlights or ())
        self.extra_tips=list(extra_tips or ())
        self.update()

    def mouseMoveEvent(self,event):
        if not self.values:return
        i=min(len(self.values)-1,max(0,int(event.position().x()*len(self.values)/self.width())))
        value=self.values[i]
        label=self.captions[i]
        text="未知" if value is None else f"{value*self.scale:.1f}{self.unit}"
        extra=self.extra_tips[i] if i<len(self.extra_tips) else ""
        QToolTip.showText(event.globalPosition().toPoint(),f"{label}　{text}{extra}",self)

    def paintEvent(self,event):
        if not self.values:return
        p=QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w,h=self.width(),self.height()
        known=[v for v in self.values if v is not None]
        upper=1 if self.unit=="%" else max(known or [0])
        p.setPen(self.palette().windowText().color())
        p.drawText(0,16,self.title)
        right=f"峰值 {upper*self.scale:.1f}{self.unit}" if known else "暂无记录"
        if self.unit=="%" and known:right="有效完成 ÷ 已结束"
        p.drawText(self.rect().adjusted(0,0,-2,0),Qt.AlignRight|Qt.AlignTop,right)
        col=w/len(self.values)
        base=h-23
        p.setPen(Qt.NoPen)
        for i,v in enumerate(self.values):
            height=max(2,(base-27)*(v or 0)/(upper or 1))
            if v is None:color="#d4dfdc"
            elif i in self.highlights:color="#d97a4a"
            elif i==len(self.values)-1 and not self.highlights:color=self.palette().windowText().color()
            else:color=self.palette().highlight().color()
            p.setBrush(QColor(color))
            p.drawRoundedRect(QRectF(i*col+2,base-height,col-4,height),2,2)
        p.setPen(self.palette().windowText().color())
        for pos,name in self.labels:
            p.drawText(int(min(w-39,pos*col)),h-4,name)
        p.end()


class Trends(QDialog):
    def __init__(self,parent,archive,timing=None,timeline=None,ml=None,*,on_annotate=None,ml_assist=False,initial_tab=0):
        super().__init__(parent)
        self.setWindowTitle("统计、复盘与时间线")
        self.resize(760,820)
        self.archive=archive
        self.timing=timing
        self.timeline=timeline
        self.ml=ml
        self.ml_assist=ml_assist
        self.no_wheel=NoWheelFilter(self)
        box=QVBoxLayout(self)
        self.tabs=QTabWidget()
        box.addWidget(self.tabs)

        # Tab 1: Recap & Trends
        tab1=QWidget()
        t1=QVBoxLayout(tab1)
        recap_card=QFrame()
        recap_card.setObjectName("card")
        rbox=QVBoxLayout(recap_card)
        rbox.setContentsMargins(14,10,14,10)
        rbox.setSpacing(6)
        rhead=QHBoxLayout()
        rhead.addWidget(QLabel("本地智能复盘"))
        rhead.addStretch()
        self.recap_mode=QComboBox()
        self.recap_mode.addItems(["本周复盘","今日复盘"])
        self.recap_mode.installEventFilter(self.no_wheel)
        self.recap_mode.currentIndexChanged.connect(self.draw_recap)
        rhead.addWidget(self.recap_mode)
        rbox.addLayout(rhead)
        self.recap_label=QLabel()
        self.recap_label.setWordWrap(True)
        self.recap_label.setTextFormat(Qt.PlainText)
        rbox.addWidget(self.recap_label)
        t1.addWidget(recap_card)

        ctrl=QHBoxLayout()
        self.span=QComboBox()
        self.span.addItems(["近 7 天","近 30 天"])
        self.span.installEventFilter(self.no_wheel)
        self.hour_metric=QComboBox()
        self.hour_metric.addItems(["分时累计负荷（折合分钟）","分时单位负荷强度（倍率）","分时提醒接受率（%）"])
        self.hour_metric.installEventFilter(self.no_wheel)
        ctrl.addWidget(self.span)
        ctrl.addWidget(self.hour_metric,1)
        t1.addLayout(ctrl)

        self.charts=[Bars() for _ in range(5)]
        for chart in self.charts:t1.addWidget(chart)
        self.summary=QLabel()
        self.summary.setWordWrap(True)
        self.summary.setTextFormat(Qt.PlainText)
        t1.addWidget(self.summary)
        self.tabs.addTab(tab1,"复盘与趋势")

        # Tab 2: Usage Timeline
        self.timeline_widget=TimelineWidget(timeline,on_annotate=on_annotate,no_wheel=self.no_wheel)
        self.tabs.addTab(self.timeline_widget,"使用时间线")

        # Tab 3: Timing Acceptance & Local Behavioral Models
        tab3=QWidget()
        t3=QVBoxLayout(tab3)
        t3.addWidget(QLabel("提醒时机接受率（系统在临近目标负荷时优先利用高接受率空档）"))
        self.timing_table=QTableWidget(0,5)
        self.timing_table.setHorizontalHeaderLabels(["提醒时机","展示","已回应","接受率","预备抢点门槛"])
        self.timing_table.horizontalHeader().setSectionResizeMode(0,QHeaderView.Stretch)
        for col in range(1,5):
            self.timing_table.horizontalHeader().setSectionResizeMode(col,QHeaderView.ResizeToContents)
        self.timing_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self.timing_table.verticalHeader().hide()
        self.timing_table.setMinimumHeight(190)
        t3.addWidget(self.timing_table)

        ml_card=QFrame()
        ml_card.setObjectName("card")
        ml_box=QVBoxLayout(ml_card)
        ml_box.setContentsMargins(14,12,14,12)
        self.ml_summary=QLabel()
        self.ml_summary.setWordWrap(True)
        self.ml_summary.setTextFormat(Qt.PlainText)
        ml_box.addWidget(self.ml_summary)
        t3.addWidget(ml_card)
        t3.addStretch()
        self.tabs.addTab(tab3,"时机与本地模型")

        self.span.currentIndexChanged.connect(self.draw)
        self.hour_metric.currentIndexChanged.connect(self.draw)
        self.draw()
        self.draw_recap()
        self.draw_models()
        if 0<=initial_tab<self.tabs.count():
            self.tabs.setCurrentIndex(initial_tab)

    def draw_recap(self):
        lines=(weekly_recap(self.archive,self.timing) if self.recap_mode.currentIndex()==0
               else daily_recap(self.archive,self.timing,self.timeline))
        self.recap_label.setText("\n".join("• "+line for line in lines))

    def draw_models(self):
        rows=self.timing.summary_rows() if self.timing else []
        self.timing_table.setRowCount(len(rows))
        for i,r in enumerate(rows):
            rate_str=f"{r['raw_rate']:.0%}" if r["raw_rate"] is not None else "—"
            gate=r["pre_due_gate"]
            gate_str="不提前抢点" if gate>1.0 else f"{gate:.0%} 负荷"
            vals=[r["label"],str(r["shown"]),str(r["resolved"]),rate_str,gate_str]
            for j,v in enumerate(vals):
                self.timing_table.setItem(i,j,QTableWidgetItem(v))
        if not self.ml:
            self.ml_summary.setText("本地行为预测模型未初始化。")
            return
        st=self.ml.status_summary(self.ml_assist)
        lines=[f"本地小模型运行模式：{st['mode']}（纯本地数值计算，无联网，可在「设置 → 提醒」切换）"]
        a=st["accept"]
        acc_txt=(f"影子准确率 {a['accuracy']:.0%}（基线 {a['base_accuracy']:.0%} · Brier {a['brier']:.2f}/{a['base_brier']:.2f}）"
                 if a["accuracy"] is not None else "等待更多提醒回应以计算影子校准")
        lines.append(f"1. {a['name']}：样本 {a['samples']}/{a['min_samples']} · {'已就绪' if a['ready'] else '积累中'} · {acc_txt}")
        if st["last_accept_pred"] is not None:
            exp=f"（主因：{st['last_accept_explain']}）" if st["last_accept_explain"] else ""
            lines.append(f"   最近一次提醒预测接受率：{st['last_accept_pred']:.0%}{exp}")
        th=st["threshold"]
        mae_txt=(f"平均误差 {th['mae']:.2f}（固定基线 {th['base_mae']:.2f}）"
                 if th["mae"] is not None else "等待主动休息与反馈样本")
        lines.append(f"2. {th['name']}：样本 {th['samples']}/{th['min_samples']} · {'已就绪' if th['ready'] else '积累中'} · {mae_txt} · 当前参考倍率 ×{st['last_threshold_mult']:.2f}")
        tk=st["task"]
        tk_txt=f"标注命中 {tk['accuracy']:.0%}" if tk["accuracy"] is not None else "可在「使用时间线」点击段落纠错以微调"
        lt=st["last_task_pred"]
        lines.append(f"3. {tk['name']}：人工标注 {tk['samples']}/{tk['min_samples']} · {'已微调' if tk['ready'] else '先验模式'} · {tk_txt} · 当前平滑判断：{lt[0]}（{lt[2]:.0%}）")
        self.ml_summary.setText("\n".join(lines))

    def draw(self):
        from datetime import timedelta
        n=(7,30)[self.span.currentIndex()]
        a=self.archive
        row=a.today
        prof=a.peak_profile(n)
        labels=[(i,(a.date-timedelta(days=n-1-i)).strftime("%m/%d")) for i in (0,n//2,n-1)]
        hour_labels=[(i,str(i)+"时") for i in (0,6,12,18,23)]
        self.charts[0].captions=[f"{i:02d} 时" for i in range(24)]
        self.charts[0].series("今日每小时负荷 · 折合分钟",row["hours"],hour_labels," 分",1/60)
        self.charts[1].captions=[f"{i:02d} 时" for i in range(24)]
        hour_tips=[]
        for h in range(24):
            parts=[]
            if prof["avg_use_s"][h]>0:
                parts.append(f"有效在线 {prof['avg_use_s'][h]/60:.1f} 分")
            if prof["intensity"][h] is not None:
                parts.append(f"单位负荷 {prof['intensity'][h]:.2f}×")
            if prof["accept_rate"][h] is not None:
                parts.append(f"接受率 {prof['accept_rate'][h]:.0%}")
            if prof["proactive_rate"][h] is not None:
                parts.append(f"主动休息占比 {prof['proactive_rate'][h]:.0%}")
            scale=prof["normalized_preview"][h] if prof["intensity"][h] is not None else prof["preview"][h]
            parts.append(f"参考灵敏度 ×{scale:.2f}")
            hour_tips.append(" · "+" · ".join(parts))
        mode=self.hour_metric.currentIndex()
        if mode==1:
            self.charts[1].series(f"近 {n} 天分时单位负荷强度（剥离在线时长偏差）",
                                  prof["intensity"],hour_labels,"×",1.0,
                                  highlights={h for h,v in enumerate(prof["intensity"]) if v and v>=1.25},
                                  extra_tips=hour_tips)
        elif mode==2:
            self.charts[1].series(f"近 {n} 天分时提醒接受率",
                                  prof["accept_rate"],hour_labels,"%",100,
                                  extra_tips=hour_tips)
        else:
            self.charts[1].series(
                f"近 {n} 天分时平均负荷 · 高疲劳黄金时段（橙色为峰值）",
                prof["avg_hours"],hour_labels," 分",1/60,
                highlights=prof["peaks"],
                extra_tips=hour_tips,
            )
        for chart,(title,key,unit,scale) in zip(self.charts[2:],[
            ("每日用眼","use_s"," 小时",1/3600),("有效休息完成率","rate","%",100),
            ("平均连续用眼","average"," 分",1/60)]):
            chart.captions=[str(a.date-timedelta(days=i)) for i in reversed(range(n))]
            chart.series(title,a.series(n,key),labels,unit,scale)
        counts=Counter()
        for i in range(n):
            counts.update(a.days.get(str(a.date-timedelta(days=i)),{}).get("activities",{}))
        activities=" · ".join(f"{k} {v} 次" for k,v in counts.most_common(3)) or "尚无完成记录"
        peak_line=(f"高疲劳黄金时段：{prof['peak_text']}（参考时段灵敏度最高 ×{prof['max_preview']:.2f}）"
                   if prof["peak_text"] else "高疲劳黄金时段：样本积累中")
        extras=[]
        if prof["bright_ratio"] is not None:extras.append(f"亮区占比 {prof['bright_ratio']:.0%}")
        if prof["dense_ratio"] is not None:extras.append(f"密集文字占比 {prof['dense_ratio']:.0%}")
        if prof["better"] or prof["tired"]:extras.append(f"休息后舒服了 {prof['better']} / 仍干累 {prof['tired']}")
        if prof["complete"] or prof["interrupt"]:extras.append(f"有效休息 {prof['effective']}/{prof['complete']+prof['interrupt']} 次")
        recap=" · ".join(extras)
        timing_line=""
        if self.timing:
            trows=self.timing.summary_rows()
            if trows:
                items=[f"{r['label']} {r['raw_rate']:.0%}({r['resolved']}次)" if r["raw_rate"] is not None
                       else f"{r['label']} {r['shown']}次" for r in trows[:4]]
                timing_line="\n提醒时机接受率："+" · ".join(items)
        nat=row.get("natural_rests",0)
        pro=row.get("proactive_rests",0)
        self.summary.setText(
            peak_line+("\n近 "+str(n)+" 天复盘："+recap if recap else "")+timing_line
            +f"\n常完成的活动　{activities}\n今日休息 {fmt(row['rest_s'])} · 主动提前 {pro} 次 · 自然休息 {nat} 次 · "
            f"中断 {row['interrupt']} 次 · 静止暂停 {fmt(row['idle_s'])} · 离机重置 {row['away_reset']} 次 · 最长连续 {fmt(row['longest_s'])}\n"
            "灰色表示未知或无记录。"+("今日为迁移日，除用眼总时长外仅显示升级后记录。" if row.get("legacy") else ""))
