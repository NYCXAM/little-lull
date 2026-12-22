"""Interactive theme marks for queue entries, controls and hourly load."""
from PySide6.QtCore import Qt,QRectF,QSize,QEvent
from PySide6.QtGui import QPainter,QColor,QIcon,QPixmap,QPen,QPainterPath
from PySide6.QtWidgets import QStyledItemDelegate,QStyle,QWidget,QToolTip,QListWidget
from .places import line,disk,text


def mark(p,i,x,y,c,r=8):
    p.save()
    p.translate(x,y)
    p.scale(r/9,r/9)
    p.setBrush(Qt.NoBrush)
    p.setPen(QPen(QColor(c),1.7,Qt.SolidLine,Qt.RoundCap,Qt.RoundJoin))
    if i==0:
        path=QPainterPath()
        path.moveTo(-6,6)
        path.cubicTo(-10,-4,-2,-5,7,-8)
        path.cubicTo(8,1,4,9,-6,6)
        p.drawPath(path)
        line(p,-8,8,3,-3,c,1.5)
    elif i==1:
        for a,b in ((0,8),(8,0),(0,-8),(-8,0)):line(p,a,b,-b,a,c,1.6)
        disk(p,0,0,2,c)
    elif i==2:
        for y in (-4,1,6):
            path=QPainterPath()
            path.moveTo(-8,y)
            path.cubicTo(-2,y-6,2,y+5,8,y-1)
            p.drawPath(path)
    else:
        for rr in (8,4):disk(p,0,0,rr,"transparent",c,1.5)
        disk(p,0,0,1.2,c)
    p.restore()


def symbol(ui,mode):
    pix=QPixmap(44,44)
    pix.setDevicePixelRatio(2)
    pix.fill(Qt.transparent)
    p=QPainter(pix)
    p.setRenderHint(QPainter.Antialiasing)
    c=ui.theme.ink
    if mode=="map":mark(p,ui.i,11,11,c)
    elif mode=="stats":
        for x,h in enumerate(((9,16,11),(7,11,16),(11,7,14),(14,10,16))[ui.i]):
            line(p,5+x*6,18,5+x*6,18-h,c,2.8)
    elif mode=="timer":
        disk(p,11,12,7,"transparent",c,1.8)
        line(p,9,2,13,2,c)
        line(p,11,12,14,8,c)
    elif mode=="data":
        for j,v in enumerate((7,14,10)):
            line(p,3,5+j*6,19,5+j*6,c,1.4)
            disk(p,v,5+j*6,2.5,c)
    elif mode=="timeline":
        line(p,3,11,19,11,c,1.4)
        for x in (4,11,18):disk(p,x,11,2,c)
    p.end()
    return QIcon(pix)


class TaskList(QListWidget):
    """An illustrated empty page that stays clickable and keyboard accessible."""
    def __init__(self,bench):
        super().__init__()
        self.bench=bench
        self.setObjectName("queue")
        self.setAccessibleName("待办列表，点击左侧主题图标完成任务")

    def mousePressEvent(self,event):
        if not self.count():
            self.bench.entry.setFocus()
            self.bench.ui.fx("tap")
            return
        super().mousePressEvent(event)

    def paintEvent(self,event):
        super().paintEvent(event)
        if self.count():return
        from .companion import shape,plate
        p=QPainter(self.viewport())
        p.setRenderHint(QPainter.Antialiasing)
        t,i=self.bench.ui.theme,self.bench.ui.i
        width,height=self.viewport().width(),self.viewport().height()
        plate(p,QRectF(0,0,width,height),t.tint,t.radius)
        p.save()
        p.translate(width/2,(height-40)/2)
        c=t.accent
        sun=t.gold
        if i==0:
            disk(p,21,-10,19,sun)
            for x,y,h in ((-47,20,39),(-28,19,55),(38,19,32),(50,19,20)):
                shape(p,c,(x-h*.3,y),(x,y-h),(x+h*.3,y))
            plate(p,QRectF(-14,0,34,20),"#ba7144",2)
            shape(p,"#794833",(-20,0),(3,-19),(26,0))
            plate(p,QRectF(-3,5,10,15),sun,1)
            for x,y,X in ((-59,24,51),(-24,29,37),(-12,34,9)):line(p,x,y,X,y,"#70a28e",2)
        elif i==1:
            disk(p,-24,-6,18,sun)
            for x,y,k in ((-7,16,"#db9860"),(12,24,c)):
                path=QPainterPath()
                path.moveTo(-70,y)
                path.cubicTo(x,-16,x+19,y+10,70,y-3)
                path.lineTo(66,28)
                path.lineTo(-65,28)
                p.fillPath(path,QColor(k))
            disk(p,25,-19,13,c)
            shape(p,c,(13,-15),(37,-15),(25,3))
            plate(p,QRectF(22,3,6,5),t.ink,1)
            line(p,25,-29,25,-10,sun,4)
        elif i==2:
            disk(p,24,-12,18,sun)
            disk(p,31,-18,16,t.tint)
            shape(p,"#ffedbc",(-28,-13),(-17,-13),(-13,18),(-32,18))
            shape(p,"#e48a6f",(-33,-15),(-22,-26),(-11,-15))
            line(p,-27,1,-18,1,"#e48a6f",6)
            for j in range(2):
                path=QPainterPath()
                path.moveTo(-64,17+9*j)
                path.cubicTo(-22,6+9*j,13,32+9*j,64,18+9*j)
                p.setBrush(Qt.NoBrush)
                p.setPen(QPen(QColor(sun),2))
                p.drawPath(path)
        else:
            plate(p,QRectF(-50,-19,79,42),c,7)
            disk(p,-21,0,33,"#312728")
            for r in (18,23,28):disk(p,-21,0,r,"transparent","#826854",1)
            disk(p,-21,0,12,sun)
            disk(p,-21,0,3,c)
            line(p,17,-11,5,14,sun,3)
            plate(p,QRectF(36,3,23,21),"#fff3d7",7)
            disk(p,60,12,6,"transparent","#fff3d7",3)
            for x in (42,52):line(p,x,-4,x+2,-15,c,2)
        p.restore()
        title=("湖畔留白","还没装进行囊的事","灯塔下，暂时无事","下一首，等你来选")[i]
        text(p,QRectF(0,height-43,width,22),title,t.ink,14,True)
        text(p,QRectF(0,height-22,width,18),"点击这里，记下第一件事",t.soft,12)
        p.end()


class TaskRows(QStyledItemDelegate):
    def __init__(self,bench):
        super().__init__(bench.list)
        self.bench=bench

    def sizeHint(self,opt,index):
        return QSize(100,50)

    def paint(self,p,opt,index):
        ui=self.bench.ui
        t=ui.theme
        if not 0<=index.row()<len(self.bench.tasks):return
        item=self.bench.tasks[index.row()]
        done=item["done"]
        p.save()
        p.setRenderHint(QPainter.Antialiasing)
        r=QRectF(opt.rect).adjusted(1,3,-1,-3)
        y=r.center().y()
        current=item is ui.desk.task
        swatches=(("#cce4ce","#e3eddc","#f4ebd3","#e4ede5","#eef0e9"),
                  ("#f1c695","#f4dfbd","#fae2ce","#f1e5ca","#efe8dc"),
                  ("#345778","#243f61","#33405e","#203d50","#223349"),
                  ("#e9c28b","#ecd7b9","#efd9c8","#e5ddc4","#ede4d5"))[ui.i]
        fill=swatches[4 if done else 0 if current else 1+index.row()%3]
        selected=bool(opt.state & QStyle.State_Selected)
        hover=bool(opt.state & QStyle.State_MouseOver)
        p.setPen(QPen(QColor(t.soft),1.3 if selected else .7) if selected or hover else Qt.NoPen)
        p.setBrush(QColor(fill))
        p.drawRoundedRect(r,min(13,t.radius),min(13,t.radius))
        c=t.gold if ui.i==2 else t.accent
        x=r.left()+19
        if done:
            disk(p,x,y,9,t.accent)
            line(p,x-4,y,x-1,y+3,"white",1.6)
            line(p,x-1,y+3,x+4,y-3,"white",1.6)
        else:mark(p,ui.i,x,y,c)
        f=opt.font
        f.setStrikeOut(done)
        p.setFont(f)
        text(p,r.adjusted(36,0,-49,0),item["text"],t.soft if done else t.ink,14,current,Qt.AlignVCenter|Qt.AlignLeft)
        if item["rounds"] or current:
            text(p,r.adjusted(0,0,-10,0),f'{item["rounds"]} 轮' if item["rounds"] else "当前",t.soft,12,False,Qt.AlignRight|Qt.AlignVCenter)
        p.restore()

    def editorEvent(self,e,model,opt,index):
        if e.type() in (QEvent.MouseButtonRelease,QEvent.MouseButtonPress,QEvent.MouseButtonDblClick):
            if e.position().x()-opt.rect.x()<34 and e.button()==Qt.LeftButton:
                if e.type()==QEvent.MouseButtonRelease:
                    v=Qt.Unchecked if self.bench.tasks[index.row()]["done"] else Qt.Checked
                    model.setData(index,v,Qt.CheckStateRole)
                return True
            return False
        return super().editorEvent(e,model,opt,index)


class Day(QWidget):
    def __init__(self,ui):
        super().__init__()
        self.ui=ui
        self.setFixedHeight(104)
        self.setMouseTracking(True)
        self.setCursor(Qt.PointingHandCursor)
        self.setAccessibleName("今日每小时负荷，点击打开统计与复盘")

    def mouseReleaseEvent(self,e):
        if e.button()==Qt.LeftButton:self.ui.w.trends()

    def mouseMoveEvent(self,e):
        j=max(0,min(23,int(24*(e.position().x()-14)/(self.width()-28))))
        v=self.ui.w.live.archive.today["hours"][j]
        QToolTip.showText(e.globalPosition().toPoint(),f"{j:02d} 时 · 负荷折合 {v/60:.1f} 分钟",self)

    def paintEvent(self,e):
        t,i=self.ui.theme,self.ui.i
        p=QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w=self.width()
        p.setPen(Qt.NoPen)
        p.setBrush(QColor(t.paper))
        p.drawRoundedRect(QRectF(self.rect()),t.radius,t.radius)
        hours=self.ui.w.live.archive.today["hours"]
        now=self.ui.w.live.u.now.hour
        text(p,QRectF(16,6,w-32,22),"今日分时负荷",t.ink,14,True,Qt.AlignLeft|Qt.AlignVCenter)
        text(p,QRectF(16,6,w-32,22),f"累计折合 {sum(hours)/60:.1f} 分钟   ›",t.soft,13,False,Qt.AlignRight|Qt.AlignVCenter)
        spacing=(w-28)/24
        prev=None
        for j,v in enumerate(hours):
            x=14+spacing*(j+.5)
            y=77-38*v/max(1,max(hours))
            c=t.soft if v else t.tint
            if not v:disk(p,x,77,2,t.tint)
            if j==now:c=t.gold if i==2 else t.accent
            if i==0:
                line(p,x,77,x,y,c,3)
                if v:mark(p,i,x,y,c,5)
            elif i==1:
                line(p,x-spacing*.5,77,x,y,c,3)
                line(p,x,y,x+spacing*.5,77,c,3)
            elif i==2:
                if prev:line(p,*prev,x,y,c,2)
                disk(p,x,y,3,c)
            else:
                for k in range(3):line(p,x+k*4-4,77,x+k*4-4,y,c,2)
            if j%4==0 or j==23:text(p,QRectF(x-15,80,30,20),f"{j:02d}",t.soft,11)
            prev=x,y
        p.end()
