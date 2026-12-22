"""Short UI sounds with a soft attack and distinct material resonances."""
from array import array
from io import BytesIO
from math import sin, pi, exp
import wave


def gesture(kind, volume, preset):
    pitch = {"tick": 0, "tap": 4, "lift": 7, "land": 12, "near": -5}[kind]
    root, harmonic = {"wood": (280, 2.8), "drop": (420, 1.5),
                      "bowl": (240, 2.01), "bell": (520, 3.0)}[preset]
    duration = .073 if kind == "tick" else .21
    pcm = array("h")
    for i in range(int(16000 * duration)):
        t = i / 16000
        phase = 2*pi*root*2**(pitch/12)*t
        env = min(1, t/.007)*exp(-5*t/duration)*(1-t/duration)
        pcm.append(round(55*min(100, max(0, volume))*env*(sin(phase)+.24*sin(phase*harmonic))))
    out = BytesIO()
    with wave.open(out, "wb") as w:
        w.setparams((1, 2, 16000, 0, "NONE", ""))
        w.writeframes(pcm.tobytes())
    return out.getvalue()
