"""Small locally synthesized cues. No mixer changes or external assets."""
from array import array
from functools import lru_cache
from io import BytesIO
from math import exp, pi, sin
from pathlib import Path
from tempfile import TemporaryDirectory
import wave
import winsound

NOTES={
    "start": ((0,440,.46),),
    "finish": ((0,392,.45),(.23,587.33,.55)),
    "beat": ((0,330,.14),(.20,330,.14)),
}
RATE=16000

@lru_cache(maxsize=12)
def synth(kind,volume):
    notes=NOTES[kind]
    length=max(start+duration for start,_,duration in notes)
    samples=array("h",[0])*int(length*RATE+1)
    gain=(1400 if kind=="beat" else 4800)*max(0,min(volume,100))/100
    for start,freq,duration in notes:
        for i in range(int(duration*RATE)):
            t=i/RATE
            envelope=min(1,t/.025,(duration-t)/.05)*exp(-4*t)
            samples[int(start*RATE)+i]+=int(gain*envelope*sin(2*pi*freq*t))
    out=BytesIO()
    with wave.open(out,"wb") as stream:
        stream.setparams((1,2,RATE,0,"NONE",""))
        stream.writeframes(samples.tobytes())
    return out.getvalue()


class Player:
    def __init__(self):
        self.cache=None
        self.active=False

    def play(self,kind,volume):
        # winsound does not support asynchronous SND_MEMORY. Only generated tones go here.
        if not volume:return
        try:
            if not self.cache:self.cache=TemporaryDirectory(prefix="eye-tones-",ignore_cleanup_errors=True)
            path=Path(self.cache.name)/f"{kind}-{volume}.wav"
            if not path.exists():path.write_bytes(synth(kind,volume))
            winsound.PlaySound(str(path),winsound.SND_FILENAME|winsound.SND_ASYNC|winsound.SND_NODEFAULT)
            self.active=True
        except (OSError,RuntimeError):
            self.active=False

    def stop(self):
        if self.active:
            try:winsound.PlaySound(None,0)
            except RuntimeError:pass
            self.active=False


def audible(c,now):
    night=(now.hour-c["night_start"])%24 < (c["night_end"]-c["night_start"])%24
    return c["sound"] and not (night and c["quiet_night"])


def beat_due(elapsed,previous):
    slot=int(elapsed/3.75)
    return slot if previous<slot<=3 and elapsed-slot*3.75<.4 else None
