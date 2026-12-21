"""Optional local ridge classifier. Inputs are scalars, never pixels or app names."""
from functools import lru_cache
import json
import math
from pathlib import Path

MODEL=Path(__file__).with_name("screen_weights.json")


def features(frames,typing):
    f=frames[-1]
    changes=[item.change for item in list(frames)[-2:] if item.change>=0]
    return [f.median,f.bright,f.saturation,f.contrast,f.text,f.height/30,f.density,
            sum(changes)/len(changes) if changes else 0,float(typing)]


@lru_cache(maxsize=1)
def coefficients():
    try:
        rows=json.loads(MODEL.read_text(encoding="utf8"))
        if len(rows)==4 and all(len(row)==10 and all(math.isfinite(x) for x in row) for row in rows):
            return rows
    except (OSError,ValueError,TypeError,OverflowError):
        pass
    return None


def review(frames,typing,scroll,rule):
    # Motion remains a temporal decision. Do not infer editing from a dark background.
    if rule[0]!="疑似阅读" or typing or scroll or len(frames)<2:return rule
    rows=coefficients()
    if not rows:return rule
    x=features(frames,typing)+[1.]
    scores=[sum(a*b for a,b in zip(row,x)) for row in rows]
    if scores[3]>max(scores[:3])+.15:
        return "未知","不足","疑似纹理，摘要模型与文字规则不一致"
    return rule
