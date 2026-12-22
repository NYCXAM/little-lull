"""Shared Qt tray, settings, dashboard and reminders."""
from datetime import datetime, timedelta
import math
import sys
import time
from eyecare.platforms import backend, Availability, KEYS
from eyecare.core.retry import Backoff
from eyecare.core.inputs import Summary, Baselines
from eyecare.core.audio import PRESET_LABELS, audible, beat_due
from copy import deepcopy
from PySide6.QtCore import Qt,QTime,QRectF, QThread, Signal, QTimer, QLockFile
from PySide6.QtNetwork import QLocalServer, QLocalSocket
from PySide6.QtGui import QIcon, QPainter, QPixmap, QColor, QPen, QFont
from PySide6.QtWidgets import (QApplication,QWidget,QVBoxLayout,QHBoxLayout,QLabel,QPushButton,
    QInputDialog,QTimeEdit,QDialog,QStackedWidget,QProgressBar,QFormLayout,QSpinBox,QComboBox,QCheckBox,QLineEdit,QTabWidget,QMessageBox,
    QSystemTrayIcon,QMenu,QFrame,QScrollArea,QTableWidget,QTableWidgetItem,QHeaderView,QAbstractItemView)
from eyecare.core.live import Live,NAMES,LABEL,ELIGIBLE,UNSAFE_PROMPT,category,defaults,read,save,validate,upgrade,GAMES
from eyecare.core.fight import Fight,Interruption
from eyecare.core.vision import Signals,fmt,REASONS,local_text_density,logical_height
from eyecare.core.daylight import daylight,options
from eyecare.core.insights import Highlights,dominant
from eyecare.ui.dashboard import Dashboard
from eyecare.ui.views import NoWheelFilter,SignalChart,LoadChart,StaminaGauge,Mini,Landscape,Trends

STYLE="""
QWidget{color:#193d37;font-family:"Microsoft YaHei UI","PingFang SC","Noto Sans CJK SC";font-size:10pt;background:#f5f7f4}
QLabel{background:transparent}
QLabel#clock{font:600 58pt "Segoe UI";color:#135946}
QLabel#title{font-size:21pt;font-weight:600}
QLabel#scene{font-size:11pt;font-weight:600;color:#145c4c}
QLabel#big{font-size:17pt;font-weight:600}
QLabel#muted{color:#506a65;font-size:9pt}
QFrame#card{background:white;border:1px solid #d9e6df;border-radius:14px}
QPushButton,QLineEdit,QComboBox{border:1px solid #c1d6ce;background:white;
 border-radius:7px;padding:7px 10px;min-height:19px}
QSpinBox,QTimeEdit{border:1px solid #c1d6ce;background:white;
 border-radius:7px;padding:5px 26px 5px 10px;min-height:21px}
QSpinBox::up-button,QTimeEdit::up-button{subcontrol-origin:border;subcontrol-position:top right;
 width:22px;border-left:1px solid #d0e0d8;border-bottom:1px solid #e4eee9;
 border-top-right-radius:6px;background:#f4f8f6}
QSpinBox::down-button,QTimeEdit::down-button{subcontrol-origin:border;subcontrol-position:bottom right;
 width:22px;border-left:1px solid #d0e0d8;border-bottom-right-radius:6px;background:#f4f8f6}
QSpinBox::up-button:hover,QSpinBox::down-button:hover,
QTimeEdit::up-button:hover,QTimeEdit::down-button:hover{background:#d9efe6}
QSpinBox::up-arrow,QTimeEdit::up-arrow{width:0;height:0;border-left:4px solid transparent;
 border-right:4px solid transparent;border-bottom:5px solid #196956}
QSpinBox::down-arrow,QTimeEdit::down-arrow{width:0;height:0;border-left:4px solid transparent;
 border-right:4px solid transparent;border-top:5px solid #196956}
QComboBox::drop-down{subcontrol-origin:border;subcontrol-position:top right;width:22px;
 border-left:1px solid #e0ece6;border-top-right-radius:6px;border-bottom-right-radius:6px;background:#f4f8f6}
QComboBox::down-arrow{width:0;height:0;border-left:4px solid transparent;
 border-right:4px solid transparent;border-top:5px solid #196956}
QPushButton:hover{background:#e2f1ec} QPushButton:disabled{color:#9aafa7;background:#f0f3f1}
QPushButton#primary{background:#196956;color:white;border:1px solid #196956}
QPushButton#primary:hover{background:#115343}
QMenu{background:white;padding:5px} QMenu::item{padding:8px 24px} QMenu::item:selected{background:#d9efe6}
QTabWidget::pane{border:none}QTabBar::tab{padding:9px 15px}QTabBar::tab:selected{color:#12674f;background:white}
QProgressBar{border:none;background:#e0ece6;border-radius:4px;max-height:8px;min-height:8px}
QProgressBar::chunk{background:#398570;border-radius:4px}
QTableWidget{background:white;gridline-color:#dfebe6}
"""
def label(text="",name=""):
    obj=QLabel(text)
    obj.setObjectName(name)
    obj.setWordWrap(True)
    obj.setTextFormat(Qt.PlainText)
    return obj


def button(text,fn,primary=False):
    b=QPushButton(text)
    if primary:b.setObjectName("primary")
    b.clicked.connect(lambda:fn())
    return b


def row(parent,*widgets):
    box=QHBoxLayout()
    for w in widgets:box.addWidget(w)
    parent.addLayout(box)
    return box


def icon():
    pix=QPixmap(64,64)
    pix.fill(Qt.transparent)
    p=QPainter(pix)
    p.setRenderHint(QPainter.Antialiasing)
    p.setPen(Qt.NoPen)
    p.setBrush(QColor("#196956"))
    p.drawEllipse(1,1,62,62)
    p.setPen(QPen(QColor("#e5fff3"),4))
    p.drawEllipse(11,19,42,26)
    p.setBrush(QColor("#d4f096"))
    p.drawEllipse(26,26,12,12)
    p.end()
    return QIcon(pix)


def secs(v):
    return f"{v//3600} 小时 {(v%3600)//60} 分" if v>=3600 else f"{v//60} 分 {v%60} 秒"


def allowed_now():
    return backend().notification_state()==Availability.AVAILABLE


def game_allowed_now():
    return allowed_now() or backend().notification_state()==Availability.BUSY


def desktop_shell_ok():
    return allowed_now() or backend().notification_state()==Availability.BUSY


class Probe(QThread):
    sampleReady=Signal(object)
    failed=Signal()
    def run(self):
        try:
            with backend().input_session() as sample:
                last_wall=last_mono=None
                while not self.isInterruptionRequested():
                    before,after,s,changes,slot=sample()
                    now_exact=datetime.now()
                    wall=now_exact.replace(microsecond=0)
                    mono=time.monotonic()
                    if last_wall is not None and last_mono is not None:
                        dm=mono-last_mono
                        expected=last_wall+timedelta(seconds=1)
                        if .5<=dm<=1.45 and abs((now_exact-expected).total_seconds())<=.85:
                            wall=expected
                    last_wall,last_mono=wall,mono
                    self.sampleReady.emit((wall,before,after,s,changes,slot))
        except Exception:
            self.failed.emit()


class Preferences(QDialog):
    def __init__(self,parent,c):
        super().__init__(parent)
        self.setWindowTitle("提醒设置")
        self.resize(660,630)
        self.cfg=deepcopy(c)
        self.clear_order=False
        self.no_wheel=NoWheelFilter(self)
        layout=QVBoxLayout(self)
        tabs=QTabWidget()
        layout.addWidget(tabs)
        def tab(name):
            page=QWidget()
            form=QFormLayout(page)
            form.setSpacing(10)
            tabs.addTab(page,name)
            return form
        f=tab("提醒")
        self.fields={}
        for key,title in (("enabled","开启真实提醒"),("sound","提醒时播放提示音"),
                          ("pre_due","预备窗口抢点 · 负荷接近阈值时趁切窗、停手或视频暂停提前提醒"),
                          ("hourly_adapt","允许按个人分时画像微调灵敏度（默认关闭，需积累 ≥5 天数据）"),
                          ("ml_assist","启用本地行为小模型辅助决策（默认仅后台影子评估）")):
            self.fields[key]=QCheckBox(title)
            self.fields[key].setChecked(c[key])
            f.addRow(self.fields[key])
        self.presence=QComboBox()
        self.presence.addItems(["仅托盘","迷你浮窗","昼夜景观伴侣"])
        self.presence.setCurrentIndex(["tray","mini","companion"].index(c["presence"]))
        f.addRow("桌面形态",self.presence)
        breaks=tab("长时与游戏")
        for k,title in (("post_game","游戏结束后提醒休息"),("auto_end_rest","到达建议时长后，恢复连续操作自动结束休息"),
                        ("long_breaks","连续使用满 1 小时后，优先建议 90 秒"),
                        ("game_cue","游戏内安全空档提示 · 停手 10 秒后显示穿透角标")):
            self.fields[k]=QCheckBox(title)
            self.fields[k].setChecked(c[k])
            breaks.addRow(self.fields[k])
        breaks.addRow(label("长时使用后休息满 60 秒但不足 90 秒，下轮基准最多 15 分钟。到达建议时长后提醒一次，点击结束才停止计时。","muted"))
        breaks.addRow(label("角标跟随提醒音量、夜间静音和无声模式。需确认无边框、系统允许通知和输入空档。独占或无法确认时推迟。名单游戏默认不采样，可在「屏幕与计时」单独授权。","muted"))
        trial=tab("屏幕与计时")
        for key,title in (("visual_trial","按屏幕特征调整提醒和建议时长"),
                          ("capture_games","允许检测名单游戏画面（含同屏游戏窗口，仍遵守应用排除）"),
                          ("capture_start","启动时自动检测前台屏幕（需先在主页授权）")):
            box=self.fields[key]=QCheckBox(title)
            box.setChecked(c[key])
            trial.addRow(box)
        self.fields["capture_start"].setEnabled(c["capture_authorized"])
        visual=QSpinBox()
        visual.setRange(0,150)
        visual.setSuffix(" %")
        visual.setValue(c["visual_percent"])
        trial.addRow("视觉灵敏度",visual)
        trial.addRow(label("仅在本机分析亮区、细节、动态与颜色。关闭检测后仍按时间与输入估算。静止无操作只暂停，不算完成休息。","muted"))
        breaks.addRow(label("普通休息满 60 秒恢复基准，此后每多休息 30 秒，下轮多 1 分钟，最多多 5 分钟。长时使用从 90 秒起算。"))
        self.mode=QComboBox()
        self.mode.addItems(["有效休息后轮换","仅固定计时","仅自适应"])
        self.mode.setCurrentIndex(["rotate","fixed","adaptive"].index(c["strategy"]))
        f.addRow("策略",self.mode)
        self.cap=QComboBox()
        self.cap.addItems(["仅记录","无声穿透角标","桌面卡片","渐进增强"])
        self.cap.setCurrentIndex(["off","subtle","card","escalate"].index(c["ceiling"]))
        f.addRow("提示上限",self.cap)
        self.numbers={"visual_percent":(visual,1)}
        for k,title,unit in (("post_game_s","游戏时长门槛（分钟）",60),("post_game_settle_s","返回桌面等待（秒）",1)):
            box=QSpinBox()
            box.setRange(1,180 if unit==60 else 60)
            box.setValue(c[k]//unit)
            breaks.addRow(title,box)
            self.numbers[k]=(box,unit)
        for k,title,unit in [("fixed_s","固定间隔",60),("adaptive_s","自适应基准",60),
                            ("minimum_s","最短提醒间隔",60),("snooze_s","稍后提醒",60),
                            ("cooldown_s","忽略后冷却",60),("max_break_s","最长休息建议",1),
                            ("night_start","夜间开始",0),("night_end","夜间结束",0)]:
            box=QSpinBox()
            box.setRange(1,1440) if unit else box.setRange(0,23)
            box.setSuffix({0:" 时",60:" 分钟",1:" 秒"}[unit])
            box.setValue(c[k]//(unit or 1))
            f.addRow(title,box)
            self.numbers[k]=(box,unit or 1)
        for k,title in (("min_break_s","最短休息建议"),("idle_pause_s","静止暂停（0 关闭）"),
                        ("away_reset_s","离机重置（0 关闭）"),("return_prompt_s","未锁屏离开回归询问（0 关闭）")):
            box=QSpinBox()
            box.setRange(1 if k=="min_break_s" else 0,86400)
            box.setSuffix(" 秒")
            box.setValue(c[k])
            trial.addRow(title,box)
            self.numbers[k]=(box,1)
        for k,title in (("sticky_s","沉浸保护"),("max_defer_s","操作或视频最长等待")):
            box=QSpinBox()
            box.setRange(1,86400)
            box.setSuffix(" 秒")
            box.setValue(c[k])
            breaks.addRow(title,box)
            self.numbers[k]=(box,1)
        apps=tab("应用")
        apps.addRow(label("默认允许普通应用提醒。勾选后，该应用的所有窗口都静默并禁止采样。仅禁采样仍允许提醒。关闭的应用保留已选项。"))
        self.app_table=QTableWidget(0,4)
        self.app_table.setHorizontalHeaderLabels(["应用","静默并禁采样","仅禁采样","分类"])
        self.app_table.horizontalHeader().setSectionResizeMode(0,QHeaderView.Stretch)
        self.app_table.horizontalHeader().setSectionResizeMode(1,QHeaderView.ResizeToContents)
        self.app_table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self.app_table.verticalHeader().hide()
        self.app_table.setMinimumHeight(260)
        self.app_table.setColumnWidth(3,130)
        self.app_table.verticalHeader().setDefaultSectionSize(41)
        apps.addRow(self.app_table)
        apps.addRow(button("刷新已打开的应用",self.reload_apps))
        apps.addRow(label("锁屏和系统禁止通知时不弹窗。游戏沿用单独规则，停手提示可在「长时与游戏」关闭。","muted"))
        self.reload_apps()
        sun=tab("日照")
        sun.addRow(label("仅影响需要日光的活动。按系统当地时间计算，无需联网或定位。","muted"))
        self.sun={}
        for k,title in (("sunrise","手动开始"),("sunset","手动截止")):
            box=QTimeEdit(QTime(c[k]//60,c[k]%60))
            box.setDisplayFormat("HH:mm")
            self.sun[k]=box
            sun.addRow(title,box)
        self.fields["solar"]=QCheckBox("按粗略坐标自动计算，失败时用手动时段")
        self.fields["solar"].setChecked(c["solar"])
        sun.addRow(self.fields["solar"])
        self.lat=QLineEdit(str(c["lat"]))
        self.lon=QLineEdit(str(c["lon"]))
        sun.addRow("纬度（北正南负）",self.lat)
        sun.addRow("经度（东正西负）",self.lon)
        early=QSpinBox()
        early.setRange(0,180)
        early.setValue(c["early"])
        self.numbers["early"]=(early,1)
        sun.addRow("提前截止（分钟）",early)
        acts=tab("活动与声音")
        for key,title in (("audio_guide","开始旋律与眨眼双拍"),("quiet_night","夜间静音"),("dim_rest","闭眼 3 秒后弱化画面")):
            box=self.fields[key]=QCheckBox(title)
            box.setChecked(c[key])
            acts.addRow(box)
        self.tone=QComboBox()
        for code,title in PRESET_LABELS:self.tone.addItem(title,code)
        self.tone.setCurrentIndex(max(0,self.tone.findData(c.get("sound_preset","bell"))))
        acts.addRow("提示音色",self.tone)
        volume=QSpinBox()
        volume.setRange(0,100)
        volume.setValue(c["volume"])
        volume.setSuffix(" %")
        self.numbers["volume"]=(volume,1)
        sounds=QHBoxLayout()
        sounds.addWidget(volume)
        for kind,name in (("start","开始"),("beat","双拍"),("finish","结束")):
            def preview(checked=False,k=kind):
                parent.player.play(k,volume.value(),self.tone.currentData())
            sounds.addWidget(button("试听"+name,preview))
        acts.addRow("音量",sounds)
        self.fields["motion"]=QCheckBox("开始时显示简短动效")
        self.fields["motion"].setChecked(c["motion"])
        acts.addRow(self.fields["motion"])
        acts.addRow(label("先筛选时段和时长，再按负荷与历史排序。取消两个时段即可禁用。","muted"))
        self.checks=[]
        for a in c["activities"]:
            day,night=QCheckBox("白天"),QCheckBox("夜间")
            day.setChecked(a.get("day",True))
            night.setChecked(a["night"])
            if a.get("daylight"):night.setEnabled(False)
            line=QHBoxLayout()
            line.addWidget(day);line.addWidget(night)
            pref=QComboBox()
            pref.addItems(["少推荐","正常","最爱"])
            pref.setCurrentIndex(a.get("preference",0)+1)
            line.addWidget(pref)
            acts.addRow(f'{a["name"]} · {a["seconds"]} 秒',line)
            self.checks.append((day,night,pref))
        acts.addRow(button("恢复默认排序（保存后生效）",self.reset_order))
        system=tab("系统与热键")
        for k,title in (("startup","登录后静默启动到系统托盘"),("game_keys_off","游戏或全屏时禁用全部热键")):
            box=self.fields[k]=QCheckBox(title)
            box.setChecked(c[k])
            system.addRow(box)
        minutes=QSpinBox()
        minutes.setRange(1,1440)
        minutes.setValue(c["focus_minutes"])
        self.numbers["focus_minutes"]=(minutes,1)
        system.addRow("专注热键时长（分钟）",minutes)
        self.keys={}
        for k,name in KEYS.items():
            self.keys[k]=QLineEdit(c["hotkeys"].get(k,""))
            system.addRow(name,self.keys[k])
        system.addRow(label("例如 Ctrl+Alt+Shift+R。留空禁用。游戏或全屏中始终禁止热键打开休息页。","muted"))
        system.addRow(label(getattr(parent,"key_error","")))
        row(layout,button("取消",self.reject),button("保存设置",self.apply,True))
        for combo in self.findChildren(QComboBox):
            combo.setFocusPolicy(Qt.StrongFocus)
            combo.installEventFilter(self.no_wheel)

    def reset_order(self):
        self.clear_order=True
        for _,_,pref in self.checks:pref.setCurrentIndex(1)

    def selections(self):
        selected={key:[self.app_table.item(i,0).data(Qt.UserRole) for i in range(self.app_table.rowCount())
                     if self.app_table.item(i,col).checkState()==Qt.Checked]
                for col,key in enumerate(("exclude","capture_exclude"),1)}

        selected["apps"]={k:[] for k in self.cfg["apps"]}
        for i in range(self.app_table.rowCount()):
            group=self.app_table.cellWidget(i,3).currentData()
            if group:selected["apps"].setdefault(group,[]).append(self.app_table.item(i,0).data(Qt.UserRole))
        return selected

    def reload_apps(self):
        selected=self.selections() if self.app_table.rowCount() else self.cfg
        opened=set(backend().open_apps())
        saved=set(selected["exclude"]+selected["capture_exclude"])
        groups={name:k for k,names in selected["apps"].items() for name in names}
        items=sorted(opened)+sorted((saved|set(groups))-opened)
        self.app_table.setRowCount(len(items))
        for i,name in enumerate(items):
            obj=QTableWidgetItem(name+("" if name in opened else "（未打开）"))
            obj.setData(Qt.UserRole,name)
            self.app_table.setItem(i,0,obj)
            combo=QComboBox()
            for key,title in [(None,"普通"),("code","编辑器"),("pdf","PDF 阅读器"),("fps","FPS 游戏"),
                              ("fight","格斗游戏"),("desktop","桌面")]:
                combo.addItem(title,key)
            combo.setCurrentIndex(max(0,combo.findData(groups.get(name))))
            combo.setFocusPolicy(Qt.StrongFocus)
            combo.installEventFilter(self.no_wheel)
            self.app_table.setCellWidget(i,3,combo)
            for col,key in enumerate(("exclude","capture_exclude"),1):
                check=QTableWidgetItem()
                check.setCheckState(Qt.Checked if name in selected[key] else Qt.Unchecked)
                self.app_table.setItem(i,col,check)

    def apply(self):
        c=deepcopy(self.cfg)
        for k,b in self.fields.items():c[k]=b.isChecked()
        c["presence"]=["tray","mini","companion"][self.presence.currentIndex()]
        c["sound_preset"]=self.tone.currentData() or "bell"
        c["strategy"]=["rotate","fixed","adaptive"][self.mode.currentIndex()]
        c["ceiling"]=["off","subtle","card","escalate"][self.cap.currentIndex()]
        for k,(b,unit) in self.numbers.items():c[k]=b.value()*unit
        for k,b in self.sun.items():c[k]=b.time().hour()*60+b.time().minute()
        c.update(lat=self.lat.text().strip(),lon=self.lon.text().strip())
        try:
            if c["sunrise"]>=c["sunset"]-c["early"]:raise ValueError
            if c["solar"] and not (abs(float(c["lat"]))<90 and abs(float(c["lon"]))<=180):raise ValueError
        except ValueError:
            QMessageBox.warning(self,"无法保存","请检查日照时段和自动模式的经纬度。")
            return
        c.update(self.selections(),all_apps=True)
        for a,(day,night,pref) in zip(c["activities"],self.checks):
            a.update(day=day.isChecked(),night=night.isChecked(),preference=pref.currentIndex()-1)
        try:
            c["hotkeys"]={k:w.text().strip() for k,w in self.keys.items()}
            combos=[backend().parse_key(v) for v in c["hotkeys"].values() if v]
            if len(set(combos))!=len(combos):raise ValueError("快捷键重复，请更换组合。")
            validate(c)
            for period in ("day","night"):
                if not any(not a.get("daylight") and a[period] and a["seconds"]<=c["max_break_s"] for a in c["activities"]):
                    raise ValueError("请为白天和夜间各保留一项符合最长时长的活动。")
        except ValueError as e:
            QMessageBox.warning(self,"请检查设置",str(e))
            return
        if not self.parent().testing and c["startup"]!=self.cfg["startup"]:
            try:backend().set_startup(c["startup"])
            except OSError as exc:
                QMessageBox.warning(self,"无法更改自启",str(exc))
                return
        self.cfg=c
        self.accept()


class Cue(QWidget):
    """A normal desktop notification. Game experiments use a separate pass-through surface."""
    startRequested=Signal()
    presented=Signal()
    dismissed=Signal()
    laterRequested=Signal()
    swapRequested=Signal()
    returnConfirmed=Signal(bool)

    def __init__(self):
        flags=Qt.Tool|Qt.FramelessWindowHint|Qt.WindowStaysOnTopHint|Qt.WindowDoesNotAcceptFocus
        super().__init__(None,flags)
        self.setAttribute(Qt.WA_ShowWithoutActivating)
        self.setFixedWidth(382)
        self.setObjectName("notice")
        self.setStyleSheet("QWidget#notice{background:#f8fbf8;border:1px solid #b4d7c7}")
        box=QVBoxLayout(self)
        box.setContentsMargins(20,17,20,18)
        box.setSpacing(10)
        self.heading=label("","big")
        self.details=label()
        self.hint=label("点击其他区域关闭","muted")
        for child in (self.heading,self.details,self.hint):
            child.setAttribute(Qt.WA_TransparentForMouseEvents)
        box.addWidget(self.heading)
        box.addWidget(self.details)
        self.begin=button("开始休息",self.on_begin,True)
        self.begin.setFocusPolicy(Qt.NoFocus)
        self.later=button("稍后",self.on_later)
        self.skip=button("忽略",self.dismiss)
        self.skip.setFocusPolicy(Qt.NoFocus)
        self.swap=button("换一个",self.swapRequested.emit)
        for b in (self.later,self.swap):b.setFocusPolicy(Qt.NoFocus)
        box.addWidget(self.hint)
        row(box,self.begin,self.later,self.swap,self.skip)
        self.timeout=QTimer(self)
        self.timeout.setSingleShot(True)
        self.timeout.timeout.connect(self.dismiss)
        self.reminder=False
        self.return_check=False
        self._remaining_ms=0

    def on_begin(self):
        if self.return_check:
            self.return_check=False
            self.hide()
            self.returnConfirmed.emit(True)
        else:
            self.startRequested.emit()

    def on_later(self):
        if self.return_check:
            self.return_check=False
            self.hide()
            self.returnConfirmed.emit(False)
        else:
            self.laterRequested.emit()

    def enterEvent(self,event):
        if self.timeout.isActive():
            self._remaining_ms=max(4000,self.timeout.remainingTime())
            self.timeout.stop()
        super().enterEvent(event)

    def leaveEvent(self,event):
        if self.isVisible() and not self.timeout.isActive() and self._remaining_ms>0:
            self.timeout.start(self._remaining_ms)
        super().leaveEvent(event)

    def nativeEvent(self,event_type,message):
        result=backend().cue_event(event_type,message)
        if result is not None:return result
        return super().nativeEvent(event_type,message)

    def hideEvent(self,event):
        self.timeout.stop()
        self._remaining_ms=0
        super().hideEvent(event)

    def mouseReleaseEvent(self,event):
        self.dismiss()
        event.accept()

    def dismiss(self):
        if not self.isVisible():return
        was_return=self.return_check
        self.return_check=False
        self.hide()
        if was_return:
            self.returnConfirmed.emit(False)
        elif self.reminder:
            self.dismissed.emit()

    def present(self,title,details,*,reminder=True,stage=0,debrief=False,info_only=False,return_check=False):
        self.return_check=return_check
        if return_check:
            self.begin.setVisible(True)
            self.later.setVisible(True)
            self.skip.setVisible(False)
            self.swap.setVisible(False)
            self.setStyleSheet("QWidget#notice{background:#f8fbf8;border:1px solid #9dc8b7}")
            self.reminder=False
            self.heading.setText(title)
            self.details.setText(details)
            self.begin.setText("是的，刚休息过")
            self.later.setText("没有，在看手机")
            self.hint.setText("8 秒后自动关闭，默认不计为休息")
            duration_ms=8000
        else:
            self.begin.setVisible(not info_only)
            self.later.setVisible(reminder and not info_only)
            self.skip.setVisible(reminder and debrief and not info_only)
            self.swap.setVisible(reminder and not debrief and not info_only)
            self.setStyleSheet("QWidget#notice{background:#f8fbf8;border:%dpx solid %s}" %
                               (1+stage,("#b4d7c7","#469b80","#18644e")[stage]))
            self.reminder=reminder and not info_only
            self.heading.setText(title)
            self.details.setText(details)
            self.begin.setText("开始休息" if reminder else "结束休息")
            self.later.setText("稍后")
            self.hint.setText("点击关闭" if info_only else "点击其他区域关闭" if reminder else "不操作即可继续休息")
            duration_ms=4500 if info_only else 10000+stage*5000
        self._remaining_ms=duration_ms
        self.layout().activate()
        self.adjustSize()
        screen=QApplication.primaryScreen().availableGeometry()
        self.move(screen.right()-self.width()-20,screen.bottom()-self.height()-20)
        self.show()
        self.timeout.start(duration_ms)
        self.presented.emit()


class BlinkGuide(QWidget):
    def __init__(self):
        super().__init__()
        self.setFixedHeight(72)
        self.phase=0.

    def paintEvent(self,event):
        p=QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        p.setOpacity(min(1.,max(0.,4-self.phase)))
        p.setPen(QPen(QColor("#196956"),3))
        aperture=16*(1+math.cos(self.phase*math.pi))*.5
        for center in (self.width()/2-44,self.width()/2+44):
            p.drawEllipse(QRectF(center-30,36-aperture,60,2*aperture+.8))
            if aperture>5:p.drawEllipse(QRectF(center-5,31,10,10))
        p.end()


class RestPage(QWidget):
    def __init__(self,finish,interrupt):
        super().__init__()
        layout=QVBoxLayout(self)
        layout.setContentsMargins(38,32,38,28)
        layout.setSpacing(12)
        self.activity=label("","big")
        self.clock=label("","clock")
        self.note=label("","muted")
        self.bar=QProgressBar()
        self.bar.setTextVisible(False)
        layout.addStretch()
        for item in (self.activity,self.clock,self.note):
            item.setAlignment(Qt.AlignCenter)
            layout.addWidget(item)
        self.guide=BlinkGuide()
        self.motion=True
        self.dim=True
        self.dimmed=False
        layout.addWidget(self.guide)
        layout.addWidget(self.bar)
        layout.addStretch()
        self.done=button("结束休息",finish,True)
        self.abort=button("中断休息",interrupt)
        row(layout,self.abort,self.done)

    def update_clock(self,activity,elapsed,rang):
        dimmed=self.dim and elapsed>=3 and ("闭眼" in activity["name"] or activity.get("blink",False))
        if dimmed!=self.dimmed:
            self.dimmed=dimmed
            self.setStyleSheet("RestPage, QLabel {background:#172827;color:#abc0b9;} QPushButton {background:#253c36;color:#c3d4cd;}" if dimmed else "")
            self.bar.setVisible(not dimmed)
        target=activity["seconds"]
        left=max(0,target-elapsed)
        self.activity.setText(activity["name"]+(" · 已休息" if rang else " · 建议时长倒计时"))
        value=elapsed if rang else left
        self.clock.setText(f"{value//60:02d}:{value%60:02d}")
        self.guide.setVisible(bool(not dimmed and self.motion and activity.get("blink") and left and elapsed<4))
        if not self.guide.isHidden():
            self.guide.phase=elapsed
            self.guide.update()
        if rang:
            hint=(f"建议 {target} 秒，还可再休息 {left} 秒。" if left else "已达到建议时长，可以继续休息。")
            hint+=" 回来后点击「结束休息」。"
        elif elapsed<5:
            hint=activity.get("guide","轻轻闭眼，放松片刻。")
        else:
            hint=f"第 {target} 秒提醒一次。休息由你结束。"
        self.note.setText(hint)
        self.bar.setRange(0,target)
        self.bar.setValue(min(elapsed,target))


class Window(QWidget):
    def __init__(self,testing=False):
        super().__init__()
        self.setWindowTitle("歇一会 · Adaptive Eye Care")
        self.resize(770,min(745,QApplication.primaryScreen().availableGeometry().height()-70))
        self.setMinimumWidth(640)
        self.testing=testing
        self.pref_path=backend().DATA/"preferences.json"
        self.state_path=backend().DATA/"totals.json"
        self.player=backend().Player()
        self.beats=QTimer(self)
        self.beats.setInterval(100)
        self.beats.timeout.connect(self.beat)
        self.last_beat=0
        now=datetime.now().replace(microsecond=0)
        c=upgrade(read(self.pref_path)) if not testing and self.pref_path.exists() else defaults()
        history=read(self.state_path) if not testing and self.state_path.exists() else {}
        self.live=Live(c,now,history)
        self.monitor=None
        self.capture_requested=False
        self.retry_after=0.
        self.off_reason="off"
        self.signals=Signals(now.date(),history.get("signals") if history.get("day")==str(now.date()) else None,
                             text_baseline=history.get("text_baseline"))
        self.highlights=Highlights()
        self.interruption=Interruption()
        self.observations=Dashboard()
        self.fight=Fight(now.date(),history.get("game",history.get("sf6")) if history.get("day")==str(now.date()) else None)
        self.corner=None
        self.offered=None
        self.displayed=None
        self.levels=Baselines()
        self.window_id=None
        self.exe=""
        self.last_app=""
        self.prev_ctx="unknown"
        self.prev_busy=False
        self.switch_kind=None
        self.switch_settle=0
        self.return_active=0
        self.display_off=False
        self.cue_misses=0
        self.no_wheel=NoWheelFilter(self)
        self.pad="检测中"
        self.cue=Cue()
        self.mini=Mini(self.start_mini)
        self.suspended=False
        self.paused=False
        self.deadline=None
        self.started=None
        self.end_pending=False
        self.alarm=QTimer(self)
        self.alarm.setSingleShot(True)
        self.alarm.setTimerType(Qt.PreciseTimer)
        self.alarm.timeout.connect(self.finish_timer)
        self.cue.startRequested.connect(self.start_from_cue)
        self.cue.laterRequested.connect(lambda:self.cue_action("snooze"))
        self.cue.swapRequested.connect(lambda:self.cue_action("replace"))
        self.cue.dismissed.connect(self.dismiss_prompt)
        self.cue.returnConfirmed.connect(self.resolve_return)
        self.exiting=False
        self.last_save=0
        self.last_sample=time.monotonic()
        self.tip_target=""
        self.problem=""
        self.worker=None
        self.game_process=backend().GameProcess()
        self.events=None
        self.key_error=""
        self.inputs_health=Backoff()
        self.capture_health=Backoff()
        self.probe_down=False
        self.health_timer=QTimer(self)
        self.health_timer.setTimerType(Qt.PreciseTimer)
        self.health_timer.setInterval(1000)
        self.health_timer.timeout.connect(self.health)
        shell=QVBoxLayout(self)
        shell.setContentsMargins(0,0,0,0)
        self.pages=QStackedWidget()
        shell.addWidget(self.pages)
        self.dashboard=QScrollArea()
        self.dashboard.setWidgetResizable(True)
        self.dashboard.setFrameShape(QFrame.NoFrame)
        content=QWidget()
        self.dashboard.setWidget(content)
        self.pages.addWidget(self.dashboard)
        self.rest_page=RestPage(lambda:self.act("complete"),lambda:self.act("interrupt"))
        self.pages.addWidget(self.rest_page)
        outer=QVBoxLayout(content)
        outer.setContentsMargins(24,22,24,20)
        outer.setSpacing(9)
        head=QHBoxLayout()
        head.addWidget(label("歇一会","title"))
        head.addStretch()
        self.pause_button=button("暂停提醒",self.toggle)
        focus=QPushButton("临时专注")
        self.focus_menu=QMenu("临时专注",self)
        for n in (30,60,90):
            self.focus_menu.addAction(f"{n} 分钟",lambda checked=False,n=n:self.set_focus(n))
        self.focus_menu.addAction("自定义分钟",lambda:self.set_focus(None))
        self.focus_menu.addAction("提前结束专注",lambda:self.set_focus(0))
        focus.setMenu(self.focus_menu)
        head.addWidget(focus)
        head.addWidget(self.pause_button)
        head.addWidget(button("设置",self.settings))
        outer.addLayout(head)
        self.info=label("","muted")
        self.landscape=Landscape()
        outer.addWidget(self.landscape)
        card=QFrame()
        card.setObjectName("card")
        panel=QVBoxLayout(card)
        panel.setContentsMargins(18,17,18,17)
        self.next=label("","big")
        self.why=label()
        self.times=label("","muted")
        self.stamina=StaminaGauge()
        panel.setSpacing(12)
        self.share_chart=LoadChart()
        self.readout=label("","muted")
        self.current_scene=label("","big")
        self.evidence=label()
        self.source=label("","muted")
        self.live_chart=SignalChart()
        self.live_card=QFrame()
        self.live_card.setObjectName("card")
        live_box=QVBoxLayout(self.live_card)
        live_box.setContentsMargins(18,13,18,13)
        live_box.setSpacing(6)
        self.freshness=label("","muted")
        self.freshness.setWordWrap(False)
        self.freshness.setAlignment(Qt.AlignRight|Qt.AlignVCenter)
        top=QHBoxLayout()
        top.addWidget(self.current_scene,1)
        top.addWidget(self.freshness)
        live_box.addLayout(top)
        for item in (self.evidence,self.live_chart,self.readout,self.source):live_box.addWidget(item)
        outer.addWidget(self.live_card)
        self.glare=label()
        self.glare.setStyleSheet("background:#fff2dc;color:#79521f;padding:6px;border-radius:6px")
        for w in (self.next,self.stamina,self.why,self.share_chart,self.glare,self.times):panel.addWidget(w)
        outer.addWidget(card)
        self.scope=QComboBox()
        self.scope.addItems(["本轮","今日"])
        self.scope.currentIndexChanged.connect(self.show_signals)
        self.capture=button("开启前台屏幕检测",self.toggle_monitor)
        self.dark=button("已经天黑",self.mark_dark)
        self.diagnostics=button("详细数据与设置  ▾",self.expand)
        self.diagnostics.setCheckable(True)
        self.scene_label=label("","scene")
        self.details=label()
        self.inputs=label()
        self.exposure=label()
        self.coverage=label("","muted")
        self.thresholds=label("亮区 ≥60%（像素亮度 ≥80%） · 密集文字按内部行密与个人常态字号校准 · 逻辑行高 ≤12 px 或相对常态明显偏小","muted")
        self.compare=label("","muted")
        signals_card=QFrame()
        signals_card.setObjectName("card")
        signals_box=QVBoxLayout(signals_card)
        signals_box.setContentsMargins(16,12,16,12)
        signals_box.setSpacing(7)
        for w in (self.scene_label,self.coverage,self.details,self.exposure,self.thresholds,self.inputs):
            signals_box.addWidget(w)
        self.diagnostic_card=signals_card
        signals_card.hide()
        signals_box.insertWidget(0,self.info)
        signals_box.insertWidget(1,self.scope)
        signals_box.addWidget(self.compare)
        self.activity=label()
        self.activity.setObjectName("scene")
        self.pick=QComboBox()
        self.pick.setToolTip("手动选择活动")
        self.pick.activated.connect(self.select_activity)
        outer.addWidget(self.activity)
        signals_box.addWidget(self.pick)
        self.start=button("开始休息",lambda:self.act("start"),True)
        self.swap=button("换一个",lambda:self.act("replace"))
        self.rested_btn=QPushButton("我刚休息过")
        self.rested_menu=QMenu("我刚休息过",self)
        for label_text,sec in (("约 1 分钟（60 秒）",60),("约 2 分钟（120 秒）",120),
                               ("约 3 分钟（180 秒）",180),("5 分钟以上（完全恢复）",300),
                               ("短暂离开 30 秒（缓解负荷）",30)):
            self.rested_menu.addAction(label_text,lambda checked=False,s=sec:self.mark_just_rested(s))
        self.rested_btn.setMenu(self.rested_menu)
        self.later=button("稍后",lambda:self.act("snooze"))
        self.ignore=button("忽略",lambda:self.act("ignore"))
        row(outer,self.start,self.swap,self.rested_btn,self.later,self.ignore)
        self.review=QFrame()
        self.review.setObjectName("card")
        form=QVBoxLayout(self.review)
        form.addWidget(label("上次提醒反馈 · 自愿填写","muted"))
        self.timing=QComboBox()
        self.timing.addItems(["合适","太早","太晚"])
        self.score=QComboBox()
        self.score.addItems(["1 · 不打扰","2","3","4","5 · 很打扰"])
        row(form,self.timing,self.score,button("记录反馈",self.rate))
        outer.addWidget(self.review)
        self.feeling=QFrame()
        feelings=QVBoxLayout(self.feeling)
        row(feelings,label("休息后感觉如何？"),button("舒服了",lambda:self.feel(False)),
            button("还有点干累",lambda:self.feel(True)),button("跳过",lambda:self.feel(None)))
        outer.addWidget(self.feeling)
        self.learning=label("","muted")
        signals_box.addWidget(self.learning)
        signals_box.addWidget(button("重置学习数据",self.reset_learning))
        row(signals_box,button("纠正场景",self.correct),button("记录漏提醒",self.missed),button("查看对比",self.report))
        row(outer,self.capture,self.dark,button("本轮时间线",lambda:self.trends(1)),button("统计与复盘",lambda:self.trends(0)))
        outer.addWidget(self.diagnostics)
        outer.addWidget(signals_card)
        outer.addStretch()
        self.footer=label("","muted")
        self.retry_button=button("立即重试",self.rebuild)
        self.health_note=label("","muted")
        row(outer,self.health_note,self.retry_button)
        outer.addWidget(self.footer)
        self.tray=QSystemTrayIcon(QApplication.windowIcon(),self)
        self.menu=QMenu()
        self.actions={}
        for k,text,fn in [
            ("open","查看状态",self.open_status),("start","开始休息",lambda:self.act("start")),
            ("complete","结束休息",lambda:self.act("complete")),("interrupt","中断休息",lambda:self.act("interrupt")),
            ("snooze","稍后提醒",lambda:self.act("snooze")),("ignore","忽略",lambda:self.act("ignore")),
            ("replace","更换活动",lambda:self.act("replace")),("pause","暂停提醒",self.toggle),
            ("capture","开启前台屏幕检测",self.toggle_monitor),("trends","统计与趋势",self.trends),
            ("settings","设置",self.settings),("exit","退出",self.shutdown)]:
            self.actions[k]=self.menu.addAction(text,fn)
        self.menu.insertMenu(self.actions["pause"],self.focus_menu)
        self.menu.insertMenu(self.actions["replace"],self.rested_menu)
        self.menu.aboutToShow.connect(self.refresh)
        self.tray.setContextMenu(self.menu)
        self.tray.activated.connect(self.activate)
        self.guard=QTimer(self)
        self.guard.timeout.connect(self.check_cue)
        self.guard.setInterval(150)
        self.cue.presented.connect(self.guard.start)
        for combo in self.findChildren(QComboBox):
            combo.setFocusPolicy(Qt.StrongFocus)
            combo.installEventFilter(self.no_wheel)
        from .atlas import Atlas
        self.atlas=Atlas(self,STYLE)
        self.refresh()
        if not testing:
            self.tray.show()
            self.events=backend().Events()
            self.events.pressed.connect(self.hotkey,Qt.QueuedConnection)
            self.events.rebuild.connect(self.rebuild,Qt.QueuedConnection)
            if hasattr(self.events,"displayChanged"):
                self.events.displayChanged.connect(self.on_display_changed,Qt.QueuedConnection)
            self.key_error=self.events.keys.apply(c["hotkeys"])
            self.start_probe()
            self.health_timer.start()
            if c["capture_authorized"] and c["capture_start"]:self.start_monitor()

    def start_mini(self):
        if self.suspended or not self.mini.isVisible() or not desktop_shell_ok():return
        self.displayed=self.live.choice()
        self.act("start")

    def expand(self):
        expanded=self.diagnostics.isChecked()
        self.diagnostic_card.setVisible(expanded)
        if expanded:self.resize(self.width(),min(920,self.screen().availableGeometry().height()-70))
        self.diagnostics.setText("详细数据与设置  "+("▴" if expanded else "▾"))
        if expanded:self.show_signals()

    def trends(self,initial_tab=0):
        def annotate(entry_id,label_val):
            ok=self.live.annotate_timeline(entry_id,label_val)
            if ok:self.persist()
            return ok
        Trends(self,self.live.archive,self.live.timing,self.live.timeline,self.live.ml,
               on_annotate=annotate,ml_assist=self.live.c.get("ml_assist",False),
               initial_tab=initial_tab).exec()

    def on_display_changed(self,is_on):
        self.display_off=not bool(is_on)

    def mark_just_rested(self,seconds):
        note=self.live.mark_rested(seconds,source="manual_natural")
        if self.live.u.streak==0:
            self.signals.round.clear()
        self.cue.hide()
        self.footer.setText(note)
        self.persist()
        self.refresh()
        self.sync_presence()

    def resolve_return(self,rested):
        note=self.live.confirm_return(rested)
        if rested and self.live.u.streak==0:
            self.signals.round.clear()
        if note:self.footer.setText(note)
        self.persist()
        self.refresh()
        self.sync_presence()

    def focus_text(self):
        minutes,seconds=divmod(self.live.focus_left,60)
        return f"专注模式 · 剩余 {minutes} 分 {seconds:02} 秒"

    def sync_presence(self):
        self.tray.setToolTip(self.focus_text() if self.live.focus_left else "歇一会 · "+self.reason())
        m=self.live
        quiet=m.ctx in GAMES|{"locked","sleep","busy","missing","video","muted","unknown"}
        # Keep an actively displayed prompt alive through transient video/unknown flickers.
        prompt_unsafe=m.ctx in UNSAFE_PROMPT
        # A delivered game cue can span two samples. Keep other audio suppressed.
        if quiet and not (m.ctx in GAMES and self.corner and self.corner.game
                          and self.corner.isVisible() and self.audio_safe(game=True)):
            self.player.stop()
        if quiet!=self.suspended:
            self.suspended=quiet
            if quiet and (not m.prompt or prompt_unsafe):
                self.guard.stop()
                self.cue.hide()
        elif m.prompt and prompt_unsafe and self.cue.isVisible():
            self.guard.stop()
            self.cue.hide()
        show=m.c["presence"]=="mini" and not m.focus_left and not quiet and not m.rest and not self.exiting
        if show:self.mini.sync(m,self.enabled())
        if self.mini.isVisible()!=show:self.mini.setVisible(show)

    def activate(self,reason):
        if reason in (QSystemTrayIcon.Trigger,QSystemTrayIcon.DoubleClick):self.open_status()

    def open_status(self):
        self.refresh()
        self.showNormal()
        self.raise_()
        self.activateWindow()

    def closeEvent(self,event):
        if not self.exiting and QSystemTrayIcon.isSystemTrayAvailable():
            event.ignore()
            self.hide()
        else:
            self.shutdown()

    def shutdown(self):
        if self.exiting:return
        self.exiting=True
        self.atlas.save()
        self.atlas.timer.stop()
        self.health_timer.stop()
        self.game_process.close()
        if self.events:self.events.release()
        self.beats.stop()
        self.player.stop()
        self.stop_monitor()
        self.guard.stop()
        if self.corner:self.corner.stop()
        self.alarm.stop()
        self.cue.hide()
        self.mini.close()
        self.tray.hide()
        if self.worker:
            self.worker.requestInterruption()
            self.worker.wait()
        self.persist()
        QApplication.quit()

    def persist(self):
        if not self.testing:
            try:
                save(self.state_path,self.live.snapshot() | {
                    "signals":dict(self.signals.today),
                    "text_baseline":self.signals.text_baseline.snapshot(),
                    "game":dict(self.fight.counts),
                })
            except OSError:
                self.problem="本地统计无法保存，已暂停提醒。请检查存储权限。"
                self.cue.hide()
        self.last_save=self.live.t

    def hotkey(self,action):
        if self.exiting or QApplication.activeModalWidget():return
        state=backend().snapshot()
        exe=backend().foreground_exe()
        unsafe=(not state or state.full or state.confined or not allowed_now() or state.window_id!=backend().foreground_id()
                or category(exe,self.live.c) not in ELIGIBLE or self.live.ctx not in ELIGIBLE|{"assistant"})
        if unsafe and (action=="rest" or self.live.c["game_keys_off"]):return
        if action=="rest":
            self.displayed=self.live.choice()
            if backend().foreground_id()==state.window_id:self.act("start")
        elif action=="focus":self.set_focus(0 if self.live.focus_left else self.live.c["focus_minutes"])
        elif action=="pause" and self.live.c["enabled"] and self.live.c["ceiling"]!="off":self.toggle()

    def start_probe(self):
        if self.exiting or self.worker and self.worker.isRunning():return
        if self.worker:self.worker.deleteLater()
        self.worker=Probe(self)
        self.worker.sampleReady.connect(self.probe_sample)
        self.worker.failed.connect(self.fail)
        self.worker.start()

    def probe_sample(self,data):
        if self.sender()!=self.worker or self.exiting or self.worker.isInterruptionRequested():return
        self.inputs_health.success(time.monotonic())
        self.probe_down=False
        self.sample(data)

    def fail(self):
        if self.exiting or self.sender() and self.sender()!=self.worker:return
        self.probe_down=True
        self.player.stop()
        if self.corner:self.corner.stop()
        self.inputs_health.fail(time.monotonic())
        if self.monitor:self.stop_monitor(retry=True)
        self.live.cancel()
        self.cue.hide()
        self.refresh()

    def health(self):
        if self.exiting:return
        now=time.monotonic()
        if self.worker and self.worker.isFinished() and not self.probe_down:
            self.probe_down=True
            self.inputs_health.fail(now)
        if self.probe_down:
            if now>=self.inputs_health.next:self.start_probe()
            if self.inputs_health.failures>=5:
                exe=backend().foreground_exe()
                current=datetime.now().replace(microsecond=0)
                if current>self.live.u.now:
                    self.sample((current,exe,exe,Summary(0,0,0,0,1 if allowed_now() else -1),-1,-1))
            elif self.isVisible():self.refresh()
        if self.capture_requested and backend().capture_stopped():
            self.stop_monitor()
            self.off_reason=self.signals.status="已急停 · 移除 STOP 后需手动开启"

    def rebuild(self):
        if self.exiting:return
        if self.capture_requested:
            self.stop_monitor(retry=not backend().capture_stopped())
            self.retry_after=time.monotonic()+1
        self.inputs_health.next=0
        if self.worker:
            self.worker.requestInterruption()
            self.probe_down=True
        self.refresh()

    def stop_monitor(self,*,retry=False,protected=False):
        self.highlights.reset()
        self.capture_requested=retry
        self.retry_after=self.capture_health.fail(time.monotonic()) if retry and not protected else 0
        if self.monitor:
            self.monitor.close()
            self.monitor=None
        self.sync_capture_button()
        self.signals.clear()
        if not protected:self.observations.clear()
        self.off_reason="off"
        self.signals.status="采样关闭"
        self.signals.scene=("未知","不足","等待外部应用")
        self.signals.level="unknown"
        self.signals.input_text="等待输入"

    def sync_capture_button(self):
        self.capture.setText("停止前台屏幕检测" if self.capture_requested else "开启前台屏幕检测")
        self.actions["capture"].setText(self.capture.text())

    def start_monitor(self):
        if self.monitor or not self.live.c["capture_authorized"] or backend().capture_stopped():
            if backend().capture_stopped():
                self.stop_monitor()
                self.off_reason=self.signals.status="已急停 · 移除 STOP 后需手动开启"
            return
        try:
            self.monitor=backend().Monitor(self.live.c)
            if not self.capture_requested:self.observations.clear()
            self.off_reason="waiting"
            self.capture_requested=True
            self.sync_capture_button()
            self.signals.status="等待外部应用"
        except OSError:
            self.stop_monitor(retry=True)
            self.off_reason=self.signals.status=backend().CAPTURE_HELP

    def toggle_monitor(self):
        c=self.live.c
        if self.capture_requested or self.monitor:
            self.stop_monitor()
            c["capture_start"]=False
        else:
            answer=QMessageBox.question(self,"前台屏幕检测",
                "每秒在本机分析前台屏幕，自动跟随前台所在显示器，窗口太小时分析整屏，包括同屏可见窗口。立即丢弃画面，只保存汇总。"
                "包括可用的全屏窗口。名单游戏默认不采样，可单独授权。排除规则始终生效。是否开启？",
                QMessageBox.Yes|QMessageBox.No,QMessageBox.No)
            if answer!=QMessageBox.Yes:return
            c["capture_authorized"]=True
            self.start_monitor()
        if not self.testing:save(self.pref_path,c)
        self.refresh()

    def mark_dark(self):
        c=self.live.c
        c["dark_date"]="" if c.get("dark_date")==str(self.live.u.now.date()) else str(self.live.u.now.date())
        if not self.testing:save(self.pref_path,c)
        self.recheck_offer()
        self.refresh()

    def recheck_offer(self):
        if not self.live.prompt or not self.offered:return True
        if self.offered==self.live.choice(datetime.now()):return True
        self.withdraw()
        return False

    def withdraw(self,settle=2):
        self.live.withdraw(settle=settle)
        self.cue.hide()
        self.offered=None

    def show_signals(self):
        m=self.live
        scene,coverage,detail,exposure,inputs=self.signals.lines(bool(self.scope.currentIndex()))
        current=self.observations.latest
        if current and current.stamp==self.signals.last:
            scene=current.title+" · "+current.evidence
        elif not current:scene="等待外部应用 · "+self.signals.status
        self.scene_label.setText(("最近 · " if m.ctx=="assistant" else "")+scene)
        summary=self.signals.joint_summary(bool(self.scope.currentIndex()))
        self.coverage.setText(coverage+("\n"+summary if summary else ""))
        self.details.setText(detail)
        self.exposure.setText(exposure)
        self.inputs.setText(inputs)
        self.inputs.setToolTip(self.fight.summary())
        base,weighted,combined=m.comparison()
        limit=max(0,m.block-m.t,m.snooze-m.t)
        note=f"   间隔或稍后限制 {fmt(limit)}" if limit>combined else ""
        parts=m.u.contributions()
        trial=" · ".join(f"{name} {parts[key]:.1f} 秒" for key,name in zip(parts,("基础","当日","输入","亮区","细节","动态","颜色")))
        if not m.active:trial+=" · 本轮固定计时不调整"
        self.compare.setText(f"{trial}\n自适应对照   基础 {fmt(base)}   加输入 {fmt(weighted)}   再加画面 {fmt(combined)}（差 {weighted-combined} 秒）{note}\n"
                             f"窗外时段   {daylight(m.c,m.u.now)[1]}   ·   前台类别不加权")

    def observe(self,now,ctx,exe,s,pad,level,reset,*,full=False,shell_state=Availability.AVAILABLE,dpi=96):
        c=self.live.c
        game_block=ctx in {"fight","fps"} and not c["capture_games"]
        safe_shell=shell_state==Availability.AVAILABLE or (full and shell_state in (Availability.BUSY,Availability.FULLSCREEN))
        blocked=(not safe_shell or game_block or ctx in {"locked","missing","muted","unknown"}
                 or exe in c["capture_exclude"] or exe in c["exclude"])
        if self.monitor and (blocked or not self.monitor.running()):
            running=self.monitor.running()
            reason="system_busy" if blocked and running else self.monitor.sample()[2]
            retry=reason not in ("capture_disabled","sustained_overhead","excluded_app","invalid_exclusions","missing_exclusions") and not backend().capture_stopped()
            suspended=blocked and running and retry
            self.stop_monitor(retry=retry,protected=suspended)
            self.off_reason=self.signals.status="等待可采样的前台应用" if suspended else REASONS.get(reason,reason)
        if (self.capture_requested and not self.probe_down and not self.monitor and ctx in ELIGIBLE|GAMES|{"busy"} and not blocked
                and time.monotonic()>=self.retry_after):
            self.start_monitor()
        if ctx=="assistant" and not reset and not self.live.rest:
            self.signals.rates={}
            self.signals.exposure=None
            self.signals.still=0
            return
        sample=self.monitor.sample(self.window_id) if self.monitor else (0,None,self.off_reason)
        if sample[1] or sample[2]=="no_update":self.capture_health.success(time.monotonic())
        night=(now.hour-c["night_start"])%24 < (c["night_end"]-c["night_start"])%24
        front="浏览器" if exe in backend().BROWSERS else LABEL[ctx]
        if exe in c.get("capture_exclude",[]):sample=(0,None,"应用已排除")
        self.signals.tick(now,"rest" if self.live.rest else ctx,level,s,pad,getattr(s,"scroll",-1),
                          sample,front,night or not daylight(c,now)[0],reset,allow_full=not blocked,dpi=dpi)
        if self.capture_requested and blocked:
            if ctx=="muted" or exe in c["capture_exclude"]:self.signals.status="应用已排除，暂停画面采样"
            elif game_block:self.signals.status="名单游戏未授权 · 仅使用输入和时间"
            elif not safe_shell:self.signals.status="系统忙碌或演示保护，暂停画面采样"
        elif not self.capture_requested and self.off_reason=="off":
            self.signals.status="屏幕检测已关闭"


    def enabled(self):
        c=self.live.c
        return not self.live.focus_left and not self.paused and c["enabled"] and c["ceiling"]!="off" and not self.problem

    def can_deliver(self,exe,*,allow_same_app=False):
        if not (self.enabled() and bool(exe) and category(exe,self.live.c) in ELIGIBLE
                and desktop_shell_ok() and not self.exiting
                and self.live.ctx not in UNSAFE_PROMPT):
            return False
        cur_exe=backend().foreground_exe()
        if cur_exe!=exe:
            return False
        cur_id=backend().foreground_id()
        if self.window_id==cur_id:
            return True
        if allow_same_app and cur_id:
            self.window_id=cur_id
            return True
        return False

    def dismiss_prompt(self):
        if self.live.prompt:
            self.act("ignore")

    def cue_action(self,action):
        if self.live.prompt and self.can_deliver(self.tip_target,allow_same_app=True) and self.recheck_offer():
            self.act(action)
        else:self.withdraw()

    def start_from_cue(self):
        if not self.cue.isVisible():return
        if not self.cue.reminder:
            if self.live.rest and self.live.milestone and category(backend().foreground_exe(),self.live.c) in ELIGIBLE:self.act("complete")
            return
        if not self.live.prompt:return
        if not self.recheck_offer() or not self.can_deliver(self.tip_target,allow_same_app=True):
            self.withdraw()
            return
        self.act("start",from_cue=True)

    def finish_timer(self):
        if self.deadline is None or not self.live.rest:return
        remaining=self.deadline-time.monotonic()
        if remaining>0:
            self.alarm.start(max(1,math.ceil(remaining*1000)))
            return
        self.deadline=None
        self.end_pending=self.live.timer_elapsed()
        if self.isVisible() or self.testing:self.refresh()
        self.persist()
        self.notify_end()

    def notify_end(self):
        if not self.end_pending or not self.live.rest:return
        if not self.enabled():
            self.end_pending=False
            return
        exe=backend().foreground_exe()
        own=QApplication.activeWindow() is not None
        cat=category(exe,self.live.c)
        if exe in self.live.c["exclude"] or self.live.ctx in ("locked","missing","muted") or self.exiting:
            return
        if not own and (self.live.ctx in GAMES|{"busy","video"} or not exe or cat not in ELIGIBLE
                        or not desktop_shell_ok() or backend().foreground_exe()!=exe):
            return
        self.end_pending=False
        a=self.live.rest[2]
        self.tip_target=exe
        elapsed=self.elapsed_rest()
        if self.live.c["ceiling"]=="subtle":
            self.try_corner(dict(name="结束休息",seconds=elapsed),-1,False)
            return
        gate=self.live.c["effective_break_s"]
        note=f"满 {gate} 秒并确认后重置本轮。" if elapsed<gate else "可继续休息。"
        self.cue.present(f"已休息 {elapsed} 秒",f'{a["name"]} · 建议 {a["seconds"]} 秒。'+note,reminder=False)
        if self.live.c["sound"]:self.chime("finish")

    def audio_safe(self,*,game=False):
        if not self.enabled() or self.exiting or not audible(self.live.c,datetime.now()):
            return False
        exe=backend().foreground_exe()
        if exe in self.live.c["exclude"]:
            return False
        if game:
            c=self.live.c
            return (self.live.ctx in GAMES and c["game_cue"] and c["ceiling"]!="subtle"
                    and bool(exe) and exe==self.exe and self.window_id is not None
                    and self.window_id==backend().foreground_id() and game_allowed_now())
        if self.live.ctx=="assistant" or QApplication.activeWindow() is not None:
            return True
        return (self.live.ctx in ELIGIBLE and desktop_shell_ok()
                and category(exe,self.live.c) in ELIGIBLE)

    def chime(self,kind="start",volume=None,preset=None,*,game=False):
        if self.audio_safe(game=game):
            self.player.play(kind,self.live.c["volume"] if volume is None else volume,
                             self.live.c.get("sound_preset","bell") if preset is None else preset)

    def beat(self):
        if self.started is None or not self.live.rest or self.live.milestone or not self.live.c["audio_guide"]:
            self.beats.stop()
            return
        slot=beat_due(time.monotonic()-self.started,self.last_beat)
        if slot:
            self.last_beat=slot
            self.chime("beat")

    def elapsed_rest(self):
        return int(max(0,time.monotonic()-self.started)) if self.started is not None else 0

    def check_cue(self):
        if self.suspended and (not self.live.prompt or self.live.ctx in UNSAFE_PROMPT):
            self.guard.stop()
            return
        if self.live.rest and self.started is not None and self.isVisible():
            self.rest_page.update_clock(self.live.rest[2],self.elapsed_rest(),self.live.milestone)
            if self.rest_page.guide.isVisible():
                self.rest_page.guide.phase=time.monotonic()-self.started
                self.rest_page.guide.update()
        if not self.cue.isVisible():
            self.cue_misses=0
            if not (self.live.rest and self.isVisible() and self.rest_page.guide.isVisible()):self.guard.stop()
            return
        if self.cue.reminder:
            if not self.recheck_offer():return
            if QApplication.activeWindow() is self or self.menu.isVisible():return
            if time.monotonic()-self.last_sample>2.5:
                self.withdraw()
                return
            if self.can_deliver(self.tip_target,allow_same_app=True):
                self.cue_misses=0
                return
            cur_exe=backend().foreground_exe()
            # Withdraw immediately on unsafe foreground (games, excluded, shell blocked, or switched to another app).
            if not desktop_shell_ok() or (cur_exe and (cur_exe!=self.tip_target or category(cur_exe,self.live.c) not in ELIGIBLE)):
                self.cue_misses=0
                self.withdraw()
                return
            # Debounce transient empty-exe OS focus transitions (~450ms) so the popup doesn't flash and vanish.
            self.cue_misses+=1
            if self.cue_misses>=3:
                self.cue_misses=0
                self.withdraw()
        elif self.cue.return_check:
            cur_exe=backend().foreground_exe()
            if cur_exe and (category(cur_exe,self.live.c) in GAMES or cur_exe in self.live.c["exclude"]) or not desktop_shell_ok():
                self.cue.hide()
                self.live.pending_return=None
        elif not (QApplication.activeWindow() is self) and (category(backend().foreground_exe(),self.live.c) not in ELIGIBLE or not desktop_shell_ok()):
            self.cue.hide()

    def try_corner(self,activity,slot,game=True):
        window_id=self.window_id
        def safe():
            ok=game_allowed_now() if game else allowed_now()
            return (self.enabled() and ok and backend().foreground_id()==window_id and not self.cue.isVisible()
                    and (not activity.get("daylight") or daylight(self.live.c,datetime.now())[0]))
        if not safe():return False
        if self.corner is None:self.corner=backend().GameCorner()
        return self.corner.show_for(activity,slot,game=game,guard=safe)

    def game_sample(self,now,ctx,exe,s,pad,slot):
        eligible=ctx in GAMES and not self.live.rest
        ready=self.fight.tick(now,eligible,s,pad,slot)
        if self.corner and self.corner.isVisible() and self.corner.game and (
                not eligible or not self.enabled() or not self.fight.quiet):
            self.corner.stop()
        if not ready or not self.enabled():return
        outcome=self.live.game_cue(lambda a:self.try_corner(a,slot))
        if outcome is not None:
            if outcome:self.chime(game=True)
            self.fight.sent=True
            self.fight.counts["shown" if outcome else "blocked"]+=1
            self.persist()

    def sample(self,data):
        now,before,exe,s,pad,slot=data
        if self.exiting or (datetime.now()-now).total_seconds()>2.5:return
        self.last_sample=time.monotonic()
        m=self.live
        self.pad="手柄已连接" if pad>=0 else ("多个控制器，已跳过" if slot==-2 else "手柄未就绪")
        own=QApplication.activeWindow() is not None
        ctx=category(exe,m.c)
        notify_ok=allowed_now()
        shell_state=Availability.AVAILABLE if notify_ok else backend().notification_state()
        desktop_ok=shell_state in (Availability.BUSY,Availability.AVAILABLE)
        system_busy=shell_state in (Availability.BUSY,Availability.FULLSCREEN)
        if s.session!=1 or self.display_off:
            ctx="locked" if s.session==0 or self.display_off else "missing"
        elif own:
            ctx="assistant"
        elif before!=exe:
            ctx="unknown"
        elif ctx in ELIGIBLE and not desktop_ok:
            ctx="busy"
        if ctx!="assistant" and before==exe and exe and s.session==1 and not self.display_off:
            self.last_app=exe
        if before!=exe or s.session!=1 or self.display_off:s.valid=0
        level=self.levels.level(ctx,s,pad)
        window_id=backend().foreground_id()
        app_switched=bool(exe and self.exe and self.exe!=exe)
        switched=self.exe!=exe or self.window_id!=window_id
        if switched:
            if not own:self.signals.clear()
            self.fight.reset()
            # Withdraw on actual switch to another app; keep Cue alive for same-app child window/dialog changes.
            if m.prompt and app_switched and not own and not self.menu.isVisible():self.withdraw()
        self.window_id=window_id
        self.exe=exe
        if m.prompt and ctx in UNSAFE_PROMPT:self.withdraw(settle=0)
        previous=m.u.streak
        s.no_pad=slot==-1 and pad<0
        if (now-m.u.now).total_seconds()>3:ctx,level="missing","unknown"
        state=backend().snapshot()
        self.observe(now,ctx,exe,s,pad,level,False,full=bool(state and state.window_id==window_id and state.full),
                     shell_state=shell_state,dpi=getattr(state,"dpi",96) or 96)
        if not state or state.window_id!=window_id:
            if ctx in ELIGIBLE:ctx="unknown"
        moving=self.signals.motion in ("持续大范围变化","持续局部变化")
        controller=slot>=0 and (pad>0 or getattr(s,"pad_active",0)>0)
        active=controller or bool(s.releases or s.clicks or s.moving or getattr(s,"scroll",0)>0 or getattr(s,"other_active",0)>0 or getattr(s,"session_slots",0)>0)
        ctx=self.interruption.tick(now,window_id,ctx,full=bool(state and state.full),
            confined=bool(state and state.confined),controller=controller,active=active,
            moving=moving,high=level=="high",sticky=m.c["sticky_s"],
            extra_quiet=m.habits.delay.get(ctx,0),system_busy=system_busy)
        if m.prompt and ctx in UNSAFE_PROMPT:self.withdraw(settle=0)
        # A full-screen game may suppress shell notifications. Keep it silent
        # but count confirmed immersive input toward the post-game session.
        if ctx=="busy" and shell_state==Availability.FULLSCREEN and state and state.window_id==window_id and state.full:
            ctx="immersive"
        frame=self.signals.frame
        if ctx!="assistant":
            night=(now.hour-m.c["night_start"])%24 < (m.c["night_end"]-m.c["night_start"])%24
            self.highlights.tick(now,night or not daylight(m.c,now)[0],
                                 self.signals.exposure if ctx in ELIGIBLE|{"video"} and not m.rest else None)
        frame_moved=bool(frame and (frame.change>0 or frame.cluster>0))
        resumed=bool(active or switched and window_id or frame_moved)
        if ctx in GAMES and not self.testing:self.game_process.watch(window_id)
        exited=ctx in ELIGIBLE and self.game_process.exited()
        # Track painless pre-due transition boundaries (window switch / video pause / exit fullscreen / typing pause).
        boundary=None
        if switched and ctx in ELIGIBLE and self.prev_ctx in ELIGIBLE:
            self.switch_kind,self.switch_settle="switch",0
        elif ctx in ELIGIBLE and self.prev_ctx=="video":
            self.switch_kind,self.switch_settle="video_pause",0
        elif ctx in ELIGIBLE and self.prev_ctx in GAMES|{"busy"}:
            self.switch_kind,self.switch_settle="exit_immersive",0
        elif ctx not in ELIGIBLE:
            self.switch_kind,self.switch_settle=None,0
        if self.switch_kind and ctx in ELIGIBLE:
            if not self.interruption.busy and level!="high":
                self.switch_settle+=1
                if self.switch_settle==2:
                    boundary=self.switch_kind
                    self.switch_kind=None
            else:
                self.switch_settle=0
        if not boundary and self.prev_busy and not self.interruption.busy and ctx in ELIGIBLE and level!="high":
            boundary="code_pause" if ctx=="code" or self.signals.scene[0]=="疑似编辑" else "work_pause"
        self.prev_busy=self.interruption.busy
        self.prev_ctx=ctx
        # Auto-complete rest when user returns to sustained work after the target duration chime.
        if m.rest and m.milestone and m.c.get("auto_end_rest",True):
            deliberate=ctx!="assistant" and (controller or s.releases>0 or s.clicks>0 or s.moving>=2
                                             or getattr(s,"scroll",0)>0 or getattr(s,"session_slots",0)>=2)
            self.return_active=self.return_active+1 if deliberate else 0
            if self.return_active>=6:
                actual=max(m.rest[2]["seconds"],self.elapsed_rest()-self.return_active)
                self.auto_complete_rest(actual)
        else:
            self.return_active=0
        exp_frame=self.signals.exposure
        dpi_now=getattr(state,"dpi",96) or 96
        # Only actual keyboard typing or high-intensity bursts count as typing hold;
        # routine mouse gliding/clicking/scrolling should not delay a due desktop reminder.
        actively_typing=self.interruption.busy and (
            level=="high" or sum(k for k,_ in list(self.signals.recent)[-3:])>=1
        )
        delivery=m.step(now,ctx,level,lambda:self.can_deliver(exe),rates=self.signals.rates,resumed=resumed,game_exited=exited,
                        still=self.signals.still,effort=self.levels.effort,typing=actively_typing,
                        passive=lambda a:self.try_corner(a,-1,False),frame=exp_frame,boundary=boundary,
                        dense=self.signals.last_dense,active_input=active,scene=self.signals.scene,
                        local_density=local_text_density(exp_frame) if exp_frame else 0.0,
                        logical_h=logical_height(exp_frame.height,dpi_now) if exp_frame else -1.0,
                        is_small=self.signals.last_small,wheel=bool(getattr(s,"scroll",0)>0),
                        pad_engaged=bool(controller),quiet_s=self.interruption.quiet)
        if not m.game_session_s:self.game_process.close()
        if not m.rest and self.started is not None:
            self.started=self.deadline=None
            self.alarm.stop()
            self.end_pending=False
            self.cue.hide()
        self.game_sample(now,m.ctx,exe,s,pad,slot)
        self.observations.observe(m,self.signals,s,pad,controller,state)
        if previous>0 and m.u.streak==0:self.signals.round.clear()
        if delivery and m.prompt:
            self.timing.setCurrentIndex(0)
            self.score.setCurrentIndex(0)
            self.tip_target=exe
            self.cue_misses=0
            a=m.choice()
            self.offered=a
            summary=self.highlights.advice(now)
            if m.active and m.visual_bonus:
                summary=(f"画面贡献 {m.visual_bonus:.0f} 秒。"+summary)
            if m.prompt_extended:
                summary=("长休建议（已按深层疲劳适度放宽上限）。"+summary)
            self.cue.present(f'{a["name"]} · {a["seconds"]} 秒',
                             self.reason()+("\n"+summary if summary else ""),stage=m.escalation,debrief=bool(m.debrief))
            if m.c["sound"] and self.can_deliver(exe):self.chime()
        elif not m.prompt and self.cue.reminder:
            self.cue.hide()
        elif (m.pending_return and not m.prompt and not m.rest and not self.cue.isVisible()
              and self.can_deliver(exe) and m.c["ceiling"] not in ("off","subtle")):
            mins=max(1,round(m.pending_return["seconds"]/60))
            tag="游戏结束后离开" if m.pending_return.get("post_game") else "未操作暂停"
            self.cue.present(f"刚才{tag}约 {mins} 分钟",
                             "这段时间有让眼睛离开屏幕休息吗？（未操作可能是在看手机，默认不自动计为休息）",
                             return_check=True)
        if self.end_pending:self.notify_end()
        if delivery or m.t-self.last_save>=30:self.persist()
        self.sync_presence()
        if self.isVisible() or self.testing:self.refresh()

    def auto_complete_rest(self,actual):
        self.return_active=0
        self.live.action("complete",elapsed=actual)
        if self.live.last_break and self.live.last_break["effective"]:
            self.signals.round.clear()
        self.started=self.deadline=None
        self.end_pending=False
        self.alarm.stop()
        self.beats.stop()
        self.cue.hide()
        self.live.add("auto_rest","complete")
        self.footer.setText(f"检测到恢复连续操作，已自动结束休息（本次休息 {secs(actual)}）")
        if self.can_deliver(self.exe) and self.live.c["ceiling"] not in ("off","subtle"):
            self.cue.present(f"已自动结束休息 · {secs(actual)}",
                             "检测到已恢复连续操作，已按实际休息时长为你结算并继续监测。",
                             reminder=False,info_only=True)
        self.persist()
        self.refresh()
        self.sync_presence()

    def reason(self):
        m=self.live
        if m.prompt and m.debrief:return m.debrief
        if m.prompt and m.pre_due_note:
            note=m.pre_due_note+f" 已使用 {secs(m.u.streak)}。"
            if m.debt_note:note+=" "+m.debt_note
            return note
        if m.debt_note and m.u.debt>=60:
            return m.debt_note+f" 本轮已使用 {secs(m.u.streak)}。"
        if m.recovery and m.c["long_breaks"]:
            return f"上轮长时间用眼后休息不足 90 秒，本轮基准最多 15 分钟。已使用 {secs(m.u.streak)}。"
        if m.rest_bonus and m.last_break:
            target=m.policy_config()["adaptive_s" if m.active else "fixed_s"]
            return f"上次休息 {secs(m.last_break['seconds'])}，本轮基准增加 {m.rest_bonus//60} 分钟至 {secs(target)}。已使用 {secs(m.u.streak)}。"
        if m.active:
            parts=list(m.u.contributions().values())[1:]
            why=dominant(m.u)
            if sum(parts)>=1:
                target=m.policy_config()["adaptive_s"]
                gain=max(0,target-m.u.streak-m.estimate())
                note=f"预计提前约 {secs(gain)}" if gain else f"额外负荷折合 {secs(round(sum(parts)))}"
                extra_notes=" ".join(x for x in (m.hourly_note,m.ml_note) if x)
                return f"连续用眼 {secs(m.u.streak)}，{why or '多项负荷累积'}，{note}。"+(" "+extra_notes if extra_notes else "")
            return f"连续用眼 {secs(m.u.streak)}，按使用时间估算。"

        return f"连续使用约 {secs(m.u.streak)}，固定间隔 {m.c['fixed_s']//60} 分钟。"

    def render_observation(self):
        m=self.live
        current=self.observations.latest
        recent=m.ctx=="assistant"
        self.live_chart.sync(self.observations)
        if current:
            self.current_scene.setText(current.title)
            self.freshness.setText(("最近前台" if recent else "实时")+"  ·  "+current.stamp.strftime("%H:%M:%S")+"  ·  近 60 秒")
            self.evidence.setText(current.evidence)
            self.readout.setText(current.input_text+("  ·  "+current.detail if current.detail else ""))
        else:
            self.current_scene.setText(LABEL[m.ctx] if m.ctx in ("locked","sleep","missing") else "等待前台活动")
            self.freshness.setText("近 60 秒")
            self.evidence.setText("切到其他应用即可观察，助手留在副屏也会更新。")
            self.readout.setText("等待输入数据")
        if self.capture_requested:
            source=current.source if current and self.monitor else self.signals.status
            if not current and self.monitor:source="等待其他应用进入前台"
            state="检测已开启 · "+source
        else:
            state="屏幕检测已关闭" if self.off_reason=="off" else self.signals.status
        self.source.setText(state+("  ·  查看助手时保留上次判断" if recent and current else ""))

    def refresh(self):
        m=self.live
        rest=bool(m.rest)
        self.pages.setCurrentWidget(self.rest_page if rest else self.dashboard)
        prompt=bool(m.prompt)
        on=self.enabled()
        shown_ctx=LABEL[m.ctx] if m.ctx!="assistant" else "最近 · "+LABEL[category(self.last_app,m.c)]
        self.info.setText(f"{NAMES[m.active]}策略　·　{shown_ctx}　·　{self.pad}　·　{'有声' if m.c['sound'] else '静音'}")
        self.dark.setText("恢复日照时段" if m.c.get("dark_date")==str(m.u.now.date()) else "已经天黑")
        self.landscape.setVisible(m.c["presence"]=="companion")
        if m.c["presence"]=="companion":self.landscape.sync(m.c,m.u.now)
        if self.diagnostics.isChecked() or self.testing:self.show_signals()
        last=f"   最近计时 {m.last_break['seconds']} 秒" if m.last_break else ""
        scope="升级后" if m.archive.today.get("legacy") else "今日"
        self.times.setText(f"今日用眼 {secs(m.u.daily)} · {scope}已确认 {m.archive.today['complete']} 次 · 上次有效休息 {m.u.last}"+last)
        text=self.reason()
        if rest:
            a=m.rest[2]
            elapsed=self.elapsed_rest()
            self.rest_page.motion=m.c["motion"]
            self.rest_page.dim=m.c["dim_rest"]
            self.rest_page.update_clock(a,elapsed,m.milestone)
            title="已休息 "+secs(elapsed)
        elif m.focus_left:title=self.focus_text()
        elif m.u.idle_paused:title="检测到较长时间无操作，已暂停计时，未计为完成休息"
        elif not on:title="提醒已暂停"
        elif prompt:title="可以休息一会了"
        elif m.estimate():title="预计 "+secs(m.estimate())+" 后提醒"
        else:
            due=m.p[m.active].due
            why_wait=("画面或操作恢复" if m.still_wait else "输入停顿" if m.level=="high"
                      else (m.result["timing"] if m.result and m.result.get("timing") and m.result["timing"]!="可提示" else "合适时机"))
            title="已到建议时间 · 等待"+why_wait
            if due is not None:title+=f" {fmt(m.t-due)}"
        if not rest and not prompt and m.ctx not in ELIGIBLE and m.ctx!="assistant":
            if m.ctx in GAMES and m.c["game_cue"] and self.enabled():
                text+=f" 当前为{LABEL[m.ctx]}，仅在停手满 10 秒的安全空档提醒。"
            else:
                text+=f" 当前为{LABEL[m.ctx]}，保持静默。"
        elif not rest and not prompt and m.result and m.result["state"].startswith("推迟"):
            text+=" "+m.result["state"]
        self.stamina.sync(m.stamina_state())
        self.next.setText(title)
        self.why.setText(text)
        self.share_chart.sync(m.u)
        self.share_chart.setVisible(bool(m.active and m.u.streak))
        self.render_observation()
        warning=self.highlights.label
        self.glare.setVisible(bool(warning))
        self.glare.setText(warning+"。像素亮度不代表显示器尼特值或环境照度。")
        a=m.rest[2] if rest else m.choice()
        names=[item["name"] for item in options(m.c,m.u.now)]
        if names!=[self.pick.itemText(i) for i in range(self.pick.count())]:
            self.pick.clear()
            self.pick.addItems(names)
        if a and a["name"] in names:self.pick.setCurrentIndex(names.index(a["name"]))
        self.displayed=a
        self.activity.setText(f'{"进行中" if rest else "建议活动"}　{a["name"]}　·　{a["seconds"]} 秒' if a else "暂无符合偏好的活动")
        for w in (self.start,self.swap,self.rested_btn,self.later,self.ignore):w.setVisible(not rest)
        self.start.setEnabled(bool(a))
        self.later.setVisible(prompt)
        self.ignore.setVisible(prompt)
        self.later.setEnabled(prompt)
        self.ignore.setEnabled(prompt)
        self.review.setVisible(bool(m.feedback))
        self.feeling.setVisible(bool(m.feeling))
        if self.diagnostics.isChecked() or self.testing:self.learning.setText(m.habits.summary())
        self.pause_button.setText("暂停提醒" if not self.paused else "恢复提醒")
        self.actions["pause"].setText(self.pause_button.text())
        for k in ("snooze","ignore"):self.actions[k].setEnabled(prompt)
        for k in ("complete","interrupt"):self.actions[k].setVisible(rest)
        for k in ("start","replace"):self.actions[k].setVisible(not rest)
        self.actions["start"].setEnabled(bool(a))
        self.tray.setToolTip(f"歇一会 · {title}\n{self.activity.text()}")
        status=self.key_error
        if self.probe_down:
            status="输入探针异常 · "+("纯时间估算" if self.inputs_health.failures>=5 else "正在重连")
        elif self.capture_requested and not self.monitor and self.retry_after:status="采样器正在重连 · 暂按输入和时间估算"
        self.health_note.setText(status)
        self.health_note.setVisible(bool(status))
        self.retry_button.setVisible(bool(self.probe_down or self.capture_requested and not self.monitor and self.retry_after))
        self.footer.setText(self.problem or ("本地处理 · 不保存画面" if self.capture_requested else "屏幕检测已关闭")
                            +" · 仅估算使用迹象，不测量视线或疲劳")

        self.atlas.sync()

    def select_activity(self,index):
        self.live.replace(self.pick.itemText(index))
        self.update_offer()
        self.persist()
        self.refresh()

    def update_offer(self):
        if self.live.prompt and self.cue.isVisible():
            a=self.live.choice()
            self.offered=a
            self.cue.heading.setText(f'{a["name"]} · {a["seconds"]} 秒')

    def reset_learning(self):
        self.live.reset_learning()
        self.persist()
        self.refresh()

    def feel(self,tired):
        if tired is None:self.live.feeling=None
        else:self.live.eye_feedback(tired)
        self.persist()
        self.refresh()

    def act(self,what,from_cue=False):
        if what=="start" and (self.live.rest or not self.live.choice()):return
        if what=="start":
            now_choice=self.live.choice(datetime.now())
            if self.live.prompt:
                if not self.recheck_offer() or self.offered!=now_choice:
                    self.refresh()
                    return
            elif self.displayed and (not now_choice or self.displayed["name"]!=now_choice["name"]):
                self.refresh()
                return
        was_resting=bool(self.live.rest)
        self.live.action(what,elapsed=self.elapsed_rest() if was_resting else None)
        if was_resting and not self.live.rest:
            if self.live.last_break["effective"]:self.signals.round.clear()
            self.started=None
        if what=="start":
            self.return_active=0
            duration=self.live.rest[2]["seconds"]
            self.end_pending=False
            self.started=time.monotonic()
            self.deadline=self.started+duration
            if self.live.c["audio_guide"]:
                self.chime()
                if self.live.rest[2].get("blink"):
                    self.last_beat=0
                    self.beats.start()
            # Allow for millisecond timer rounding. The monotonic deadline remains authoritative.
            self.alarm.start(duration*1000+5)
        elif what in ("complete","interrupt"):
            self.return_active=0
            self.beats.stop()
            self.end_pending=False
            self.deadline=None
            self.alarm.stop()
        if what=="replace":self.update_offer()
        else:self.cue.hide()
        self.persist()
        self.refresh()
        self.sync_presence()
        if what=="start" and not from_cue:
            self.open_status()
            if self.rest_page.guide.isVisible():self.guard.start()

    def set_focus(self,minutes):
        if minutes is None:
            minutes,ok=QInputDialog.getInt(self,"临时专注","分钟",45,1,1440)
            if not ok:return
        self.live.focus(minutes)
        self.sync_presence()
        self.player.stop()
        if self.corner:self.corner.stop()
        self.cue.hide()
        self.end_pending=False
        self.persist()
        self.refresh()

    def toggle(self):
        if not self.live.c["enabled"] or self.live.c["ceiling"]=="off":
            self.settings()
            return
        if self.corner:self.corner.stop()
        self.player.stop()
        self.paused=not self.paused
        self.live.cancel()
        self.cue.hide()
        self.refresh()

    def settings(self):
        dlg=Preferences(self,self.live.c)
        if dlg.exec():
            if not self.testing:save(self.pref_path,dlg.cfg)
            resume=self.capture_requested or dlg.cfg["capture_start"]
            self.stop_monitor()
            self.live.change_settings(dlg.cfg)
            if not audible(dlg.cfg,datetime.now()):self.player.stop()
            if self.events:
                self.key_error=self.events.keys.apply(dlg.cfg["hotkeys"])
                if self.key_error:QMessageBox.warning(self,"部分快捷键未生效",self.key_error)
            if dlg.clear_order:self.live.habits.reset_order()
            self.sync_presence()
            self.persist()
            if resume and dlg.cfg["capture_authorized"]:self.start_monitor()
            self.cue.hide()
            self.refresh()

    def rate(self):
        self.live.rate(["ok","early","late"][self.timing.currentIndex()],self.score.currentIndex()+1)
        self.persist()
        self.refresh()

    def missed(self):
        m=self.live
        ctx=category(self.last_app,m.c)
        m.add(f"{m.active}/{ctx}","missed")
        self.persist()
        self.footer.setText("已记录一次漏提醒 · "+LABEL[ctx])

    def correct(self):
        exe=self.last_app
        if not exe:
            self.footer.setText("还没有识别到外部应用，请先切换到目标应用。")
            return
        dlg=QDialog(self)
        dlg.setWindowTitle("纠正最近的应用场景")
        box=QVBoxLayout(dlg)
        box.addWidget(label("最近应用　"+exe))
        items=["code","pdf","fight","fps","muted","other"]
        cb=QComboBox()
        cb.addItems([LABEL[k] for k in items])
        cb.setFocusPolicy(Qt.StrongFocus)
        cb.installEventFilter(self.no_wheel)
        box.addWidget(cb)
        box.addWidget(button("保存并应用",dlg.accept,True))
        if dlg.exec():
            new=items[cb.currentIndex()]
            c=deepcopy(self.live.c)
            for group in [*c["apps"].values(),c["exclude"]]:
                if exe in group:group.remove(exe)
            if new=="muted":c["exclude"].append(exe)
            elif new!="other":c["apps"][new].append(exe)
            self.live.correct(new,category(exe,c=self.live.c))
            self.stop_monitor(retry=self.capture_requested)
            self.live.change_settings(c)
            self.cue.hide()
            save(self.pref_path,c)
            self.persist()
            self.refresh()

    def report(self):
        dlg=QDialog(self)
        dlg.setWindowTitle("实际提醒与静默预测")
        dlg.resize(940,490)
        layout=QVBoxLayout(dlg)
        layout.addWidget(label(self.fight.summary()))
        layout.addWidget(label("完成率按已确认完成 ÷ 开始计算。静默预测不计入实际提示或评分。","muted"))
        heads=["策略 / 场景","提示","预测","开始","完成","完成率","中断","稍后","忽略","过早","过晚","遗漏","打扰 / 5","最长等待"]
        rows=[(k,r) for k,r in self.live.stats.items() if any(r.values())]
        table=QTableWidget(len(rows),len(heads))
        table.setHorizontalHeaderLabels(heads)
        table.setEditTriggers(QAbstractItemView.NoEditTriggers)
        for i,(k,r) in enumerate(rows):
            name=("手动" if k=="manual" else "自动结束休息" if k=="auto_rest"
                  else "手动标记刚休息" if k=="manual_natural"
                  else "回归确认休息" if k=="idle_return"
                  else "赛后离机恢复" if k=="post_game_away"
                  else "短暂离机恢复" if k=="away_partial"
                  else k.removeprefix("activity/") if k.startswith("activity/")
                  else NAMES[int(k[0])]+" / "+LABEL[k[2:]])
            vals=[name,*[r.get(x,0) for x in ("shown","shadow","start","complete")],
                  f'{r.get("complete",0)/r["start"]:.0%}' if r.get("start") else "—",
                  *[r.get(x,0) for x in ("interrupt","snooze","ignore","early","late","missed")],
                  f'{r["rating"]/r["rated"]:.1f}' if r.get("rated") else "—",secs(r.get("wait",0))]
            for j,v in enumerate(vals):table.setItem(i,j,QTableWidgetItem(str(v)))
        table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeToContents)
        layout.addWidget(table)
        layout.addWidget(label("最近纠正记录","muted"))
        for e in self.live.errors[-4:]:
            layout.addWidget(label(e["day"]+"　"+LABEL[e["key"][2:]]+" → "+LABEL[e["actual"]]))
        dlg.exec()


def show_on_launch(window,args):
    if "--tray" not in args or not QSystemTrayIcon.isSystemTrayAvailable():
        window.open_status()


def main():
    app=QApplication(sys.argv)
    app.setQuitOnLastWindowClosed(False)
    app.setStyleSheet(STYLE)
    app.setWindowIcon(icon())
    DATA=backend().DATA
    DATA.mkdir(parents=True,exist_ok=True)
    endpoint=backend().ENDPOINT
    lock=QLockFile(str(DATA/"app.lock"))
    if not lock.tryLock(0):
        if "--tray" in sys.argv:return
        client=QLocalSocket()
        client.connectToServer(endpoint)
        if client.waitForConnected(800):
            client.disconnectFromServer()
        else:
            QMessageBox.information(None,"歇一会","助手已在运行，请从系统托盘打开。")
        return
    w=Window()
    server=QLocalServer(app)
    server.setSocketOptions(QLocalServer.UserAccessOption)
    def reopen():
        while server.hasPendingConnections():
            client=server.nextPendingConnection()
            client.close()
            client.deleteLater()
        w.open_status()
    server.newConnection.connect(reopen)
    server.listen(endpoint)
    app.aboutToQuit.connect(w.shutdown)
    show_on_launch(w,sys.argv)
    app.exec()


if __name__=="__main__":main()
