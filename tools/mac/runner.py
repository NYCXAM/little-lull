"""Thin Python middle layer forming the 3-layer chain: EyeCareLab -> Python -> EyeCareHelper.

Starts EyeCareHelper, forwards newline-delimited JSON telemetry from helper stdout to our stdout,
forwards JSON commands from our stdin to helper stdin, and shuts down cleanly when stdin closes.
"""
import argparse
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import threading


def find_helper(explicit: str | None) -> Path:
    if explicit:
        return Path(explicit)
    if env_path := os.environ.get("EYECARE_HELPER"):
        return Path(env_path)
    here = Path(__file__).resolve().parent
    candidates = [
        here / "EyeCareHelper",
        here.parent / "MacOS" / "EyeCareHelper",
        here / "helper" / ".build" / "release" / "EyeCareHelper",
        here / "helper" / ".build" / "arm64-apple-macosx" / "release" / "EyeCareHelper",
    ]
    for p in candidates:
        if p.is_file() and os.access(p, os.X_OK):
            return p
    return candidates[0]


def main() -> int:
    parser = argparse.ArgumentParser(description="Middle-layer runner for EyeCareHelper.")
    parser.add_argument("--helper", type=str, default=None, help="Path to EyeCareHelper binary")
    parser.add_argument("--no-app-nap", action="store_true", help="Start helper with App Nap prevented")
    args = parser.parse_args()

    helper = find_helper(args.helper)
    if not helper.is_file():
        print(json.dumps({"error": "helper_not_found", "path": str(helper)}), flush=True)
        return 1

    cmd = [str(helper)]
    if args.no_app_nap:
        cmd.append("--no-app-nap")

    proc = subprocess.Popen(
        cmd,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1,
    )

    stop_event = threading.Event()

    def shutdown(*_args):
        if stop_event.is_set():
            return
        stop_event.set()
        try:
            if proc.stdin and not proc.stdin.closed:
                proc.stdin.write(json.dumps({"cmd": "quit"}) + "\n")
                proc.stdin.flush()
                proc.stdin.close()
        except OSError:
            pass
        try:
            proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            proc.terminate()
            try:
                proc.wait(timeout=2)
            except subprocess.TimeoutExpired:
                proc.kill()

    signal.signal(signal.SIGTERM, shutdown)
    signal.signal(signal.SIGINT, shutdown)

    def pump_stdin():
        try:
            for line in sys.stdin:
                if stop_event.is_set():
                    break
                if proc.stdin and not proc.stdin.closed:
                    proc.stdin.write(line)
                    proc.stdin.flush()
        except OSError:
            pass
        finally:
            # Parent closed our stdin (including kill -9 of parent shell): tear down helper immediately.
            shutdown()

    def pump_stderr():
        assert proc.stderr is not None
        for line in proc.stderr:
            sys.stderr.write(line)
            sys.stderr.flush()

    t_in = threading.Thread(target=pump_stdin, name="runner-stdin", daemon=True)
    t_err = threading.Thread(target=pump_stderr, name="runner-stderr", daemon=True)
    t_in.start()
    t_err.start()

    assert proc.stdout is not None
    try:
        for line in proc.stdout:
            if stop_event.is_set():
                break
            sys.stdout.write(line)
            sys.stdout.flush()
    except OSError:
        pass
    finally:
        shutdown()

    return proc.returncode or 0


if __name__ == "__main__":
    raise SystemExit(main())
