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
    "bell": (392., .045, 0., ((2.01, .15, 5), (3., .045, 9))),
    "wood": (293.66, .030, .008, ((2., .20, 7), (4., .07, 15))),
    "drop": (349.23, .055, -.045, ((1.5, .15, 4), (2., .07, 6))),
    "bowl": (220., .085, 0., ((1.009, .32, 1), (2.003, .19, 2))),
}
RATE = 16000
# A single invitation, a descending resolution and one quiet breathing pulse.
# Each note specifies onset, pitch ratio, duration and relative level.
PHRASES = {
    "start": ((0., 1., .59, 1.),),
    "finish": ((0., 1.25, .50, .82), (.255, 1., .62, 1.)),
    "beat": ((0., .75, .35, 1.),),
}


@lru_cache(maxsize=12)
def _voice(kind, preset):
    root, attack, bend, partials = PRESETS[preset]
    notes = PHRASES[kind]
    length = max(start + duration for start, _, duration, _ in notes)
    buf = [0.] * (int(length * RATE) + 1)
    for start, ratio, duration, level in notes:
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
    gain = (3900 if kind == "beat" else 10200) * max(0, min(volume, 100))/100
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
