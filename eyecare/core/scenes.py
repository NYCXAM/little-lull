"""What the user is doing, from page layout, app group and input rhythm.

Page layout comes from a tiny network over ~40 numbers (scene_weights.json, see tools/scenes).
It is only one voice: on websites it never saw it is right about two times in three, so the app
group, typing and scrolling, the last minute and the user's own corrections weigh in as well.
Nothing here reads a title, a key identity or an image.
"""
from collections import OrderedDict, deque
from hashlib import blake2s
import json
from math import exp, log, tanh
from pathlib import Path

SCENES = ("写代码", "写文档", "聊天", "用 AI", "填表格", "读长文", "刷图文", "看幻灯片", "看视频", "修图设计")
COARSE = {"写代码": "编程编辑", "写文档": "编程编辑", "填表格": "编程编辑", "读长文": "阅读", "刷图文": "阅读",
          "看幻灯片": "阅读", "看视频": "视频", "用 AI": "阅读", "聊天": "其他", "修图设计": "其他", "游戏": "游戏"}
CHOICES = SCENES + ("游戏", "其他")
GAME_KINDS = ("MOBA", "射击", "竞速")

# How each page kind is shared among scenes.
PAGE_TO_SCENE = {
    "代码": {"写代码": .88, "读长文": .1, "用 AI": .02},
    "文档": {"写文档": .67, "读长文": .24, "聊天": .05, "用 AI": .04},
    "聊天": {"聊天": .81, "读长文": .14, "用 AI": .05},
    "表格": {"填表格": .8, "读长文": .2},
    "文章": {"读长文": .67, "写文档": .21, "聊天": .08, "用 AI": .04},
    "图文": {"刷图文": .85, "看视频": .1, "读长文": .05},
    "幻灯片": {"看幻灯片": .9, "写文档": .1},
    "画面": {"看视频": .65, "刷图文": .25, "修图设计": .1},
    "画布": {"修图设计": .8, "刷图文": .1, "看视频": .1},
}
APPS = {
    "写代码": """code cursor windsurf zed devenv idea64 pycharm64 webstorm64 clion64 rider64 goland64 studio64
        sublime_text notepad++ windowsterminal wezterm-gui alacritty powershell cmd mintty matlab rstudio""",
    "写文档": "winword wps notion obsidian typora onenote logseq notepad marktext texstudio scrivener",
    "聊天": """wechat weixin wechatappex qq tim slack discord telegram ms-teams teams dingtalk feishu lark whatsapp
        signal messenger""",
    "用 AI": "claude chatgpt perplexity gemini copilot kimi doubao deepseek yuanbao tongyi qwen lmstudio ollama",
    "填表格": "excel et",
    "看幻灯片": "powerpnt wpp",
    "读长文": "sumatrapdf acrobat acrord32 foxitpdfreader kindle calibre-ebook-viewer zotero wereader",
    "看视频": "vlc potplayermini64 potplayer mpv mpc-hc64 iina bilibili netflix qqlive iqiyi youku",
    "修图设计": """photoshop illustrator lightroom figma blender gimp-2.10 krita inkscape afterfx designer photo
        clipstudiopaint paintdotnet mspaint""",
}
APP_SCENE = {name: scene for scene, names in APPS.items() for name in names.split()}

_net = None


def _weights():
    global _net
    if _net is None:
        _net = json.loads(Path(__file__).with_name("scene_weights.json").read_text(encoding="utf-8"))
    return _net


def page_numbers(f):
    """Same numbers in the same order as inputs() in tools/scenes/train.mjs."""
    layout = f.layout
    means = layout[8:12]
    avg = sum(means) / 4
    return [f.p10, f.median, f.p90, f.p90 - f.p10, f.bright, f.saturation, f.contrast, f.text,
            f.density / max(.08, f.text), max(0., f.height) / 40, *layout[:8],
            *(abs(v - avg) for v in means), *layout[12:]]


def page_kinds(f):
    """{page kind: probability} for one frame, or {} without layout numbers."""
    if not f or len(f.layout) != 28:
        return {}
    net = _weights()
    z = [max(-3., min(3., (x - m) / s)) for x, m, s in zip(page_numbers(f), net["mean"], net["std"], strict=True)]
    hidden = [tanh(sum(a * b for a, b in zip(z, w)) + w[-1]) for w in net["hidden"]]
    out = [exp(sum(a * b for a, b in zip(hidden, w)) + w[-1]) for w in net["out"]]
    total = sum(out)
    return {k: v / total for k, v in zip(net["kinds"], out, strict=True)}


def app_key(exe):
    """Corrections are remembered per app under a short hash, never by name."""
    return blake2s(exe.casefold().encode(), digest_size=5).hexdigest() if exe else ""


def _spread(scores):
    top = max(scores.values())
    raw = {k: exp(v - top) for k, v in scores.items()}
    total = sum(raw.values())
    return {k: v / total for k, v in raw.items()}


class Scenes:
    MEMORY = 80  # corrections kept
    HALF = .955  # per-second decay, i.e. about the last 45 seconds count

    def __init__(self, saved=None):
        saved = saved if isinstance(saved, dict) else {}
        self.apps = {k: {s: float(n) for s, n in v.items() if s in CHOICES}
                     for k, v in saved.get("apps", {}).items() if isinstance(v, dict)}
        self.examples = [e for e in saved.get("examples", []) if isinstance(e, list) and len(e) == 2][-self.MEMORY:]
        self.windows = OrderedDict()  # recent windows keep their evidence
        self.key = None
        self.rhythm = deque(maxlen=45)
        self.kinds = {}
        self.label, self.conf, self.share = "其他", "弱", 0.
        self.last = None  # (numbers, app) of the current second

    def snapshot(self):
        return dict(apps=self.apps, examples=self.examples[-self.MEMORY:])

    def reset(self):
        self.__init__()

    def _rates(self):
        n = max(1, len(self.rhythm))
        return [sum(r[i] for r in self.rhythm) / n for i in range(5)]

    def _score(self, f, exe, native):
        """Log evidence of this second for every scene."""
        typed, wheel, clicks, drag, moving = self._rates()
        typing = min(1., typed * 2.5)
        scrolling = min(1., wheel * 4)
        self.kinds = page_kinds(f)
        score = {}
        for s in SCENES:
            seen = sum(p * PAGE_TO_SCENE[k].get(s, 0) for k, p in self.kinds.items()) if self.kinds else 1 / len(SCENES)
            score[s] = log(max(.02, seen))
        score["写代码"] += .8 * typing
        score["写文档"] += 2.2 * typing - .9
        score["聊天"] += .7 * typing - .5 * scrolling
        score["填表格"] += .8 * typing + .4 * min(1., clicks * 4)
        score["读长文"] += .4 + .9 * scrolling - 2.2 * typing
        score["刷图文"] += .9 * scrolling - 2.2 * typing
        score["看幻灯片"] -= .8 * typing + .3 * scrolling
        score["看视频"] += 3. * moving - .9 - 2.5 * typing - 1.2 * scrolling
        score["修图设计"] += 2.2 * min(1., drag * 4) - 1.2 * typing - .3
        name = exe.casefold().removesuffix(".exe")
        usual = APP_SCENE.get(name) or native
        if usual in score:
            score[usual] += 6. if usual == "用 AI" else 2.6  # these pages look like a chat or an article
        taught = self.apps.get(app_key(exe), {})
        for s, n in taught.items():
            if s in score:
                score[s] += min(2.4, 1.2 * n)
        if self.kinds:
            x = page_numbers(f)
            for numbers, s in self.examples:
                if s in score and len(numbers) == len(x):
                    gap = sum((a - b) ** 2 for a, b in zip(x, numbers))
                    score[s] += 2.5 * exp(-gap / .12)
            self.last = (x, app_key(exe))
        else:
            self.last = ([], app_key(exe))
        return score

    def tick(self, window, exe, f, *, typed=False, wheel=False, clicks=False, drag=False, moving=False, native=None):
        """One observed second in an ordinary app. `native` is a scene known from the user's app list."""
        key = (window, exe)
        if key != self.key:
            self.key = key
            self.rhythm.clear()
            self.windows.setdefault(key, ({}, 0.))
            self.windows.move_to_end(key)
            while len(self.windows) > 16:
                self.windows.popitem(last=False)
        self.rhythm.append((typed, wheel, clicks, drag, moving))
        now = self._score(f, exe, native)
        total, n = self.windows[key]
        total = {s: self.HALF * total.get(s, 0.) + v for s, v in now.items()}
        n = self.HALF * n + 1
        self.windows[key] = (total, n)
        chance = _spread({s: v / n for s, v in total.items()})
        best = max(chance, key=chance.get)
        if self.label in chance and best != self.label and chance[best] < chance[self.label] + .08:
            best = self.label  # near ties do not flip back and forth
        self.share = chance[best]
        known = bool(self.kinds) or APP_SCENE.get(exe.casefold().removesuffix(".exe")) or native or app_key(exe) in self.apps
        if n < 4 or not known or self.share < .36:
            self.label, self.conf = "其他", "弱"
        else:
            self.label = best
            self.conf = "较强" if self.share >= .68 else "中" if self.share >= .48 else "弱"
        return self.label, self.conf

    def hold(self, label):
        """The user has said once and for all what this app is."""
        self.label, self.conf, self.share = label, "较强", 1.
        self.key = self.last = None

    def leave(self):
        """The app in front is not to be looked at. What was learned stays."""
        self.label, self.conf, self.share = "其他", "弱", 0.
        self.key = self.last = None

    def learn(self, numbers, app, label):
        """One tap from the user counts for this app and for pages that look the same."""
        if label not in CHOICES:
            return
        if app:
            row = self.apps.setdefault(app, {})
            for s in row:
                row[s] *= .8
            row[label] = min(3., row.get(label, 0) + 1)
        if numbers and label in SCENES:
            self.examples = (self.examples + [[[round(v, 3) for v in numbers], label]])[-self.MEMORY:]
        self.windows.clear()
        self.key = None


class GameKind:
    """Trial: tells three game styles apart. Shown only, never used for reminders."""

    def __init__(self):
        self.rows = deque(maxlen=90)
        self.label = ""

    def reset(self):
        self.rows.clear()
        self.label = ""

    def tick(self, s, f, pad):
        if not s.valid:
            return self.label
        self.rows.append((s.rights, max(0, s.skills), max(0, s.move_keys) / 20, s.cursor, s.moving / 20,
                          s.clicks, int(f.aim > 0) if f and f.aim >= 0 else None,
                          f.mid if f and f.change >= 0 else None, f.rim if f and f.change >= 0 else None,
                          int(pad > 0 or s.pad_active > 0)))
        n = len(self.rows)
        if n < 45:
            return self.label
        col = lambda i: [r[i] for r in self.rows if r[i] is not None]
        mean = lambda i: sum(col(i)) / max(1, len(col(i)))
        rights, skills, move, moving, clicks, aim, mid, rim, pad_on = (mean(i) for i in (0, 1, 2, 4, 5, 6, 7, 8, 9))
        hidden = sum(v == 0 for v in col(3)) / n
        scores = {
            "MOBA": min(1, rights / .7) * min(1, skills / .25) * (1 - hidden) * (1 - min(1, move * 1.5)),
            "射击": max(min(1, aim / .35), .8 * hidden * min(1, moving / .35) * min(1, (move + pad_on) / .3)) * (1 - min(1, rights / 3)),
            "竞速": (min(1, rim / .3) * min(1, max(0., 1 - mid / max(.05, rim)) / .45)
                   * (1 - min(1, moving / .3)) * min(1, (move + pad_on) / .4)) if len(col(8)) >= 20 else 0,
        }
        best = max(scores, key=scores.get)
        if scores[best] >= .5:
            self.label = best
        elif scores.get(self.label, 0) < .25:
            self.label = ""
        return self.label
