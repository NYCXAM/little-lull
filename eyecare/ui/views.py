"""Static native Qt surfaces. The controller owns all refresh decisions."""
from collections import Counter
from PySide6.QtCore import Qt,QEvent,QObject,QRectF,QPointF
from PySide6.QtGui import QColor,QPainter,QPainterPath,QLinearGradient,QPen
from PySide6.QtWidgets import (QWidget,QDialog,QApplication,QVBoxLayout,QHBoxLayout,
                               QLabel,QPushButton,QProgressBar,QComboBox,QToolTip,QAbstractSpinBox)
from eyecare.core.daylight import daylight
from eyecare.core.vision import fmt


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


class Mini(QWidget):
    def __init__(self,start):
        super().__init__(None,Qt.Tool|Qt.FramelessWindowHint|Qt.WindowStaysOnTopHint|Qt.WindowDoesNotAcceptFocus)
        self.setAttribute(Qt.WA_ShowWithoutActivating)
        self.setFixedWidth(246)
        box=QVBoxLayout(self)
        self.note=QLabel()
        self.bar=QProgressBar()
        self.bar.setTextVisible(False)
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
        self.bar.setRange(0,m.policy_config()["adaptive_s" if m.active else "fixed_s"])
        self.bar.setValue(min(self.bar.maximum(),m.load_value()))
        self.note.setText("计时已暂停" if m.u.idle_paused else "提醒已暂停" if not enabled else
                          "距休息 "+fmt(m.estimate()) if m.estimate() else "可以休息了")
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
    def __init__(self,parent,archive):
        super().__init__(parent)
        self.setWindowTitle("统计与趋势")
        self.resize(700,760)
        self.archive=archive
        self.no_wheel=NoWheelFilter(self)
        box=QVBoxLayout(self)
        self.span=QComboBox()
        self.span.addItems(["近 7 天","近 30 天"])
        self.span.installEventFilter(self.no_wheel)
        box.addWidget(self.span)
        self.charts=[Bars() for _ in range(5)]
        for chart in self.charts:box.addWidget(chart)
        self.summary=QLabel()
        self.summary.setWordWrap(True)
        self.summary.setTextFormat(Qt.PlainText)
        box.addWidget(self.summary)
        self.span.currentIndexChanged.connect(self.draw)
        self.draw()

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
        self.charts[1].series(
            f"近 {n} 天分时平均负荷 · 高疲劳黄金时段（橙色为峰值，仅展示）",
            prof["avg_hours"],hour_labels," 分",1/60,
            highlights=prof["peaks"],
            extra_tips=[f" · 参考灵敏度 ×{prof['preview'][h]:.2f}（仅展示，未改变提醒）" for h in range(24)],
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
        peak_line=(f"高疲劳黄金时段：{prof['peak_text']}（参考时段灵敏度最高 ×{prof['max_preview']:.2f}，仅展示观察，暂不改变提醒）"
                   if prof["peak_text"] else "高疲劳黄金时段：样本积累中（暂未改变提醒）")
        extras=[]
        if prof["bright_ratio"] is not None:extras.append(f"亮区占比 {prof['bright_ratio']:.0%}")
        if prof["better"] or prof["tired"]:extras.append(f"休息后舒服了 {prof['better']} / 仍干累 {prof['tired']}")
        if prof["complete"] or prof["interrupt"]:extras.append(f"有效休息 {prof['effective']}/{prof['complete']+prof['interrupt']} 次")
        recap=" · ".join(extras)
        self.summary.setText(
            peak_line+("\n近 "+str(n)+" 天复盘："+recap if recap else "")
            +f"\n常完成的活动　{activities}\n今日休息 {fmt(row['rest_s'])} · 中断 {row['interrupt']} 次 · "
            f"静止暂停 {fmt(row['idle_s'])} · 离机重置 {row['away_reset']} 次 · 最长连续 {fmt(row['longest_s'])}\n"
            "灰色表示未知或无记录。"+("今日为迁移日，除用眼总时长外仅显示升级后记录。" if row.get("legacy") else ""))
