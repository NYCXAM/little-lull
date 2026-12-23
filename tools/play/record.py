"""Record how busy the hands are while playing or watching, to check the rule on real evenings.

    python tools/play/record.py 游戏 --minutes 5 --note 英雄联盟
    python tools/play/record.py 视频 --minutes 5
    python tools/play/record.py 游戏 视频    # one after the other, each starting when a window fills the screen

One line a second goes to tools/play/recordings: counts of presses, clicks and movement, whether a movement
key was held, and whether the window fills the screen. Never which key, no text, no picture, no app name.
"""
import argparse
import csv
import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
FIELDS = ("releases", "clicks", "moving", "turns", "scroll", "rights", "drag", "move_keys", "skills", "cursor", "pad_active", "session_slots", "valid")
FOLDER = Path(__file__).with_name("recordings")


def beep(times):
    import winsound
    for _ in range(times):
        winsound.Beep(880, 160)


def covers(window, screen):
    return window[0] <= screen[0] and window[1] <= screen[1] and window[2] >= screen[2] and window[3] >= screen[3]


def main():
    sys.stdout.reconfigure(errors="replace")  # a console without Chinese must not stop it
    p = argparse.ArgumentParser()
    p.add_argument("label", nargs="+", choices=("游戏", "视频", "试录"))
    p.add_argument("--minutes", type=float, default=5)
    p.add_argument("--wait", type=int, default=15, help="seconds to switch to the game or the video")
    p.add_argument("--note", default="", help="for example the kind of game")
    a = p.parse_args()
    from eyecare.platforms.windows import window
    from eyecare.platforms.windows.focus import BROWSERS, foreground_exe
    FOLDER.mkdir(exist_ok=True)

    def full(label=""):
        """The front window covers its screen. Some games reach a few pixels past the edge, so equal is not asked for."""
        state, exe = window.snapshot(), foreground_exe()
        if not state or exe in {"explorer.exe", "adaptive-eye-care.exe"} or label == "游戏" and exe in BROWSERS:
            return False
        return covers(state.bounds, state.monitor_bounds)

    def hold(wanted, seconds, label=""):
        """Until the screen has been filled (or not) for this long."""
        since = time.monotonic()
        while time.monotonic() - since < seconds:
            if full(label) != wanted:
                since = time.monotonic()
            time.sleep(.5)

    for i, label in enumerate(a.label):
        if len(a.label) > 1:
            if i:
                hold(False, 2)  # the last one has to be closed or minimised first
            print(f"等{label}全屏…", flush=True)
            hold(True, 5, label)
        else:
            print(f"{a.wait} 秒后开始，请切到{label if label != '试录' else '任意窗口'}。响一声开始，响两声结束。", flush=True)
            time.sleep(a.wait)
        record(label, a, full)


def record(label, a, full):
    from eyecare.platforms.windows.inputs import count_game_keys, input_session
    path = FOLDER / f"{datetime.now():%m%d-%H%M%S}-{label}{'-' + a.note if a.note else ''}.csv"
    beep(1)
    print(f"开始录{label}", flush=True)
    with input_session() as read, path.open("w", newline="", encoding="utf-8") as f:
        out = csv.writer(f)
        out.writerow(FIELDS + ("full", "pad"))
        count_game_keys(True)
        read()
        due = time.monotonic()
        for _ in range(int(a.minutes * 60)):
            due += 1
            time.sleep(max(0, due - time.monotonic()))
            _, _, s, pad, _ = read()
            out.writerow([getattr(s, k) for k in FIELDS] + [int(full()), pad])
    beep(2)
    print(f"录好了：{path}", flush=True)


if __name__ == "__main__":
    main()
