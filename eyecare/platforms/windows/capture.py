"""DXGI helper lifecycle and conversion to shared scalar samples."""
from dataclasses import replace
import os
import re
from pathlib import Path
import subprocess
import threading
import time

from eyecare.core.vision import Frame, REASONS

NATIVE=Path(__file__).resolve().parents[3]/"native"


def capture_stopped():
    return (NATIVE / "STOP").exists()


class Monitor:
    """Explicitly authorized local monitor. A single latest-value slot, no frame queue."""
    def __init__(self,c,seconds=0,beside=False):
        env=os.environ.copy()
        env["EYE_FULLSCREEN"]="1"
        excluded={exe for exe,off in c.get("app_off",{}).items() if "watch" in off}
        if not c.get("capture_games"):
            kinds=c.get("app_kinds",{})
            games=set(c["apps"]["fps"]+c["apps"]["fight"])|set(kinds)
            excluded|={exe for exe in games if kinds.get(exe,"游戏")=="游戏"}
        env["EYE_EXCLUSIONS"]="|".join(sorted(excluded))
        self.latest=(0,None,"waiting",None)
        self.proc=subprocess.Popen([str(NATIVE/"capture.exe"),"--beside" if beside else "--follow",str(seconds)],cwd=NATIVE,env=env,
                                   stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,
                                   creationflags=subprocess.CREATE_NO_WINDOW)
        self.thread=threading.Thread(target=self.consume,daemon=True)
        self.thread.start()

    def consume(self):
        try:
            for line in self.proc.stdout:
                code=line.strip()
                owner=None
                if code.startswith("@"):
                    token,code=code.split(" ",1)
                    owner=int(token[1:])
                mode="SDR"
                if code.startswith(("hdr_","sdr_")) and " " in code:
                    tag,code=code.split(" ",1)
                    mode=("HDR（相对估算）" if tag.startswith("hdr") else "SDR")+(" · 前台区域" if tag.endswith("roi") else " · 整屏回退")
                f=None if code in REASONS else replace(Frame.parse(code),mode=mode,source="DXGI")
                self.latest=(time.monotonic(),f,"" if f else code,owner)
            error=self.proc.stderr.read().strip().removeprefix("blocked: ")
            if re.fullmatch(r"HRESULT [0-9A-F]{8}",error):
                reason="图形接口异常 · "+error
            elif error in REASONS:reason=error
            elif error or self.proc.wait():reason="采样异常 · "+str(self.proc.returncode)
            else:reason="本次采样结束"
            self.latest=(0,None,reason,None)
        except (ValueError,OSError,TypeError):
            self.latest=(0,None,"采样协议异常，请重新编译 native",None)
            if self.proc.poll() is None:self.proc.terminate()
            self.proc.wait()

    def sample(self,window_id=None):
        stamp,f,reason,owner=self.latest
        if window_id is not None and (f or reason=="no_update") and owner!=window_id:
            return stamp,None,"前台窗口已切换，等待新帧"
        if stamp and (f or reason=="no_update") and time.monotonic()-stamp>1.65:return stamp,None,"timeout"
        return stamp,f,reason

    @property
    def owner(self):
        """The window the latest numbers are about, None for a bare desktop."""
        return self.latest[3] or None

    def running(self):
        return self.proc.poll() is None

    def close(self):
        if self.proc.poll() is None:self.proc.terminate()
        self.proc.wait()
        self.thread.join()
        self.proc.stdout.close()
        self.proc.stderr.close()
