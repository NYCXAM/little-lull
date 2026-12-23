"""Prototype only: does the app's own screen sampler see the overlay? Prints a few averages, stores nothing."""
import os,pathlib,subprocess,sys,time
here=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(here.parents[1]))
import threading
from eyecare.core.vision import Frame,REASONS

RUNS=dict(plain=["overlay"],tame=["overlay","--tame"],hide=["overlay","--tame","--hide"],color=["color"])
for name in sys.argv[1:] or RUNS:
    method,*flags=RUNS[name]
    p=subprocess.Popen([str(here.parents[1]/"native/capture.exe"),"--follow","9"],cwd=here.parents[1]/"native",
                       env={**os.environ,"EYE_FULLSCREEN":"1"},stdout=subprocess.PIPE,text=True)
    start=time.monotonic()
    def dim():
        time.sleep(3.6)
        subprocess.run([str(here/"dim.exe"),method,"40","3",*flags],stdout=subprocess.DEVNULL)
    t=threading.Thread(target=dim);t.start()
    print(name)
    for line in p.stdout:
        code=line.strip().split(" ",1)[1] if line.startswith("@") else line.strip()
        if code.startswith(("sdr_","hdr_")):code=code.split(" ",1)[1]
        at=time.monotonic()-start
        try:f=Frame.parse(code);text=f"bright {f.bright:.2f} median {f.median:.2f} p90 {f.p90:.2f} text {f.text:.2f}"
        except Exception:text=code[:40]
        print(f"  {at:4.1f}s {'DIM' if 3.8<at<6.6 else '   '} {text}")
    t.join();p.wait()
