"""Small locally synthesized soft cues. No mixer changes or external assets."""
from array import array
from functools import lru_cache
from io import BytesIO
from math import cos, exp, pi, sin
import wave

# Each voice has a root, attack time, initial tuning offset and resonances.
# Partial values are frequency ratio, relative amplitude and extra damping / s.
PRESET_LABELS = (
    ("bell", "晨雾轻铃"),
    ("wood", "暖木琴"),
    ("drop", "溪水微澜"),
    ("bowl", "暮色颂钵"),
)
PRESETS = {
    "bell": (392., .048, 0., ((2.01, .15, 5), (3., .045, 9))),
    "wood": (293.66, .042, .008, ((2., .20, 7), (4., .07, 15))),
    "drop": (349.23, .058, -.045, ((1.5, .15, 4), (2., .07, 6))),
    "bowl": (220., .085, 0., ((1.009, .32, 1), (2.003, .22, 2), (3.007, .09, 4))),
}
RATE = 16000
# Onset, duration and relative level. Two pairs keep the blink cue in two beats.
RHYTHMS = {
    "start": ((0., .43, .84), (.225, .39, .76), (.43, .46, 1.), (.725, .62, .86)),
    "beat": ((0., .26, 1.), (.145, .28, .66), (.46, .26, .97), (.605, .36, .72)),
    "finish": ((0., .48, .82), (.255, .45, .96), (.49, .44, .79),
               (.71, .44, .70), (1.01, .68, 1.)),
}

# Semitone offsets from each voice's root. Each ending settles on the root.
MELODIES = {
    "bell": {"start": (0, 4, 9, 7), "beat": (0, 4, 2, 0), "finish": (7, 9, 4, 2, 0)},
    "wood": {"start": (0, 7, 4, 9), "beat": (4, 0, 7, 4), "finish": (9, 7, 2, 4, 0)},
    "drop": {"start": (2, 0, 7, 4), "beat": (2, 4, 0, 2), "finish": (4, 9, 7, 4, 0)},
    "bowl": {"start": (0, 5, 7, 12), "beat": (7, 5, 5, 0), "finish": (12, 7, 9, 5, 0)},
}


@lru_cache(maxsize=12)
def _voice(kind, preset):
    root, attack, bend, partials = PRESETS[preset]
    rhythm = RHYTHMS[kind]
    length = max(start + duration for start, duration, _ in rhythm)
    buf = [0.] * (int(length * RATE) + 1)
    for (start, duration, level), pitch in zip(rhythm, MELODIES[preset][kind], strict=True):
        ratio = 2 ** (pitch / 12)
        offset = int(start * RATE)
        for i in range(int(duration * RATE)):
            t = i / RATE
            # Integrate a subtle pitch settling motion. No abrupt frequency steps.
            phase = 2*pi*root*ratio*(t + bend*.05*(1-exp(-t/.05)))
            rise = .5 - .5*cos(pi*min(1., t/attack))
            tail = max(0., (t-attack)/(duration-attack))
            envelope = rise * (.5 + .5*cos(pi*tail)) * exp(-2.4*t)
            tone = sin(phase)
            for multiple, weight, damping in partials:
                tone += weight * exp(-damping*t) * sin(multiple*phase)
            buf[offset+i] += level * envelope * tone
    peak = max(map(abs, buf))
    return tuple(v/peak for v in buf)


@lru_cache(maxsize=48)
def synth(kind, volume, preset="bell"):
    voice = _voice(kind, preset if preset in PRESETS else "bell")
    gain = (7600 if kind == "beat" else 15600) * max(0, min(volume, 100))/100
    samples = array("h", (round(gain*v) for v in voice))
    out = BytesIO()
    with wave.open(out, "wb") as stream:
        stream.setparams((1, 2, RATE, 0, "NONE", ""))
        stream.writeframes(samples.tobytes())
    return out.getvalue()


def audible(c,now):
    night=(now.hour-c["night_start"])%24 < (c["night_end"]-c["night_start"])%24
    return c["sound"] and not (night and c["quiet_night"])


def beat_due(elapsed,previous):
    slot=int(elapsed/3.75)
    return slot if previous<slot<=3 and elapsed-slot*3.75<.4 else None
