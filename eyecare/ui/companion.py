"""Transparent, non-activating desk objects. All geometry is in Qt logical units."""
from math import sin, pi
from time import monotonic
from PySide6.QtCore import Qt,QRectF,QPointF,QTimer,Signal
from PySide6.QtGui import QColor,QPainter,QPainterPath,QPolygonF,QPen
from PySide6.QtWidgets import (QWidget,QDialog,QLabel,QComboBox,QVBoxLayout,QHBoxLayout,
    QListWidget,QAbstractItemView,QApplication,QScrollArea,QDialogButtonBox)
from eyecare.core.workspace import PARTS,DENSITIES
from .places import disk,line,text,point
from .bench import row,action,clock


def shape(p,color,*points):
    p.setPen(Qt.NoPen)
    p.setBrush(QColor(color))
    p.drawPolygon(QPolygonF([QPointF(*v) for v in points]))


def plate(p,rect,color,r=12):
    p.setPen(Qt.NoPen)
    p.setBrush(QColor(color))
    p.drawRoundedRect(rect,r,r)


class Object(QWidget):
    componentDropped=Signal(object)
    def __init__(self,ui,preview=False,draft=None):
        super().__init__(None,Qt.Widget if preview else
            Qt.Tool|Qt.FramelessWindowHint|Qt.WindowStaysOnTopHint|Qt.WindowDoesNotAcceptFocus)
        self.ui=ui
        self.preview=preview
        self.draft=draft
        if not preview:
            self.setAttribute(Qt.WA_ShowWithoutActivating)
            self.setAttribute(Qt.WA_TranslucentBackground)
        self.setMouseTracking(True)
        self.setAcceptDrops(preview)
        self.setCursor(Qt.PointingHandCursor)
        self.down=None
        self.targets=[]
        self.configure()
        self.animation=QTimer(self)
        self.animation.timeout.connect(self.update)
        self.animation.setInterval(120)

    def configure(self):
        d=self.draft or self.ui.desk.data
        self.parts=d["parts"][d["size"]]
        width=(206,328,530)[d["size"]]
        if self.preview:width=min(width,366)
        self.scale=width/320
        self.cols=2 if d["size"]==2 else 1
        self.base=round(202*self.scale)
        self.setFixedSize(width,self.base+((len(self.parts)+self.cols-1)//self.cols)*43+4)
        if not self.preview:
            pos=d["position"]
            if len(pos)==2 and all(type(x) is int for x in pos):
                self.move(*pos)
            else:
                a=QApplication.primaryScreen().availableGeometry()
                self.move(a.right()-self.width()-22,a.top()+26)
            area=self.screen().availableGeometry()
            self.move(max(area.left(),min(self.x(),area.right()-width)),
                      max(area.top(),min(self.y(),area.bottom()-self.height())))
        self.update()

    def dragEnterEvent(self,e):
        if self.preview and isinstance(e.source(),QListWidget) and e.source().currentItem():
            e.setDropAction(Qt.CopyAction)
            e.accept()

    def dropEvent(self,e):
        source=e.source()
        if self.preview and isinstance(source,QListWidget) and source.currentItem():
            self.componentDropped.emit(source.currentItem())
            e.setDropAction(Qt.CopyAction)
            e.accept()

    def showEvent(self,e):
        if self.ui.w.live.c["motion"]:self.animation.start()

    def hideEvent(self,e):
        self.animation.stop()

    def sync(self,m,enabled):
        self.ui.read_state()
        if not self.ui.w.isVisible():self.ui.w.live_chart.sync(self.ui.w.observations)
        if m.c["motion"] and self.isVisible() and not self.animation.isActive():self.animation.start()
        if not m.c["motion"]:self.animation.stop()
        self.update()

    def paintEvent(self,e):
        ui=self.ui
        w=ui.w
        i,t=ui.i,ui.theme
        p=QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        p.save()
        p.scale(self.scale,self.scale)
        phase=monotonic()/12 if w.live.c["motion"] and not w.paused else 0
        gold=t.gold
        ivory="#fff1cb"
        dark="#292122"
        if i==0:
            # A timber cuckoo clock, with a swinging pine-cone counterweight.
            for x,h in ((41,125),(270,152),(293,94),(19,80)):
                for n in range(3):
                    y=184-h+n*h*.22
                    s=h*(.16+n*.04)
                    shape(p,("#376954","#285440","#183e32")[n],(x,y),(x-s,y+h*.53),(x+s,y+h*.53))
            plate(p,QRectF(62,81,195,98),"#82482d")
            plate(p,QRectF(209,23,24,48),"#965c3b",3)
            shape(p,"#b87546",(40,88),(155,7),(277,88))
            line(p,40,88,155,7,ivory,6)
            line(p,155,7,277,88,ivory,6)
            plate(p,QRectF(51,170,218,12),"#d79b61",5)
            for n in range(4):line(p,70,98+n*19,249,98+n*19,"#ae6a3f",2)
            disk(p,155,58,18,dark,gold,3)
            a=point(155,58,13,ui.load)
            line(p,155,58,a.x(),a.y(),ivory)
            x=231+sin(phase*8*pi)*9
            line(p,231,100,x,150,gold,3)
            disk(p,x,150,11,gold)
            cx,cy=143,125
            hit=QRectF(209,81,50,95)
        elif i==1:
            # Balloon burner and a suspended wicker basket.
            for x in (103,209):line(p,x,115,156+(x-156)*.47,176,"#6c3925",3)
            for n,c in enumerate(("#963e28","#ee9954","#ffdc8a","#bf542e")):
                path=QPainterPath()
                path.moveTo(156,3)
                r=116-28*n
                path.cubicTo(156-r,3,156-r,102,156-r*.29,145)
                path.lineTo(156+r*.29,145)
                path.cubicTo(156+r,102,156+r,3,156,3)
                p.fillPath(path,QColor(c))
            plate(p,QRectF(124,165,64,32),"#75402c",9)
            for n in range(3):line(p,130,172+n*8,182,172+n*8,"#c9884a",3)
            disk(p,156,155,7+sin(phase*12*pi)*2,gold)
            cx,cy=156,83
            hit=QRectF(110,140,92,62)
        elif i==2:
            # Lighthouse with an expanding beam, moon and two tide lines.
            disk(p,239,46,34,"#fff0be")
            disk(p,251,39,28,"#203854")
            shape(p,"#d4dce5",(54,55),(90,55),(106,169),(38,169))
            for y in (74,120):shape(p,"#b34c3f",(52,y),(92,y),(96,y+18),(48,y+18))
            plate(p,QRectF(50,26,44,32),gold,5)
            shape(p,"#24334d",(39,26),(72,3),(105,26))
            if not w.paused:shape(p,"#b3ffe9a4",(90,30),(292,61+sin(phase*4*pi)*12),(290,128),(90,54))
            for n in range(2):
                pts=[(x,158+n*16+9*sin(x/29+phase*2*pi+n)) for x in range(5,313,4)]
                shape(p,("#528aab","#1c3d60")[n],*pts,(292,197),(28,197))
            cx,cy=185,113
            hit=QRectF(30,0,76,150)
        else:
            # The exposed disc changes its label and grooves with the observed task.
            plate(p,QRectF(37,52,268,126),"#7a462d",24)
            plate(p,QRectF(199,22,99,155),"#b97c45",16)
            disk(p,111,101,99,dark,"#bd8b52",3)
            title=ui.scene
            variant=next((n for n,k in enumerate(("阅读","游戏","视频","编程","沉浸")) if k in title),5)
            for n in range(9+variant):
                disk(p,111,101,55+n*3,"transparent","#554945",1)
            for angle in (.1,.6):
                a=point(111,101,92,phase+angle)
                b=point(111,101,92,phase+angle+.066)
                shape(p,"#2cfff4db",(111,101),a.toTuple(),b.toTuple())
            disk(p,111,101,57,("#708c62","#bf5441","#46768b","#826589","#b06541","#cb9255")[variant])
            disk(p,250,49,20,dark,gold,3)
            x=268 if w.paused else 206
            line(p,250,49,x,126,ivory,7)
            line(p,x,126,x-28,146,ivory,6)
            disk(p,x-28,146,9,gold)
            cx,cy=111,100
            hit=QRectF(181,15,119,159)
        plate(p,QRectF(cx-69,cy-31,138,62),("#183e32","#652d21","#122640",dark)[i],19)
        text(p,QRectF(cx-68,cy-29,136,22),ui.small_label,ivory,13,True)
        text(p,QRectF(cx-68,cy-9,136,36),ui.short,ivory,25 if len(ui.short)<7 else 16,True)
        p.restore()
        self.targets=[]
        def target(rect,key):
            self.targets.append((QRectF(*(v*self.scale for v in rect.getRect())),key))
        target(hit,"暂停或恢复提醒")
        target(QRectF(cx-69,cy-31,138,62),"开始休息")
        width=(self.width()-10)/self.cols
        for j,key in enumerate(self.parts):
            rect=QRectF(7+j%self.cols*width,self.base+(j//self.cols)*43,width-5,40)
            self.targets.append((rect,key))
            self.module(p,rect,key)
        p.end()

    def module(self,p,r,key):
        ui=self.ui
        t,d=ui.theme,ui.desk
        plate(p,r,t.paper,t.radius)
        x,y=r.x(),r.y()
        text(p,QRectF(x+6,y,47,40),key,t.soft,12,True)
        b=r.adjusted(55,0,-9,0)
        if key=="图表":
            series=list(ui.w.observations.history)
            for k in range(4):
                for j,s in enumerate(series,60-len(series)):
                    if s[k] is None:continue
                    v=min(1,s[k])*24
                    p.fillRect(QRectF(b.x()+b.width()*(k+j/60)/4,y+32-v,1,1+v),QColor(ui.colors[k]))
            if not series:text(p,b,"等待采样",t.soft,12)
            return
        if key=="负荷":
            plate(p,QRectF(b.x(),y+16,b.width()-44,8),t.tint,4)
            plate(p,QRectF(b.x(),y+16,(b.width()-44)*ui.load,8),t.accent,4)
            text(p,b,f"{ui.load:.0%}",t.ink,12,True,Qt.AlignRight|Qt.AlignVCenter)
            return
        vals=ui.w.live_chart.values
        if key=="监测":
            for j,(name,v) in enumerate(zip(("输入","亮度","文字","变化"),vals)):
                cell=QRectF(b.x()+j*b.width()/4,y,b.width()/4,19)
                text(p,cell,name,t.soft,10)
                text(p,cell.translated(0,17),v,t.ink,11,True)
            return
        value={"活动":ui.scene,"番茄钟":("Ⅱ  " if d.deadline else "▷  ")+clock(d.left),
               "待办":"□  "+d.task["text"] if d.task else "＋ 添加任务",
               "便签":d.data["note"].split("\n")[0] or "＋ 快速记事",
               }[key]
        text(p,b,value,t.ink,12 if key=="监测" else 14,True,Qt.AlignLeft|Qt.AlignVCenter)

    def at(self,e):
        return next((k for r,k in self.targets if r.contains(e.position())),"打开主界面")

    def mousePressEvent(self,e):
        if self.preview:return
        if e.button()==Qt.RightButton:self.ui.customize()
        elif e.button()==Qt.LeftButton:self.down=(e.globalPosition().toPoint(),self.pos())

    def mouseMoveEvent(self,e):
        if self.down:
            delta=e.globalPosition().toPoint()-self.down[0]
            if delta.manhattanLength()>4:self.move(self.down[1]+delta)
        else:
            key=self.at(e)
            self.setToolTip({"监测":"输入 / 亮度 / 文字 / 变化","待办":"点击勾选当前任务",
                             "番茄钟":"开始或暂停番茄钟"}.get(key,key)+" · 拖动移位 · 右键自定义")

    def mouseReleaseEvent(self,e):
        if not self.down:return
        origin,_=self.down
        self.down=None
        ui=self.ui
        if (e.globalPosition().toPoint()-origin).manhattanLength()>4:
            ui.desk.data["position"]=[self.x(),self.y()]
            ui.save()
            return
        key=self.at(e)
        if key=="暂停或恢复提醒":ui.w.toggle()
        elif key=="开始休息":ui.w.start_mini()
        elif key=="番茄钟":ui.toggle_timer()
        elif key=="待办" and ui.desk.task:
            ui.desk.task["done"]=True
            ui.bench.commit()
        elif key in ("便签","待办"):
            ui.w.open_status()
            ui.open_desk(True)
            (ui.bench.notes if key=="便签" else ui.bench.entry).setFocus()
        else:ui.w.open_status()
        self.sync(ui.w.live,ui.w.enabled())


class Slots(QListWidget):
    edited=Signal()

    def dropEvent(self,e):
        if e.source() is self:
            super().dropEvent(e)
        elif isinstance(e.source(),QListWidget) and e.source().currentItem():
            key=e.source().currentItem().text()
            if key not in PARTS:return
            if not self.findItems(key,Qt.MatchExactly):
                n=self.indexAt(e.position().toPoint()).row()
                self.insertItem(n if n>=0 else self.count(),key)
            e.setDropAction(Qt.CopyAction)
            e.accept()
        self.edited.emit()


class Editor(QDialog):
    def __init__(self,ui):
        super().__init__(ui.w)
        from copy import deepcopy
        self.setWindowTitle("桌面摆件 · "+ui.theme.name)
        self.ui=ui
        self.draft=d={k:deepcopy(ui.desk.data[k]) for k in ("size","parts")}
        box=QVBoxLayout(self)
        size=QComboBox()
        size.addItems(["小 · 206","中 · 328","大 · 530"])
        size.setCurrentIndex(d["size"])
        row(box,QLabel("摆件尺寸"),size,*[action(k,lambda j=j:self.preset(j)) for j,k in enumerate(("极简","标准","详细"))])
        box.addWidget(QLabel("将左侧组件拖到摆件预览，中间列表可拖动排序。双击添加或移除。"))
        body=QHBoxLayout()
        box.addLayout(body)
        library=QListWidget()
        library.addItems(PARTS)
        library.setDragEnabled(True)
        library.setDefaultDropAction(Qt.CopyAction)
        self.slots=Slots()
        self.slots.setDragDropMode(QAbstractItemView.DragDrop)
        self.slots.setDefaultDropAction(Qt.MoveAction)
        for obj in (library,self.slots):
            body.addWidget(obj)
            obj.setFixedWidth(115)
        self.preview=Object(ui,True,d)
        self.preview.componentDropped.connect(self.add)
        scroll=QScrollArea()
        scroll.setWidget(self.preview)
        scroll.setAlignment(Qt.AlignCenter)
        scroll.setMinimumSize(390,375)
        body.addWidget(scroll)
        box.addWidget(QLabel(("松果钟摆","热气球吊篮","灯塔","唱针")[ui.i]+"可暂停提醒 · 点击时间开始休息 · 右键编辑 · 预览按空间缩放"))
        buttons=QDialogButtonBox(QDialogButtonBox.Save|QDialogButtonBox.Cancel)
        buttons.button(QDialogButtonBox.Save).setText("保存并启用摆件")
        buttons.button(QDialogButtonBox.Cancel).setText("取消")
        buttons.accepted.connect(self.accept)
        buttons.rejected.connect(self.reject)
        box.addWidget(buttons)
        self.accepted.connect(lambda:ui.desk.data.update(size=d["size"],parts=d["parts"]))
        self.slots.edited.connect(self.changed)
        self.slots.itemDoubleClicked.connect(self.remove)
        library.itemDoubleClicked.connect(self.add)
        size.currentIndexChanged.connect(self.select)
        self.select(d["size"])

    def add(self,item):
        if not self.slots.findItems(item.text(),Qt.MatchExactly):
            self.slots.addItem(item.text())
            self.changed()

    def remove(self,item):
        self.slots.takeItem(self.slots.row(item))
        self.changed()

    def preset(self,j):
        self.slots.clear()
        self.slots.addItems(DENSITIES[j])
        self.changed()

    def select(self,index):
        d=self.draft
        d["size"]=index
        self.slots.clear()
        self.slots.addItems(d["parts"][index])
        self.preview.configure()

    def changed(self):
        d=self.draft
        d["parts"][d["size"]]=[self.slots.item(n).text() for n in range(self.slots.count())]
        self.preview.configure()
        self.ui.fx("tap")
