"""Builds the Windows installer and the zip that needs no installing. Run it with a Python 3.13 from python.org,
whose files go into the package:

    py -3.13 tools/installer/build.py

Everything is made under local/installer, so a running copy of the app is not touched. The result is
local/installer/release/out: the installer, the zip, and latest.json, which tells the copies in use about the new
version. All three go into the release on GitHub under the names they have, with the tag v<version>. `--test` makes a
copy with another name and id, which can be installed and removed next to the real app, and a newer version of it to
update to.

The app runs a downloaded version only if it is signed with the private key in KEY, which is in no repository. Without
that key no installed copy can ever be updated again.
"""
import argparse
from datetime import datetime, timezone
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
TAURI = APP / "node_modules" / "@tauri-apps" / "cli" / "tauri.js"
PYTHON = Path(sys.base_prefix)
KEY = Path(os.environ.get("LITTLE_LULL_KEY", Path.home() / ".little-lull" / "update.key"))
EXE = "adaptive-eye-care"  # the program as Cargo names it; the app knows itself by this name, see eyecare/bridge.py
TAG = f"python{sys.version_info.major}{sys.version_info.minor}"

# The backend uses the standard library only, and of the compiled parts only these. OpenSSL is left out on
# purpose: the backend makes no connections (looking for a new version is done in src-tauri), and without it there
# is nothing to keep patched.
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
    for name in ("capture.exe", "input.dll", "media.dll"):
        shutil.copy2(ROOT / "native" / name, stage / "native")
    for name in ("LICENSE", "LICENSE-EXCEPTION.md"):
        shutil.copy2(ROOT / name, stage)
    count, missing = notices.write(stage / "THIRD-PARTY-NOTICES.txt", ROOT, PYTHON)
    print(f"{count} components in the notices; without a text of their own: {', '.join(missing) or 'none'}")
    no_folders(stage)
    # The backend must come up with nothing but what is in the package.
    subprocess.run([stage / "runtime" / "python.exe", "-c", "import eyecare.bridge, eyecare.platforms.windows.services"],
                   cwd=tempfile.gettempdir(), check=True)


def make_zip(to, stage, exe):
    """The same files as the installer brings, in one folder. Without an uninstall.exe beside it the app knows that it
    was not installed, and only says that there is a new version instead of running the installer (update.rs)."""
    with zipfile.ZipFile(to, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        z.write(exe, f"Little-Lull/{exe.name}")
        for f in sorted(filter(Path.is_file, stage.rglob("*"))):
            z.write(f, f"Little-Lull/{f.relative_to(stage).as_posix()}")


def build(kind, config, key, address, stage, extra_env=()):
    """One installer, signed, with the latest.json that announces it, and the zip. `address` is where they will lie."""
    version = config.get("version") or json.loads((SHELL / "tauri.conf.json").read_text(encoding="utf-8"))["version"]
    overlay = WORK / kind / "tauri.json"
    overlay.parent.mkdir(parents=True, exist_ok=True)
    overlay.write_text(json.dumps(config, ensure_ascii=False, indent=1), encoding="utf-8")

    # Folder names of this computer stay out of the program, and it needs no Visual C++ package on the other one.
    home = Path(os.environ.get("CARGO_HOME", Path.home() / ".cargo"))
    flags = ["-Ctarget-feature=+crt-static", f"--remap-path-prefix={home}=cargo", f"--remap-path-prefix={ROOT}=app",
             "-Clink-arg=/PDBALTPATH:%_PDB%"]
    env = os.environ | dict(CARGO_TARGET_DIR=str(WORK / "target"), CARGO_ENCODED_RUSTFLAGS="\x1f".join(flags),
                            TAURI_SIGNING_PRIVATE_KEY=key.read_text(encoding="utf-8").strip(), TAURI_SIGNING_PRIVATE_KEY_PASSWORD="") | dict(extra_env)
    made = WORK / "target" / "release" / "bundle" / "nsis"
    shutil.rmtree(made, ignore_errors=True)
    run("node", TAURI, "build", "--config", overlay, cwd=APP, env=env)

    no_folders(*(WORK / "target" / "release").glob("*.exe"))
    out = WORK / kind / "out"
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir()
    [setup] = made.glob("*-setup.exe")
    f = out / f"Little-Lull_{version}_x64-setup.exe"
    shutil.copy2(setup, f)
    packed = out / f"Little-Lull_{version}_x64-portable.zip"
    make_zip(packed, stage, WORK / "target" / "release" / f"{config.get('mainBinaryName', EXE)}.exe")
    signature = setup.with_name(setup.name + ".sig").read_text(encoding="utf-8").strip()
    (out / "latest.json").write_text(json.dumps(dict(
        version=version, pub_date=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        platforms={"windows-x86_64": dict(url=address.format(version=version) + f.name, signature=signature)}), indent=2) + "\n", encoding="utf-8")
    for made_file in (f, packed):
        print(f"{made_file}\n{made_file.stat().st_size / 1e6:.1f} MB, SHA-256 {hashlib.sha256(made_file.read_bytes()).hexdigest()}")
    print(out / "latest.json")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("--test", action="store_true", help="another name and id, for trying the installer beside the real app")
    test = parser.parse_args().test
    if sys.version_info[:2] != (3, 13) or not (PYTHON / f"{TAG}.dll").exists() or not (PYTHON / "DLLs" / "libffi-8.dll").exists():
        sys.exit("Run this with Python 3.13 from python.org (py -3.13); Conda and virtual environments are laid out differently.")

    if not test and not KEY.exists():
        sys.exit(f"The key that signs new versions is missing: {KEY}. Put the backup there; a new key would shut out every installed copy.")

    kind = "test" if test else "release"
    stage = WORK / kind / "stage"
    if not (APP / "node_modules").exists():
        run("npm.cmd", "ci", cwd=APP)
    run("cmd", "/c", ROOT / "native" / "build.cmd")
    make_stage(stage)

    config = dict(bundle=dict(active=True, targets=["nsis"], createUpdaterArtifacts=True, resources={stage.as_posix() + "/": "./"}))
    if not test:
        return build(kind, config, KEY, "https://github.com/NYCXAM/little-lull/releases/download/v{version}/", stage)

    key = WORK / kind / "update.key"  # a key of its own, so that the real one is not needed for a check
    if not key.exists():
        run("node", TAURI, "signer", "generate", "--ci", "-w", key, cwd=APP)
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
    # New versions come from the check itself, on this computer.
    address = "http://127.0.0.1:9338/"
    config["plugins"] = dict(updater=dict(pubkey=Path(f"{key}.pub").read_text(encoding="utf-8").strip(),
                                          endpoints=[address + "latest.json"], dangerousInsecureTransportProtocol=True))
    apart = dict(EYECARE_CHECK="1")
    build(kind, config, key, address, stage, apart)
    build("test-next", config | dict(version="99.0.0"), key, address, stage, apart)


if __name__ == "__main__":
    main()
