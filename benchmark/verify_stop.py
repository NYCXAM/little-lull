from pathlib import Path
import subprocess,tempfile
exe=Path("bench.exe").resolve()
with tempfile.TemporaryDirectory() as folder:
    tmp=Path(folder)
    (tmp/"exclude.txt").write_text("# guarded")
    p=subprocess.Popen([exe,"--enable","wgc","1","1","1200","500"],cwd=tmp,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    try:
        print(p.stdout.readline().strip())
        print(p.stdout.readline().strip())
        import time
        time.sleep(.55)
        (tmp/"STOP").touch()
        out,err=p.communicate(timeout=5)
        print(p.returncode,err)
        assert p.returncode==2 and "capture_disabled" in err
    finally:
        if p.poll() is None:
            p.terminate()
