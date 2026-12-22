"""Headless local HTTP+JSON bridge exposing eyecare.core + platform services to Tauri 2.

Binds strictly to 127.0.0.1 with a per-session bearer token (X-EyeCare-Token).
Zero network exposure, zero Qt requirement, full Phase 1-4 engine + Desk persistence.
"""
import argparse
from copy import deepcopy
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import secrets
import sys
import threading
import time
from urllib.parse import urlparse

from eyecare.core.audio import PRESET_LABELS, audible
from eyecare.core.daylight import daylight, options
from eyecare.core.fight import Fight, Interruption
from eyecare.core.inputs import Baselines, Summary
from eyecare.core.insights import Highlights, dominant, shares
from eyecare.core.live import (
    ELIGIBLE,
    GAMES,
    LABEL,
    NAMES,
    UNSAFE_PROMPT,
    Live,
    category,
    defaults,
    read,
    save,
    upgrade,
    validate,
)
from eyecare.core.recap import daily_recap, weekly_recap
from eyecare.core.retry import Backoff
from eyecare.core.vision import REASONS, Signals, fmt, local_text_density, logical_height
from eyecare.core.workspace import Desk, PARTS
from eyecare.platforms import Availability, backend


SOUND_CODES = tuple(code for code, _ in PRESET_LABELS)
THEME_SOUNDS = ("drop", "wood", "bell", "bowl")  # default voice of each theme


def _secs(v):
    v = max(0, int(v))
    return f"{v // 3600} 小时 {(v % 3600) // 60} 分" if v >= 3600 else f"{v // 60} 分 {v % 60} 秒"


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
            from pathlib import Path
            self.data_dir = Path.home() / ".adaptive_eyecare"
        self.pref_path = self.data_dir / "preferences.json"
        self.state_path = self.data_dir / "totals.json"
        self.desk_path = self.data_dir / "desk.json"

        now = datetime.now().replace(microsecond=0)
        c = upgrade(read(self.pref_path)) if (not testing and self.pref_path.exists()) else defaults()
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

        self.monitor = None
        self.capture_requested = False
        self.retry_after = 0.0
        self.off_reason = "off"
        self.capture_health = Backoff()
        self.inputs_health = Backoff()
        self.probe_down = False

        self.window_id = None
        self.exe = ""
        self.last_app = ""
        self.prev_ctx = "unknown"
        self.prev_busy = False
        self.switch_kind = None
        self.switch_settle = 0
        self.return_active = 0
        self.paused = False
        self.started_mono = None
        self.deadline_mono = None
        self.end_pending = False
        self.last_save = 0
        self.history_60 = []  # up to 60 entries of [effort, bright, text, change]
        self.last_values = [None, None, None, None]
        self.last_scene_card = dict(title="等待前台活动", evidence="切到其他应用即可实时监测", source="就绪", detail="")
        self.last_toast = None  # latest transient info/chime event {id, kind, title, body}
        self._event_seq = 0
        self.game_process = self.backend.GameProcess() if (self.backend and not testing) else None
        self._stop_ev = threading.Event()
        self._thread = None

    def _ensure_desk_extensions(self):
        d = self.desk.data
        if "show_charts" not in d or type(d["show_charts"]) is not bool:
            d["show_charts"] = True
        if "active_task" not in d:
            d["active_task"] = -1
        if "widget_modules" not in d or not isinstance(d["widget_modules"], list):
            d["widget_modules"] = []
        if "widget_open" not in d or type(d["widget_open"]) is not bool:
            d["widget_open"] = False
        saved = d["sounds"]
        known = len(saved) == len(THEME_SOUNDS)
        d["sounds"] = [
            saved[i] if known and saved[i] in SOUND_CODES else voice for i, voice in enumerate(THEME_SOUNDS)
        ]
        # First run with per-theme sounds: keep the voice the user already had.
        current = self.live.c.get("sound_preset")
        if not known and not self.testing and self.pref_path.exists() and current in SOUND_CODES:
            d["sounds"][d["theme"]] = current
        self.live.c["sound_preset"] = d["sounds"][d["theme"]]

    def _remember_sound(self, code):
        """Pair a reminder voice with the current theme."""
        if code in SOUND_CODES:
            self.desk.data["sounds"][self.desk.data["theme"]] = code
            self.desk.write()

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
            self._stop_monitor()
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
            self.signals.status = "等待外部应用"
        except OSError:
            self._stop_monitor(retry=True)
            self.off_reason = self.signals.status = self.backend.CAPTURE_HELP

    def _stop_monitor(self, *, retry=False, protected=False):
        self.highlights.reset()
        self.capture_requested = retry
        self.retry_after = self.capture_health.fail(time.monotonic()) if retry and not protected else 0.0
        if self.monitor:
            try:
                self.monitor.close()
            except Exception:
                pass
            self.monitor = None
        self.signals.clear()
        self.off_reason = "off"
        self.signals.status = "采样关闭"

    def _allowed_shell(self):
        if self.backend is None:
            return Availability.AVAILABLE
        try:
            return self.backend.notification_state()
        except Exception:
            return Availability.AVAILABLE

    def enabled(self):
        c = self.live.c
        return not self.live.focus_left and not self.paused and c["enabled"] and c["ceiling"] != "off"

    def can_deliver(self, exe):
        if not self.enabled() or self.exiting:
            return False
        if self.backend is None:
            return True
        if not exe or category(exe, self.live.c) not in ELIGIBLE:
            return False
        shell = self._allowed_shell()
        if shell not in (Availability.AVAILABLE, Availability.BUSY):
            return False
        return self.live.ctx not in UNSAFE_PROMPT and self.backend.foreground_exe() == exe

    def elapsed_rest(self):
        return int(max(0, time.monotonic() - self.started_mono)) if self.started_mono is not None else 0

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
                },
            )
            self.last_save = self.live.t
        except OSError:
            pass

    def _observe(self, now, ctx, exe, s, pad, level, *, full=False, shell_state=Availability.AVAILABLE, dpi=96):
        c = self.live.c
        game_block = ctx in {"fight", "fps"} and not c["capture_games"]
        safe_shell = shell_state == Availability.AVAILABLE or (
            full and shell_state in (Availability.BUSY, Availability.FULLSCREEN)
        )
        blocked = (
            not safe_shell
            or game_block
            or ctx in {"locked", "missing", "muted", "unknown"}
            or exe in c["capture_exclude"]
            or exe in c["exclude"]
        )
        if self.monitor and (blocked or not self.monitor.running()):
            running = self.monitor.running()
            reason = "system_busy" if blocked and running else self.monitor.sample()[2]
            retry = (
                reason not in ("capture_disabled", "sustained_overhead", "excluded_app", "invalid_exclusions", "missing_exclusions")
                and (not self.backend or not self.backend.capture_stopped())
            )
            suspended = blocked and running and retry
            self._stop_monitor(retry=retry, protected=suspended)
            self.off_reason = self.signals.status = "等待可采样的前台应用" if suspended else REASONS.get(reason, reason)
        if (
            self.capture_requested
            and not self.probe_down
            and not self.monitor
            and ctx in ELIGIBLE | GAMES | {"busy"}
            and not blocked
            and time.monotonic() >= self.retry_after
        ):
            self._start_monitor()
        sample = self.monitor.sample(self.window_id) if self.monitor else (0, None, self.off_reason)
        if sample[1] or sample[2] == "no_update":
            self.capture_health.success(time.monotonic())
        night = (now.hour - c["night_start"]) % 24 < (c["night_end"] - c["night_start"]) % 24
        browsers = self.backend.BROWSERS if self.backend else set()
        front = "浏览器" if exe in browsers else LABEL.get(ctx, "其他应用")
        if exe in c.get("capture_exclude", []):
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
        )

    def sample(self, data):
        now, before, exe, s, pad, slot = data
        if self.exiting:
            return
        m = self.live
        # Check rest milestone timer
        if m.rest and self.deadline_mono is not None and time.monotonic() >= self.deadline_mono:
            self.deadline_mono = None
            if m.timer_elapsed():
                self.end_pending = True
                self._emit_event("rest_done", f"已休息 {self.elapsed_rest()} 秒", f"{m.rest[2]['name']} 已达建议时长，可继续休息或结束。", sound="finish")
                self.persist()

        # Tick Pomodoro Desk
        if self.desk.tick(bool(m.rest)):
            self._emit_event("pomodoro_done", "专注轮次完成", f"已完成 {self.desk.data['minutes']} 分钟专注，适合稍作休息。", sound="finish")

        ctx = category(exe, m.c)
        shell_state = self._allowed_shell()
        desktop_ok = shell_state in (Availability.BUSY, Availability.AVAILABLE)
        system_busy = shell_state in (Availability.BUSY, Availability.FULLSCREEN)
        if s.session != 1:
            ctx = "locked" if s.session == 0 else "missing"
        elif before != exe:
            ctx = "unknown"
        elif ctx in ELIGIBLE and not desktop_ok:
            ctx = "busy"
        if before == exe and exe and s.session == 1:
            self.last_app = exe
        if before != exe or s.session != 1:
            s.valid = 0
        level = self.levels.level(ctx, s, pad)
        window_id = self.backend.foreground_id() if self.backend else 1
        app_switched = bool(exe and self.exe and self.exe != exe)
        switched = self.exe != exe or self.window_id != window_id
        if switched:
            self.signals.clear()
            self.fight.reset()
            if m.prompt and app_switched:
                m.withdraw()
        self.window_id = window_id
        self.exe = exe
        if m.prompt and ctx in UNSAFE_PROMPT:
            m.withdraw(settle=0)
        previous = m.u.streak
        s.no_pad = slot == -1 and pad < 0
        if (now - m.u.now).total_seconds() > 3:
            ctx, level = "missing", "unknown"
        state = self.backend.snapshot() if self.backend else None
        dpi_now = getattr(state, "dpi", 96) or 96
        self._observe(
            now, ctx, exe, s, pad, level,
            full=bool(state and state.window_id == window_id and state.full),
            shell_state=shell_state, dpi=dpi_now,
        )
        moving = self.signals.motion in ("持续大范围变化", "持续局部变化")
        controller = slot >= 0 and (pad > 0 or getattr(s, "pad_active", 0) > 0)
        active = controller or bool(
            s.releases or s.clicks or s.moving or getattr(s, "scroll", 0) > 0
            or getattr(s, "other_active", 0) > 0 or getattr(s, "session_slots", 0) > 0
        )
        ctx = self.interruption.tick(
            now, window_id, ctx,
            full=bool(state and state.full), confined=bool(state and state.confined),
            controller=controller, active=active, moving=moving, high=level == "high",
            sticky=m.c["sticky_s"], extra_quiet=m.habits.delay.get(ctx, 0), system_busy=system_busy,
        )
        if m.prompt and ctx in UNSAFE_PROMPT:
            m.withdraw(settle=0)
        if ctx == "busy" and shell_state == Availability.FULLSCREEN and state and state.window_id == window_id and state.full:
            ctx = "immersive"

        frame = self.signals.frame
        night = (now.hour - m.c["night_start"]) % 24 < (m.c["night_end"] - m.c["night_start"]) % 24
        self.highlights.tick(now, night or not daylight(m.c, now)[0], self.signals.exposure if ctx in ELIGIBLE | {"video"} and not m.rest else None)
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

        # Auto-complete rest after milestone on 6s sustained return
        if m.rest and m.milestone and m.c.get("auto_end_rest", True):
            deliberate = controller or s.releases > 0 or s.clicks > 0 or s.moving >= 2 or getattr(s, "scroll", 0) > 0 or getattr(s, "session_slots", 0) >= 2
            self.return_active = self.return_active + 1 if deliberate else 0
            if self.return_active >= 6:
                actual = max(m.rest[2]["seconds"], self.elapsed_rest() - self.return_active)
                self.return_active = 0
                m.action("complete", elapsed=actual)
                m.add("auto_rest", "complete")
                self.started_mono = self.deadline_mono = None
                self.end_pending = False
                if m.last_break and m.last_break["effective"]:
                    self.signals.round.clear()
                self._emit_event("auto_rest", f"已自动结束休息 · {_secs(actual)}", "检测到已恢复连续操作，已按实际休息时长结算。")
        else:
            self.return_active = 0

        exp_frame = self.signals.exposure
        actively_typing = self.interruption.busy and (
            level == "high" or sum(k for k, _ in list(self.signals.recent)[-3:]) >= 1
        )
        delivery = m.step(
            now, ctx, level, lambda: self.can_deliver(exe),
            rates=self.signals.rates, resumed=resumed, game_exited=exited,
            still=self.signals.still, effort=self.levels.effort, typing=actively_typing,
            frame=exp_frame, boundary=boundary, dense=self.signals.last_dense,
            active_input=active, scene=self.signals.scene,
            local_density=local_text_density(exp_frame) if exp_frame else 0.0,
            logical_h=logical_height(exp_frame.height, dpi_now) if exp_frame else -1.0,
            is_small=self.signals.last_small, wheel=bool(getattr(s, "scroll", 0) > 0),
            pad_engaged=bool(controller), quiet_s=self.interruption.quiet,
        )
        if not m.game_session_s and self.game_process:
            self.game_process.close()
        if not m.rest and self.started_mono is not None:
            self.started_mono = self.deadline_mono = None
            self.end_pending = False
        if previous > 0 and m.u.streak == 0:
            self.signals.round.clear()

        # Update 60s sparkline buffer
        fallback_slots = getattr(s, "session_slots", 0) if s.valid else 0
        turns = max(0, getattr(s, "turns", 0)) if s.valid else 0
        mouse_s = min(1.25, 0.45 * min(1, s.moving / 18) + 0.80 * min(1, turns / 7))
        kb_s = (min(1, (fallback_slots / 20.0) ** 2.2 * 1.35) if fallback_slots > 0 else min(1, s.releases / 8 + s.clicks / 4 + mouse_s)) if s.valid else None
        pad_s = min(1, pad / 8) if pad >= 0 else None
        act_v = max((v for v in (kb_s, pad_s) if v is not None), default=None)
        vals = [
            round(act_v, 3) if act_v is not None else None,
            round(exp_frame.bright, 3) if exp_frame else None,
            round(exp_frame.text, 3) if exp_frame else None,
            round(exp_frame.change, 3) if (exp_frame and exp_frame.change >= 0) else None,
        ]
        self.last_values = vals
        self.history_60.append(vals)
        if len(self.history_60) > 60:
            self.history_60 = self.history_60[-60:]

        scene_title, scene_conf, scene_why = self.signals.scene
        if ctx in GAMES:
            title = f"{LABEL.get(ctx, '游戏')} · {fmt(m.game_session_s)}"
            why = f"高强度输入 {fmt(m.game_high)}"
        elif ctx == "video":
            title, why = "疑似视频", f"{self.signals.motion}，近期输入较少"
        elif scene_title != "未知":
            title, why = scene_title.removeprefix("疑似"), f"证据{scene_conf} · {scene_why}"
        else:
            title = self.signals.front if self.signals.front != "未知" else LABEL.get(ctx, "常规使用")
            why = "按前台类别和输入估算" if not exp_frame else "已获取画面，持续观察中"
        det = ""
        if exp_frame and exp_frame.height > 0:
            lh = logical_height(exp_frame.height, dpi_now)
            det = f"行高约 {lh:.0f} px"
            if self.signals.text_baseline.ready:
                det += f"（常态 {self.signals.text_baseline.median_height:.0f} px）"
        self.last_scene_card = dict(title=title, evidence=why, source=self.signals.status, detail=det)

        if delivery and m.prompt:
            a = m.choice()
            self._emit_event("prompt", f"{a['name']} · {a['seconds']} 秒", self.reason(), sound="start" if audible(m.c, now) else None)
        if delivery or m.t - self.last_save >= 30:
            self.persist()

    def reason(self):
        m = self.live
        if m.prompt and m.debrief:
            return m.debrief
        if m.prompt and m.pre_due_note:
            note = m.pre_due_note + f" 已使用 {_secs(m.u.streak)}。"
            if m.debt_note:
                note += " " + m.debt_note
            return note
        if m.debt_note and m.u.debt >= 60:
            return m.debt_note + f" 本轮已使用 {_secs(m.u.streak)}。"
        if m.recovery and m.c["long_breaks"]:
            return f"上轮长时间用眼后休息不足 90 秒，本轮基准最多 15 分钟。已使用 {_secs(m.u.streak)}。"
        if m.rest_bonus and m.last_break:
            target = m.policy_config()["adaptive_s" if m.active else "fixed_s"]
            return f"上次休息 {_secs(m.last_break['seconds'])}，本轮基准增加 {m.rest_bonus // 60} 分钟至 {_secs(target)}。"
        if m.active:
            parts = list(m.u.contributions().values())[1:]
            why = dominant(m.u)
            if sum(parts) >= 1:
                target = m.policy_config()["adaptive_s"]
                gain = max(0, target - m.u.streak - m.estimate())
                note = f"预计提前约 {_secs(gain)}" if gain else f"额外负荷折合 {_secs(round(sum(parts)))}"
                extra = " ".join(x for x in (m.hourly_note, m.ml_note) if x)
                return f"连续用眼 {_secs(m.u.streak)}，{why or '多项负荷累积'}，{note}。" + (" " + extra if extra else "")
            return f"连续用眼 {_secs(m.u.streak)}，按使用时间估算。"
        return f"连续使用约 {_secs(m.u.streak)}，固定间隔 {m.c['fixed_s'] // 60} 分钟。"

    def perform(self, action, payload=None):
        p = payload or {}
        with self.lock:
            m = self.live
            if action == "start_rest":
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
            elif action in ("snooze", "ignore"):
                m.action(action)
                self.persist()
                return dict(ok=True)
            elif action == "mark_rested":
                sec = max(15, int(p.get("seconds", 120)))
                note = m.mark_rested(sec, source="manual_natural")
                if m.u.streak == 0:
                    self.signals.round.clear()
                self._emit_event("info", "已记录自然休息", note)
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
                self.paused = not self.paused
                if self.paused:
                    m.cancel()
                return dict(ok=True, paused=self.paused)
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
            elif action == "reset_learning":
                m.reset_learning()
                self.signals.text_baseline.reset()
                self.persist()
                return dict(ok=True)
            elif action == "save_config":
                new_c = deepcopy(m.c)
                updates = p.get("config", {})
                new_c.update(updates)
                validate(new_c)
                m.change_settings(new_c)
                if not self.testing:
                    save(self.pref_path, new_c)
                if "sound_preset" in updates:
                    self._remember_sound(new_c["sound_preset"])
                self.persist()
                return dict(ok=True)
            # ---- Desk (Theme, Pomodoro, Todo, Quick Notes, Widget Customization) ----
            elif action == "desk_set_theme":
                idx = int(p.get("theme", 0)) % 4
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
                mins = max(5, min(90, int(p.get("minutes", 25))))
                self.desk.reset(mins)
                self.desk.write()
                return dict(ok=True, minutes=mins, left=self.desk.left)
            elif action == "desk_pom_toggle":
                self.desk.toggle()
                return dict(ok=True, running=self.desk.deadline is not None, left=self.desk.left)
            elif action == "desk_pom_reset":
                self.desk.reset(self.desk.data["minutes"])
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
                tasks = self.desk.data["tasks"]
                if 0 <= idx < len(tasks):
                    tasks.pop(idx)
                    if self.desk.data.get("active_task", -1) >= len(tasks):
                        self.desk.data["active_task"] = len(tasks) - 1
                    self.desk.write()
                return dict(ok=True)
            elif action == "desk_note_save":
                self.desk.data["note"] = str(p.get("text", ""))[:4000]
                self.desk.write()
                return dict(ok=True)
            elif action == "desk_widget_config":
                if "size" in p:
                    self.desk.data["size"] = int(p["size"]) % 3
                if "show_charts" in p:
                    self.desk.data["show_charts"] = bool(p["show_charts"])
                if "widget_modules" in p and isinstance(p["widget_modules"], list):
                    allowed = ("stamina", "pomodoro", "todo", "charts", "note", "actions")
                    self.desk.data["widget_modules"] = [k for k in p["widget_modules"] if k in allowed]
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
                    left=max(0, a["seconds"] - elapsed),
                    milestone=m.milestone,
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
            d_left = self.desk.left
            if self.desk.deadline is not None:
                d_left = max(0, math.ceil(self.desk.deadline - time.monotonic()))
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
                    shares=[dict(name=k, ratio=round(v, 4)) for k, v in shares(m.u)],
                    contributions={k: round(v, 1) for k, v in m.u.contributions().items()},
                    reason=self.reason(),
                    hourly_note=m.hourly_note,
                    ml_note=m.ml_note,
                    ctx=m.ctx,
                    ctx_label=LABEL.get(m.ctx, "其他应用"),
                    coarse_task=coarse_task,
                    level=m.level,
                    level_label={"unknown": "校准中", "low": "低", "normal": "常规", "elevated": "偏高", "high": "高"}.get(m.level, "常规"),
                    idle_paused=m.u.idle_paused,
                    focus_left=m.focus_left,
                    paused=self.paused,
                    enabled=self.enabled(),
                    rest=rest_info,
                    prompt=prompt_info,
                    pending_return=m.pending_return,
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
                    capture_requested=self.capture_requested,
                    values=self.last_values,
                    history=self.history_60[-60:],
                    input_text=self.signals.input_text,
                    lines=self.signals.lines(False),
                    joint_summary=self.signals.joint_summary(False),
                    text_baseline=dict(
                        ready=self.signals.text_baseline.ready,
                        median_h=self.signals.text_baseline.median_height,
                        count=self.signals.text_baseline.count,
                        last_small=self.signals.last_small,
                        last_rel_small=self.signals.last_rel_small,
                    ),
                ),
                desk=dict(
                    theme=self.desk.data["theme"],
                    size=self.desk.data["size"],
                    show_charts=self.desk.data["show_charts"],
                    widget_modules=self.desk.data["widget_modules"],
                    widget_open=self.desk.data["widget_open"],
                    tasks=tasks,
                    active_task=act_idx,
                    note=self.desk.data["note"],
                    minutes=self.desk.data["minutes"],
                    left=d_left,
                    running=self.desk.deadline is not None,
                    rounds=self.desk.data["rounds"],
                    sound=self.desk.data["sound"],
                ),
                analytics=dict(
                    today_hours=[round(x, 1) for x in m.archive.today["hours"]],
                    peak_7=prof7,
                    peak_30=prof30,
                    recap_daily=daily_recap(m.archive, m.timing, m.timeline),
                    recap_weekly=weekly_recap(m.archive, m.timing),
                    timeline_round=m.timeline.items(True),
                    timeline_today=m.timeline.items(False),
                    timing_rows=m.timing.summary_rows(),
                    ml=m.ml.status_summary(m.c.get("ml_assist", False)),
                ),
                config=m.c,
                sound_presets=[dict(code=k, label=v) for k, v in PRESET_LABELS],
                last_toast=self.last_toast,
            )


def make_handler(ctrl, token):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, fmt_str, *args):
            return

        def _cors_headers(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, X-EyeCare-Token")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Private-Network", "true")

        def _send_json(self, code, obj):
            def _json_default(v):
                if isinstance(v, (set, frozenset)):
                    return sorted(v)
                return str(v)
            raw = json.dumps(obj, ensure_ascii=False, default=_json_default).encode("utf-8")
            self.send_response(code)
            self._cors_headers()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def _authorized(self):
            if not token:
                return True
            return self.headers.get("X-EyeCare-Token") == token

        def do_OPTIONS(self):
            self.send_response(204)
            self._cors_headers()
            self.end_headers()

        def do_GET(self):
            if not self._authorized():
                self._send_json(401, dict(error="unauthorized"))
                return
            path = urlparse(self.path).path
            if path == "/api/health":
                self._send_json(200, dict(ok=True))
            elif path == "/api/state":
                self._send_json(200, ctrl.state_snapshot())
            elif path == "/api/apps":
                apps = ctrl.backend.open_apps() if ctrl.backend else []
                self._send_json(200, dict(apps=apps))
            else:
                self._send_json(404, dict(error="not_found"))

        def do_POST(self):
            if not self._authorized():
                self._send_json(401, dict(error="unauthorized"))
                return
            path = urlparse(self.path).path
            length = int(self.headers.get("Content-Length") or 0)
            body = self.rfile.read(min(length, 262144)) if length > 0 else b"{}"
            try:
                data = json.loads(body.decode("utf-8") or "{}")
            except ValueError:
                self._send_json(400, dict(error="invalid_json"))
                return
            if path == "/api/action":
                act = str(data.get("action", ""))
                res = ctrl.perform(act, data.get("payload", data))
                self._send_json(200, res | dict(state=ctrl.state_snapshot()))
            else:
                self._send_json(404, dict(error="not_found"))

    return Handler


def run_server(port=0, token=None, *, demo=False):
    tok = secrets.token_hex(16) if token is None else token
    ctrl = HeadlessController(testing=False, demo=demo)
    ctrl.start_background()
    server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(ctrl, tok))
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
    args = parser.parse_args()
    run_server(args.port, args.token, demo=args.demo)


if __name__ == "__main__":
    main()
