"""The app's own dimmer against the app's own sampler, on the real screen. Run it from the repository root.

Darkens the picture by 15 % and 30 % for a few seconds each and compares what the sampler says about the page
in front. Keep that page still. With --crash the process ends without cleaning up, to see that Windows does.
"""
from pathlib import Path
import statistics
import subprocess
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from eyecare.core.live import defaults
from eyecare.platforms.windows import services
from eyecare.platforms.windows.dimmer import Dimmer


def shown():
    """The matrix as another process sees it."""
    code = ("import ctypes as c;m=c.WinDLL('Magnification.dll');e=(c.c_float*25)();m.MagInitialize();"
            "print(m.MagGetFullscreenColorEffect(e),round(e[0],3));m.MagUninitialize()")
    return subprocess.run([sys.executable, "-c", code], capture_output=True, text=True).stdout.strip()


if "--crash" in sys.argv:
    child = subprocess.Popen([sys.executable, __file__, "--hold"])
    time.sleep(2.5)
    print("held", shown())
    child.kill()
    child.wait()
    time.sleep(.6)
    print("after it was killed", shown())
    sys.exit()

dimmer = Dimmer()
if "--hold" in sys.argv:
    dimmer.set(.3)
    time.sleep(10)
    dimmer.close()
    sys.exit()

front = services.foreground_id()
print("state", services.notification_state(), "matrix", shown())
monitor = services.Monitor(defaults() | dict(capture_games=True))
time.sleep(2)
base = None
for amount in (0, .15, .3, 0):
    dimmer.set(amount)
    time.sleep(1.3)
    rows, last, moved = [], 0, 0
    end = time.monotonic() + 5
    while time.monotonic() < end:
        stamp, f, why = monitor.sample()
        if stamp != last:
            last = stamp
            if f:
                rows.append((f.median, f.p90, f.bright, f.text, f.contrast))
                moved += f.change > 0
        time.sleep(.1)
    now = [round(statistics.median(v), 3) for v in zip(*rows)] if rows else why
    base = base or now
    print(f"dim {amount:.0%} matrix {shown()} level {dimmer.level:.2f} {dimmer.problem!r} samples {len(rows)} moved {moved} median/p90/bright/text/contrast {now}")
print("focus unchanged", services.foreground_id() == front, "state", services.notification_state())
monitor.close()
dimmer.close()
print("left behind", shown())
