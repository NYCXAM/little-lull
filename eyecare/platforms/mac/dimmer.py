"""macOS screen dimmer backed by the standalone EyeCareHelper --dim overlay process.

Interface and timing constants mirror eyecare/platforms/windows/dimmer.py:
- `set(amount, pointer=True, lamp=False)`, `close()`, `problem`, `level`, `lamp`, `frozen`, `refused`
- Clamps dimming to at most 50% (1 - DARKEST)
- Glides smoothly with no visible brightness steps
- Restores to 0 after 15 s without updates
- Lazily spawns EyeCareHelper --dim only when dimming > 0, and stops it once back at 0
"""
from math import exp, isfinite
from pathlib import Path
import subprocess
import threading
import time
from typing import Callable, Protocol

from .helper import find_helper_binary

DARKEST = 0.5
STEP_S = 0.025
STEP = 0.0008  # a fifth of one 8-bit grey step: no visible staircase
OVER_S, SUDDEN_S = 1.1, 0.6
SUDDEN = 0.06
ROUND_S = 0.15
SILENT_S = 15.0
HEARTBEAT_S = 5.0
IDLE_EXIT_S = 1.5
RETRY_AFTER_S = 5.0


class DimmerSink(Protocol):
    """Low-level transport to the screen overlay process (injectable for cross-platform tests)."""

    def send(self, level: float) -> bool: ...
    def ping(self) -> bool: ...
    def alive(self) -> bool: ...
    def close(self) -> None: ...


class _HelperDimSink:
    """Manages a single EyeCareHelper --dim subprocess over stdin."""

    def __init__(self, binary: Path):
        if not binary.exists():
            raise OSError(f"EyeCareHelper not found: {binary}")
        self.proc = subprocess.Popen(
            [str(binary), "--dim"],
            stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            text=True,
            encoding="utf-8",
            bufsize=1,
        )

    def alive(self) -> bool:
        return self.proc.poll() is None

    def _write_line(self, text: str) -> bool:
        if not self.alive() or self.proc.stdin is None:
            return False
        try:
            self.proc.stdin.write(text)
            self.proc.stdin.flush()
            return True
        except (BrokenPipeError, OSError, ValueError):
            return False

    def send(self, level: float) -> bool:
        return self._write_line(f"={level:.4f}\n")

    def ping(self) -> bool:
        return self._write_line("ping\n")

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


class Dimmer:
    """Smooth screen dimmer matching the Windows Dimmer contract."""

    lamp = False
    frozen = False
    refused = False

    def __init__(
        self,
        sink_factory: Callable[[], DimmerSink] | None = None,
        *,
        binary_finder: Callable[[], Path] = find_helper_binary,
        silent_s: float = SILENT_S,
        idle_exit_s: float = IDLE_EXIT_S,
        retry_after_s: float = RETRY_AFTER_S,
    ):
        self._sink_factory = sink_factory or (lambda: _HelperDimSink(binary_finder()))
        self._silent_s = float(silent_s)
        self._idle_exit_s = float(idle_exit_s)
        self._retry_after_s = float(retry_after_s)
        self._sink: DimmerSink | None = None
        self._last_sent = 0.0
        self._zero_since: float | None = None
        self._retry_at = 0.0

        self.draw = True
        self.lamp = False
        self.frozen = False
        self.refused = False
        self.problem = ""
        self.level = 0.0
        self.goal = 0.0
        self.heard = time.monotonic()
        self.stopped = False
        self.wake = threading.Event()
        self.thread = threading.Thread(target=self._loop, name="mac-dimmer", daemon=True)
        self.thread.start()

    def set(self, amount: float, pointer: bool = True, lamp: bool = False) -> None:
        """Set target dimming share in [0.0, 0.5]. `pointer` and `lamp` are accepted for cross-platform parity."""
        del lamp
        now = time.monotonic()
        self.heard = now
        val = float(amount)
        if not isfinite(val):
            val = 0.0
        val = max(0.0, min(1.0 - DARKEST, val))
        retry_ready = bool(self.problem) and (val == 0.0 or now >= self._retry_at)
        if val != self.goal or pointer != self.draw or retry_ready:
            self.goal = val
            self.draw = bool(pointer)
            self.wake.set()

    def close(self) -> None:
        self.stopped = True
        self.wake.set()
        if self.thread.is_alive() and self.thread is not threading.current_thread():
            self.thread.join(3.0)

    def _drop_sink(self, *, failed: bool) -> None:
        sink = self._sink
        self._sink = None
        self._zero_since = None
        if sink is not None:
            try:
                sink.close()
            except Exception:
                pass
        self.level = 0.0
        if failed:
            self.problem = "failed"
            self._retry_at = time.monotonic() + self._retry_after_s

    def _ensure_sink(self) -> bool:
        if self._sink is not None:
            if self._sink.alive():
                return True
            self._drop_sink(failed=True)
            return False
        if time.monotonic() < self._retry_at:
            return False
        try:
            self._sink = self._sink_factory()
            self._last_sent = time.monotonic()
            self._zero_since = None
            return True
        except OSError:
            self._drop_sink(failed=True)
            return False

    def _put(self, level: float) -> bool:
        if not self._ensure_sink():
            return False
        assert self._sink is not None
        if not self._sink.send(level):
            self._drop_sink(failed=True)
            return False
        now = time.monotonic()
        self.level = level
        self.problem = ""
        self._last_sent = now
        self._zero_since = now if level <= 0.0 else None
        return True

    def _glide(self) -> None:
        at = way = start = self.level
        goal = None
        since = now = time.monotonic()
        over = OVER_S
        while not self.stopped and self.level != self.goal:
            if goal != self.goal:
                start, since, goal = way, now, self.goal
                over = SUDDEN_S if abs(goal - at) > SUDDEN else OVER_S
            last, now = now, time.monotonic()
            way = start + (goal - start) * min(1.0, (now - since) / over)
            at += (way - at) * (1.0 - exp((last - now) / ROUND_S))
            done = way == goal and abs(goal - at) < STEP
            if (done or abs(at - self.level) >= STEP) and not self._put(goal if done else at):
                return
            if not done:
                time.sleep(STEP_S)

    def _wait_timeout(self) -> float | None:
        now = time.monotonic()
        waits: list[float] = []
        if self.level > 0.0 or self.goal > 0.0:
            rem_silent = max(0.05, self._silent_s - (now - self.heard) + 0.05)
            waits.append(min(HEARTBEAT_S, rem_silent))
        if self._sink is not None and self.level == 0.0 and self.goal == 0.0:
            since = self._zero_since if self._zero_since is not None else now
            waits.append(max(0.05, self._idle_exit_s - (now - since) + 0.02))
        if self.problem and self.goal > 0.0:
            waits.append(max(0.05, self._retry_at - now + 0.02))
        return min(waits) if waits else None

    def _loop(self) -> None:
        try:
            while not self.stopped:
                self.wake.wait(self._wait_timeout())
                self.wake.clear()
                if self.stopped:
                    break
                now = time.monotonic()
                if self._sink is not None and not self._sink.alive():
                    self._drop_sink(failed=True)
                if (self.level > 0.0 or self.goal > 0.0) and (now - self.heard > self._silent_s):
                    self.goal = 0.0
                if self._sink is None and self.goal <= 0.0:
                    if self.problem:
                        self.problem = ""
                    continue
                if self.level != self.goal:
                    self._glide()
                elif self._sink is not None and self.level > 0.0 and (now - self._last_sent >= HEARTBEAT_S):
                    if self._sink.ping():
                        self._last_sent = now
                    else:
                        self._drop_sink(failed=True)
                if self._sink is not None and self.level == 0.0 and self.goal == 0.0:
                    if self._zero_since is None:
                        self._zero_since = time.monotonic()
                    elif time.monotonic() - self._zero_since >= self._idle_exit_s:
                        self._drop_sink(failed=False)
                if self.problem and not self.goal:
                    self.problem = ""
        except (OSError, AttributeError):
            self._drop_sink(failed=True)
        finally:
            self._drop_sink(failed=False)
