"""Local desk state, independent of capture and reminder decisions."""
from math import ceil
from time import monotonic
from datetime import date
from .config import read
from .live import save

PARTS = ("活动", "负荷", "监测", "图表", "番茄钟", "待办", "便签")
DENSITIES = [[], list(PARTS[:2]), list(PARTS[:4])]
MAX_MINUTES = 180
THEMES = 11
SCALES = (.84, 1., 1.16)  # the earlier small / medium / large widget
SCALE_RANGE = (.42, 1.16)  # half of small up to large


class Desk:
    def __init__(self, path=None, clock=monotonic):
        self.path, self.clock = path, clock
        self.deadline = None
        self.auto_paused = False
        self.error = ""
        self.data = dict(theme=4, theme_rev=1, vista="", vista_phase="", voice_rev=0, size=1, parts=[list(p) for p in [[], PARTS[:2], PARTS]],
                         tasks=[], note="", minutes=25, day="", rounds=0, sound=True, sounds=[], position=[],
                         show_charts=True, active_task=-1, widget_open=False, widget_modules=[],
                         widget_layouts={}, widget_scale=1., note_height=0)
        if path and path.exists():
            try:
                raw = read(path)
                for key, default in self.data.items():
                    if type(raw.get(key)) is type(default):
                        self.data[key] = raw[key]
                if "theme_rev" not in raw:  # saved before the Hangzhou themes became the default
                    self.data["theme"] = 4
                # 三潭印月 and 雷峰夕照 moved from the pavilion theme to the one on the lake
                if self.data["theme"] == 4 and self.data["vista"] in ("santan", "leifeng"):
                    self.data["theme"] = 10
                if "widget_scale" not in raw:
                    self.data["widget_scale"] = SCALES[self.data["size"] % 3]
            except (OSError, ValueError, AttributeError):
                self.error = "工作台数据读取失败，已保护原文件"
                self.path = None
        d = self.data
        d["theme"] %= THEMES
        d["size"] %= 3
        d["minutes"] = min(MAX_MINUTES, max(1, d["minutes"]))
        self.set_scale(d["widget_scale"])
        if len(d["parts"]) != 3 or not all(isinstance(p, list) for p in d["parts"]):
            d["parts"] = [list(p) for p in DENSITIES]
        d["parts"] = [list(dict.fromkeys(k for k in p if k in PARTS)) for p in d["parts"]]
        d["tasks"] = [t for t in d["tasks"] if isinstance(t, dict) and isinstance(t.get("text"), str)
                      and type(t.get("done")) is bool and type(t.get("rounds")) is int]
        self.left = d["minutes"] * 60
        self.roll_day()

    def roll_day(self):
        today = date.today().isoformat()
        if self.data["day"] != today:
            self.data.update(day=today, rounds=0)

    def write(self):
        if self.path:
            try:
                save(self.path, self.data)
                self.error = ""
            except OSError:
                self.error = "工作台未保存，请检查存储权限"

    @property
    def task(self):
        """The starred task, otherwise the first unfinished one."""
        tasks, i = self.data["tasks"], self.data["active_task"]
        if 0 <= i < len(tasks) and not tasks[i]["done"]:
            return tasks[i]
        return next((t for t in tasks if not t["done"]), None)

    def set_scale(self, value):
        low, high = SCALE_RANGE
        self.data["widget_scale"] = round(min(high, max(low, float(value))), 3)

    def _replace_tasks(self, tasks):
        """Swap the list while the star stays on the same item."""
        old, i = self.data["tasks"], self.data["active_task"]
        star = old[i] if 0 <= i < len(old) else None
        self.data["tasks"] = tasks
        self.data["active_task"] = next((k for k, t in enumerate(tasks) if t is star), -1)

    def drop_tasks(self, test):
        """Delete matching tasks and return them with their positions."""
        gone = [(i, t) for i, t in enumerate(self.data["tasks"]) if test(i, t)]
        out = {i for i, _ in gone}
        self._replace_tasks([t for i, t in enumerate(self.data["tasks"]) if i not in out])
        return gone

    def restore_tasks(self, gone):
        tasks = list(self.data["tasks"])
        for i, t in gone:
            tasks.insert(i, t)
        self._replace_tasks(tasks)

    def reset(self, minutes):
        self.deadline = None
        self.auto_paused = False
        self.data["minutes"] = min(MAX_MINUTES, max(1, minutes))
        self.left = self.data["minutes"] * 60

    def toggle(self):
        self.auto_paused = False
        if self.deadline is None:
            self.deadline = self.clock() + (self.left or self.data["minutes"] * 60)
        else:
            self.left = max(0, ceil(self.deadline - self.clock()))
            self.deadline = None

    def tick(self, resting):
        self.roll_day()
        if self.deadline is not None:
            self.left = max(0, ceil(self.deadline - self.clock()))
            if not self.left:
                self.deadline = None
                self.data["rounds"] += 1
                if self.task:
                    self.task["rounds"] += 1
                self.write()
                return True
            if resting:
                self.toggle()
                self.auto_paused = True
        elif self.auto_paused and not resting:
            self.toggle()
        return False
