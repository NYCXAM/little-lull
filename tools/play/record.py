"""Record how busy the hands are while playing or watching, to check the rule on real evenings.

    python tools/play/record.py 游戏 --minutes 5 --note 英雄联盟
    python tools/play/record.py 视频 --minutes 5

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
FIELDS = ("releases", "clicks", "moving", "turns", "scroll", "rights", "drag", "move_keys", "skills", "cursor", "pad_active", "valid")
FOLDER = Path(__file__).with_name("recordings")


def beep(times):
    import winsound
    for _ in range(times):
        winsound.Beep(880, 160)


def main():
    sys.stdout.reconfigure(errors="replace")  # a console without Chinese must not stop it
    p = argparse.ArgumentParser()
    p.add_argument("label", choices=("游戏", "视频", "试录"))
    p.add_argument("--minutes", type=float, default=5)
    p.add_argument("--wait", type=int, default=15, help="seconds to switch to the game or the video")
    p.add_argument("--note", default="", help="for example the kind of game")
    a = p.parse_args()
    from eyecare.platforms.windows.inputs import count_game_keys, input_session
    from eyecare.platforms.windows.services import snapshot
    FOLDER.mkdir(exist_ok=True)
    path = FOLDER / f"{datetime.now():%m%d-%H%M%S}-{a.label}{'-' + a.note if a.note else ''}.csv"
    print(f"{a.wait} 秒后开始，请切到{a.label if a.label != '试录' else '任意窗口'}。响一声开始，响两声结束。")
    time.sleep(a.wait)
    beep(1)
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
            state = snapshot()
            out.writerow([getattr(s, k) for k in FIELDS] + [int(bool(state and state.full)), pad])
    beep(2)
    print(f"录好了：{path}")


if __name__ == "__main__":
    main()
