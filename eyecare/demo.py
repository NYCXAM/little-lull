"""Generate a standalone, offline replay viewer or probe foreground categories."""
import argparse
import json
import time
import sys
from pathlib import Path
from eyecare.core.engine import replay, validate, timing_reason
from eyecare.core.focus import LABEL, classify
from eyecare.core.config import ROOT, read
from eyecare.platforms import backend


def foreground(apps):
    return classify(backend().foreground_exe(), apps)


def build(c, cases):
    results = []
    for case in cases:
        overrides = case.get("overrides", {})
        if overrides.keys() - {"input_bonus", "defer_high", "snooze_s", "sunset"}:
            raise ValueError("unsupported experiment override")
        result = replay(case, c | overrides)
        result["overrides"] = overrides
        results.append(result)
    return results


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser()
    parser.add_argument("--settings", type=Path, default=ROOT/"settings.json")
    parser.add_argument("--cases", type=Path, default=ROOT/"scenarios.json")
    parser.add_argument("--out", type=Path, default=ROOT.parent/"replay.html")
    parser.add_argument("--focus", type=int, metavar="SECONDS")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    config = read(args.settings)
    validate(config)
    if args.focus is not None:
        if args.focus < 1:
            parser.error("--focus must be positive")
        for i in range(args.focus):
            ctx = foreground(config["apps"])
            reason = timing_reason(ctx, "unknown", True, config)
            print(f"{i:4d}s  {LABEL[ctx]} · {reason}", flush=True)
            if i+1 < args.focus:
                time.sleep(1)
        return
    results = build(config, read(args.cases))
    data = json.dumps(dict(config=config, cases=results), ensure_ascii=False,
                      separators=(",", ":"), allow_nan=False)
    if args.json:
        print(data)
        return
    template = (ROOT/"viewer.html").read_text(encoding="utf-8-sig")
    args.out.write_text(template.replace("__DATA__", data.replace("<", r"\u003c")),
                        encoding="utf-8")
    print(args.out)


if __name__ == "__main__":
    main()
