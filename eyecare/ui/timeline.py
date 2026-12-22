"""Interactive chronological round/day timeline with segment drill-down and feedback."""
from PySide6.QtCore import Qt, QRectF, Signal
from PySide6.QtGui import QColor, QPainter
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
    QScrollArea, QFrame, QComboBox,
)

from eyecare.core.timeline import FEEDBACK_TASKS, segment_summary

TASK_COLORS = {
    "阅读": "#6b5ca5",
    "编程编辑": "#247c67",
    "视频": "#3275a8",
    "游戏": "#d4723c",
    "其他": "#6d847e",
    "休息": "#389c80",
    "暂停": "#96a8a3",
    "prompt": "#c98b27",
    "rest": "#289176",
    "natural_rest": "#469482",
    "snooze": "#b5863a",
    "ignore": "#997676",
}


def _fmt_dur(seconds):
    s = int(seconds or 0)
    if s >= 3600:
        return f"{s // 3600} 小时 {(s % 3600) // 60} 分"
    if s >= 60:
        return f"{s // 60} 分" + (f" {s % 60} 秒" if s < 600 and s % 60 else "")
    return f"{s} 秒"


class TimelineRow(QWidget):
    """Single clickable timeline strip row (HH:MM [bar/dot] label duration)."""
    clicked = Signal(int)

    def __init__(self, entry, max_duration, selected=False):
        super().__init__()
        self.entry = entry
        self.max_duration = max(60, int(max_duration or 60))
        self.selected = selected
        self.setFixedHeight(32)
        self.setCursor(Qt.PointingHandCursor)

    def mouseReleaseEvent(self, event):
        if event.button() == Qt.LeftButton:
            self.clicked.emit(self.entry["id"])
        super().mouseReleaseEvent(event)

    def paintEvent(self, event):
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w, h = self.width(), self.height()
        if self.selected:
            p.setPen(QColor("#2c7c68"))
            p.setBrush(QColor("#e7f3ee"))
            p.drawRoundedRect(QRectF(1, 1, w - 2, h - 2), 6, 6)
        e = self.entry
        kind = e.get("kind")
        font = p.font()
        font.setPixelSize(12)
        p.setFont(font)
        p.setPen(QColor("#4f6b65"))
        tlabel = e.get("start_label") if kind == "segment" else e.get("time_label", "")
        p.drawText(QRectF(8, 0, 44, h), Qt.AlignVCenter | Qt.AlignLeft, tlabel)

        bar_x = 56
        bar_max_w = max(80, min(220, int(w * 0.34)))
        if kind == "segment":
            task = e.get("task", "其他")
            color = QColor(TASK_COLORS.get(task, "#6d847e"))
            dur = e.get("duration_s", 0)
            ratio = min(1.0, max(0.06, dur / self.max_duration))
            p.setPen(Qt.NoPen)
            p.setBrush(color)
            p.drawRoundedRect(QRectF(bar_x, (h - 9) / 2, bar_max_w * ratio, 9), 4.5, 4.5)
            title = task + (" ✓" if e.get("user_label") else "")
            right = _fmt_dur(dur)
        else:
            ev_type = e.get("event_type", "prompt")
            color = QColor(TASK_COLORS.get(ev_type, "#c98b27"))
            dur = e.get("duration_s", 0)
            p.setPen(Qt.NoPen)
            p.setBrush(color)
            if dur > 0:
                ratio = min(0.55, max(0.08, dur / self.max_duration))
                p.drawRoundedRect(QRectF(bar_x, (h - 7) / 2, bar_max_w * ratio, 7), 3.5, 3.5)
            else:
                p.drawEllipse(QRectF(bar_x + 2, (h - 10) / 2, 10, 10))
            title = e.get("title", "")
            right = _fmt_dur(dur) if dur > 0 else "节点"

        text_x = bar_x + bar_max_w + 14
        p.setPen(QColor("#1a403a"))
        font.setBold(kind == "event" and e.get("event_type") == "prompt")
        p.setFont(font)
        p.drawText(QRectF(text_x, 0, max(80, w - text_x - 86), h), Qt.AlignVCenter | Qt.AlignLeft, title)
        font.setBold(False)
        p.setFont(font)
        p.setPen(QColor("#52706a"))
        p.drawText(QRectF(w - 84, 0, 76, h), Qt.AlignVCenter | Qt.AlignRight, right)
        p.end()


class TimelineWidget(QWidget):
    """Scrollable chronological timeline + inline click-to-inspect detail & annotation panel."""

    def __init__(self, timeline, on_annotate=None, no_wheel=None):
        super().__init__()
        self.timeline = timeline
        self.on_annotate = on_annotate
        self.selected_id = None
        layout = QVBoxLayout(self)
        layout.setContentsMargins(4, 4, 4, 4)
        layout.setSpacing(8)

        head = QHBoxLayout()
        head.addWidget(QLabel("使用时间线 · 点击任意段落查看负荷与决策原因"))
        head.addStretch()
        self.scope = QComboBox()
        self.scope.addItems(["本轮", "今日"])
        if no_wheel is not None:
            self.scope.installEventFilter(no_wheel)
        self.scope.currentIndexChanged.connect(self.rebuild)
        head.addWidget(self.scope)
        layout.addLayout(head)

        self.scroll = QScrollArea()
        self.scroll.setWidgetResizable(True)
        self.scroll.setFrameShape(QFrame.NoFrame)
        self.scroll.setMinimumHeight(230)
        self.list_host = QWidget()
        self.list_layout = QVBoxLayout(self.list_host)
        self.list_layout.setContentsMargins(2, 2, 2, 2)
        self.list_layout.setSpacing(3)
        self.scroll.setWidget(self.list_host)
        layout.addWidget(self.scroll, 1)

        self.detail_card = QFrame()
        self.detail_card.setObjectName("card")
        dbox = QVBoxLayout(self.detail_card)
        dbox.setContentsMargins(14, 10, 14, 10)
        dbox.setSpacing(6)
        self.detail_head = QLabel("点击上方时间线中的任意一段查看详情")
        self.detail_head.setWordWrap(True)
        self.detail_head.setStyleSheet("font-weight:600;color:#145c4c")
        self.detail_load = QLabel()
        self.detail_load.setWordWrap(True)
        self.detail_signal = QLabel()
        self.detail_signal.setWordWrap(True)
        self.detail_decision = QLabel()
        self.detail_decision.setWordWrap(True)
        self.detail_decision.setStyleSheet("color:#48655f")
        for lbl in (self.detail_head, self.detail_load, self.detail_signal, self.detail_decision):
            lbl.setTextFormat(Qt.PlainText)
            dbox.addWidget(lbl)

        self.fb_bar = QWidget()
        fbl = QHBoxLayout(self.fb_bar)
        fbl.setContentsMargins(0, 4, 0, 0)
        fbl.setSpacing(6)
        self.btn_ok = QPushButton("识别准确 ✓")
        self.btn_ok.clicked.connect(lambda: self._annotate("correct"))
        fbl.addWidget(self.btn_ok)
        fbl.addWidget(QLabel("其实是："))
        self.fix_buttons = {}
        for task in FEEDBACK_TASKS:
            b = QPushButton(task)
            b.clicked.connect(lambda checked=False, t=task: self._annotate(t))
            fbl.addWidget(b)
            self.fix_buttons[task] = b
        fbl.addStretch()
        dbox.addWidget(self.fb_bar)
        self.fb_status = QLabel("")
        self.fb_status.setStyleSheet("color:#247c67;font-size:9pt")
        dbox.addWidget(self.fb_status)
        layout.addWidget(self.detail_card)
        self.fb_bar.setVisible(False)
        self.rebuild()

    def rebuild(self):
        while self.list_layout.count():
            item = self.list_layout.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()
        items = self.timeline.items(current_round_only=(self.scope.currentIndex() == 0)) if self.timeline else []
        if not items:
            empty = QLabel("本轮尚无时间线记录，切到外部应用正常使用后将自动生成。")
            empty.setStyleSheet("color:#506a65;padding:12px")
            self.list_layout.addWidget(empty)
            self.list_layout.addStretch()
            self.selected_id = None
            self.fb_bar.setVisible(False)
            return
        max_dur = max((e.get("duration_s", 0) for e in items), default=60)
        if self.selected_id is None or not any(e["id"] == self.selected_id for e in items):
            self.selected_id = items[-1]["id"]
        for entry in items:
            row_w = TimelineRow(entry, max_dur, selected=(entry["id"] == self.selected_id))
            row_w.clicked.connect(self.select)
            self.list_layout.addWidget(row_w)
        self.list_layout.addStretch()
        self._render_detail(items)

    def select(self, entry_id):
        self.selected_id = entry_id
        self.fb_status.setText("")
        self.rebuild()

    def _render_detail(self, items):
        entry = next((e for e in items if e["id"] == self.selected_id), None)
        if not entry:
            self.fb_bar.setVisible(False)
            return
        info = segment_summary(entry)
        self.detail_head.setText(info["headline"])
        self.detail_load.setText(info["load_text"])
        self.detail_load.setVisible(bool(info["load_text"]))
        self.detail_signal.setText(info["signal_text"])
        self.detail_signal.setVisible(bool(info["signal_text"]))
        self.detail_decision.setText(info["decision_text"])
        self.fb_bar.setVisible(bool(info["can_feedback"] and self.on_annotate))

    def _annotate(self, label):
        if self.selected_id is None or not self.on_annotate:
            return
        if self.on_annotate(self.selected_id, label):
            self.fb_status.setText("已记录反馈，本地任务分类小模型已同步更新。")
            self.rebuild()
