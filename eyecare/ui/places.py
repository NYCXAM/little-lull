"""Map palettes and instrument drawing shared by all Qt surfaces."""
from dataclasses import dataclass
from pathlib import Path
from math import cos, sin, pi
from time import monotonic
from PySide6.QtCore import Qt, QRectF, QPointF
from PySide6.QtSvg import QSvgRenderer
from PySide6.QtGui import QColor, QPen, QPainter, QPainterPath, QLinearGradient, QFont
from PySide6.QtWidgets import QWidget


@dataclass(frozen=True)
class Place:
    name: str
    bg: str
    paper: str
    ink: str
    soft: str
    accent: str
    tint: str
    gold: str
    radius: int
    voice: str
    desk: str
    log: str
    rest: str
    instrument: str


PLACES = [
    Place("松间湖","#edf3e9","#fbfcf5","#183e32","#526d5c","#24684f","#dbe9d9","#f4d78d",18,
          "drop","林间工作台","巡林日志","湖畔停靠","年轮"),
    Place("赤砂谷","#f6ebdc","#fff8e9","#512d26","#84503b","#a34529","#f2d8bc","#ffcf76",6,
          "wood","旅行手帐","行程记录","沙丘小憩","罗盘"),
    Place("月潮湾","#101d32","#192b44","#edf6ff","#b2cce6","#326b91","#254261","#a9e5fa",24,
          "bell","灯塔值班室","航行记录","静泊港湾","潮汐"),
    Place("黑胶茶室","#ede1cf","#fff6e4","#452d25","#805745","#78432b","#e8d0ac","#ffca74",10,
          "bowl","唱片架","播放记录","换面休息","唱盘"),
]


def stylesheet(base, t):
    replacements = {
        "#193d37":t.ink, "#f5f7f4":t.bg, "#506a65":t.soft, "#145c4c":t.ink,
        "#135946":t.ink, "#196956":t.accent, "#115343":t.accent, "#12674f":t.ink,
        "#398570":t.accent, "#9aafa7":t.soft,
    }
    for c in ("#d9e6df","#c1d6ce","#d0e0d8","#e4eee9","#e0ece6","#dfebe6",
              "#e2f1ec","#d9efe6","#f4f8f6","#f0f3f1"):
        replacements[c] = t.tint
    for old,new in replacements.items():
        base = base.replace(old,new)
    base = base.replace("background:white","background:"+t.paper).replace("14px",f"{t.radius}px")
    radius=min(13,t.radius)
    return base + f"""
    QWidget#sheet,QFrame#card {{ background:{t.paper}; border-radius:{t.radius}px }}
    QFrame#card > QLabel,QWidget#sheet > QLabel {{ background:transparent }}
    QPushButton,QFrame#card QPushButton,QWidget#sheet QPushButton {{
      background:{t.paper}; border:1px solid {t.tint};border-radius:{radius}px;padding:6px 12px }}
    QPushButton:hover,QFrame#card QPushButton:hover,QWidget#sheet QPushButton:hover,
    QPushButton:checked {{background:{t.tint};border-color:{t.soft} }}
    QPushButton#primary,QPushButton#primary:hover,QFrame#card QPushButton#primary,QWidget#sheet QPushButton#primary {{background:{t.accent};color:white;font-weight:600 }}
    QPushButton:pressed,QPushButton#primary:pressed {{padding-top:8px;padding-bottom:4px;background:{t.soft};color:{t.paper} }}
    QPushButton,QLineEdit,QComboBox,QPlainTextEdit,QListWidget,QListWidget::item,QCheckBox,QTabBar,QMenu {{
      font-family:"Microsoft YaHei UI","PingFang SC","Noto Sans CJK SC";font-size:14px;font-weight:500;color:{t.ink} }}
    QPushButton#primary {{font-weight:600;color:white}}
    QPushButton:focus,QLineEdit:focus,QPlainTextEdit:focus,QListWidget:focus {{border:1px solid {t.soft}}}
    QPushButton:disabled {{background:{t.bg};color:{t.soft}}}
    QPushButton[nav="true"],QFrame#card QPushButton[nav="true"] {{background:{t.paper};color:{t.ink};border:1px solid {t.tint};padding:6px 9px;border-radius:{radius}px}}
    QPushButton[nav="true"]:pressed,QWidget#sheet QPushButton:pressed,QFrame#card QPushButton:pressed {{padding-top:8px;padding-bottom:4px}}
    QPushButton::menu-indicator {{subcontrol-position:right center;right:5px}}
    QPushButton[menuButton="true"] {{padding-right:20px}}
    QPushButton[nav="true"]:hover,QFrame#card QPushButton[nav="true"]:hover {{background:{t.tint}}}
    QLabel#big {{font-size:14pt}}
    QLabel#title {{font-size:16pt}}
    QLabel#scene {{color:{t.ink}}}
    QPlainTextEdit,QListWidget,QTableWidget,QLineEdit,QComboBox,QSpinBox,QTimeEdit {{
      background:{t.paper}; selection-background-color:{t.accent};selection-color:white;
      border:1px solid {t.tint};border-radius:{radius}px;padding:6px 10px }}
    QComboBox,QSpinBox,QTimeEdit {{padding-right:26px}}
    QListWidget::item {{padding:7px;border-radius:{radius}px}}
    QListWidget::item:selected {{background:{t.tint};color:{t.ink}}}
    QComboBox::drop-down {{border-top-right-radius:{radius}px;border-bottom-right-radius:{radius}px}}
    QHeaderView::section,QTabBar::tab:selected {{background:{t.tint};color:{t.ink};padding:8px;border:none}}
    QTabBar::tab {{padding:8px 12px;border:none;background:{t.bg};color:{t.soft}}}
    QTabBar::tab:selected {{background:{t.tint};color:{t.ink};border-bottom:2px solid {t.accent}}}
    QToolTip {{color:{t.ink};background:{t.paper};border:1px solid {t.soft}}}
    QScrollArea {{border:none}}
    QScrollBar:vertical {{background:transparent;width:9px}}
    QScrollBar::handle:vertical {{background:{t.tint};border-radius:4px;min-height:32px}}
    QScrollBar::add-line:vertical,QScrollBar::sub-line:vertical {{height:0}}
    """


def text(p, rect, value, color, size, bold=False, align=Qt.AlignCenter):
    f = QFont(p.font())
    f.setPixelSize(size)
    f.setWeight(QFont.DemiBold if bold else QFont.Normal)
    p.setFont(f)
    p.setPen(QColor(color))
    p.drawText(rect, align, p.fontMetrics().elidedText(value, Qt.ElideRight, int(rect.width())))


def disk(p,x,y,r,fill,stroke=None,width=1):
    p.setPen(QPen(QColor(stroke),width) if stroke else Qt.NoPen)
    p.setBrush(QColor(fill))
    p.drawEllipse(QPointF(x,y),r,r)


def line(p,x,y,X,Y,color,width=2):
    p.setPen(QPen(QColor(color),width,Qt.SolidLine,Qt.RoundCap))
    p.drawLine(QPointF(x,y),QPointF(X,Y))


def point(cx,cy,r,turn):
    return QPointF(cx+r*sin(turn*2*pi),cy-r*cos(turn*2*pi))


def instrument(p, i, x, y, r, fraction, color):
    t = PLACES[i]
    disk(p,x,y,r,t.tint)
    if i in (0,3):
        for n in range(5 if i==0 else 13):
            rr = r*(.34+n*(.125 if not i else .047))
            disk(p,x+n%2*1.5,y,rr,"transparent",t.soft if i==0 else t.accent,.65)
    if i==2:
        p.save()
        clip=QPainterPath()
        clip.addEllipse(QPointF(x,y),r,r)
        p.setClipPath(clip)
        for n in range(3):
            wave=QPainterPath()
            h=y+r*(.9-1.8*fraction+n*.17)
            wave.moveTo(x-r,h)
            wave.cubicTo(x-r*.3,h-r*.32,x+r*.3,h+r*.32,x+r,h)
            wave.lineTo(x+r,y+r)
            wave.lineTo(x-r,y+r)
            p.fillPath(wave,QColor(40,125,177,85))
        p.restore()
    for n in range(60):
        a=point(x,y,r*(.79 if n%5==0 else .91),n/60)
        b=point(x,y,r*.96,n/60)
        line(p,a.x(),a.y(),b.x(),b.y(),t.soft,2 if n%5==0 else .7)
    p.setBrush(Qt.NoBrush)
    p.setPen(QPen(QColor(color),5,Qt.SolidLine,Qt.RoundCap))
    p.drawArc(QRectF(x-r,y-r,2*r,2*r),90*16,-int(5760*fraction))
    a=point(x,y,r,fraction)
    if i==1:
        line(p,x,y,a.x(),a.y(),color,3)
    if i==3:
        line(p,x+r*.88,y-r*.84,a.x(),a.y(),color,3)
    disk(p,a.x(),a.y(),6,t.gold,t.accent,2)
    disk(p,x,y,r*.64,t.paper)


class Vista(QWidget):
    def __init__(self, ui, height=190, caption=""):
        super().__init__()
        self.ui=ui
        self.caption=caption
        self.setFixedHeight(height)
        self.cache=None
        self.key=None
        self.preview=None
        self.hover=-1
        self.spots=[]
        self.setMouseTracking(True)
        if not caption:
            self.setCursor(Qt.PointingHandCursor)
            self.setToolTip("点击地图切换至工作台 · 路标显示本轮用眼负荷")

    def mouseReleaseEvent(self,e):
        if not self.caption and e.button()==Qt.LeftButton:
            j=self.hit(e.position())
            ui=self.ui
            if j==0:ui.toggle_timer()
            elif j==1:ui.w.act("start")
            elif j==2:
                ui.fx("lift")
                if hasattr(ui.w.live,"timeline"):ui.w.trends(1)
                else:ui.w.trends()
            else:ui.open_desk(True)

    def preview_theme(self,index):
        self.preview=index
        self.update()

    def hit(self,pos):
        if self.caption:return -1
        if pos.y()>self.height()-36:return 2
        return next((j for j,(x,y) in enumerate(self.spots)
                     if (x-pos.x())**2+(y-pos.y())**2<32**2),-1)

    def mouseMoveEvent(self,e):
        self.hover=self.hit(e.position())
        if not self.caption:
            self.setToolTip(("开始 / 暂停番茄钟","按建议开始休息","查看使用记录","打开待办和快速便签")[self.hover])
            self.update()

    def leaveEvent(self,e):
        self.hover=-1
        self.update()

    def landmarks(self,p,w,h):
        i,t=self.ui.i,self.ui.theme
        d=self.ui.desk
        scale=max(w/800,h/280)
        def xy(x,y):
            return (w*.5+(x-400)*scale,h*.52+(y-145.6)*scale)
        locations=(((517,127),(669,191)),((479,69),(215,170)),
                   ((675,84),(499,165)),((490,181),(667,171)))[i]
        self.spots=[(x,min(h-46,max(23,y))) for x,y in (xy(*pos) for pos in locations)]
        running=d.deadline is not None
        phase=monotonic() if self.ui.w.live.c["motion"] else 0
        for j,(x,y) in enumerate(self.spots):
            active=self.hover==j
            radius=14 if active else 10
            if active or running and not j:
                disk(p,x,y,radius+5+sin(phase*4)*2,"#55fff8d8")
            disk(p,x,y,radius,"#dc172b2b",t.gold,1.5)
            if j:
                path=QPainterPath()
                path.moveTo(x-5,y)
                path.quadTo(x,y-6,x+5,y)
                path.quadTo(x,y+6,x-5,y)
                p.setBrush(Qt.NoBrush)
                p.setPen(QPen(QColor(t.gold),1.3))
                p.drawPath(path)
                disk(p,x,y,1.6,t.gold)
            elif running:
                for k in (-2,2):line(p,x+k,y-3,x+k,y+3,t.gold,1.8)
            else:
                path=QPainterPath()
                path.moveTo(x-2,y-4)
                path.lineTo(x+4,y)
                path.lineTo(x-2,y+4)
                p.fillPath(path,QColor(t.gold))
            if active or running and not j:
                value=("开始休息" if j else ("暂停 " if running else "专注 ")+
                       "%02d:%02d"%divmod(int(d.left),60))
                label=QRectF(x-47,y-44 if y>50 else y+17,94,24)
                p.setPen(Qt.NoPen)
                p.setBrush(QColor("#e51d2926"))
                p.drawRoundedRect(label,10,10)
                text(p,label,value,"#fff6de",12,True)

    def paintEvent(self,e):
        from PySide6.QtGui import QPixmap
        ui=self.ui
        i=self.preview if self.preview is not None else ui.i
        t=PLACES[i]
        w,h=self.width(),self.height()
        p=QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        key=(i,w,h,self.devicePixelRatioF())
        if self.key!=key:
            self.key=key
            scale=key[-1]
            self.cache=QPixmap(round(w*scale),round(h*scale))
            self.cache.setDevicePixelRatio(scale)
            self.cache.fill(Qt.transparent)
            q=QPainter(self.cache)
            q.setRenderHint(QPainter.Antialiasing)
            clip=QPainterPath()
            clip.addRoundedRect(QRectF(self.rect()),t.radius,t.radius)
            q.setClipPath(clip)
            svg=QSvgRenderer(str(Path(__file__).with_name("art") / f"{i}.svg"))
            height=max(h,w*.35)
            width=height/.35
            q.translate((w-width)/2,(h-height)*.52)
            q.scale(width/800,height/280)
            svg.render(q,QRectF(0,0,800,280))
            q.end()
        p.drawPixmap(0,0,self.cache)
        right=i==1
        x=w-20 if right else 20
        g=QLinearGradient(w if right else 0,0,w*.31 if right else w*.69,0)
        g.setColorAt(0,QColor(12,20,22,205))
        g.setColorAt(.55,QColor(12,20,22,135))
        g.setColorAt(1,QColor(12,20,22,0))
        p.setPen(Qt.NoPen)
        p.setBrush(g)
        p.drawRoundedRect(QRectF(self.rect()),t.radius,t.radius)
        def title(y,s,size,bold=False,color="#fffbee"):
            a=Qt.AlignRight if right else Qt.AlignLeft
            text(p,QRectF(20,y,w-40,size+14),s,color,size,bold,a|Qt.AlignVCenter)
        if self.caption:
            if self is getattr(ui,"rest_vista",None) and ui.w.live.rest:
                goal=max(1,ui.w.live.rest[2]["seconds"])
                value=min(1,ui.w.elapsed_rest()/goal)
                x=86 if right else w-86
                instrument(p,i,x,h/2,56,value,t.gold if i==2 else t.accent)
                text(p,QRectF(x-36,h/2-18,72,36),f"{value:.0%}",t.ink,18,True)
            title((h-35)/2,t.name+"   /   "+self.caption,19,True)
            p.end()
            return
        title(12,t.name+"    /    "+t.desk,14,True,t.gold)
        title(42,ui.headline,42 if len(ui.headline)<=7 else 24,True)
        title(100,ui.subtitle,14)
        self.landmarks(p,w,h)
        # Progress follows a different path through each map.
        def track(u):
            v=(sin(2*pi*u)*5, -20*u+6*sin(3*pi*u),sin(6*pi*u)*5,0)[i]
            return (x+(-1 if right else 1)*(6+u*(w-52)),h-26+v)
        for n in range(81):
            a,b=track(n/80)
            disk(p,a,b,2.8 if n%10==0 else 1.3,t.gold if n/80<=ui.load else "#aaffffff")
        a,b=track(ui.load)
        disk(p,a,b,9 if self.hover==2 else 7,t.gold,"#fffbea",2)
        p.end()
