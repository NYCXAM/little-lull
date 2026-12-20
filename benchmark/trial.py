"""Run a bounded trial, retry transient failure once with a fresh process and fresh gates."""
import argparse
import csv
import io
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RETRY = {"display_changed", "display_or_window_changed", "invalid_summary", "invalid_pixels",
         "invalid_surface", "size_changed", "no_valid_frames", "sustained_overhead",
         "HRESULT 887A0026", "HRESULT 887A0005", "HRESULT 887A0007"}


def execute(command, launch=subprocess.run, sleep=time.sleep):
    for attempt in range(2):
        proc=launch(command,cwd=ROOT,capture_output=True,text=True,timeout=1800)
        if not proc.returncode:
            return proc.stdout
        reason=proc.stderr.strip().removeprefix("blocked: ")
        print(f"capture off · {reason}",file=sys.stderr)
        # A re-enumerated index could point to a different monitor.
        if "--monitor" in command or attempt or reason not in RETRY:
            raise RuntimeError(reason)
        print("Discarding partial results. Rechecking in 5 seconds.",file=sys.stderr)
        sleep(5)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--enable",action="store_true",required=True)
    parser.add_argument("--monitor",dest="whole_display",action="store_true",help="permit capture of the entire selected display for this run")
    parser.add_argument("api",choices=["wgc","dxgi"])
    parser.add_argument("monitor",type=int)
    parser.add_argument("out",type=Path)
    parser.add_argument("--duration",type=int,default=6200)
    parser.add_argument("--interval",type=int,default=2000)
    parser.add_argument("--reps",type=int,default=3)
    args=parser.parse_args()
    if args.out.exists():
        parser.error("Choose a new output filename")
    cmd=[str(ROOT/"bench.exe"),"--enable",args.api,str(args.monitor),
         str(args.reps),str(args.duration),str(args.interval)]
    if args.whole_display:
        cmd.append("--monitor")
    try:
        data=execute(cmd)
    except RuntimeError:
        return 2
    rows=list(csv.DictReader(io.StringIO(data)))
    if len(rows)!=args.reps*6 or any(None in r or None in r.values() for r in rows):
        raise ValueError("Incomplete results")
    with args.out.open("x",encoding="utf-8",newline="") as out:
        out.write(data)
    return 0

if __name__=="__main__":
    sys.stderr.reconfigure(encoding="utf-8")
    sys.exit(main())
