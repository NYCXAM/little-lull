"""Collects the licence texts of everything that ends up in the installer."""
import argparse
import html
import json
from pathlib import Path
import re
import subprocess

TARGET = "x86_64-pc-windows-msvc"
MAC_TARGET = "aarch64-apple-darwin"
TEXTS = ("license", "licence", "copying", "notice", "unlicense", "copyright")


def crates(shell, target=TARGET):
    """Every Rust package compiled into the program. Build tools and macros are not part of it."""
    raw = subprocess.run(["cargo", "metadata", "--locked", "--format-version", "1", "--filter-platform", target],
                         cwd=shell, check=True, capture_output=True).stdout
    meta = json.loads(raw)
    packages = {p["id"]: p for p in meta["packages"]}
    nodes = {n["id"]: n for n in meta["resolve"]["nodes"]}
    todo, seen = [meta["resolve"]["root"]], set()
    while todo:
        at = todo.pop()
        if at in seen or any("proc-macro" in t["kind"] for t in packages[at]["targets"]):
            continue
        seen.add(at)
        todo += [d["pkg"] for d in nodes[at]["deps"] if any(k["kind"] is None for k in d["dep_kinds"])]
    seen.discard(meta["resolve"]["root"])
    for p in sorted((packages[i] for i in seen), key=lambda p: (p["name"], p["version"])):
        yield f'{p["name"]} {p["version"]}', p["license"] or "see text", p["repository"] or "", Path(p["manifest_path"]).parent, p["authors"]


def texts(folder):
    for f in sorted(folder.iterdir()):
        if f.is_file() and f.name.casefold().startswith(TEXTS) and f.suffix not in (".rs", ".html"):
            yield f.read_text(encoding="utf-8", errors="replace").replace("\r\n", "\n").strip()


def rust_library():
    """The Rust standard library is compiled into the program too. Its notices come with the compiler, as a web page."""
    root = Path(subprocess.run(["rustc", "--print", "sysroot"], check=True, capture_output=True, text=True, encoding="utf-8").stdout.strip())
    version = subprocess.run(["rustc", "--version"], check=True, capture_output=True, text=True).stdout.split()[1]
    page = (root / "share" / "doc" / "rust" / "COPYRIGHT-library.html").read_text(encoding="utf-8")
    page = re.sub(r"(?s)<(style|script|head)\b.*?</\1>", "", page)
    lines = [line.rstrip() for line in html.unescape(re.sub(r"<[^>]+>", "", page)).splitlines()]
    return version, re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def _python_license_file(python):
    for candidate in (python / "LICENSE.txt", python / "lib" / "python3.13" / "LICENSE.txt"):
        if candidate.is_file():
            return candidate
    raise FileNotFoundError(f"Python LICENSE.txt not found under {python}")


def _bundled_openssl_version(python):
    lib = python / "lib" / "libpython3.13.dylib"
    if lib.is_file():
        m = re.search(rb"OpenSSL ([0-9]+\.[0-9]+\.[0-9]+)", lib.read_bytes())
        if m:
            return m.group(1).decode("ascii")
    return "3.x"


def write(out, root, python, *, platform="windows"):
    if platform not in ("windows", "macos"):
        raise ValueError(f"unsupported platform: {platform}")
    app = root / "tauri-app"
    modules = app / "node_modules"
    own = Path(__file__).with_name("licenses")
    python_parts = (own / "python-parts.txt").read_text(encoding="utf-8").strip()
    if platform == "windows":
        entries = [("Python 3.13 (runtime folder)", "PSF-2.0", "https://www.python.org", [(python / "LICENSE.txt").read_text(encoding="utf-8").strip(), python_parts])]
    else:
        py_license = _python_license_file(python).read_text(encoding="utf-8").strip()
        entries = [
            ("Python 3.13 (python-build-standalone, runtime folder)", "PSF-2.0", "https://www.python.org", [py_license, python_parts]),
            ("python-build-standalone (standalone CPython distribution)", "MPL-2.0", "https://github.com/astral-sh/python-build-standalone", []),
        ]
    version, text = rust_library()
    entries.append((f"Rust standard library {version}", "MIT OR Apache-2.0", "https://www.rust-lang.org", [text]))
    for name in ("@mediapipe/tasks-vision", "@tauri-apps/api", "vite"):
        p = json.loads((modules / name / "package.json").read_text(encoding="utf-8"))
        entries.append((f'{name} {p["version"]}', p["license"], f"https://www.npmjs.com/package/{name}", list(texts(modules / name))))
    apache = next(t for t in texts(modules / "@mediapipe/tasks-vision") if "Apache License" in t)
    entries.append(("MediaPipe Face Landmarker model (face_landmarker.task)", "Apache-2.0",
                    "https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker", [apache]))
    entries.append(("EfficientDet-Lite0 model (efficientdet_lite0.tflite)", "Apache-2.0",
                    "https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector", [apache]))
    if platform == "windows":
        entries.append(("Microsoft WebView2 SDK loader", "BSD-3-Clause", "https://www.nuget.org/packages/Microsoft.Web.WebView2",
                        [(own / "webview2.txt").read_text(encoding="utf-8").strip()]))
        entries.append(("NSIS (the installer itself)", "Zlib", "https://nsis.sourceforge.io", [(own / "nsis.txt").read_text(encoding="utf-8").strip()]))
    else:
        openssl_ver = _bundled_openssl_version(python)
        entries.append((f"OpenSSL {openssl_ver} (bundled in standalone Python)", "Apache-2.0", "https://www.openssl.org", [apache]))
        entries.append(("libffi (bundled in standalone Python _ctypes)", "MIT", "https://sourceware.org/libffi/", [python_parts]))
        entries.append(("libmpdec / mpdecimal (bundled in standalone Python _decimal)", "BSD-2-Clause", "https://www.bytereef.org/mpdecimal/", [python_parts]))
        entries.append(("BLAKE2 / libb2 (bundled in standalone Python)", "CC0-1.0", "https://github.com/BLAKE2/libb2", []))
    missing = []
    target = TARGET if platform == "windows" else MAC_TARGET
    for name, licence, url, folder, authors in crates(app / "src-tauri", target=target):
        found = list(texts(folder))
        if not found:
            missing.append(name)
            licence += "; copyright " + (", ".join(authors) or f"the {name.split()[0]} authors")
        entries.append((name, licence, url, found))

    numbers = {}  # the same text is printed once
    lines = ["THIRD-PARTY SOFTWARE", "", "This program contains the following components. The licence texts follow the list.", ""]
    for name, licence, url, found in entries:
        refs = [numbers.setdefault(t, len(numbers) + 1) for t in found]
        where = "text " + ", ".join(map(str, refs)) if refs else "standard text of the licence named, no file supplied by its authors"
        lines.append(f"{name}\n    {licence}; {where}" + (f"\n    {url}" if url else ""))
    for text, number in numbers.items():
        lines += ["", "=" * 78, f"Text {number}", "=" * 78, "", text]
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return len(entries), missing


def main():
    parser = argparse.ArgumentParser(description="Generate THIRD-PARTY-NOTICES.txt for Windows or macOS.")
    parser.add_argument("--platform", choices=("windows", "macos"), default="windows")
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--root", default=Path(__file__).resolve().parents[2], type=Path)
    parser.add_argument("--python", required=True, type=Path)
    args = parser.parse_args()
    count, missing = write(args.out, args.root, args.python, platform=args.platform)
    print(f"{count} components in {args.out} ({args.platform}); without a text of their own: {', '.join(missing) or 'none'}")


if __name__ == "__main__":
    main()
