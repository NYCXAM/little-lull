"""Native map dashboard. The live controller still owns every safety decision."""
from time import monotonic
from PySide6.QtCore import Qt,QEvent,QObject,QTimer,QRectF,QPointF
from PySide6.QtGui import QPainter,QPen,QColor,QPainterPath
from PySide6.QtWidgets import (QApplication,QWidget,QLabel,QComboBox,QScrollArea,QFrame,
    QVBoxLayout,QHBoxLayout,QMenu,QTabWidget,QPushButton,QDialog,QCheckBox,QSizePolicy)
from eyecare.core.workspace import Desk
from eyecare.core.live import save,GAMES
from .places import PLACES,stylesheet,Vista,text
from .places import line,disk
from .bench import Bench,action,row,clock
from .marks import Day,symbol
from .companion import Object,Editor,plate


class Streams(QWidget):
    def __init__(self,ui):
        super().__init__()
        self.ui=ui
        self.setFixedHeight(88)
        self.setToolTip("近 60 秒 · 波形断开表示缺少样本。点击查看依据和各项负荷。")
        self.setCursor(Qt.PointingHandCursor)

    def mouseReleaseEvent(self,e):
        self.ui.w.diagnostics.click()

    def paintEvent(self,e):
        ui=self.ui
        t,i=ui.theme,ui.i
        model=ui.w.live_chart
        p=QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        width=(self.width()+7)/4
        for k,(label,v,c) in enumerate(zip(model.labels,model.values,ui.colors)):
            x=width*k
            plate(p,QRectF(x,0,width-7,87),t.tint,t.radius*.72)
            text(p,QRectF(x+12,5,width-26,20),label,t.soft,12,False,Qt.AlignLeft|Qt.AlignVCenter)
            text(p,QRectF(x+12,22,width-26,30),v,t.ink,19,True,Qt.AlignLeft|Qt.AlignVCenter)
            prev=None
            for j,s in enumerate(model.samples,60-len(model.samples)):
                if s[k] is None:
                    prev=None
                    continue
                a=x+11+(width-30)*j/59
                b=77-min(1,s[k])*23
                if i==3:line(p,a,b,a,77,c,1.4)
                elif i==0:
                    line(p,a,b,a,77,c,1)
                    if j%4==0:disk(p,a,b,2,c)
                elif prev:
                    if i==1:
                        line(p,*prev,a,prev[1],c,1.6)
                        line(p,a,prev[1],a,b,c,1.6)
                    else:line(p,*prev,a,b,c,2)
                else:disk(p,a,b,1.7,c)
                prev=a,b
        p.end()


class Atlas(QObject):
    def __init__(self,w,base):
        super().__init__(w)
        self.w=w
        self.base=base
        self.desk=Desk(None if w.testing else w.pref_path.with_name("desk.json"))
        self.i=self.desk.data["theme"]
        self.theme=PLACES[self.i]
        self.last_fx=0
        self.last_count=None
        self.focused=False
        self.wide=False
        self.load=0
        self.headline=self.subtitle=self.small_label=self.short=self.scene=""
        self.colors=[]
        w.mini.deleteLater()
        w.mini=Object(self)
        # Keep the controller's private readouts alive, including those used by tray actions.
        old=w.dashboard.takeWidget()
        old.setParent(w)
        old.hide()
        self.content=QWidget()
        w.dashboard.setWidget(self.content)
        root=QVBoxLayout(self.content)
        root.setContentsMargins(17,13,17,13)
        root.setSpacing(11)
        self.picker=QComboBox()
        self.picker.addItems([p.name for p in PLACES])
        self.picker.setCurrentIndex(self.i)
        self.picker.setAccessibleName("切换地图")
        self.picker.currentIndexChanged.connect(self.change)
        self.picker.installEventFilter(w.no_wheel)
        self.brand=QLabel("歇一会")
        self.brand.setObjectName("title")
        self.desk_button=action("工作台",self.open_desk)
        self.more=QPushButton("更多")
        menu=QMenu(self.more)
        menu.addMenu(w.focus_menu)
        if hasattr(w,"rested_menu"):menu.addMenu(w.rested_menu)
        menu.addAction("统计复盘",lambda:w.trends())
        if hasattr(w.live,"timeline"):
            menu.addAction("使用时间线",lambda:w.trends(1))
            menu.addAction("提醒时机与本地模型",lambda:w.trends(2))
        menu.addAction("自定义桌面摆件",self.customize)
        self.sound=menu.addAction("交互音效")
        self.sound.setCheckable(True)
        self.sound.setChecked(self.desk.data["sound"])
        self.sound.triggered.connect(self.set_sound)
        self.more.setMenu(menu)
        row(root,self.brand,self.picker,None,self.desk_button,w.pause_button,self.more,action("设置",w.settings))
        self.columns=QHBoxLayout()
        self.columns.setSpacing(14)
        root.addLayout(self.columns,1)
        self.home=QWidget()
        self.columns.addWidget(self.home,5)
        self.stack=QVBoxLayout(self.home)
        self.stack.setContentsMargins(0,0,0,0)
        self.stack.setSpacing(10)
        self.hero=Vista(self)
        self.stack.addWidget(self.hero)
        self.streams=Streams(self)
        w.live_chart.hide()
        w.live_card.layout().insertWidget(2,self.streams)
        w.current_scene.setObjectName("big")
        self.stack.addWidget(w.live_card)
        source_row=QHBoxLayout()
        source_row.addWidget(w.source,1)
        source_row.addWidget(w.capture)
        w.live_card.layout().addLayout(source_row)
        self.restbar=QFrame()
        self.restbar.setObjectName("card")
        rest=QVBoxLayout(self.restbar)
        rest.setContentsMargins(16,12,16,12)
        self.load_info=QLabel()
        self.load_info.setWordWrap(True)
        self.load_info.setObjectName("muted")
        rest.addWidget(self.load_info)
        rest.addWidget(w.why)
        self.resume=action("刚休息过",lambda:None) if hasattr(w,"rested_menu") else None
        if self.resume:self.resume.setMenu(w.rested_menu)
        row(rest,w.activity,w.swap,w.start,w.later,w.ignore).setStretch(0,1)
        self.stack.addWidget(self.restbar)
        self.stack.addWidget(w.feeling)
        self.stack.addWidget(w.review)
        self.log=action("统计",lambda:w.trends())
        self.timeline=action("时间线",lambda:w.trends(1)) if hasattr(w.live,"timeline") else None
        self.widget_button=action("摆件",self.customize)
        row(self.stack,self.log,*([self.timeline] if self.timeline else []),self.widget_button,w.diagnostics,*([self.resume] if self.resume else []))
        self.stack.addWidget(w.diagnostic_card)
        self.insight=QLabel()
        self.insight.setWordWrap(True)
        self.insight.setObjectName("scene")
        data=w.diagnostic_card.layout()
        data.insertWidget(0,w.share_chart)
        data.insertWidget(0,self.insight)
        if hasattr(w,"stamina"):data.insertWidget(0,w.stamina)
        self.stack.addWidget(w.glare)
        self.stack.addWidget(w.times)
        self.day=Day(self)
        self.stack.addWidget(self.day)
        self.stack.addWidget(w.landscape)
        data.insertWidget(0,w.dark)
        row(self.stack,w.health_note,w.retry_button)
        self.stack.addWidget(w.footer)
        self.stack.addStretch()
        self.bench=Bench(self)
        self.columns.addWidget(self.bench,2)
        self.rest_vista=Vista(self,158,self.theme.rest)
        w.rest_page.layout().insertWidget(0,self.rest_vista)
        self.cue_vista=Vista(self,57,"休息提醒")
        w.cue.layout().insertWidget(0,self.cue_vista)
        w.cue.installEventFilter(self)
        w.installEventFilter(self)
        self.change(self.i,False)
        w.setMinimumWidth(620)
        w.resize(836,min(854,w.screen().availableGeometry().height()-62))
        self.reflow()
        self.timer=QTimer(self)
        self.timer.setInterval(250)
        self.timer.timeout.connect(self.tick)
        self.timer.start()
        for b in (w.swap,w.diagnostics,self.widget_button,self.log,self.timeline):
            if b:b.pressed.connect(lambda:self.fx("tap"))
        self.last_tick=None
        for name,fn in (("工作台与待办",self.show_bench),("桌面摆件",self.customize)):
            a=w.menu.addAction(name,fn)
            w.menu.insertAction(w.actions["settings"],a)

    def set_sound(self,on):
        self.desk.data["sound"]=on
        self.save()
        self.fx("tap")

    def save(self):
        self.desk.write()
        self.bench.sync()

    def fx(self,kind):
        w=self.w
        now=monotonic()
        if kind=="tick" and now-self.last_fx<.066:return
        if w.testing or w.exiting or not self.desk.data["sound"]:return
        if w.live.rest and kind!="near" or w.live.prompt:return
        if w.live.ctx in GAMES|{"locked","sleep","muted","busy","video","missing"}:return
        if not w.audio_safe():return
        self.last_fx=now
        w.player.play(kind,w.live.c["volume"],self.theme.voice)
        pulse=getattr(w.player,"haptic",None)
        if pulse and w.live.c["motion"]:pulse(kind)

    def tick(self):
        w=self.w
        if w.exiting:return
        d=self.desk
        if d.tick(bool(w.live.rest)):
            self.fx("finish")
            self.bench.populate()
        key=(d.left,d.deadline,d.data["rounds"],bool(w.live.rest))
        if self.last_tick!=key:
            self.last_tick=key
            self.bench.sync()
            self.reflow()
        left=w.live.rest[2]["seconds"]-w.elapsed_rest() if w.live.rest else None
        if self.hero.isVisible() and w.live.c["motion"] and (d.deadline or self.hero.hover>=0):self.hero.update()
        if left!=self.last_count:
            self.rest_vista.update()
            self.last_count=left
            if left in (3,2,1) and not w.beats.isActive():
                self.fx("near")
                if not w.rest_page.dimmed:w.rest_page.bar.update()

    def toggle_timer(self):
        if self.w.live.rest:return
        self.desk.toggle()
        self.hero.update()
        self.desk.tick(False)
        self.fx("lift" if self.desk.deadline else "tap")
        self.bench.sync()
        self.reflow()

    def show_bench(self):
        self.w.open_status()
        self.open_desk(True)

    def open_desk(self,force=False):
        self.focused=force or not self.focused
        self.reflow()
        self.w.dashboard.verticalScrollBar().setValue(0)
        self.fx("lift" if self.focused else "tap")
        if self.wide:self.bench.entry.setFocus()

    def reflow(self):
        self.wide=self.w.width()>=1010
        self.day.setVisible(self.wide or self.w.height()>=860)
        self.home.setVisible(self.wide or not self.focused)
        self.bench.setVisible(self.wide or self.focused)
        d=self.desk
        self.desk_button.setText("返回地图" if self.focused and not self.wide else
                                 clock(d.left) if d.deadline else "工作台")
        self.hero.setFixedHeight(min(330,max(172,int((self.w.width()-38-(354 if self.wide else 0))*.255))))

    def customize(self):
        w=self.w
        dlg=Editor(self)
        if dlg.exec():
            w.mini.configure()
            self.save()
            prev=w.live.c["presence"]
            w.live.c["presence"]="mini"
            if not w.testing:
                try:save(w.pref_path,w.live.c)
                except OSError:
                    w.live.c["presence"]=prev
                    w.problem="无法保存摆件设置"
            w.sync_presence()
            self.fx("land")
        dlg.deleteLater()

    def read_state(self):
        w=self.w
        m=w.live
        state=m.stamina_state() if hasattr(m,"stamina_state") else {}
        self.load=(1-state["stamina_pct"]/100 if state else
                   min(1,m.load_value()/max(1,m.policy_config()["adaptive_s" if m.active else "fixed_s"])))
        self.scene=w.observations.latest.title if w.observations.latest else "等待前台活动"
        self.short=clock(m.estimate())
        self.small_label="下次休息"
        if m.focus_left:self.short,self.small_label=clock(m.focus_left),"专注剩余"
        elif not w.enabled():self.short,self.small_label="已暂停","护眼提醒"
        elif m.u.idle_paused:self.short,self.small_label="已离开","暂停计时"
        elif m.prompt:self.short="现在"
        elif not m.estimate():self.short="等待时机"
        self.headline=self.short
        self.subtitle=f"{self.small_label}    /    用眼负荷 {self.load:.0%}    /    {self.scene}"
        if state:
            self.load_info.setText(f'主要负荷  {state["dominant_label"]}     ·     剩余体力 {state["stamina_pct"]}%     ·     短休 {state["micro_break_s"]:.0f} 秒     ·     已缓解 {state["relief_s"]:.0f} 秒')
        else:self.load_info.setText(w.next.text())

    def sync(self):
        w=self.w
        self.read_state()
        baseline=getattr(w.signals,"text_baseline",None)
        if baseline:
            detail=(f"常用行高 {baseline.median_height:.0f} px" if baseline.ready else
                    f"阅读基准校准中 {baseline.count} / {baseline.READY_FRAMES}")
            state="辅助决策" if w.live.c.get("ml_assist") else "后台评估"
            notes=[detail,"本地模型 · "+state,w.live.hourly_note,w.live.ml_note,w.live.pre_due_note]
            self.insight.setText("   /   ".join(x for x in notes if x))
            self.streams.setToolTip(detail+" · 近 60 秒，点击查看检测依据")
        self.insight.setVisible(bool(baseline))
        self.hero.setAccessibleName(w.next.text()+" · "+self.subtitle)
        self.hero.update()
        self.day.update()
        self.streams.setAccessibleName(w.live_chart.accessibleName())
        self.streams.update()
        self.rest_vista.setVisible(not w.rest_page.dimmed and w.height()>520)
        if w.live.prompt and self.focused and not self.wide:
            self.focused=False
            self.reflow()
        if self.desk.tick(bool(w.live.rest)):
            self.fx("finish")
            self.bench.populate()
        self.bench.sync()

    def change(self,i,notify=True):
        self.i=self.desk.data["theme"]=i
        t=self.theme=PLACES[i]
        self.colors=([t.accent,"#99601b","#895788","#386f88"],
                     [t.accent,"#a9620a","#885260","#526d70"],
                     ["#83e4d8","#ffd779","#dfb2ff","#8dcaff"],
                     [t.accent,"#a25b13","#875063","#4c715d"])[i]
        for b in (self.log,self.widget_button,self.timeline,self.w.diagnostics,self.resume,self.w.capture):
            if b:b.setProperty("nav",True)
        for b,name in ((self.desk_button,"timer"),(self.widget_button,"map"),(self.timeline,"timeline"),(self.w.diagnostics,"data"),(self.log,"stats")):
            if b:b.setIcon(symbol(self,name))
        self.bench.list.viewport().update()
        self.w.setStyleSheet(stylesheet(self.base,t)+f"Bars{{selection-background-color:{t.accent}}}")
        if hasattr(self.w,"stamina"):
            self.w.stamina.setStyleSheet("background:#edf3e9;border-radius:8px" if i==2 else "")
        self.bench.setAttribute(Qt.WA_StyledBackground)
        self.w.menu.setStyleSheet(stylesheet(self.base,t))
        self.decorate_cue()
        self.log.setText(t.log+" · 统计")
        self.log.setToolTip("统计与复盘")
        self.rest_vista.caption=t.rest
        self.stack.insertWidget(1 if i in (1,3) else 2,self.restbar)
        self.columns.setDirection(QHBoxLayout.RightToLeft if i in (1,2) else QHBoxLayout.LeftToRight)
        self.bench.sync()
        for obj in (self.hero,self.streams,self.rest_vista,self.w.mini,self.cue_vista):obj.update()
        if notify:
            self.save()
            self.fx("land")

    def decorate_cue(self):
        t=self.theme
        self.w.cue.setStyleSheet(stylesheet(self.base,t)+
            f"QWidget#notice{{background:{t.paper};border:2px solid {t.accent}}}")

    def decorate_dialog(self,dlg):
        if dlg.property("mapped"):return
        dlg.setProperty("mapped",True)
        prefs=hasattr(dlg,"presence")
        tabs=dlg.findChild(QTabWidget)
        if not tabs:return
        dlg.layout().insertWidget(0,Vista(self,68,"偏好设置" if prefs else self.theme.log))
        if prefs:
            dlg.presence.setItemText(1,"桌面摆件")
            page=QWidget()
            box=QVBoxLayout(page)
            box.addWidget(QLabel("选择地图 · 工作台、休息页、摆件和交互音色一起切换"))
            maps=QComboBox()
            maps.addItems([place.name+"  /  "+place.instrument for place in PLACES])
            maps.setCurrentIndex(self.i)
            box.addWidget(maps)
            preview=Vista(self,172,"地图预览")
            box.addWidget(preview)
            sound=QCheckBox("交互音效 · 调整时长、记录任务、休息倒数")
            sound.setChecked(self.desk.data["sound"])
            box.addWidget(sound)
            box.addWidget(QLabel("遵循总音量、静音和夜间设置。提醒旋律仍可在活动与声音中单独选择。"))
            box.addWidget(QLabel("桌面摆件可在主界面或托盘中编辑。待办与便签仅保存在本机。"))
            box.addStretch()
            tabs.addTab(page,"地图与反馈")
            maps.currentIndexChanged.connect(lambda n:preview.preview_theme(n))
            def accept():
                self.sound.setChecked(sound.isChecked())
                self.set_sound(sound.isChecked())
                self.picker.setCurrentIndex(maps.currentIndex())
            dlg.accepted.connect(accept)
        elif hasattr(dlg,"timeline_widget"):
            timeline=dlg.timeline_widget
            for label in (timeline.detail_head,timeline.detail_decision,timeline.fb_status):
                label.setStyleSheet("color:"+self.theme.ink)
            if self.i==2:
                timeline.setStyleSheet("TimelineRow{background:#e7f3ee;border-radius:8px}")
                for label in timeline.findChildren(QLabel):
                    if "padding:12px" in label.styleSheet():label.setStyleSheet("padding:12px;color:"+self.theme.soft)
        selected=tabs.currentIndex()
        for n in range(tabs.count()):
            page=tabs.widget(n)
            if isinstance(page,QScrollArea):continue
            title=tabs.tabText(n)
            tabs.removeTab(n)
            scroll=QScrollArea()
            scroll.setWidgetResizable(True)
            scroll.setWidget(page)
            tabs.insertTab(n,scroll,title)
        tabs.setCurrentIndex(selected)
        tabs.currentChanged.connect(lambda _:self.fx("tap"))
        dlg.resize(max(780,dlg.width()),min(self.w.screen().availableGeometry().height()-80,850))

    def eventFilter(self,obj,e):
        if obj==self.w and e.type()==QEvent.Resize:self.reflow()
        elif obj==self.w and e.type()==QEvent.ChildPolished:
            child=e.child()
            if isinstance(child,QDialog) and child.metaObject().className() in ("Preferences","Trends"):
                child.installEventFilter(self)
        elif e.type()==QEvent.Show:
            if obj==self.w.cue:self.decorate_cue()
            elif isinstance(obj,QDialog):self.decorate_dialog(obj)
        return False
