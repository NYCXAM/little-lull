"""macOS ScreenCaptureKit helper subprocess lifecycle and scalar sample parser."""
from dataclasses import replace
import os
from pathlib import Path
import subprocess
import threading
import time
from typing import Callable

from eyecare.core.vision import Frame, REASONS
from . import data_dir
from .apps import bundle_ids_for_canonical, canonical_app_id
from .helper import find_helper_binary

BESIDE_UNSUPPORTED = "Mac 版还不支持副屏画面分析"
CAPTURE_HELP = "屏幕分析助手不可用，请重新安装或编译 Mac 助手"


def capture_stopped(directory: Path | None = None) -> bool:
    """Emergency stop file lives in the user data directory (never inside the signed .app)."""
    base = directory or data_dir()
    return (base / "STOP").exists()


def build_exclusion_env(c: dict, detected_game_bundles: set[str] | None = None) -> tuple[list[str], bool, list[str]]:
    """Expand canonical exclusion names back to all matching lowercase macOS bundle IDs."""
    app_off = c.get("app_off") or {}
    app_kinds = {canonical_app_id(k): v for k, v in (c.get("app_kinds") or {}).items()}
    excluded_canon: set[str] = {canonical_app_id(exe) for exe, off in app_off.items() if "watch" in (off or ())}

    capture_games = bool(c.get("capture_games"))
    if not capture_games:
        apps_cfg = c.get("apps") or {}
        games = {canonical_app_id(x) for x in (apps_cfg.get("fps") or ())} | {
            canonical_app_id(x) for x in (apps_cfg.get("fight") or ())
        } | set(app_kinds)
        excluded_canon |= {exe for exe in games if app_kinds.get(exe, "游戏") == "游戏"}

    bundles: set[str] = set()
    for exe in excluded_canon:
        bundles |= bundle_ids_for_canonical(exe)

    if not capture_games and detected_game_bundles:
        for bid in detected_game_bundles:
            cid = canonical_app_id(bid)
            if cid and app_kinds.get(cid, "游戏") == "游戏":
                bundles.add(bid.strip().casefold())
                bundles |= bundle_ids_for_canonical(cid)

    game_overrides: set[str] = set()
    for exe, kind in app_kinds.items():
        if kind and kind != "游戏":
            game_overrides |= bundle_ids_for_canonical(exe)

    return sorted(b for b in bundles if b), (not capture_games), sorted(b for b in game_overrides if b)


class Monitor:
    """Separate EyeCareHelper --capture process. Single latest-value slot, no frame queue."""

    def __init__(
        self,
        c: dict,
        seconds: int = 0,
        beside: bool = False,
        *,
        detected_games: Callable[[], set[str]] | None = None,
        binary_finder: Callable[[], Path] = find_helper_binary,
        directory: Path | None = None,
    ):
        if beside:
            raise OSError(BESIDE_UNSUPPORTED)
        binary = binary_finder()
        if not binary.exists():
            raise OSError(CAPTURE_HELP)
        base_dir = directory or data_dir()
        games = detected_games() if detected_games else set()
        exclusions, exclude_games, overrides = build_exclusion_env(c, games)
        env = os.environ.copy()
        env["EYE_EXCLUSIONS"] = "|".join(exclusions)
        env["EYE_EXCLUDE_GAMES"] = "1" if exclude_games else "0"
        env["EYE_GAME_OVERRIDES"] = "|".join(overrides)
        env["EYE_DATA_DIR"] = str(base_dir)

        self.latest: tuple[float, Frame | None, str, int | None] = (0.0, None, "waiting", None)
        cmd = [str(binary), "--capture"]
        if seconds:
            cmd.append(str(seconds))
        self.proc = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            env=env,
            text=True,
            encoding="utf-8",
            bufsize=1,
        )
        self.thread = threading.Thread(target=self.consume, name="eyecare-mac-capture", daemon=True)
        self.thread.start()

    def consume(self) -> None:
        try:
            stdout = self.proc.stdout
            if stdout is not None:
                for line in stdout:
                    code = line.strip()
                    if not code:
                        continue
                    owner = None
                    if code.startswith("@"):
                        parts = code.split(" ", 1)
                        if len(parts) != 2:
                            raise ValueError("missing payload")
                        owner = int(parts[0][1:])
                        code = parts[1]
                    mode = "SDR"
                    if code.startswith(("hdr_", "sdr_")) and " " in code:
                        tag, code = code.split(" ", 1)
                        mode = "SDR" + (" · 前台区域" if tag.endswith("roi") else " · 整屏回退")
                    f = None if code in REASONS else replace(Frame.parse(code), mode=mode, source="ScreenCaptureKit")
                    self.latest = (time.monotonic(), f, "" if f else code, owner)
            stderr = self.proc.stderr
            error = stderr.read().strip().removeprefix("blocked: ") if stderr is not None else ""
            rc = self.proc.wait()
            if error in REASONS:
                reason = error
            elif error or rc:
                reason = f"采样异常 · {error or rc}"
            else:
                reason = "本次采样结束"
            self.latest = (0.0, None, reason, None)
        except (ValueError, OSError, TypeError):
            self.latest = (0.0, None, "采样协议异常，请重新编译 Mac 助手", None)
            if self.proc.poll() is None:
                self.proc.terminate()
            try:
                self.proc.wait(timeout=2.0)
            except Exception:
                self.proc.kill()
                self.proc.wait()

    def sample(self, window_id: int | None = None) -> tuple[float, Frame | None, str]:
        stamp, f, reason, owner = self.latest
        if window_id is not None and (f or reason == "no_update") and owner != window_id:
            return stamp, None, "前台窗口已切换，等待新帧"
        if stamp and (f or reason == "no_update") and time.monotonic() - stamp > 1.65:
            return stamp, None, "timeout"
        return stamp, f, reason

    @property
    def owner(self) -> int | None:
        return self.latest[3] or None

    def running(self) -> bool:
        return self.proc.poll() is None or self.thread.is_alive()

    def close(self) -> None:
        try:
            if self.proc.stdin is not None:
                self.proc.stdin.close()
        except OSError:
            pass
        if self.proc.poll() is None:
            try:
                self.proc.wait(timeout=1.0)
            except Exception:
                self.proc.terminate()
                try:
                    self.proc.wait(timeout=1.5)
                except Exception:
                    self.proc.kill()
                    self.proc.wait()
        if self.thread.is_alive() and self.thread is not threading.current_thread():
            self.thread.join(timeout=2.0)
        for pipe in (self.proc.stdout, self.proc.stderr):
            try:
                if pipe is not None:
                    pipe.close()
            except OSError:
                pass
