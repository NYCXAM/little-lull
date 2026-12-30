"""Headless local HTTP+JSON bridge exposing eyecare.core + platform services to Tauri 2.

Binds strictly to 127.0.0.1 with a per-session bearer token (X-EyeCare-Token).
Zero network exposure, zero Qt requirement, full Phase 1-4 engine + Desk persistence.
"""
import argparse
from copy import deepcopy
from datetime import datetime, timedelta
from hashlib import blake2s
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
import secrets
import sys
import threading
import time
from urllib.parse import urlparse

from eyecare.core.beside import Beside, mix, mix_frames, share
from eyecare.core.camera import CAL, ONCE, SCREEN, AppEyes, Camera, border, for_lens
from eyecare.core.audio import PRESET_LABELS, audible
from eyecare.core.daylight import NEAR, daylight, options, settle, sky, zones
from eyecare.core.dimmer import PREVIEW_S, Dimming, parts_of, whole
from eyecare.core.engine import APP_OFF, duration as _secs
from eyecare.core.fight import Fight, Interruption
from eyecare.core.inputs import Baselines, Summary
from eyecare.core.insights import Highlights, dominant, shares
from eyecare.core.live import (
    ELIGIBLE,
    GAMES,
    REMINDED,
    LABEL,
    UNSAFE_PROMPT,
    Live,
    category,
    defaults,
    read,
    save,
    upgrade,
    validate,
)
from eyecare.core.meeting import CASUAL, Meeting, in_call
from eyecare.core.play import PlayOrWatch
from eyecare.core.scenes import CHOICES, GameKind
from eyecare.core.recap import daily_recap, week_picture, weekly_recap
from eyecare.core.retry import Backoff
from eyecare.core.vision import REASONS, Signals, fmt, local_text_density, logical_height
from eyecare.core.workspace import GONE_S, MAX_MINUTES, SLEPT_S, THEMES, Desk
from eyecare.platforms import Availability, MediaUse, backend


SOUND_CODES = tuple(code for code, _ in PRESET_LABELS)
THEME_SOUNDS = ("drop", "wood", "bell", "bowl", "zheng", "cup", "eaves", "icicle", "suikin", "orbit", "flute", "platform")  # default voice of each theme
SHARED_SOUNDS = ("drop", "wood", "bell", "bowl", "drop", "wood", "bowl", "bell", "wood", "bell", "drop", "platform")  # until each had its own
OWN_EXE = "adaptive-eye-care.exe"
SNOOZE_MIN = (5, 10, 15)  # what the card offers; a plain "later" takes the snooze_s of the settings
MODULES = ("pomodoro", "todo", "note", "charts", "camera", "today", "load", "hours", "mix", "rest", "stamina", "actions")
UNSURE_S = 4  # after a click on the other screen, readings may still be from the one before
ASIDE_S = 10  # the other screen is read this much longer after the head turned back
CAMERA_IDLE_OFF_S = 300  # 5 minutes of camera-away + no input on Mac: release camera so display can sleep
AMBIENCE_IDLE_S = 600  # the background sound that plays all the time stops after so long without a key or the pointer
# Why an activity was recognised
WHY_SCENE = {"写代码": "代码的排版，或常用的编程软件", "写文档": "文档页面，在持续打字", "聊天": "一条条的短消息", "用 AI": "常用的 AI 应用，或你标记过的页面",
             "填表格": "整齐的格子和数字", "读长文": "成段的文字，打字很少", "刷图文": "图片和短文字交错",
             "看幻灯片": "大字标题和少量文字", "看视频": "画面一直在变，操作很少",
             "修图设计": "大块画布，在用鼠标拖动"}
# What "restore defaults" covers. The switches of single apps, the capture permission and learned habits stay.
SETTINGS = (
    "strategy", "adaptive_s", "fixed_s", "max_break_s", "min_break_s", "effective_break_s", "return_prompt_s",
    "visual_percent", "pre_due", "auto_end_rest", "post_game", "game_cue", "meeting_quiet", "hourly_adapt", "ml_assist",
    "checkin", "backlight", "game_kind", "sky", "ui_sky", "home_layout", "widget_fullscreen", "pet", "pom_remind", "sound", "rest_sound", "volume", "dim_rest", "motion", "fps", "visual_trial", "capture_games",
    "auto_dim", "dim_by", "dim_max", "dim_games", "camera_auto", "camera_tips", "near_cm", "camera_scene", "update_check",
)
# Load, relative to the target, up to which a focus round keeps reminders back.
POM_LIMIT, POM_LIMIT_ENDING, POM_ENDING_S = 2.0, 2.6, 1200
POM_QUIET_S = 15  # hands off for this long in the break of the pomodoro: the rest has begun
POM_BACK_S = 10  # touched within this time: the user is there, and the next round can begin
MEDIA_EVERY_S = 2  # how often to ask who uses the microphone or a camera
OWN_CAMERA_S = 6  # the system may still report our own camera for so long after it was closed
POM_CARD_S = 60  # how long the card stays when the break has come and the user works on


class HeadlessController:
    """Thread-safe headless runtime driving Live, Signals, Fight, Interruption, Highlights, and Desk."""

    def __init__(self, *, testing=False, demo=False):
        self.lock = threading.RLock()
        self.testing = testing
        self.demo = demo
        self.exiting = False
        self.backend = None
        if not testing:
            try:
                self.backend = backend()
            except Exception:
                self.backend = None
        if self.backend is not None:
            self.data_dir = self.backend.DATA
        else:
            self.data_dir = Path.home() / ".adaptive_eyecare"
        self.pref_path = self.data_dir / "preferences.json"
        self.state_path = self.data_dir / "totals.json"
        self.desk_path = self.data_dir / "desk.json"

        now = datetime.now().replace(microsecond=0)
        saved = read(self.pref_path) if (not testing and self.pref_path.exists()) else None
        c = upgrade(saved) if saved else defaults()
        if self.backend:
            zone = self.backend.time_zone()
            settle(zone)
            if saved and saved.get("city") and c["zone"] == NEAR.get(zone, zone):
                c["zone"] = ""  # the city was at home, so following the computer is the same and keeps up with travel
        history = read(self.state_path) if (not testing and self.state_path.exists()) else {}

        self.live = Live(c, now, history)
        self.signals = Signals(
            now.date(),
            history.get("signals") if history.get("day") == str(now.date()) else None,
            text_baseline=history.get("text_baseline"),
        )
        self.highlights = Highlights()
        self.interruption = Interruption()
        self.fight = Fight(
            now.date(),
            history.get("game", history.get("sf6")) if history.get("day") == str(now.date()) else None,
        )
        self.levels = Baselines()
        self.desk = Desk(None if testing else self.desk_path)
        self._ensure_desk_extensions()
        self.app_exe = "" if testing else os.environ.get("EYECARE_EXE", "")  # set by the desktop shell
        self.startup_error = ""
        self.startup_status = "" if testing else os.environ.get("EYECARE_STARTUP_STATUS", "")
        self.startup_disabled_externally = False
        if sys.platform == "darwin":
            if self.live.c["startup"] and self.startup_status and self.startup_status != "enabled":
                self.startup_disabled_externally = True
        elif self.live.c["startup"]:  # keeps the entry right after the app was moved
            self._set_startup(True)

        self.monitor = None
        self.capture_requested = False
        self.early = None  # (window, reading) from the second of a change of apps
        self.aside = Beside()  # the screen without the window in front, read while the head is turned to it
        self.aside_monitor = None
        self.border, self.beside = .5, ""  # see WindowInfo
        self.aside_part = 0.  # how much of the looking goes there: 0, .5 or 1
        self.aside_exe, self.aside_dpi = "", 96
        self.aside_left = 0  # seconds since the head turned back
        self.aside_health, self.aside_retry = Backoff(), 0.
        self.aside_run, self.aside_seen = False, None  # the last look at it, see _note_aside
        self.blind_s, self.blind_why = 0, ""  # how long the screen has not been read, and why
        self.retry_after = 0.0
        self.off_reason = "off"
        self.capture_health = Backoff()
        self.inputs_health = Backoff()
        self.probe_down = False
        self.game_kind = GameKind()
        self.play = PlayOrWatch()
        self.meeting = Meeting()
        self.talking = False  # what it says, also when the reminders are not to wait for it
        self.media, self.media_age = MediaUse(), MEDIA_EVERY_S  # who uses the microphone or a camera, and how old that is
        self.own_camera_s = OWN_CAMERA_S  # since our own camera was last allowed to be open
        self.playing = False  # a game is in front: the desktop widget lets clicks through to it
        self.watching = self.guessing = False
        self.backlight = self.backend.Backlight() if (self.backend and not testing) else None
        self.dimming = Dimming()  # of the screen that is looked at
        self.dims = {None: self.dimming}  # by screen; None stands for all of them, when they can only be dimmed together
        self.dim_exe = {}  # screen: (program, whether it is a game or fills the screen), as last seen there
        self.screen, self.screens = 0, ()
        self.dim_log = None
        self.dim_names, self.dim_noted = {}, None  # for _note_dimming
        self.unsure = 0  # seconds until readings are surely of the screen in use
        self.shows = {}  # screen: how bright its picture was when it was last read
        self.camera = Camera()
        # Whether the user still has to say if the camera may open this time: "ask", "no" once refused, "" when it may.
        self.camera_answer = "ask" if c["camera"] and not c["camera_auto"] else ""
        self.camera_hold = ""  # why the camera is closed although it is switched on
        self.mac_camera_sleep = sys.platform == "darwin"
        self.camera_away_idle_s = 0  # consecutive seconds on Mac with camera away and no input
        self.camera_sleep_hold = False  # temporarily closed after 5 min away+idle so macOS display can sleep
        self.camera_sleep_away_s = 0  # continued away duration while camera is closed for display sleep
        self.app_eyes = AppEyes(history.get("app_eyes") if c["camera_apps"] else None)
        self.dimmer = self.backend.Dimmer() if (self.backend and not testing) else None

        self.window_id = None
        self.exe = ""
        self.last_app = ""
        self.prev_ctx = "unknown"
        self.prev_busy = False
        self.switch_kind = None
        self.switch_settle = 0
        self.return_active = 0
        self.started_mono = None
        self.deadline_mono = None
        self.end_pending = False
        self.last_save = now
        self.pom_card, self.pom_card_s = "", 0  # "break" when it has come, "back" when it is over and the next round waits; seconds left to show it
        self.pom_rested = False  # in this break of the pomodoro
        self.pom_held = False  # it ran when everything was paused, and goes on with the rest
        self.cleared = []  # last batch of deleted to-dos, for undo
        self.history_60 = []  # up to 60 entries of [effort, bright, text, change, dimmed]
        self.last_values = [None, None, None, None, 0]
        self.last_scene_card = dict(title="等你切到其他应用", evidence="切换后就会开始监测", source="就绪", detail="")
        self.last_toast = None  # latest transient info/chime event {id, kind, title, body}
        self._event_seq = 0
        self.game_process = self.backend.GameProcess() if (self.backend and not testing) else None
        self._stop_ev = threading.Event()
        self._thread = None

    def _ensure_desk_extensions(self):
        d = self.desk.data
        d["widget_modules"] = self._modules(d["widget_modules"])
        saved = d["sounds"]
        known = len(saved) >= 4  # the first four themes; later ones start with their own voice
        d["sounds"] = [
            saved[i] if known and i < len(saved) and saved[i] in SOUND_CODES else voice
            for i, voice in enumerate(THEME_SOUNDS)
        ]
        if not d["voice_rev"]:  # pairs the user made stay; untouched ones get the theme's own voice
            d["sounds"] = [own if kept == old else kept for kept, old, own in zip(d["sounds"], SHARED_SOUNDS, THEME_SOUNDS)]
            d["voice_rev"] = 1
        # First run with per-theme sounds: keep the voice the user already had.
        current = self.live.c.get("sound_preset")
        if not known and not self.testing and self.pref_path.exists() and current in SOUND_CODES:
            d["sounds"][d["theme"]] = current
        self.live.c["sound_preset"] = d["sounds"][d["theme"]]

    def _set_startup(self, enabled):
        self.startup_error = ""
        if not (self.app_exe and self.backend):
            return
        try:
            self.backend.set_startup(enabled, self.app_exe)
        except OSError:
            self.startup_error = "Windows 没有允许修改开机启动项"

    @staticmethod
    def _modules(keys):
        return list(dict.fromkeys(k for k in keys if k in MODULES))

    def _pomodoro_hold(self):
        """Whether the pomodoro keeps break reminders back. Its own break is one already; for a focus round the user decides."""
        mode = self.live.c["pom_remind"]
        if self.desk.on_break or self.desk.waiting:
            return True
        if self.desk.deadline is None and not self.pom_held or mode == "always":
            return False
        if mode == "never":
            return True
        st = self.live.stamina_state()
        limit = POM_LIMIT_ENDING if self.desk.left <= POM_ENDING_S else POM_LIMIT
        return st["load"] < limit * st["effective_target"]

    def _pom_note(self, outcome):
        """How the break of the pomodoro was taken, for the list of what works as a reminder."""
        self.live.timing.record("pomodoro_end", outcome)
        self.live.archive.record_prompt(self.live.u.now, "pomodoro_end", outcome)

    def _pom_rest(self, how, since=0):
        """The rest within the break of the pomodoro begins, or began a few seconds ago."""
        m = self.live
        m.pomodoro_rest(self.desk.total, how, since)
        if not m.rest:
            return
        self.started_mono = self.deadline_mono = None  # the pomodoro has the clock
        self.end_pending, self.return_active, self.pom_card = False, 0, ""
        if not self.pom_rested:
            self.pom_rested = True
            self._pom_note("accept")

    def _follow_meeting(self, ctx, elapsed):
        """While others use the microphone or a camera, somebody is probably talking to somebody."""
        self.own_camera_s = 0 if self.live.c["camera"] and not self.camera_hold else self.own_camera_s + elapsed
        c = self.live.c
        if not (c["meeting_quiet"] or c["rest_sound"] == "always") or not self.backend:
            self.meeting, self.media, self.talking = Meeting(), MediaUse(), False
            return False
        self.media_age += elapsed
        if self.media_age >= MEDIA_EVERY_S:
            self.media_age = 0
            try:
                use = self.backend.media_use(self.own_camera_s < OWN_CAMERA_S)
            except Exception:
                use = None  # the reminders go on as without it
            self.media = use if isinstance(use, MediaUse) else MediaUse()
        # Voice chat in a game is part of the game, which has reminders of its own.
        self.talking = self.meeting.tick(in_call(self.media), elapsed) and (ctx not in GAMES or self.guessing)
        return self.talking and c["meeting_quiet"]

    def ambience(self, now):
        """Whether the surroundings of the theme play now: in a rest, or all the time the computer is in use."""
        m = self.live
        if m.paused or m.c["rest_sound"] == "off" or self.talking or m.ctx in ("locked", "sleep") or not audible(m.c, now):
            return False
        # One that began by itself may have nobody there to hear it, and after a rest the reminder sound has the word.
        if m.rest and m.pom_rest != "quiet" and not m.milestone:
            return True
        # Nobody may be there any more, and a computer that plays something does not go to sleep.
        return m.c["rest_sound"] == "always" and self.interruption.quiet < AMBIENCE_IDLE_S

    def _end_pom_rest(self, back=0):
        m = self.live
        if m.pom_rest:
            if m.end_pomodoro_rest(back) and m.last_break["effective"]:
                self.signals.round.clear()
            self.return_active = 0
            self.persist()

    def _hold_pomodoro(self, hold):
        """Pausing stops the pomodoro too, as its own button does, and going on starts it again."""
        d = self.desk
        if hold:
            self.pom_held = d.deadline is not None or d.auto_paused
            if d.deadline is not None:
                self._end_pom_rest()
                d.toggle()
            d.auto_paused = False
            self.pom_card = ""
        elif self.pom_held:
            self.pom_held = False
            if d.deadline is None:
                d.toggle()

    def _leave_break(self, outcome):
        """Out of the break by hand. What there was of a rest counts."""
        self._end_pom_rest()
        if self.desk.on_break and not self.pom_rested:
            self._pom_note(outcome)
        self.pom_card = ""

    def _tick_pomodoro(self, gap, locked):
        m, d = self.live, self.desk
        if d.on_break and not m.rest and SLEPT_S <= gap < d.left + GONE_S:
            self._pom_rest("quiet")  # the computer slept, and nobody looked at it
        turned = d.tick(bool(m.rest), away=locked, gap=gap)
        if turned == "break":
            m.withdraw()  # one reminder is enough
            self.pom_card_s, self.pom_rested = POM_CARD_S, False
            self._pom_note("shown")
            self._emit_event("pomodoro_break", "该休息了", sound=None if m.meeting else "start")
        elif turned == "focus":
            if m.pom_rest:
                m.timer_elapsed()
            self._emit_event("pomodoro_back", "休息够了", sound=None if m.meeting else "finish")
        elif turned == "gone":
            self._end_pom_rest()
        m.pom_hold = self._pomodoro_hold()

    def _follow_pomodoro(self, ctx, active):
        """Whether the user rests in the break, and is back after it."""
        m, d = self.live, self.desk
        quiet = 0 if active else self.interruption.quiet
        if d.on_break and not m.pom_rest:
            spent = d.total - d.left
            if m.rest:
                self._pom_rest("asked")
            elif ctx == "locked" or self.camera.presence == "away":
                self._pom_rest("quiet")
            elif min(quiet, spent) >= POM_QUIET_S and ctx in ELIGIBLE | {"assistant"} and not m.meeting:  # a film is no rest, and listening to others neither
                self._pom_rest("quiet", since=min(quiet, spent))
        elif d.waiting and not m.rest and not m.paused and quiet < POM_BACK_S and ctx not in UNSAFE_PROMPT | {"unknown"}:
            d.toggle()

    def _show_pomodoro(self, ctx, exe):
        """The card of the pomodoro, in ordinary apps only. Elsewhere there is the sound."""
        d = self.desk
        self.pom_card_s = max(0, self.pom_card_s - 1)
        card = "back" if d.waiting else "break" if d.on_break and not self.live.rest and self.pom_card_s else ""
        if card and ctx == "unknown":  # in the middle of a change of windows
            return
        self.pom_card = card if card and ctx in ELIGIBLE and not self.live.meeting and self.can_deliver(exe) else ""

    def _game_chime(self):
        """A short sound is the only reminder that reaches a game which has the screen to itself."""
        if not audible(self.live.c, self.live.u.now):
            return False
        self._emit_event("game_cue", sound="start")
        return True

    def _remember_sound(self, code):
        """Pair a reminder voice with the current theme."""
        if code in SOUND_CODES:
            self.desk.data["sounds"][self.desk.data["theme"]] = code
            self.desk.write()

    def _note_sound(self, what):
        """When this app made which sound. Kept here on the computer, the last few hundred only."""
        if self.testing:
            return
        path = self.state_path.with_name("sounds.log")
        try:
            lines = path.read_text(encoding="utf-8").splitlines()[-299:] if path.exists() else []
            path.write_text("\n".join([*lines, f"{datetime.now():%m-%d %H:%M:%S} {what}"]) + "\n", encoding="utf-8")
        except OSError:
            pass  # a note, nothing depends on it

    def _note_dimming(self, now, ctx, seen):
        """Only with EYECARE_DIM_LOG set, or a file DIM_LOG beside this folder, for looking into a fault: what each screen was dimmed to and from which numbers.
        Stays on this computer, no names, titles or pictures, and nothing older than two days."""
        if self.dim_log is None:
            self.dim_log = Path(__file__).resolve().parents[1].joinpath("DIM_LOG").exists() and not self.testing
        if not (self.dim_log or os.environ.get("EYECARE_DIM_LOG")):
            return
        # A small number stands for each program, so that a change of it can be seen and nothing else.
        names = self.dim_names
        n = lambda exe: names.setdefault(exe, len(names)) if exe else None
        row = dict(use=self.screens.index(self.screen) if self.screen in self.screens else None, app=n(self.exe), part=self.aside_part, unsure=self.unsure, ctx=ctx,
                   to=[round(d.target, 4) for d in self.dims.values()], why=[d.cause for d in self.dims.values()], state=[d.state for d in self.dims.values()])
        since = self.dim_noted[1] + 1 if self.dim_noted and self.dim_noted[0].get("use") == row["use"] else 0
        if self.dim_noted and self.dim_noted[0] == row and since > 10 and since % 60:
            self.dim_noted = row, since
            return
        self.dim_noted = row, since
        r = lambda v: None if v is None else round(v, 3)
        f, a = self.signals.cached, self.aside.cached
        row = dict(at=f"{now:%m-%d %H:%M:%S}", **row, shown=[r(d.shown) for d in self.dims.values()], page=[r(d.page) for d in self.dims.values()],
                   whole=[r(d.whole) for d in self.dims.values()], here=r(whole(f)) if f else self.signals.status, beside=r(whole(a)) if a else None,
                   head=self.camera.side if self.camera.now else None, read=[r(v) for v in self.camera.read or ()], room=r(seen["room"]), eyes=r(seen["eyes"]), load=r(seen["load"]),
                   lamps=[[m[2], m[4]] for m in list(getattr(getattr(self.dimmer, "lamps", None), "now", {}).values())] if self.dimmer else None)
        path = self.state_path.with_name("dimming.log")
        try:
            if path.exists() and (time.time() - path.stat().st_ctime > 2 * 86400 or path.stat().st_size > 3_000_000):
                path.unlink()
            with path.open("a", encoding="utf-8") as out:
                out.write(json.dumps(row, ensure_ascii=False) + "\n")
        except (OSError, TypeError):
            pass

    def _emit_event(self, kind, title="", body="", sound=None):
        self._event_seq += 1
        self.last_toast = dict(id=self._event_seq, kind=kind, title=title, body=body, sound=sound, ts=time.time())

    def start_background(self):
        if self.testing:
            return
        if self.live.c.get("capture_authorized") and self.live.c.get("capture_start"):
            self._start_monitor()
        self._thread = threading.Thread(target=self._run_loop, name="eyecare-probe", daemon=True)
        self._thread.start()

    def stop(self):
        self.exiting = True
        self._stop_ev.set()
        with self.lock:
            if self.dimmer:
                self.dimmer.close()  # first: a monitor keeps what it was told, and the shell does not wait for long
            self._stop_monitor()
            if self.backlight:
                self.backlight.close()
            if self.game_process:
                try:
                    self.game_process.close()
                except Exception:
                    pass
            self.persist()
            self.desk.write()

    def _run_loop(self):
        while not self._stop_ev.is_set():
            if self.backend is None or self.demo:
                self._tick_fallback()
                self._stop_ev.wait(1.0)
                continue
            try:
                with self.backend.input_session() as read_sample:
                    self.probe_down = False
                    last_wall = last_mono = None
                    while not self._stop_ev.is_set():
                        before, after, s, changes, slot = read_sample()
                        now_exact = datetime.now()
                        wall = now_exact.replace(microsecond=0)
                        mono = time.monotonic()
                        if last_wall is not None and last_mono is not None:
                            dm = mono - last_mono
                            expected = last_wall + timedelta(seconds=1)
                            if 0.5 <= dm <= 1.45 and abs((now_exact - expected).total_seconds()) <= 0.85:
                                wall = expected
                        last_wall, last_mono = wall, mono
                        with self.lock:
                            self.sample((wall, before, after, s, changes, slot))
            except Exception:
                self.probe_down = True
                wait_s = max(1.0, self.inputs_health.fail(time.monotonic()) - time.monotonic())
                self._tick_fallback()
                self._stop_ev.wait(min(wait_s, 2.0))

    def _tick_fallback(self):
        now = datetime.now().replace(microsecond=0)
        with self.lock:
            exe = ""
            if self.backend is not None:
                try:
                    exe = self.backend.foreground_exe()
                except Exception:
                    exe = ""
            if now > self.live.u.now:
                self.sample((now, exe, exe, Summary(0, 0, 0, 0, 1), -1, -1))

    def _start_monitor(self):
        if self.monitor or not self.backend or not self.live.c.get("capture_authorized"):
            return
        if self.backend.capture_stopped():
            self.off_reason = self.signals.status = "已急停 · 移除 STOP 后需手动开启"
            return
        try:
            self.monitor = self.backend.Monitor(self.live.c)
            self.off_reason = "waiting"
            self.capture_requested = True
            self.signals.status = "正在开始"
        except OSError:
            self._stop_monitor(retry=True)
            self.off_reason = self.signals.status = self.backend.CAPTURE_HELP

    def _stop_monitor(self, *, retry=False, protected=False):
        self.highlights.reset()
        self.capture_requested = retry
        self.retry_after = self.capture_health.fail(time.monotonic()) if retry and not protected else 0.0
        self._stop_aside()
        if self.monitor:
            try:
                self.monitor.close()
            except Exception:
                pass
            self.monitor = None
        self.signals.clear()
        self.off_reason = "off"
        self.signals.status = "采样关闭"

    def _stop_aside(self):
        if self.aside_monitor:
            try:
                self.aside_monitor.close()
            except Exception:
                pass
        self.aside_monitor = None
        self.aside.clear()
        self.aside_part, self.aside_exe = 0., ""

    def _look_aside(self, now, ctx, state, s):
        """Read the other screen too while the camera sees the head turned to it. Without a camera nothing changes."""
        c, cam, part = self.live.c, self.camera, 0.
        if state:
            self.border, self.beside = state.border, state.beside
        pointed = s.valid and (s.clicks or s.moving >= 2 or getattr(s, "scroll", 0) > 0) and state and state.pointer is not None
        cam.handle(state.pointer if pointed else state.primary if state and s.valid and s.releases else None)
        allowed = (
            c["camera"] and "side" in c["camera_cal"] and self.capture_requested and not self.probe_down
            and not cam.testing and not self.live.rest and ctx in ELIGIBLE | {"video", "assistant"}
        )
        if allowed and cam.presence == "here":
            part = share(cam.side, state.primary if state else True)
        self.aside_left = 0 if part else self.aside_left + 1
        mono = time.monotonic()
        if self.aside_monitor and not self.aside_monitor.running():
            self._stop_aside()
            self.aside_retry = self.aside_health.fail(mono)
        if self.aside_monitor and (not allowed or self.aside_left > ASIDE_S):
            self._stop_aside()
        if part and not self.aside_monitor and mono >= self.aside_retry and not self.backend.capture_stopped():
            try:
                self.aside_monitor = self.backend.Monitor(c, beside=True)
            except OSError:
                self.aside_retry = self.aside_health.fail(mono)
        if not self.aside_monitor:
            self.aside_part = 0.
            return
        sample, owner = self.aside_monitor.sample(), self.aside_monitor.owner
        self.aside_exe, self.aside_dpi = self.backend.owner_of(owner) if owner else ("", 96)
        if self.unsure:
            sample = (0, None, "switching")
        elif self._off(self.aside_exe, "watch"):
            sample = (0, None, "shared_display")
        if sample[1]:
            self.aside_health.success(mono)
        self.aside.tick(sample, owner, self.live._is_night(now) or not daylight(c, now)[0],
                        baseline=self.signals.text_baseline, dpi=self.aside_dpi, backlight=self._light(beside=True))
        self.aside_part = part if self.aside.known else 0.  # until it answers, the screen in use stands for both

    def _in_view(self):
        """(rates, frame) of what the eyes are on: the screen in use, the other one, or half of each."""
        part, side = self.aside_part, self.aside
        if part == 1:
            return side.rates, side.cached
        if part:
            return mix(self.signals.rates, side.rates, part), mix_frames(self.signals.exposure, side.cached, part)
        return self.signals.rates, self.signals.exposure

    def _note_aside(self, aside, now):
        """How long the other screen was looked at last, and what was on it: by the time anybody can read the card
        about it, the head is back at the main screen."""
        if aside:
            if not self.aside_run:
                self.aside_seen = dict(seconds=0, title="", at=now)
            self.aside_run = True
            self.aside_seen |= dict(seconds=self.aside_seen["seconds"] + 1, at=now)
        else:
            self.aside_run = False

    def _may_tell(self, ctx, exe, state):
        """Whether a word from the camera disturbs nobody. Our own window counts too: this is where people try it out."""
        if ctx == "assistant" or ctx == "video" and not (state and state.full):
            return self.enabled() and not self.exiting and not self._off(exe, "remind") and self._allowed_shell() == Availability.AVAILABLE
        return ctx in ELIGIBLE and self.can_deliver(exe)

    def _name_beside(self, wheel):
        """What is going on over there. The hands stay with the window in front, so they say nothing about it."""
        m, exe = self.live, self.aside_exe
        if self.backend:
            self.backend.count_game_keys(False)
        kind = m.c["app_kinds"].get(exe)
        if not exe or not self.aside.cached or self._off(exe, "watch") or kind == "游戏":
            m.scenes.leave()
            return None
        if kind:
            m.scenes.hold(kind)
            return kind, "较强"
        native = dict(code="写代码", pdf="读长文", video="看视频").get(category(exe, m.c))
        return m.scenes.tick(self.aside.owner, exe, self.aside.cached, wheel=wheel, moving=self.aside.moving, native=native)

    def _allowed_shell(self):
        if self.backend is None:
            return Availability.AVAILABLE
        try:
            return self.backend.notification_state()
        except Exception:
            return Availability.AVAILABLE

    def enabled(self):
        c = self.live.c
        return not self.live.focus_left and not self.live.paused and c["enabled"] and c["ceiling"] != "off"

    def can_deliver(self, exe):
        if not self.enabled() or self.exiting:
            return False
        if self.backend is None:
            return True
        if not exe or category(exe, self.live.c) not in REMINDED or self._off(exe, "remind"):
            return False
        shell = self._allowed_shell()
        if shell not in (Availability.AVAILABLE, Availability.BUSY):
            return False
        return self.live.ctx not in UNSAFE_PROMPT and self.backend.foreground_exe() == exe

    def elapsed_rest(self):
        if self.live.pom_rest:
            return max(0, self.live.t - self.live.rest[1])
        return int(max(0, time.monotonic() - self.started_mono)) if self.started_mono is not None else 0

    def _off(self, exe, what):
        """Whether the user switched this off for the app."""
        return what in self.live.c["app_off"].get(exe, ())

    def _beside(self):
        """The screen without the window in front, None unless there are exactly two."""
        return next((s for s in self.screens if s != self.screen), None) if len(self.screens) == 2 else None

    def _glow(self):
        """The light of all screens together, as at the calibration, when all of them turn white. It must not depend on which
        one is in use: the room would seem to change with every click. None with a single one. The main one counts twice, as
        the camera stands on it."""
        beside = self._beside()
        for screen, f in ((self.screen, self.signals.cached), (beside, self.aside.cached if self.aside_part else None)):
            if f and screen in self.screens and not self.unsure:
                self.shows[screen] = whole(f)
        if len(self.screens) < 2:
            return None
        light = weight = 0.
        for i, screen in enumerate(self.screens):
            level, w = self.backlight_level(), 1 if i else 2
            shown = self.dims.get(screen, self.dimming).shown
            light += w * self.shows.get(screen, SCREEN) * (1 if level is None else level) * (1 - shown)
            weight += w
        return light / weight

    def _light(self, beside=False):
        """The monitor setting as it reaches the eyes, None when unknown. Of the screen in use, or the one beside it."""
        screen = self._beside() if beside else self.screen
        level = self.backlight_level()
        return None if level is None else level * (1 - self.dims.get(screen, self.dimming).shown)

    def _dim(self, now, ctx, exe, shell_state, state=None):
        """Darken the screens while they are too bright for the evening or, with a camera, for the room. The lamps of the
        monitors go by the picture on each; one that is not in use keeps to what was last seen there."""
        m, c = self.live, self.live.c
        full = ctx in GAMES | {"busy"} or shell_state != Availability.AVAILABLE
        if ctx == "missing" and not self.dimming.preview:
            return  # a second got lost, nothing changed on the screen
        cam = self.camera
        hold = "off" if not c["auto_dim"] else "paused" if m.paused or cam.testing or ctx in ("locked", "sleep") else ""
        part, small = self.aside_part, bool(state and state.part < .15)
        if self.signals.cached and self.signals.cached.rest >= 0:
            small = False  # the rest of the screen was measured with it
        st = m.stamina_state()
        room = None if sys.platform == "darwin" else cam.lit()
        seen = dict(night=m._is_night(now), dark=not daylight(c, now)[0], load=st["load"] / max(1, st["effective_target"]),
                    room=room, eyes=cam.strain()[0] if cam.strain()[1] >= .5 else None)
        lamp, frozen = getattr(self.dimmer, "lamp", False), getattr(self.dimmer, "frozen", False)
        by_lamp = c["dim_by"] == "lamp"
        apart = by_lamp and self.screen in self.screens and not getattr(self.dimmer, "refused", False)
        names = self.screens if apart else (None,)
        if set(self.dims) != set(names):
            preview = self.dimming.preview
            self.dims = {s: self.dims.get(s) or Dimming() for s in names}
            self.dim_exe = {s: v for s, v in self.dim_exe.items() if s in names}
            for d in self.dims.values():
                d.preview = max(d.preview, preview)
        for s, d in self.dims.items():
            d.lamp, d.frozen = lamp, s in frozen if frozen and apart else bool(frozen)

        def held(app, busy):
            return hold or ("app" if self._off(app, "dim") else "full" if busy and not c["dim_games"] else "")

        if apart:
            beside = self._beside()
            self.dim_exe[self.screen] = exe, full
            if part and self.aside_exe:
                self.dim_exe[beside] = self.aside_exe, False
            each = {}
            here, side = parts_of(self.signals.cached), parts_of(self.aside.cached) if part else []
            for s, d in self.dims.items():
                page, fresh = (here, not small) if s == self.screen else (side, bool(side))
                f = None if self.unsure else self.signals.cached if s == self.screen else self.aside.cached if part else None
                if s == self.screen and small:
                    f = None
                if not f:
                    page, fresh = [], False
                app, busy = self.dim_exe.get(s, ("", False))
                each[s] = d.tick(c, hold=held(app, busy), page=page, app=app, small=not fresh, whole=whole(f) if f else None, used=s == self.screen, keep=True, monitor=self.backlight_level(), **seen)
            self.dimming = self.dims[beside if part == 1 and beside else self.screen]
            if self.dimmer:
                self.dimmer.set(self.dimming.shown, pointer=not full, lamp=True, each=each)
            return self._note_dimming(now, ctx, seen)
        if len(self.screens) > 1:
            part = 0  # all of them change together, so a look at the other one must not change this one; using it does
        side = self.aside.cached if part and not self.unsure else None
        here = self.signals.cached if part < 1 and not self.unsure else None
        all_of_it = [(w, whole(f)) for w, f in ((1 - part, here), (part, side)) if w and f]
        if small and not part:
            all_of_it = []
        page = parts_of(here, 1 - part if side else 1.) + parts_of(side, part if here else 1.)
        self.dimming = self.dims[None]
        amount = self.dimming.tick(
            c, hold=held(exe, full) or (held(self.aside_exe, False) if part else ""), page=page, monitor=self.backlight_level(),
            app=self.aside_exe if part == 1 else exe, small=small and not part or self.unsure > 0, keep=True,
            whole=sum(w * v for w, v in all_of_it) / sum(w for w, _ in all_of_it) if all_of_it else None, **seen)
        if self.dimmer:
            self.dimmer.set(amount, pointer=not full, lamp=by_lamp)
        self._note_dimming(now, ctx, seen)

    def _camera_wait(self, ctx, exe):
        """Why the camera has to be closed at the moment, "" when it may run."""
        m = self.live
        if self.camera_answer:
            return self.camera_answer
        off = m.c["app_off"]
        if exe != OWN_EXE and "camera" in off.get(exe, ()):
            return "app"
        wanted = {app for app, what in off.items() if "camera_open" in what}
        if wanted:
            if self.backend and (m.u.now.second % 2 == 0 or self.camera_hold != "app"):
                self.camera_running = wanted & self.backend.running_apps()
            if getattr(self, "camera_running", None):
                return "app"
        if self.camera.testing:
            return ""
        return "paused" if m.paused else "locked" if ctx in ("locked", "sleep") else "rest" if m.rest else ""

    def _watch_eyes(self, ctx, exe, active, state, front=""):
        """Count the last report of the camera window, if there is one. `exe` is what is looked at, `front` the window in use."""
        c, cam = self.live.c, self.camera
        base_hold = self._camera_wait(ctx, front or exe) if c["camera"] else "off"
        if base_hold:
            self.camera_away_idle_s = 0
            self.camera_sleep_hold = False
            self.camera_sleep_away_s = 0
            self.camera_hold = base_hold
            if cam.now:
                cam.clear()
            return
        if self.camera_sleep_hold:
            if active:
                self.camera_sleep_hold = False
                self.camera_away_idle_s = 0
                self.camera_sleep_away_s = 0
            else:
                self.camera_sleep_away_s += 1
                self.camera_hold = "idle"
                if cam.now:
                    cam.clear()
                return
        self.camera_hold = ""
        frame = self._in_view()[1] if self.aside_part else self.signals.cached
        cam.tick(
            c, time.monotonic(), active=active, page=(frame.p10 + frame.median + frame.p90) / 3 if frame else None,
            monitor=self.backlight_level(), dimmed=self.dimming.shown, glow=self._glow(),
            text=frame.height if frame and frame.text >= .12 and not self.aside_part else None, dpi=getattr(state, "pitch", 0) or 0)
        if c["camera_apps"] and cam.second and exe and exe != OWN_EXE and ctx in ELIGIBLE | GAMES | {"video", "busy"} and not self._off(exe, "watch"):
            self.app_eyes.add(exe, *cam.second)
        if self.mac_camera_sleep:
            if cam.presence == "away" and not active and not cam.testing:
                self.camera_away_idle_s += 1
                if self.camera_away_idle_s >= CAMERA_IDLE_OFF_S:
                    self.camera_sleep_hold = True
                    self.camera_sleep_away_s = cam.away_s
                    self.camera_hold = "idle"
                    if cam.now:
                        cam.clear()
            else:
                self.camera_away_idle_s = 0

    def _keep_cal(self, cal, others):
        self.live.c.update(camera_cal=cal, camera_cals=others)
        if not self.testing:
            save(self.pref_path, self.live.c)

    def camera_report(self, data):
        """From the camera window, once a second. The answer says whether the camera may be open."""
        with self.lock:
            c = self.live.c
            if c["camera"] and not self.camera_hold:
                lens = data.get("lens") if type(data) is dict else None
                swap = for_lens(c["camera_cal"], c["camera_cals"], lens) if type(lens) is int and CAL["lens"][0] <= lens <= CAL["lens"][1] else None
                if swap:
                    if "lens" in c["camera_cal"]:
                        self.camera.clear()  # measured through the other lens
                    self._keep_cal(*swap)
                self.camera.report(data, time.monotonic())
            stats_path = os.environ.get("EYECARE_CAMERA_STATS", "")
            if stats_path and type(data) is dict:
                try:
                    with open(stats_path, "a", encoding="utf-8") as fh:
                        fh.write(
                            json.dumps(
                                {
                                    "ts": round(time.time(), 3),
                                    "state": data.get("state"),
                                    "diag": data.get("diag"),
                                    "face": data.get("face"),
                                    "blinks": data.get("blinks"),
                                    "cm": data.get("cm"),
                                    "luma": data.get("luma"),
                                    "dark": data.get("dark"),
                                    "person": data.get("person"),
                                },
                                ensure_ascii=False,
                            )
                            + "\n"
                        )
                except OSError:
                    pass
            out = dict(run=bool(c["camera"] and not self.camera_hold), why=self.camera_hold, cal=c["camera_cal"], border=border(c["camera_cal"], c["camera_edges"], self.border))
            if stats_path:
                out["diag"] = True
            return out

    def persist(self):
        if self.testing:
            return
        try:
            save(
                self.state_path,
                self.live.snapshot()
                | {
                    "signals": dict(self.signals.today),
                    "text_baseline": self.signals.text_baseline.snapshot(),
                    "game": dict(self.fight.counts),
                }
                | ({"app_eyes": self.app_eyes.rows} if self.live.c["camera_apps"] else {}),
            )
            self.last_save = self.live.u.now
        except OSError:
            pass

    def _observe(self, now, ctx, exe, s, pad, level, *, full=False, shell_state=Availability.AVAILABLE, dpi=96):
        c = self.live.c
        game_block = ctx in GAMES and not c["capture_games"]  # full screen alone is not known yet here
        # Busy only says that something covers a screen, perhaps not the one in use. The window in front is still fair.
        safe_shell = shell_state in (Availability.AVAILABLE, Availability.BUSY) or (
            full and shell_state == Availability.FULLSCREEN
        )
        blocked = (
            not safe_shell
            or game_block
            or ctx in {"locked", "missing", "muted"}
            or (ctx == "unknown" and not self.monitor)
            or self._off(exe, "watch")
        )
        if self.monitor and (blocked or not self.monitor.running()):
            running = self.monitor.running()
            reason = "system_busy" if blocked and running else self.monitor.sample()[2]
            retry = (
                reason not in ("capture_disabled", "sustained_overhead", "excluded_app", "invalid_exclusions", "missing_exclusions", "screen_permission")
                and (not self.backend or not self.backend.capture_stopped())
            )
            suspended = blocked and running and retry
            self._stop_monitor(retry=retry, protected=suspended)
            self.off_reason = self.signals.status = "等待可以分析的应用" if suspended else REASONS.get(reason, reason)
        if (
            self.capture_requested
            and not self.probe_down
            and not self.monitor
            and ctx in ELIGIBLE | GAMES | {"busy", "assistant"}
            and not blocked
            and time.monotonic() >= self.retry_after
        ):
            self._start_monitor()
        sample = self.monitor.sample(self.window_id) if self.monitor else (0, None, self.off_reason)
        # The first reading of a new window may come in the second of the change, which does not count. On a still page
        # nothing but "no update" follows, so it is kept for the next second.
        kept, self.early = self.early, None
        if ctx == "unknown" and sample[1]:
            self.early = self.window_id, sample[1]
        elif sample[2] == "no_update" and kept and kept[0] == self.window_id and not self.signals.cached:
            sample = (sample[0], kept[1], "")
        if sample[1] or sample[2] == "no_update":
            self.capture_health.success(time.monotonic())
        night = (now.hour - c["night_start"]) % 24 < (c["night_end"] - c["night_start"]) % 24
        browsers = self.backend.BROWSERS if self.backend else set()
        front = "浏览器" if exe in browsers else LABEL.get(ctx, "其他应用")
        if self._off(exe, "watch"):
            sample = (0, None, "应用已排除")
        self.signals.tick(
            now,
            "rest" if self.live.rest else ctx,
            level,
            s,
            pad,
            getattr(s, "scroll", -1),
            sample,
            front,
            night or not daylight(c, now)[0],
            False,
            allow_full=not blocked,
            dpi=dpi,
            backlight=self._light(),
        )
        self.blind_s = 0 if self.signals.cached or not self.capture_requested else self.blind_s + 1
        self.blind_why = (
            "Windows 正在演示或已锁屏" if shell_state == Availability.BLOCKED
            else "有独占全屏的程序在运行" if not safe_shell
            else "已设为玩游戏时不分析画面" if game_block
            else self.signals.status
        )

    def backlight_level(self):
        """0-1 monitor setting, None when unknown. One for all monitors: 76 on one make and 95 on another may be equally
        bright, and whoever has two sets them to look alike. The main one stands for all, or the first that answers."""
        chosen = self.live.c["backlight"]
        if chosen != "auto":
            return dict(low=.3, mid=.65, high=.95)[chosen]
        return self._backlight_read()

    def _backlight_read(self):
        if not self.backlight:
            return None
        return next((v for v in map(self.backlight.of, self.screens) if v is not None), self.backlight.level) if len(self.screens) > 1 else self.backlight.level

    @staticmethod
    def _as_told(asked, ctx, kind, full):
        """Typing in full screen or a resting game pad looks like play. An app the user has named is not guessed at."""
        if ctx not in ("immersive", "busy", "video"):
            return ctx
        if kind == "游戏":
            return asked if asked in GAMES else ctx
        if not kind or asked not in ELIGIBLE:
            return ctx  # asked "busy": Windows itself reports a presentation or an exclusive full screen
        if kind == "看视频":
            return "busy" if full else "video" if ctx == "video" else asked
        return asked

    def _play_or_watch(self, asked, ctx, exe, s, controller, *, sure):
        """A full screen that moves may be a game or a film: the hands tell. Both are reminded alike,
        so a wrong answer costs a wrong line in the record."""
        self.watching = self.guessing = False
        named = self.live.c["app_kinds"].get(exe)
        if ctx != "immersive" or asked in GAMES or named or sure:
            return ctx
        self.guessing = True
        self.watching = self.play.tick(self.window_id, s, controller=controller) == "视频"
        if self.watching and self.live.game_session_s <= 120:
            self.live.game_session.reset()  # the film passed for a game until the hands had told
        return "busy" if self.watching else ctx

    def _name_scene(self, ctx, exe, s, moving, exp_frame, pad):
        """Fine activity for ordinary apps, game style (trial) for games."""
        m = self.live
        if self._off(exe, "watch") and not self.watching and exe not in m.c["app_kinds"]:
            if self.backend:
                self.backend.count_game_keys(self.guessing)
            m.scenes.leave()
            self.game_kind.reset()
            return None
        if self.watching:
            if self.backend:
                self.backend.count_game_keys(True)  # to notice a game after a film
            return "看视频", "中"
        if ctx in GAMES:
            if self.backend:
                self.backend.count_game_keys(m.c["game_kind"] or self.guessing)
            if m.c["game_kind"]:
                self.game_kind.tick(s, self.signals.frame, pad)
            return None
        if self.backend:
            self.backend.count_game_keys(False)
        if ctx not in ELIGIBLE | {"video"}:
            return None
        self.game_kind.reset()
        kind = m.c["app_kinds"].get(exe)
        if kind:
            m.scenes.hold(kind)
            return kind, "较强"
        native = dict(code="写代码", pdf="读长文", video="看视频").get(ctx)
        return m.scenes.tick(
            self.window_id, exe, exp_frame, typed=bool(s.valid and s.releases), wheel=getattr(s, "scroll", 0) > 0,
            clicks=bool(s.clicks), drag=getattr(s, "drag", 0) >= 3, moving=moving, native=native)

    def sample(self, data):
        now, before, exe, s, pad, slot = data
        if self.exiting:
            return
        if self.backend and not now.second:
            settle(self.backend.time_zone())  # the computer may have travelled
        m = self.live
        # Check rest milestone timer
        if m.rest and self.deadline_mono is not None and time.monotonic() >= self.deadline_mono:
            self.deadline_mono = None
            if m.timer_elapsed():
                self.end_pending = True
                self._emit_event("rest_done", f"已休息 {self.elapsed_rest()} 秒", f"{m.rest[2]['name']} 休息够了，可以再歇一会儿，也可以结束。", sound="finish")
                self.persist()

        self._tick_pomodoro(max(0, int((now - m.u.now).total_seconds())), s.session == 0)

        own = exe == OWN_EXE
        m.quiet_app = self._off(exe, "remind")
        ctx = category(exe, m.c)
        if (
            ctx not in GAMES
            and exe
            and exe not in m.c.get("app_kinds", {})
            and self.backend is not None
            and callable(getattr(self.backend, "is_game_app", None))
            and self.backend.is_game_app(exe) is True
        ):
            ctx = "immersive"
        shell_state = self._allowed_shell()
        desktop_ok = shell_state in (Availability.BUSY, Availability.AVAILABLE)
        system_busy = shell_state in (Availability.BUSY, Availability.FULLSCREEN)
        m.sealed = not desktop_ok
        if s.session != 1:
            ctx = "locked" if s.session == 0 else "missing"
        elif own:
            ctx = "assistant"
        elif before != exe:
            ctx = "unknown"
        elif ctx in ELIGIBLE and not desktop_ok:
            ctx = "busy"
        if before == exe and exe and s.session == 1 and not own:
            self.last_app = exe
        if before != exe or s.session != 1:
            s.valid = 0
        level = self.levels.level(ctx, s, pad)
        window_id = self.backend.foreground_id() if self.backend else 1
        switched = self.exe != exe or self.window_id != window_id
        if switched:
            if not own:
                self.signals.clear()
            self.fight.reset()
            # The card stays put while the user moves between ordinary apps. Taking it down and
            # offering it again on every switch turned one overdue break into dozens of pop-ups.
        self.window_id = window_id
        self.exe = exe
        if m.prompt and (ctx in UNSAFE_PROMPT or m.quiet_app or m.sealed):
            m.withdraw(settle=0)
        previous = m.u.streak
        s.no_pad = slot == -1 and pad < 0
        if (now - m.u.now).total_seconds() > 3:
            ctx, level = "missing", "unknown"
        state = self.backend.snapshot() if self.backend else None
        dpi_now = getattr(state, "dpi", 96) or 96
        self.unsure = max(0, self.unsure - 1)
        if state:
            if state.screen != self.screen and self.screen:
                self.unsure = UNSURE_S
                self.aside.clear()  # what was the other screen is now the one in use
            self.screen, self.screens = state.screen, state.screens
        self._observe(
            now, ctx, exe, s, pad, level,
            full=bool(state and state.window_id == window_id and state.full),
            shell_state=shell_state, dpi=dpi_now,
        )
        moving = not own and self.signals.motion in ("持续大范围变化", "持续局部变化")
        controller = slot >= 0 and (pad > 0 or getattr(s, "pad_active", 0) > 0)
        active = controller or bool(
            s.releases or s.clicks or s.moving or getattr(s, "scroll", 0) > 0
            or getattr(s, "other_active", 0) > 0 or getattr(s, "session_slots", 0) > 0
        )
        asked = ctx
        ctx = self.interruption.tick(
            now, window_id, ctx,
            full=bool(state and state.full), confined=bool(state and state.confined),
            controller=controller, active=active, moving=moving, high=level == "high",
            sticky=m.c["sticky_s"], extra_quiet=m.habits.delay.get(ctx, 0), system_busy=system_busy,
        )
        ctx = self._as_told(asked, ctx, m.c["app_kinds"].get(exe), bool(state and state.full))
        ctx = self._play_or_watch(asked, ctx, exe, s, controller,
                                  sure=bool(state and state.confined) or shell_state == Availability.FULLSCREEN)
        if m.prompt and ctx in UNSAFE_PROMPT:
            m.withdraw(settle=0)
        if ctx == "busy" and shell_state == Availability.FULLSCREEN and state and state.window_id == window_id and state.full:
            ctx = "immersive"
        m.meeting = self._follow_meeting(ctx, max(1, int((now - m.u.now).total_seconds())))
        if ctx in GAMES:
            self.playing = True
        elif before == exe:  # not in the middle of a change of windows
            self.playing = False

        frame = self.signals.frame
        night = (now.hour - m.c["night_start"]) % 24 < (m.c["night_end"] - m.c["night_start"]) % 24
        self._look_aside(now, ctx, state, s)
        rates, exp_frame = self._in_view()
        aside = self.aside_part == 1  # only the other screen is being looked at
        if aside and own:  # our own window is open here, but nobody looks at it
            own, ctx = False, "other"
        self._note_aside(aside, now)
        if aside and self.aside_exe:
            self.last_app = self.aside_exe
        if not own:
            self.highlights.tick(now, night or not daylight(m.c, now)[0], exp_frame if ctx in ELIGIBLE | {"video"} and not m.rest else None)
        frame_moved = bool(frame and (frame.change > 0 or frame.cluster > 0))
        resumed = bool(active or (switched and window_id) or frame_moved)
        if ctx in GAMES and self.game_process:
            self.game_process.watch(window_id)
        exited = ctx in ELIGIBLE and bool(self.game_process and self.game_process.exited())

        boundary = None
        if switched and ctx in ELIGIBLE and self.prev_ctx in ELIGIBLE:
            self.switch_kind, self.switch_settle = "switch", 0
        elif ctx in ELIGIBLE and self.prev_ctx == "video":
            self.switch_kind, self.switch_settle = "video_pause", 0
        elif ctx in ELIGIBLE and self.prev_ctx in GAMES | {"busy"}:
            self.switch_kind, self.switch_settle = "exit_immersive", 0
        elif ctx not in ELIGIBLE:
            self.switch_kind, self.switch_settle = None, 0
        if self.switch_kind and ctx in ELIGIBLE:
            if not self.interruption.busy and level != "high":
                self.switch_settle += 1
                if self.switch_settle == 2:
                    boundary = self.switch_kind
                    self.switch_kind = None
            else:
                self.switch_settle = 0
        if not boundary and self.prev_busy and not self.interruption.busy and ctx in ELIGIBLE and level != "high":
            boundary = "code_pause" if ctx == "code" or self.signals.scene[0] == "疑似编辑" else "work_pause"
        self.prev_busy = self.interruption.busy
        self.prev_ctx = ctx

        # Auto-complete rest after milestone on 6s sustained return; within a pomodoro any time
        if m.rest and (m.pom_rest or m.milestone and m.c.get("auto_end_rest", True)):
            deliberate = not own and (
                controller or s.releases > 0 or s.clicks > 0 or s.moving >= 2
                or getattr(s, "scroll", 0) > 0 or getattr(s, "session_slots", 0) >= 2
            )
            self.return_active = self.return_active + 1 if deliberate else 0
            if self.return_active >= 6 and m.pom_rest:
                self._end_pom_rest(self.return_active)
            elif self.return_active >= 6:
                actual = max(m.rest[2]["seconds"], self.elapsed_rest() - self.return_active)
                self.return_active = 0
                m.action("complete", elapsed=actual)
                m.add("auto_rest", "complete")
                self.started_mono = self.deadline_mono = None
                self.end_pending = False
                if m.last_break and m.last_break["effective"]:
                    self.signals.round.clear()
                self._emit_event("auto_rest", f"休息结束 · {_secs(actual)}", "你已经回来操作电脑，按实际休息的时间记录。")
        else:
            self.return_active = 0
        self._follow_pomodoro(ctx, active)

        if self.backlight:
            self.backlight.look(window_id, *([self.screens] if self.screens else []))
        fine = None if own or m.rest or ctx == "assistant" else (
            self._name_beside(getattr(s, "scroll", 0) > 0) if aside else self._name_scene(ctx, exe, s, moving, self.signals.exposure, pad))
        dense, small, dpi_seen = self.signals.last_dense, self.signals.last_small, dpi_now
        if aside:
            dpi_seen = self.aside_dpi
            dense, small = self.signals.text_baseline.classify(exp_frame, dpi_seen)[:2] if exp_frame else (False, False)
        actively_typing = self.interruption.busy and (
            level == "high" or sum(k for k, _ in list(self.signals.recent)[-3:]) >= 1
        )
        self._watch_eyes(ctx, self.aside_exe if aside else exe, active, state, front=exe)
        cam = self.camera
        cam_presence = "away" if self.camera_sleep_hold else cam.presence
        cam_away_s = self.camera_sleep_away_s if self.camera_sleep_hold else cam.away_s
        delivery = m.step(
            now, ctx, level, lambda: self.can_deliver(exe),
            rates=rates, resumed=resumed, game_exited=exited,
            still=self.signals.still, effort=self.levels.effort, typing=actively_typing,
            frame=exp_frame, boundary=boundary, dense=dense,
            active_input=active, scene=("未知", "不足", "") if aside else self.signals.scene,
            local_density=local_text_density(exp_frame) if exp_frame else 0.0,
            logical_h=logical_height(exp_frame.height, dpi_seen) if exp_frame else -1.0,
            is_small=small, wheel=bool(getattr(s, "scroll", 0) > 0),
            pad_engaged=bool(controller), quiet_s=self.interruption.quiet, fine=fine,
            presence=cam_presence, away_s=cam_away_s, camera=cam.load() if cam.parts else None,
        )
        if not own and m.ask_eyes(self.interruption.quiet):
            self._emit_event("checkin", "眼睛累吗？")
        self._show_pomodoro(ctx, exe)
        self.fight.tick(now, m.ctx in GAMES and not m.rest, s, pad, slot)
        outcome = m.ring(self.interruption.quiet, self._game_chime) if self.enabled() else None
        if outcome is not None:
            self.fight.counts["shown" if outcome else "blocked"] += 1
        if not m.game_session_s and self.game_process:
            self.game_process.close()
        if not m.rest and self.started_mono is not None:
            self.started_mono = self.deadline_mono = None
            self.end_pending = False
        if previous > 0 and m.u.streak == 0:
            self.signals.round.clear()
            cam.new_round()
        if cam.presence and self._may_tell(ctx, exe, state) and not (m.prompt or m.rest or m.pending_return or m.checkin.pending or m.focus_left or m.pom_hold or m.meeting):
            tip = cam.next_tip()
            if tip and tip["kind"] in ONCE:
                self._keep_cal(m.c["camera_cal"] | dict(asked=1), m.c["camera_cals"])

        self._dim(now, ctx, exe, shell_state, state)

        # Update 60s sparkline buffer
        fallback_slots = getattr(s, "session_slots", 0) if s.valid else 0
        turns = max(0, getattr(s, "turns", 0)) if s.valid else 0
        mouse_s = min(1.25, 0.45 * min(1, s.moving / 18) + 0.80 * min(1, turns / 7))
        kb_s = (min(1, (fallback_slots / 20.0) ** 2.2 * 1.35) if fallback_slots > 0 else min(1, s.releases / 8 + s.clicks / 4 + mouse_s)) if s.valid else None
        pad_s = min(1, pad / 8) if pad >= 0 else None
        act_v = max((v for v in (kb_s, pad_s) if v is not None), default=None)
        seen = exp_frame if aside else exp_frame or self.signals.cached  # a sample a moment late is no gap in the picture
        vals = [
            round(act_v, 3) if act_v is not None else None,
            round(seen.bright, 3) if seen else None,
            round(seen.text, 3) if seen else None,
            round(seen.change, 3) if (seen and seen.change >= 0) else None,
            round(self.dimming.shown, 3),
        ]
        self.last_values = vals
        self.history_60.append(vals)
        if len(self.history_60) > 60:
            self.history_60 = self.history_60[-60:]

        if not own:  # looking at our own window keeps the last app on show
            if aside:
                self.last_scene_card = self._scene_beside(fine, exp_frame, dpi_seen)
                self.aside_seen["title"] = fine[0] if fine and fine[1] != "弱" else self.aside_seen["title"]
            else:
                self.last_scene_card = self._scene_card(ctx, self.signals.exposure, dpi_now)

        if delivery and m.prompt:
            a = m.choice()
            self._emit_event("prompt", f"{a['name']} · {a['seconds']} 秒", self.reason(), sound="start" if audible(m.c, now) else None)
        if delivery or abs((m.u.now - self.last_save).total_seconds()) >= 30:  # the clock may be put back
            self.persist()

    def _scene_card(self, ctx, frame, dpi):
        m = self.live
        scene, conf, evidence = self.signals.scene
        fine, sure = m.scenes.label, m.scenes.conf
        unsure = False
        told = m.c["app_kinds"].get(self.exe)
        if self._off(self.exe, "watch") and not told and ctx in ELIGIBLE:
            return dict(title="不检测这个应用", evidence="只记用眼时间", unsure=False, can_correct=False, source=self.signals.status, detail="")
        if ctx in GAMES:
            title = f"{'游戏' if told == '游戏' else LABEL.get(ctx, '游戏')} · {fmt(m.game_session_s)}"
            why = f"其中 {_secs(m.game_high)}操作很密集"
            if self.game_kind.label:
                why += f"，像是{self.game_kind.label}游戏（测试）"
        elif told and ctx in ELIGIBLE | {"video", "busy"}:
            title, why = told, "你在设置里指定的"
        elif ctx in ELIGIBLE | {"video"} and sure != "弱":
            title = fine
            why = WHY_SCENE[fine]
            if sure == "中":
                why += "，不太确定"
        elif ctx == "video" or ctx == "busy" and self.watching:
            title, why = "看视频", "画面一直在变，操作很少"
        elif scene != "未知":
            title, why = scene.removeprefix("疑似"), evidence
            if conf == "弱":
                why += "，不太确定"
        else:
            unsure = ctx in ELIGIBLE and frame is not None
            title = self.signals.front if self.signals.front != "未知" else LABEL.get(ctx, "日常使用")
            why = "根据当前应用和操作判断" if not frame else "正在观察画面"
        detail = self._line_height(frame, dpi)
        return dict(title=title, evidence=why, unsure=unsure, can_correct=not told and (ctx in ELIGIBLE | {"video"} or self.watching), source=self.signals.status, detail=detail)

    def _aside_card(self):
        """The last look at the other screen, for a while after it."""
        seen = self.aside_seen
        ago = (self.live.u.now - seen["at"]).total_seconds() if seen else 0
        return seen and ago < 1800 and dict(seconds=seen["seconds"], title=seen["title"], now=self.aside_run, ago=round(ago)) or None

    def _line_height(self, frame, dpi):
        if not frame or frame.height <= 0:
            return ""
        usual = f"（你平时约 {self.signals.text_baseline.median_height:.0f}）" if self.signals.text_baseline.ready else ""
        return f"文字行高约 {logical_height(frame.height, dpi):.0f} 像素" + usual

    def _scene_beside(self, fine, frame, dpi):
        """The card while only the other screen is being looked at."""
        told = self.aside_exe in self.live.c["app_kinds"]
        card = dict(unsure=False, can_correct=bool(fine) and not told, source="副屏", detail=self._line_height(frame, dpi))
        if self._off(self.aside_exe, "watch") or not frame:
            return card | dict(title="在看副屏", evidence="那里没有可以分析的画面，只记用眼时间", detail="")
        if not fine or fine[1] == "弱":
            return card | dict(title="在看副屏", evidence="正在观察画面", unsure=True)
        why = "你在设置里指定的" if told else WHY_SCENE[fine[0]] + ("，不太确定" if fine[1] == "中" else "")
        return card | dict(title=fine[0], evidence=f"在副屏上 · {why}")

    def reason(self):
        m = self.live
        used = f"已经连续用眼 {_secs(m.u.streak)}。"
        if m.prompt and m.debrief:
            return m.debrief
        if m.prompt and m.pre_due_note:
            return m.pre_due_note + used + m.debt_note
        if m.debt_note and m.u.debt >= 60:
            return m.debt_note + used
        if m.recovery and m.c["long_breaks"]:
            return "上一轮用眼很久但休息不到 90 秒，这一轮最多 15 分钟就会提醒。" + used
        if m.rest_bonus and m.last_break:
            return f"上次休息了 {_secs(m.last_break['seconds'])}，休息得不错，这一轮可以多用 {m.rest_bonus // 60} 分钟。"
        if m.active:
            parts = list(m.u.contributions().values())[1:]
            why = dominant(m.u)
            if sum(parts) >= 1:
                target = m.policy_config()["adaptive_s"]
                gain = target - m.u.streak - m.comparison()[-1]  # against a round of ordinary use
                note = (f"提醒会早约 {_secs(gain)}" if gain >= 60 else f"整体比较轻松，提醒会晚约 {_secs(-gain)}" if gain <= -60
                        else "和平时差不多")
                return f"连续用眼 {_secs(m.u.streak)}，{why or '有几项都比较费眼'}，{note}。" + m.hourly_note + m.ml_note
            return f"连续用眼 {_secs(m.u.streak)}，目前没有额外负担。"
        return f"连续用眼 {_secs(m.u.streak)}，每 {m.c['fixed_s'] // 60} 分钟提醒一次。"

    def _program(self, name):
        """A program's identifier as it is compared, "" when it cannot be one."""
        resolved = self.backend.resolve_app_input(name) if (self.backend and hasattr(self.backend, "resolve_app_input")) else None
        if isinstance(resolved, str):
            app = resolved
        else:
            app = str(name or "").strip().casefold()
            if app and "." not in app:
                app += ".exe"
        return "" if len(app) > 120 or app == OWN_EXE else app

    def perform(self, action, payload=None):
        p = payload or {}
        with self.lock:
            m = self.live
            if action.startswith("desk_pom_"):
                self.pom_held = False  # what is said to the pomodoro itself counts
            if action == "start_rest" and self.desk.phase == "break":
                if not self.desk.on_break:
                    self.desk.toggle()
                self._pom_rest("asked")
                return dict(ok=bool(m.rest), rest_seconds=self.desk.left)
            elif action in ("complete_rest", "interrupt_rest") and m.pom_rest:
                self._end_pom_rest()
                if self.desk.phase == "break":
                    self.desk.turn("focus")
                elif self.desk.waiting:
                    self.desk.toggle()
                return dict(ok=True)
            elif action == "start_rest":
                if not m.rest and m.choice():
                    m.action("start")
                    dur = m.rest[2]["seconds"]
                    self.started_mono = time.monotonic()
                    self.deadline_mono = self.started_mono + dur
                    self.end_pending = False
                    self.return_active = 0
                    self.persist()
                    return dict(ok=True, rest_seconds=dur)
                return dict(ok=False)
            elif action in ("complete_rest", "interrupt_rest"):
                if m.rest:
                    what = "complete" if action == "complete_rest" else "interrupt"
                    elapsed = self.elapsed_rest() if "elapsed" not in p else int(p["elapsed"])
                    m.action(what, elapsed=elapsed)
                    if m.last_break and m.last_break["effective"]:
                        self.signals.round.clear()
                    self.started_mono = self.deadline_mono = None
                    self.end_pending = False
                    self.return_active = 0
                    self.persist()
                    return dict(ok=True)
                return dict(ok=False)
            elif action == "replace_activity":
                m.replace(p.get("name"))
                self.persist()
                return dict(ok=True, choice=m.choice())
            elif action == "fade":
                m.fade()
                self.persist()
                return dict(ok=True)
            elif action == "snooze":
                minutes = p.get("minutes")
                m.action("snooze", wait=60 * minutes if minutes in SNOOZE_MIN else None)
                self.persist()
                return dict(ok=True)
            elif action == "mark_rested":
                sec = max(15, int(p.get("seconds", 120)))
                note = m.mark_rested(sec, source="manual_natural")
                if m.u.streak == 0:
                    self.signals.round.clear()
                self._emit_event("info", "已记下这次休息", note)
                self.persist()
                return dict(ok=True, note=note)
            elif action == "confirm_return":
                rested = bool(p.get("rested"))
                note = m.confirm_return(rested)
                if rested and m.u.streak == 0:
                    self.signals.round.clear()
                self.persist()
                return dict(ok=True, note=note)
            elif action == "toggle_pause":
                m.paused = not m.paused  # stops the clock as well as the reminders
                if m.paused:
                    m.cancel()
                self._hold_pomodoro(m.paused)
                return dict(ok=True, paused=m.paused)
            elif action == "set_focus":
                mins = max(0, int(p.get("minutes", m.c["focus_minutes"])))
                m.focus(mins)
                self.persist()
                return dict(ok=True, focus_left=m.focus_left)
            elif action == "toggle_capture":
                if self.capture_requested or self.monitor:
                    self._stop_monitor()
                    m.c["capture_start"] = False
                else:
                    m.c["capture_authorized"] = True
                    m.c["capture_start"] = True
                    self._start_monitor()
                if not self.testing:
                    save(self.pref_path, m.c)
                return dict(ok=True, capture_requested=self.capture_requested)
            elif action == "toggle_dark":
                today = str(m.u.now.date())
                m.c["dark_date"] = "" if m.c.get("dark_date") == today else today
                if not self.testing:
                    save(self.pref_path, m.c)
                return dict(ok=True, dark_today=m.c["dark_date"] == today)
            elif action == "eye_feedback":
                if p.get("tired") is None:
                    m.feeling = None
                else:
                    m.eye_feedback(bool(p["tired"]))
                self.persist()
                return dict(ok=True)
            elif action == "rate_prompt":
                m.rate(p.get("timing", "ok"), int(p.get("score", 1)))
                self.persist()
                return dict(ok=True)
            elif action == "annotate_timeline":
                ok = m.annotate_timeline(int(p["entry_id"]), str(p["label"]))
                if ok:
                    self.persist()
                return dict(ok=ok)
            elif action == "correct_scene":
                ok = m.correct_scene(str(p.get("label", "")))
                if ok:
                    self.last_scene_card = self.last_scene_card | dict(
                        title=p["label"], evidence="你告诉我的，下次会记得", unsure=False,
                        pin="" if self.backend and self.last_app in self.backend.BROWSERS else self.last_app)
                    self.persist()
                return dict(ok=ok)
            elif action == "set_app_kind":
                app, kind = self._program(p.get("app")), str(p.get("kind", ""))
                if not app or (kind and kind not in CHOICES):
                    return dict(ok=False, error="app or kind")
                kinds = {k: v for k, v in m.c["app_kinds"].items() if k != app}
                m.change_settings(deepcopy(m.c) | dict(app_kinds=kinds | {app: kind} if kind else kinds))
                if self.monitor or self.aside_monitor:
                    self._stop_monitor(retry=self.capture_requested, protected=True)  # comes back at once, knowing which apps are games now
                if app == self.last_app and kind and self.last_scene_card:
                    self.last_scene_card = self.last_scene_card | dict(
                        title=kind, evidence="你在设置里指定的", unsure=False, can_correct=False, pin="")
                if not self.testing:
                    save(self.pref_path, m.c)
                self.persist()
                return dict(ok=True, app=app)
            elif action == "set_app_off":  # off: what this app is spared; null takes it off the list
                app, off = self._program(p.get("app")), p.get("off")
                if not app or not (off is None or type(off) is list and set(off) <= set(APP_OFF)):
                    return dict(ok=False, error="app or switches")
                rest = {k: v for k, v in m.c["app_off"].items() if k != app}
                change = dict(app_off=rest if off is None else rest | {app: [k for k in APP_OFF if k in off]})
                if off is None:
                    change["app_kinds"] = {k: v for k, v in m.c["app_kinds"].items() if k != app}  # nothing special about it any more
                m.change_settings(deepcopy(m.c) | change)
                if self.monitor or self.aside_monitor:
                    self._stop_monitor(retry=self.capture_requested, protected=True)  # comes back at once, knowing what to leave out
                if not self.testing:
                    save(self.pref_path, m.c)
                self.persist()
                return dict(ok=True, app=app)
            elif action == "preview_dim":
                for d in self.dims.values():
                    d.preview = PREVIEW_S
                return dict(ok=True)
            elif action == "camera_testing":  # a calibration runs: no dimming, no holds, for this many seconds
                self.camera.testing = max(0, min(120, int(p.get("seconds", 60))))
                return dict(ok=True)
            elif action == "camera_answer":  # may it open this time?
                self.camera_answer = "" if p.get("open") else "no"
                return dict(ok=True)
            elif action == "sound_note":
                self._note_sound(str(p.get("what", ""))[:60])
                return dict(ok=True)
            elif action == "camera_tip_done":
                self.camera.tip = None
                return dict(ok=True)
            elif action == "camera_apps_clear":
                self.app_eyes = AppEyes()
                self.persist()
                return dict(ok=True)
            elif action == "checkin":
                if p.get("answer") is None:
                    m.checkin.dismiss()
                    ok = True
                else:
                    ok = m.checkin.answer(int(p["answer"]))
                self.persist()
                return dict(ok=ok)
            elif action == "reset_learning":
                m.reset_learning()
                self.signals.text_baseline.reset()
                self.persist()
                return dict(ok=True)
            elif action == "reset_config":
                base = defaults()
                new_c = deepcopy(m.c) | {k: base[k] for k in SETTINGS}
                self.desk.data["sounds"] = list(THEME_SOUNDS)
                new_c["sound_preset"] = THEME_SOUNDS[self.desk.data["theme"]]
                m.change_settings(new_c)
                if not self.testing:
                    save(self.pref_path, new_c)
                self.desk.write()
                self.persist()
                return dict(ok=True)
            elif action == "save_config":
                new_c = deepcopy(m.c)
                updates = p.get("config", {})
                new_c.update(updates)
                validate(new_c)
                m.change_settings(new_c)
                if not new_c["camera"]:
                    self.camera = Camera()
                if "camera" in updates:
                    self.camera_answer = ""  # switched on by hand: it opens now
                    self.camera_away_idle_s = 0
                    self.camera_sleep_hold = False
                    self.camera_sleep_away_s = 0
                if not new_c["camera_apps"]:
                    self.app_eyes = AppEyes()  # switched off means gone, not only hidden
                if "startup" in updates and sys.platform != "darwin":
                    self._set_startup(new_c["startup"])
                if not self.testing:
                    save(self.pref_path, new_c)
                if "sound_preset" in updates:
                    self._remember_sound(new_c["sound_preset"])
                self.persist()
                return dict(ok=True)
            elif action == "sync_startup":
                status = str(p.get("status", ""))
                error = str(p.get("error", ""))
                self.startup_status = status
                self.startup_error = error
                if "startup" in p:
                    new_c = deepcopy(m.c)
                    new_c["startup"] = bool(p["startup"])
                    m.change_settings(new_c)
                    if not self.testing:
                        save(self.pref_path, new_c)
                self.startup_disabled_externally = bool(m.c["startup"] and status and status != "enabled")
                return dict(ok=not error, startup_status=status, startup_error=error)
            # ---- Desk (Theme, Pomodoro, Todo, Quick Notes, Widget Customization) ----
            elif action == "desk_set_theme":
                idx = int(p.get("theme", 0)) % THEMES
                if idx != self.desk.data["theme"]:
                    self.desk.data["vista"] = self.desk.data["vista_phase"] = ""  # picked in the last theme
                self.desk.data["theme"] = idx
                m.c["sound_preset"] = self.desk.data["sounds"][idx]
                if not self.testing:
                    save(self.pref_path, m.c)
                self.desk.write()
                return dict(ok=True, theme=idx)
            elif action == "desk_set_sound":
                code = str(p.get("preset", ""))
                if code not in SOUND_CODES:
                    return dict(ok=False, error=f"unknown sound: {code}")
                m.c["sound_preset"] = code
                self._remember_sound(code)
                if not self.testing:
                    save(self.pref_path, m.c)
                return dict(ok=True, preset=code)
            elif action == "desk_pom_set":
                if p.get("phase") == "break":
                    self.desk.set_break(int(p.get("minutes", 5)))
                else:
                    self._leave_break("withdrawn")
                    self.desk.reset(max(5, min(MAX_MINUTES, int(p.get("minutes", 25)))))
                self.desk.write()
                return dict(ok=True, minutes=self.desk.data["minutes"], break_minutes=self.desk.data["break_minutes"], left=self.desk.left)
            elif action == "desk_pom_toggle":
                self._end_pom_rest()
                self.pom_card = ""
                self.desk.toggle()
                return dict(ok=True, running=self.desk.deadline is not None, left=self.desk.left)
            elif action == "desk_pom_skip":  # on to the other half
                if self.desk.phase == "break" or self.desk.waiting:
                    self._leave_break("ignore")
                    self.desk.turn("focus")
                else:
                    self.desk.turn("break")
                    self.pom_card_s, self.pom_rested = 0, True  # asked for, so it says nothing about reminders
                    self._pom_rest("asked")
                return dict(ok=True, phase=self.desk.phase, left=self.desk.left)
            elif action == "desk_pom_more":  # a few minutes more before the break
                if self.desk.phase == "break":
                    self._leave_break("snooze")
                    self.desk.more()
                return dict(ok=True, left=self.desk.left)
            elif action == "desk_pom_reset":
                self._leave_break("withdrawn")
                self.desk.reset()
                self.desk.write()
                return dict(ok=True, left=self.desk.left)
            elif action == "desk_task_add":
                txt = str(p.get("text", "")).strip()
                if txt:
                    self.desk.data["tasks"].append(dict(text=txt, done=False, rounds=0))
                    if self.desk.data.get("active_task", -1) < 0:
                        self.desk.data["active_task"] = len(self.desk.data["tasks"]) - 1
                    self.desk.write()
                return dict(ok=bool(txt))
            elif action == "desk_task_toggle":
                idx = int(p.get("index", -1))
                tasks = self.desk.data["tasks"]
                completed_in_pre_due = False
                if 0 <= idx < len(tasks):
                    tasks[idx]["done"] = not tasks[idx]["done"]
                    if tasks[idx]["done"]:
                        st = m.stamina_state()
                        if st["stamina_pct"] <= 20 and not m.rest:
                            completed_in_pre_due = True
                    self.desk.write()
                return dict(ok=True, suggest_break=completed_in_pre_due)
            elif action == "desk_task_focus":
                idx = int(p.get("index", -1))
                tasks = self.desk.data["tasks"]
                if 0 <= idx < len(tasks):
                    self.desk.data["active_task"] = idx
                    self.desk.write()
                return dict(ok=True)
            elif action == "desk_task_delete":
                idx = int(p.get("index", -1))
                self.desk.drop_tasks(lambda i, t: i == idx)
                self.desk.write()
                return dict(ok=True)
            elif action == "desk_tasks_clear_done":
                self.cleared = self.desk.drop_tasks(lambda i, t: t["done"])
                self.desk.write()
                return dict(ok=True, removed=len(self.cleared))
            elif action == "desk_tasks_undo_clear":
                self.desk.restore_tasks(self.cleared)
                self.cleared = []
                self.desk.write()
                return dict(ok=True)
            elif action == "desk_note_save":
                self.desk.data["note"] = str(p.get("text", ""))[:4000]
                self.desk.write()
                return dict(ok=True)
            elif action == "desk_widget_config":
                if "scale" in p:
                    self.desk.set_scale(p["scale"])
                if "show_charts" in p:
                    self.desk.data["show_charts"] = bool(p["show_charts"])
                if "widget_modules" in p and isinstance(p["widget_modules"], list):
                    self.desk.data["widget_modules"] = self._modules(p["widget_modules"])
                if isinstance(p.get("layout"), dict):  # {module: layout name}
                    for k, v in p["layout"].items():
                        if k in MODULES and isinstance(v, str):
                            self.desk.data["widget_layouts"][k] = v[:20]
                if "note_height" in p:  # page pixels; 0 follows the text
                    h = int(p["note_height"])
                    self.desk.data["note_height"] = max(40, min(600, h)) if h > 0 else 0
                if "vista" in p:  # a scene picked by hand; empty follows the hour
                    self.desk.data["vista"] = str(p["vista"])[:20]
                if p.get("vista_phase") in ("", "dawn", "day", "dusk", "night"):  # empty follows the clock
                    self.desk.data["vista_phase"] = p["vista_phase"]
                if "widget_open" in p:
                    self.desk.data["widget_open"] = bool(p["widget_open"])
                self.desk.write()
                return dict(ok=True)
            elif action == "desk_sound_toggle":
                self.desk.data["sound"] = not self.desk.data.get("sound", True)
                self.desk.write()
                return dict(ok=True, sound=self.desk.data["sound"])
            return dict(ok=False, error=f"unknown action: {action}")

    def state_snapshot(self):
        with self.lock:
            m = self.live
            now = m.u.now
            st = m.stamina_state()
            choice = m.choice()
            avail_opts = options(m.c, now)
            d_left = self.desk.left
            if self.desk.deadline is not None:
                d_left = max(0, math.ceil(self.desk.deadline - self.desk.clock()))
            rest_info = None
            if m.rest:
                a = m.rest[2]
                elapsed = self.elapsed_rest()
                rest_info = dict(
                    activity=a["name"],
                    guide=a.get("guide", "轻轻闭眼，放松片刻。"),
                    blink=bool(a.get("blink")),
                    target=a["seconds"],
                    elapsed=elapsed,
                    left=(d_left if self.desk.on_break else 0) if m.pom_rest else max(0, a["seconds"] - elapsed),
                    milestone=m.milestone,
                    pomodoro=bool(m.pom_rest),
                    dim_rest=bool(m.c.get("dim_rest", True) and elapsed >= 3 and ("闭眼" in a["name"] or a.get("blink"))),
                )
            prompt_info = None
            if m.prompt and choice:
                prompt_info = dict(
                    key=m.prompt,
                    activity=choice["name"],
                    seconds=choice["seconds"],
                    reason=self.reason(),
                    debrief=m.debrief,
                    pre_due_note=m.pre_due_note,
                    extended=m.prompt_extended,
                    escalation=m.escalation,
                    trigger=m.prompt_trigger,
                )
            tasks = self.desk.data["tasks"]
            act_idx = self.desk.data.get("active_task", -1)
            if not (0 <= act_idx < len(tasks)) or tasks[act_idx].get("done"):
                act_idx = next((i for i, t in enumerate(tasks) if not t.get("done")), -1)
            coarse_task = m.timeline.entries[-1]["task"] if (m.timeline.entries and m.timeline.entries[-1].get("kind") == "segment") else "其他"
            day_ok, day_text = daylight(m.c, now)
            prof7 = m.archive.peak_profile(7)
            prof30 = m.archive.peak_profile(30)
            return dict(
                ts=time.time(),
                now=now.strftime("%H:%M:%S"),
                live=dict(
                    estimate=m.estimate(),
                    streak=m.u.streak,
                    daily=m.u.daily,
                    target=st["effective_target"],
                    base_target=st["base_target"],
                    load=st["load"],
                    stamina=st,
                    pace=m.pace_state(),
                    shares=[dict(name=k, ratio=round(v, 4)) for k, v in shares(m.u)],
                    contributions={k: round(v, 1) for k, v in m.u.contributions().items()},
                    reason=self.reason(),
                    hourly_note=m.hourly_note,
                    ml_note=m.ml_note,
                    ctx=m.ctx,
                    ctx_label=LABEL.get(m.ctx, "其他应用"),
                    coarse_task=coarse_task,
                    scene=m.scenes.label if m.ctx in ELIGIBLE | {"video"} and m.scenes.conf != "弱" and m.scenes.label else coarse_task,
                    level=m.level,
                    level_label={"unknown": "校准中", "low": "低", "normal": "常规", "elevated": "偏高", "high": "高"}.get(m.level, "常规"),
                    idle_paused=m.u.idle_paused,
                    focus_left=m.focus_left,
                    paused=m.paused,
                    enabled=self.enabled(),
                    playing=self.playing,
                    rest=rest_info,
                    ambience=self.ambience(now),
                    prompt=prompt_info,
                    meeting=dict(apps=[app for app in self.media.apps if app not in CASUAL]) if m.meeting else None,
                    pending_return=None if m.meeting else m.pending_return and m.pending_return | dict(away_s=m.pending_return["seconds"]),
                    checkin=m.checkin.pending is not None,
                    feeling=bool(m.feeling),
                    feedback=bool(m.feedback),
                    choice=choice,
                    activities=[a["name"] for a in avail_opts],
                    last_break=m.last_break,
                    last_effective=m.u.last,
                    today_complete=m.archive.today["complete"],
                    today_effective=m.archive.today["effective"],
                    today_rest_s=m.archive.today["rest_s"],
                    today_longest_s=m.archive.today["longest_s"],
                    night=m._is_night(now),
                    daylight_ok=day_ok,
                    daylight_text=day_text,
                    dark_today=m.c.get("dark_date") == str(now.date()),
                    highlights_label=self.highlights.label,
                    game_session=m.game_session.snapshot(),
                    result_state=m.result["state"] if m.result else "",
                    result_timing=m.result["timing"] if m.result else "",
                ),
                signals=dict(
                    scene=self.last_scene_card,
                    status=self.signals.status,
                    quiet_s=self.interruption.quiet,  # no key and no pointer for so long
                    capture_requested=self.capture_requested,
                    permission_denied=self.off_reason in ("screen_permission", REASONS["screen_permission"]),
                    paused=self.blind_why if self.blind_s >= 5 else "",
                    values=self.last_values,
                    history=self.history_60[-60:],
                    input_text=self.signals.input_text,
                    lines=self.signals.lines(False),
                    joint_summary=self.signals.joint_summary(False),
                    backlight=self.backlight_level(),
                    backlight_read=self._backlight_read(),
                    monitors=len(self.screens),
                    text_baseline=dict(
                        ready=self.signals.text_baseline.ready,
                        median_h=self.signals.text_baseline.median_height,
                        count=self.signals.text_baseline.count,
                        last_small=self.signals.last_small,
                        last_rel_small=self.signals.last_rel_small,
                    ),
                ),
                dim=dict(
                    amount=round(self.dimming.shown, 3), state=self.dimming.state, why=self.dimming.why, unknown=self.dimming.unknown,
                    lamp=getattr(self.dimmer, "lamp", False), screens=[round(self.dims[s].shown, 3) for s in self.screens if s in self.dims],
                    together=len(self.screens) > 1 and m.c["dim_by"] == "picture",
                    resting=bool(getattr(self.dimmer, "frozen", False)),
                    refused=getattr(self.dimmer, "refused", False),
                    problem=self.dimmer.problem if self.dimmer else "",
                ),
                camera=(self.camera.snapshot(m.c["near_cm"]) | ({"presence": "away"} if self.camera_sleep_hold else {})) | dict(
                    on=m.c["camera"], hold=self.camera_answer or self.camera_hold,
                    usual=m.c["camera_cal"].get("cm"), second="side" in m.c["camera_cal"], beside=self.beside,
                    screens=self.backend.screen_count() if (self.backend and hasattr(self.backend, "screen_count")) else None,
                    aside=self._aside_card(),
                    apps=self.app_eyes.table() if m.c["camera_apps"] else None,
                ),
                desk=dict(
                    theme=self.desk.data["theme"],
                    vista=self.desk.data["vista"],
                    vista_phase=self.desk.data["vista_phase"],
                    scale=self.desk.data["widget_scale"],
                    show_charts=self.desk.data["show_charts"],
                    widget_modules=self.desk.data["widget_modules"],
                    widget_layouts=self.desk.data["widget_layouts"],
                    note_height=self.desk.data["note_height"],
                    widget_open=self.desk.data["widget_open"],
                    tasks=tasks,
                    active_task=act_idx,
                    note=self.desk.data["note"],
                    minutes=self.desk.data["minutes"],
                    break_minutes=self.desk.data["break_minutes"],
                    phase=self.desk.phase,
                    total=self.desk.total,
                    left=d_left,
                    running=self.desk.deadline is not None,
                    waiting=self.desk.waiting,
                    held=self.pom_held,
                    fresh=self.desk.fresh,
                    card=self.pom_card,
                    holding=m.pom_hold,
                    rounds=self.desk.data["rounds"],
                    sound=self.desk.data["sound"],
                ),
                analytics=dict(
                    today_hours=[round(x, 1) for x in m.archive.today["hours"]],
                    today_use=list(m.archive.today["hour_use_s"]),
                    peak_7=prof7,
                    peak_30=prof30,
                    recap_daily=daily_recap(m.archive, m.timing, m.timeline),
                    recap_weekly=weekly_recap(m.archive, m.timing),
                    week=week_picture(m.archive),
                    timeline_round=m.timeline.items(True),
                    timeline_today=m.timeline.items(False),
                    timing_rows=m.timing.summary_rows(),
                    scenes=m.archive.today["scenes"],
                    checkin=m.checkin.summary(),
                    ml=m.ml.status_summary(m.c.get("ml_assist", False)),
                ),
                sky=dict(local=sky(m.c, now)),
                scene_choices=CHOICES,
                zones=zones(now.date()),
                config=m.c,
                platform="macos" if sys.platform == "darwin" else "windows" if sys.platform == "win32" else sys.platform,
                app_names=(
                    names
                    if isinstance(
                        (names := self.backend.app_names() if (self.backend and hasattr(self.backend, "app_names")) else {}),
                        dict,
                    )
                    else {}
                ),
                startup_status=self.startup_status,
                startup_disabled_externally=self.startup_disabled_externally,
                startup_error=self.startup_error,
                sound_presets=[dict(code=k, label=v) for k, v in PRESET_LABELS],
                last_toast=self.last_toast,
            )


def make_handler(ctrl, token):
    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        timeout = 5

        def log_message(self, fmt_str, *args):
            return

        def _cors_headers(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, X-EyeCare-Token")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Access-Control-Max-Age", "86400")

        def _send_json(self, code, obj, *, close=False):
            def _json_default(v):
                if isinstance(v, (set, frozenset)):
                    return sorted(v)
                return str(v)
            raw = json.dumps(obj, ensure_ascii=False, default=_json_default).encode("utf-8")
            self.send_response(code)
            self._cors_headers()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            if close:
                self.close_connection = True
                self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.write(raw)

        def _authorized(self):
            if not token:
                return True
            return self.headers.get("X-EyeCare-Token") == token

        def do_OPTIONS(self):
            self.send_response(204)
            self._cors_headers()
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self):
            if not self._authorized():
                self._send_json(401, dict(error="unauthorized"), close=True)
                return
            path = urlparse(self.path).path
            if path == "/api/health":
                self._send_json(200, dict(ok=True))
            elif path == "/api/state":
                self._send_json(200, ctrl.state_snapshot())
            elif path == "/api/apps":
                apps = ctrl.backend.open_apps() if ctrl.backend else []
                names = ctrl.backend.app_names() if (ctrl.backend and hasattr(ctrl.backend, "app_names")) else {}
                self._send_json(200, dict(apps=apps, names=names if isinstance(names, dict) else {}))
            else:
                self._send_json(404, dict(error="not_found"))

        def do_POST(self):
            if not self._authorized():
                self._send_json(401, dict(error="unauthorized"), close=True)
                return
            path = urlparse(self.path).path
            try:
                length = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                self._send_json(400, dict(error="invalid_length"), close=True)
                return
            if length < 0:
                self._send_json(400, dict(error="invalid_length"), close=True)
                return
            if length > 262144:
                self._send_json(413, dict(error="payload_too_large"), close=True)
                return
            body = self.rfile.read(length) if length > 0 else b"{}"
            if length > 0 and len(body) < length:
                self._send_json(400, dict(error="incomplete_body"), close=True)
                return
            try:
                data = json.loads(body.decode("utf-8") or "{}")
            except ValueError:
                self._send_json(400, dict(error="invalid_json"))
                return
            if path == "/api/camera":
                self._send_json(200, ctrl.camera_report(data))
            elif path == "/api/action":
                act = str(data.get("action", ""))
                res = ctrl.perform(act, data.get("payload", data))
                self._send_json(200, res | dict(state=ctrl.state_snapshot()))
            else:
                self._send_json(404, dict(error="not_found"))

    return Handler


def _follow_parent():
    """The desktop shell holds our stdin open. When it is gone, for any reason, so are we."""
    try:
        while sys.stdin.buffer.read(1):
            pass
    except (OSError, ValueError, AttributeError):
        pass
    threading.Thread(target=lambda: (time.sleep(8), os._exit(1)), daemon=True).start()
    import _thread
    _thread.interrupt_main()


def _claim_data():
    """Two writers would overwrite each other's day, so wait until the data set is free."""
    try:
        services = backend()
    except RuntimeError:
        return
    name = "eyecare-" + blake2s(str(services.DATA).casefold().encode(), digest_size=8).hexdigest()
    while not services.hold_data(name):
        time.sleep(1)


def run_server(port=0, token=None, *, demo=False, attached=False):
    if attached:
        threading.Thread(target=_follow_parent, name="parent", daemon=True).start()
    if not demo:
        _claim_data()
    tok = secrets.token_hex(16) if token is None else token
    ctrl = HeadlessController(testing=False, demo=demo)
    ctrl.start_background()
    server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(ctrl, tok))
    server.daemon_threads = True
    actual_port = server.server_address[1]
    print(f"READY {actual_port} {tok}", flush=True)
    try:
        server.serve_forever(poll_interval=0.4)
    except KeyboardInterrupt:
        pass
    finally:
        ctrl.stop()
        server.server_close()


def main():
    parser = argparse.ArgumentParser(description="Adaptive Eye Care local IPC bridge for Tauri 2.")
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--token", type=str, default=None)
    parser.add_argument("--demo", action="store_true")
    parser.add_argument("--attached", action="store_true", help="exit when stdin closes")
    args = parser.parse_args()
    run_server(args.port, args.token, demo=args.demo, attached=args.attached)


if __name__ == "__main__":
    main()
