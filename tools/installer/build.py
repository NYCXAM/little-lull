"""Builds the Windows installer. Run it with a Python 3.13 from python.org, whose files go into the package:

    py -3.13 tools/installer/build.py

Everything is made under local/installer, so a running copy of the app is not touched. The result is
local/installer/release/out/*-setup.exe. `--test` makes a copy with another name and id, which can be installed
and removed next to the real app.
"""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import py_compile
import shutil
import subprocess
import sys
import tempfile
import zipfile

import notices

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "tauri-app"
SHELL = APP / "src-tauri"
WORK = ROOT / "local" / "installer"
PYTHON = Path(sys.base_prefix)
TAG = f"python{sys.version_info.major}{sys.version_info.minor}"

# The backend uses the standard library only, and of the compiled parts only these. OpenSSL is left out on
# purpose: the app makes no connections, and without it there is nothing to keep patched.
BINARIES = ["python.exe", f"{TAG}.dll", "vcruntime140.dll", "vcruntime140_1.dll", "LICENSE.txt"]
MODULES = ["_ctypes.pyd", "libffi-8.dll", "_socket.pyd", "select.pyd", "unicodedata.pyd", "_decimal.pyd", "_queue.pyd"]
UNUSED = {"test", "idlelib", "tkinter", "turtledemo", "ensurepip", "venv", "site-packages", "__pycache__", "pydoc_data",
          "_pyrepl", "sqlite3", "dbm", "curses", "lib2to3"}


def run(*cmd, cwd=ROOT, env=None):
    print(">", *cmd, flush=True)
    subprocess.run([str(c) for c in cmd], cwd=cwd, env=env, check=True)


def compiled(source, name):
    """Bytecode that names no folder of this computer and is never checked against or written beside its source."""
    with tempfile.TemporaryDirectory() as d:
        out = Path(d) / "x.pyc"
        py_compile.compile(str(source), str(out), dfile=name, doraise=True,
                           invalidation_mode=py_compile.PycInvalidationMode.UNCHECKED_HASH)
        return out.read_bytes()


def make_runtime(to):
    to.mkdir(parents=True)
    for name in BINARIES:
        shutil.copy2(PYTHON / name, to)
    for name in MODULES:
        shutil.copy2(PYTHON / "DLLs" / name, to)
    lib = PYTHON / "Lib"
    with zipfile.ZipFile(to / f"{TAG}.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in sorted(lib.rglob("*.py")):
            part = f.relative_to(lib)
            if UNUSED.isdisjoint(part.parts):
                z.writestr(zipfile.ZipInfo(part.with_suffix(".pyc").as_posix()), compiled(f, part.as_posix()), zipfile.ZIP_DEFLATED)
    # This file makes Python ignore everything else on the computer: other installations, PYTHONPATH, the current folder.
    (to / f"{TAG}._pth").write_text(f"{TAG}.zip\n.\n..\n", encoding="utf-8")


def make_backend(to):
    tracked = subprocess.run(["git", "ls-files", "-z", "eyecare"], cwd=ROOT, check=True, capture_output=True).stdout
    for name in filter(None, tracked.decode("utf-8").split("\0")):
        target = to / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / name, target)
        if target.suffix == ".py":
            cache = Path(importlib.util.cache_from_source(str(target)))
            cache.parent.mkdir(exist_ok=True)
            cache.write_bytes(compiled(ROOT / name, name))


def no_folders(*places):
    """Stops when a file that goes into the package names a folder of this computer."""
    own = [str(p).encode(code).lower() for p in (ROOT, Path.home()) for code in ("utf-8", "utf-16-le")]
    for place in places:
        for f in [place] if place.is_file() else filter(Path.is_file, place.rglob("*")):
            data = f.read_bytes().lower()
            if any(word in data for word in own):
                sys.exit(f"{f} names a folder of this computer")


def make_stage(stage):
    shutil.rmtree(stage, ignore_errors=True)
    make_runtime(stage / "runtime")
    make_backend(stage)
    (stage / "native").mkdir()
    for name in ("capture.exe", "input.dll"):
        shutil.copy2(ROOT / "native" / name, stage / "native")
    for name in ("LICENSE", "LICENSE-EXCEPTION.md"):
        shutil.copy2(ROOT / name, stage)
    count, missing = notices.write(stage / "THIRD-PARTY-NOTICES.txt", ROOT, PYTHON)
    print(f"{count} components in the notices; without a text of their own: {', '.join(missing) or 'none'}")
    no_folders(stage)
    # The backend must come up with nothing but what is in the package.
    subprocess.run([stage / "runtime" / "python.exe", "-c", "import eyecare.bridge, eyecare.platforms.windows.services"],
                   cwd=tempfile.gettempdir(), check=True)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("--test", action="store_true", help="another name and id, for trying the installer beside the real app")
    test = parser.parse_args().test
    if sys.version_info[:2] != (3, 13) or not (PYTHON / f"{TAG}.dll").exists() or not (PYTHON / "DLLs" / "libffi-8.dll").exists():
        sys.exit("Run this with Python 3.13 from python.org (py -3.13); Conda and virtual environments are laid out differently.")

    kind = "test" if test else "release"
    stage = WORK / kind / "stage"
    if not (APP / "node_modules").exists():
        run("npm.cmd", "ci", cwd=APP)
    run("cmd", "/c", ROOT / "native" / "build.cmd")
    make_stage(stage)

    config = dict(bundle=dict(active=True, targets=["nsis"], resources={stage.as_posix() + "/": "./"}))
    if test:
        hooks = WORK / kind / "hooks.nsh"
        hooks.write_text('!define EYECARE_DATA "$TEMP\\eyecare-installer-test\\AdaptiveEyeCare"\n'
                         '!define EYECARE_RUN_NAME "AdaptiveEyeCareInstallerTest"\n'
                         f'!include "{SHELL.parents[1] / "tools" / "installer" / "hooks.nsh"}"\n', encoding="utf-8-sig")
        config |= dict(productName="歇一会 安装测试", identifier="com.adaptiveeyecare.installertest", mainBinaryName="eyecare-installer-test")
        # Silent, open to an automated check on this computer, and with a made-up camera in place of the real ones.
        windows = json.loads((SHELL / "tauri.conf.json").read_text(encoding="utf-8"))["app"]["windows"]
        for w in windows:
            w["additionalBrowserArgs"] += (" --mute-audio --remote-debugging-port=9337"
                                           " --use-fake-device-for-media-stream --use-fake-ui-for-media-stream")
        config["app"] = dict(windows=windows)
        config["bundle"]["windows"] = dict(nsis=dict(installerHooks=str(hooks)))
    overlay = WORK / kind / "tauri.json"
    overlay.write_text(json.dumps(config, ensure_ascii=False, indent=1), encoding="utf-8")

    # Folder names of this computer stay out of the program, and it needs no Visual C++ package on the other one.
    home = Path(os.environ.get("CARGO_HOME", Path.home() / ".cargo"))
    flags = ["-Ctarget-feature=+crt-static", f"--remap-path-prefix={home}=cargo", f"--remap-path-prefix={ROOT}=app",
             "-Clink-arg=/PDBALTPATH:%_PDB%"]
    env = os.environ | dict(CARGO_TARGET_DIR=str(WORK / "target"), CARGO_ENCODED_RUSTFLAGS="\x1f".join(flags))
    made = WORK / "target" / "release" / "bundle" / "nsis"
    shutil.rmtree(made, ignore_errors=True)
    run("node", APP / "node_modules" / "@tauri-apps" / "cli" / "tauri.js", "build", "--config", overlay, cwd=APP, env=env)

    no_folders(*(WORK / "target" / "release").glob("*.exe"))
    out = WORK / kind / "out"
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir()
    for f in made.glob("*-setup.exe"):
        shutil.copy2(f, out)
        print(f"{out / f.name}\n{f.stat().st_size / 1e6:.1f} MB, SHA-256 {hashlib.sha256(f.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    main()
