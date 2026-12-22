"""A shared task queue, note and focus dial for the desktop and companion."""
from math import atan2, pi
from PySide6.QtCore import Qt, QRectF, QTimer
from PySide6.QtGui import QPainter
from PySide6.QtWidgets import (QWidget,QVBoxLayout,QHBoxLayout,QLineEdit,QPlainTextEdit,
    QListWidget,QListWidgetItem,QLabel,QPushButton,QAbstractItemView)
from .places import instrument,text
from .marks import TaskList,TaskRows


def action(name,fn,primary=False):
    b=QPushButton(name)
    if primary:b.setObjectName("primary")
    b.clicked.connect(lambda:fn())
    return b


def row(box,*items):
    r=QHBoxLayout()
    for item in items:
        if item is None:r.addStretch()
        else:r.addWidget(item)
    box.addLayout(r)
    return r


def clock(seconds):
    return "%02d:%02d"%divmod(int(seconds),60)


class Dial(QWidget):
    def __init__(self,ui):
        super().__init__()
        self.ui=ui
        self.setFixedSize(182,182)
        self.setFocusPolicy(Qt.StrongFocus)
        self.setAccessibleName("番茄钟时长，方向键每次调一分钟")
        self.setToolTip("暂停后沿圆环拖动，或按方向键调整 1–60 分钟。点击中心开始或暂停。")
        self.setCursor(Qt.PointingHandCursor)
        self.drag=False

    def paintEvent(self,e):
        p=QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        d,t=self.ui.desk,self.ui.theme
        instrument(p,self.ui.i,91,91,79,d.left/3600,t.gold if self.ui.i==2 else t.accent)
        text(p,QRectF(40,61,102,38),clock(d.left),t.ink,27,True)
        text(p,QRectF(38,100,106,22),"休息中" if d.auto_paused else t.instrument+" · "+("暂停" if d.deadline else "开始"),t.soft,12)
        p.end()

    def adjust(self,v):
        d=self.ui.desk
        if d.deadline or d.auto_paused:return
        if v!=d.data["minutes"] or d.left!=v*60:
            d.reset(v)
            self.ui.fx("tick")
            self.ui.bench.sync()

    def keyPressEvent(self,e):
        if e.key() in (Qt.Key_Left,Qt.Key_Right,Qt.Key_Down,Qt.Key_Up):
            self.adjust(self.ui.desk.data["minutes"]+(1 if e.key() in (Qt.Key_Right,Qt.Key_Up) else -1))
            self.ui.save()
        else:super().keyPressEvent(e)

    def mousePressEvent(self,e):
        if e.button()!=Qt.LeftButton:return
        if (e.position().x()-91)**2+(e.position().y()-91)**2<52**2:
            self.ui.toggle_timer()
        elif not self.ui.desk.deadline:
            self.drag=True
            self.mouseMoveEvent(e)

    def mouseMoveEvent(self,e):
        if self.drag:
            x,y=e.position().x()-91,e.position().y()-91
            if x*x+y*y>900:self.adjust(round(atan2(x,-y)*30/pi)%60 or 60)

    def mouseReleaseEvent(self,e):
        if self.drag:
            self.drag=False
            self.ui.save()


class Bench(QWidget):
    def __init__(self,ui):
        super().__init__()
        self.ui=ui
        self.setObjectName("sheet")
        self.setMinimumWidth(304)
        box=QVBoxLayout(self)
        box.setContentsMargins(17,14,17,14)
        self.title=QLabel()
        self.title.setObjectName("big")
        self.rounds=QLabel()
        row(box,self.title,None,self.rounds)
        self.dial=Dial(ui)
        box.addWidget(self.dial,0,Qt.AlignCenter)
        self.status=QLabel()
        self.status.setAlignment(Qt.AlignCenter)
        self.status.setTextFormat(Qt.PlainText)
        box.addWidget(self.status)
        self.go=action("开始",ui.toggle_timer,True)
        row(box,self.go,action("重置",self.reset),action("休息",lambda:ui.w.act("start")))
        self.label=QLabel()
        self.label.setObjectName("scene")
        box.addWidget(self.label)
        self.entry=QLineEdit()
        self.entry.setMaxLength(200)
        self.entry.setPlaceholderText("添加待办，回车保存")
        self.entry.returnPressed.connect(self.add)
        row(box,self.entry,action("添加",self.add))
        self.list=TaskList(self)
        self.list.setItemDelegate(TaskRows(self))
        self.list.setMouseTracking(True)
        self.list.setToolTip("点击左侧标记完成任务 · 双击编辑 · 拖动排序")
        self.list.setStyleSheet("QListWidget#queue{border:none;padding:0;background:transparent}")
        self.list.setDragDropMode(QAbstractItemView.InternalMove)
        self.list.model().rowsMoved.connect(self.reorder)
        self.list.setDefaultDropAction(Qt.MoveAction)
        self.list.itemChanged.connect(self.changed)
        box.addWidget(self.list,1)
        self.tools=[action("设为当前",self.focus_task),action("删除所选",self.remove),action("撤销",self.undo)]
        row(box,*self.tools)
        self.deleted=None
        self.notes=QPlainTextEdit(ui.desk.data["note"])
        self.notes.setPlaceholderText("快速便签 · 仅保存在本机")
        self.notes.setMinimumHeight(82)
        self.notes.setMaximumHeight(204)
        self.delay=QTimer(self)
        self.delay.setSingleShot(True)
        self.delay.timeout.connect(ui.save)
        self.notes.textChanged.connect(self.note)
        box.addWidget(self.notes,1)
        self.message=QLabel()
        self.message.setWordWrap(True)
        box.addWidget(self.message)
        self.populate()

    def note(self):
        self.ui.desk.data["note"]=self.notes.toPlainText()
        self.delay.start(350)
        self.ui.w.mini.update()

    @property
    def tasks(self):return self.ui.desk.data["tasks"]

    def populate(self):
        self.list.blockSignals(True)
        self.list.clear()
        for t in self.tasks:
            item=QListWidgetItem(t["text"])
            item.setFlags(item.flags()|Qt.ItemIsEditable|Qt.ItemIsUserCheckable)
            item.setCheckState(Qt.Checked if t["done"] else Qt.Unchecked)
            item.setToolTip(f'已专注 {t["rounds"]} 轮 · 双击编辑，拖动排序')
            self.list.addItem(item)
        self.list.setFixedHeight(min(250,50*len(self.tasks)) if self.tasks else 136)
        for b in self.tools[:2]:b.setVisible(bool(self.tasks))
        self.tools[-1].setVisible(bool(self.deleted))
        self.list.blockSignals(False)
        self.list.viewport().update()
        self.sync()

    def add(self):
        value=self.entry.text().strip()
        if not value:return
        self.tasks.append(dict(text=value,done=False,rounds=0))
        self.entry.clear()
        self.commit()

    def changed(self,item):
        t=self.tasks[self.list.row(item)]
        t.update(text=item.text().strip() or t["text"],done=item.checkState()==Qt.Checked)
        self.list.viewport().update()
        self.ui.fx("land" if t["done"] else "tap")
        self.ui.save()
        self.sync()

    def reorder(self,src,a,b,dst,to):
        self.tasks.insert(to-int(to>a),self.tasks.pop(a))
        self.ui.save()
        self.sync()

    def focus_task(self):
        n=self.list.currentRow()
        if n<0:return
        t=self.tasks.pop(n)
        t["done"]=False
        self.tasks.insert(0,t)
        self.commit()

    def remove(self):
        n=self.list.currentRow()
        if n>=0:
            self.deleted=(n,self.tasks.pop(n))
            self.commit()

    def undo(self):
        if self.deleted:
            self.tasks.insert(*self.deleted)
            self.deleted=None
            self.commit()

    def commit(self):
        self.ui.save()
        self.populate()
        self.ui.fx("lift")

    def reset(self):
        d=self.ui.desk
        d.reset(d.data["minutes"])
        self.ui.fx("tap")
        self.sync()

    def sync(self):
        d,t=self.ui.desk,self.ui.theme
        self.title.setText(t.desk)
        self.label.setText(("林间清单","行囊清单","值班清单","播放队列")[self.ui.i]+"  /  待办")
        self.rounds.setText(f'今日 {d.data["rounds"]} 轮')
        task=d.task
        value=f'{task["text"]}  ·  {task["rounds"]} 轮' if task else "沿圆环拖动设置分钟"
        self.status.setText(self.status.fontMetrics().elidedText(value,Qt.ElideRight,max(230,self.width()-40)))
        self.status.setToolTip(value)
        self.go.setText("暂停" if d.deadline else "继续" if 0<d.left<d.data["minutes"]*60 else "开始专注")
        self.go.setEnabled(not self.ui.w.live.rest)
        self.message.setText(d.error or ("本轮完成，建议起身休息" if not d.left else "休息时自动暂停 · 保留护眼提醒"))
        self.dial.update()
        self.ui.w.mini.update()
