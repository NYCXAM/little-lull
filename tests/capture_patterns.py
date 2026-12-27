"""Deterministic procedural patterns for cross-platform capture --fixtures verification.

Generates >=12 synthetic 32BGRA patterns purely from code (no fonts, no screenshots,
100% identical byte-for-byte on macOS and Windows) and runs them through the platform's
native `--fixtures` binary (`EyeCareHelper` on macOS, `native/capture.exe` on Windows).

Usage:
  python3 tests/capture_patterns.py --write tests/capture_patterns_mac.json
  python3 tests/capture_patterns.py --compare tests/capture_patterns_mac.json
"""
import argparse
import json
from pathlib import Path
import struct
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Field indices in the output line (features.h):
# 0:p10 1:median 2:p90 3:bright 4:sat 5:tint 6:contrast 7:text 8:height 9:change
# 10:density 11:cost_ms 12:cluster 13:unchanged 14:faint 15:aim 16:mid 17:rim
# 18..45: 28 layout floats
# 46:rest of the screen 47:share of it the window covers 48:mean of all of it (Windows only, not compared)
RATIO_INDICES = (0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 14, 16, 17, *range(18, 46))
HEIGHT_INDEX = 8
EXACT_INDICES = (12, 13, 15)  # cluster, unchanged, aim (and change<0 vs >=0 sign)
SKIP_INDEX = 11  # compute time ms is not compared across machines


def default_exe() -> Path:
    if sys.platform == "darwin":
        from eyecare.platforms.mac.helper import find_helper_binary
        return find_helper_binary()
    return ROOT / "native" / "capture.exe"


def pack_frame(w: int, h: int, bgra: bytes, *, x: int = 0, y: int = 0, rw: int = 0, rh: int = 0,
               rotation: int = 1, hdr: int = 0, dim: int = 0) -> bytes:
    assert len(bgra) == w * h * 4
    return struct.pack("<10I", w, h, x, y, rw, rh, rotation, hdr, dim, 0) + bgra


def _stripe_text_page(w: int, h: int, bg: tuple[int, int, int], fg: tuple[int, int, int],
                      band_h: int, period: int, stroke_w: int = 2, gap_w: int = 6) -> bytes:
    bg_px = bytes((bg[2], bg[1], bg[0], 255))
    fg_px = bytes((fg[2], fg[1], fg[0], 255))
    unit = fg_px * stroke_w + bg_px * gap_w
    reps = (w + stroke_w + gap_w - 1) // (stroke_w + gap_w)
    ink_row = (unit * reps)[: w * 4]
    blank_row = bg_px * w
    return b"".join(ink_row if (y % period) < band_h else blank_row for y in range(h))


def _solid_page(w: int, h: int, bgr: tuple[int, int, int]) -> bytes:
    return bytes((bgr[0], bgr[1], bgr[2], 255)) * (w * h)


def _gradient_page(w: int, h: int) -> bytes:
    rows = []
    for y in range(h):
        g_val = (y * 255) // max(1, h - 1)
        row = bytearray(w * 4)
        for x in range(w):
            r_val = (x * 255) // max(1, w - 1)
            b_val = 255 - r_val
            off = x * 4
            row[off] = b_val
            row[off + 1] = g_val
            row[off + 2] = r_val
            row[off + 3] = 255
        rows.append(bytes(row))
    return b"".join(rows)


def _seeded_noise_page(w: int, h: int, seed: int = 0x12345678) -> bytes:
    # Deterministic 32-bit LCG (identical across all Python versions and platforms).
    s = seed & 0xFFFFFFFF
    out = bytearray(w * h * 4)
    # Generate 16x16 deterministic tile and offset per block for speed + full-image variation.
    tile = bytearray(256 * 4)
    for i in range(256):
        s = (s * 1664525 + 1013904223) & 0xFFFFFFFF
        b = (s >> 24) & 0xFF
        g = (s >> 16) & 0xFF
        r = (s >> 8) & 0xFF
        off = i * 4
        tile[off] = b
        tile[off + 1] = g
        tile[off + 2] = r
        tile[off + 3] = 255
    for y in range(h):
        row_off = y * w * 4
        shift = ((y * 37) % 256) * 4
        shifted = bytes(tile[shift:] + tile[:shift])
        reps = (w + 255) // 256
        out[row_off : row_off + w * 4] = (shifted * reps)[: w * 4]
    return bytes(out)


def _moving_square_frame(w: int, h: int, sq_x: int, sq_y: int, sq_size: int = 340) -> bytes:
    dark = bytes((24, 24, 24, 255))
    bright = bytes((235, 235, 235, 255))
    full_dark = dark * w
    rows = []
    for y in range(h):
        if sq_y <= y < sq_y + sq_size:
            left = max(0, sq_x)
            right = min(w, sq_x + sq_size)
            rows.append(dark * left + bright * max(0, right - left) + dark * max(0, w - right))
        else:
            rows.append(full_dark)
    return b"".join(rows)


def _crosshair_frame(w: int, h: int, bg_level: int) -> bytes:
    bg = bytes((bg_level, bg_level, bg_level, 255))
    mark = bytes((0, 255, 0, 255))  # bright green symmetric crosshair fixed at center
    cx, cy = w // 2, h // 2
    full_bg = bg * w
    rows = []
    for y in range(h):
        dy = y - cy
        if -7 <= dy <= 6:
            row = bytearray(full_bg)
            if -1 <= dy <= 0:
                for x in range(cx - 7, cx + 7):
                    row[x * 4 : x * 4 + 4] = mark
            else:
                for x in (cx - 1, cx):
                    row[x * 4 : x * 4 + 4] = mark
            rows.append(bytes(row))
        else:
            rows.append(full_bg)
    return b"".join(rows)


def _roi_document_page(w: int = 1600, h: int = 900) -> bytes:
    dark = bytes((18, 18, 18, 255))
    white = bytes((248, 248, 248, 255))
    ink_unit = (dark * 2 + white * 6) * 100  # 800 px wide
    side = dark * 400
    rows = []
    for y in range(h):
        if 50 <= y < 850:
            mid = ink_unit if ((y - 50) % 24) < 10 else (white * 800)
            rows.append(side + mid + side)
        else:
            rows.append(dark * w)
    return b"".join(rows)


def _shade(bgra: bytes, factor: float) -> bytes:
    lut = bytes(min(255, max(0, round(v * factor))) for v in range(256))
    arr = bytearray(bgra)
    for i in range(0, len(arr), 4):
        arr[i] = lut[arr[i]]
        arr[i + 1] = lut[arr[i + 1]]
        arr[i + 2] = lut[arr[i + 2]]
    return bytes(arr)


def build_patterns() -> list[tuple[str, list[bytes]]]:
    """Return 14 named deterministic pattern cases (each a list of 1..N sequential frames)."""
    w, h = 1280, 720
    med_light = _stripe_text_page(w, h, (250, 250, 250), (30, 30, 30), band_h=12, period=24)
    roi_doc = _roi_document_page(1600, 900)

    return [
        # 1-3. Three sizes of stripe text (light background)
        ("small_text_light", [pack_frame(w, h, _stripe_text_page(w, h, (248, 248, 248), (24, 24, 24), band_h=6, period=14))]),
        ("medium_text_light", [pack_frame(w, h, med_light)]),
        ("large_text_light", [pack_frame(w, h, _stripe_text_page(w, h, (245, 245, 245), (25, 25, 25), band_h=22, period=38))]),
        # 4. Dark theme stripe text
        ("medium_text_dark", [pack_frame(w, h, _stripe_text_page(w, h, (28, 28, 32), (222, 222, 228), band_h=12, period=24))]),
        # 5-6. Low-contrast text (light and dark)
        ("low_contrast_light", [pack_frame(w, h, _stripe_text_page(w, h, (235, 235, 235), (185, 185, 185), band_h=10, period=22))]),
        ("low_contrast_dark", [pack_frame(w, h, _stripe_text_page(w, h, (36, 36, 36), (84, 84, 84), band_h=10, period=22))]),
        # 7. Smooth color gradient (tint + saturation, no text)
        ("color_gradient", [pack_frame(w, h, _gradient_page(w, h))]),
        # 8. Deterministic seeded noise
        ("seeded_noise", [pack_frame(w, h, _seeded_noise_page(w, h, seed=0x20261225))]),
        # 9. Moving bright square across 5 frames (tests change, cluster, mid/rim motion)
        ("moving_square", [
            pack_frame(w, h, _moving_square_frame(w, h, 80 + i * 160, 120 + i * 45, 340))
            for i in range(5)
        ]),
        # 10. Static repeated page (tests change=0 and unchanged=1)
        ("static_repeat", [pack_frame(w, h, med_light), pack_frame(w, h, med_light)]),
        # 11. Fixed symmetric center crosshair over shifting background (6 frames -> aim > 0)
        ("crosshair", [
            pack_frame(w, h, _crosshair_frame(w, h, lvl))
            for lvl in (40, 140, 60, 180, 50, 200)
        ]),
        # 12. All black
        ("all_black", [pack_frame(w, h, _solid_page(w, h, (0, 0, 0)))]),
        # 13. Partial ROI analysis (full frame vs center document ROI)
        ("roi_partial", [
            pack_frame(1600, 900, roi_doc),
            pack_frame(1600, 900, roi_doc, x=400, y=50, rw=800, rh=800),
        ]),
        # 14. Dimmed screen compensation (plain, 50% dim, 75% dim)
        ("dimmed_page", [
            pack_frame(w, h, med_light, dim=0),
            pack_frame(w, h, _shade(med_light, 0.5), dim=500),
            pack_frame(w, h, _shade(med_light, 0.75), dim=750),
        ]),
    ]


def run_all(exe: Path | None = None) -> dict[str, list[str | list[float]]]:
    """Run each named pattern case in a fresh `--fixtures` process so cases stay isolated."""
    binary = exe or default_exe()
    results: dict[str, list[str | list[float]]] = {}
    for name, frames in build_patterns():
        p = subprocess.run([str(binary), "--fixtures"], input=b"".join(frames), capture_output=True, check=True)
        parsed: list[str | list[float]] = []
        for raw in p.stdout.decode("utf-8").splitlines():
            s = raw.strip()
            if s == "black":
                parsed.append("black")
            else:
                vals = [float(x) for x in s.split()]
                assert len(vals) in (46, 49), f"{name}: expected 46 or 49 numbers, got {len(vals)}"
                parsed.append(vals[:46])
        assert len(parsed) == len(frames), f"{name}: expected {len(frames)} outputs, got {len(parsed)}"
        results[name] = parsed
    return results


def compare_results(actual: dict, expected: dict) -> list[str]:
    """Compare two capture_patterns outputs using the cross-platform tolerance standard."""
    diffs: list[str] = []
    if set(actual) != set(expected):
        return [f"pattern set mismatch: {sorted(actual)} vs {sorted(expected)}"]
    for name in sorted(expected):
        a_list, e_list = actual[name], expected[name]
        if len(a_list) != len(e_list):
            diffs.append(f"{name}: frame count {len(a_list)} != {len(e_list)}")
            continue
        for idx, (a, e) in enumerate(zip(a_list, e_list)):
            if isinstance(a, str) or isinstance(e, str):
                if a != e:
                    diffs.append(f"{name}[{idx}]: {a!r} != {e!r}")
                continue
            if len(a) != len(e):
                diffs.append(f"{name}[{idx}]: length {len(a)} != {len(e)}")
                continue
            for col in RATIO_INDICES:
                if abs(a[col] - e[col]) > 0.01:
                    diffs.append(f"{name}[{idx}] col {col}: {a[col]} vs {e[col]} (diff {abs(a[col] - e[col]):.4f} > 0.01)")
            if (a[HEIGHT_INDEX] < 0) != (e[HEIGHT_INDEX] < 0) or abs(a[HEIGHT_INDEX] - e[HEIGHT_INDEX]) > 1:
                diffs.append(f"{name}[{idx}] height: {a[HEIGHT_INDEX]} vs {e[HEIGHT_INDEX]}")
            if (a[9] < 0) != (e[9] < 0):
                diffs.append(f"{name}[{idx}] change-present mismatch: {a[9]} vs {e[9]}")
            for col in EXACT_INDICES:
                if int(a[col]) != int(e[col]):
                    diffs.append(f"{name}[{idx}] exact col {col}: {a[col]} != {e[col]}")
    return diffs


def main() -> int:
    ap = argparse.ArgumentParser(description="Run deterministic capture --fixtures patterns.")
    ap.add_argument("--exe", type=Path, default=None, help="Path to EyeCareHelper or capture.exe")
    ap.add_argument("--write", type=Path, default=None, help="Save results JSON to path")
    ap.add_argument("--compare", type=Path, default=None, help="Compare against saved JSON")
    args = ap.parse_args()

    res = run_all(args.exe)
    if args.write:
        payload = {"pattern_count": len(res), "patterns": res}
        args.write.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        print(f"Wrote {len(res)} patterns to {args.write}")
    if args.compare:
        ref = json.loads(args.compare.read_text(encoding="utf-8"))
        ref_patterns = ref["patterns"] if "patterns" in ref else ref
        diffs = compare_results(res, ref_patterns)
        if diffs:
            for d in diffs:
                print("DIFF:", d, file=sys.stderr)
            return 1
        print(f"MATCH: all {len(res)} patterns within tolerance against {args.compare}")
    if not args.write and not args.compare:
        print(json.dumps({"pattern_count": len(res), "patterns": res}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
