"""Adds the signed macOS arm64 update bundle to an existing Windows latest.json.

Intended to run on the release PC where the private update signing key lives:

    py -3.13 tools/mac/add_to_release.py Little-Lull_2.2.0_arm64.app.tar.gz local/installer/release/out/latest.json

Uses only the Python standard library and the repository's `@tauri-apps/cli`.
Reads the private key path from `LITTLE_LULL_KEY` (default `~/.little-lull/update.key`),
matching `tools/installer/build.py`. Preserves `windows-x86_64` and all top-level fields,
and produces identical output when run repeatedly on the same inputs.
"""
import argparse
import base64
import json
import os
from pathlib import Path
import plistlib
import re
import subprocess
import sys
import tarfile

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "tauri-app"
TAURI = APP / "node_modules" / "@tauri-apps/cli" / "tauri.js"
DEFAULT_LATEST = ROOT / "local" / "installer" / "release" / "out" / "latest.json"
DEFAULT_KEY = Path.home() / ".little-lull" / "update.key"
MAC_PLATFORM = "darwin-aarch64"
WIN_PLATFORM = "windows-x86_64"


def default_key_path() -> Path:
    return Path(os.environ.get("LITTLE_LULL_KEY", str(DEFAULT_KEY)))


def read_tarball_version(tarball: Path) -> str:
    """Read CFBundleShortVersionString from `<App>.app/Contents/Info.plist` inside the `.app.tar.gz`."""
    try:
        with tarfile.open(tarball, "r:gz") as tf:
            plist_members = [
                m for m in tf.getmembers()
                if m.isfile() and re.fullmatch(r"[^/]+\.app/Contents/Info\.plist", m.name)
            ]
            if len(plist_members) != 1:
                raise ValueError(
                    f"Expected exactly one '<App>.app/Contents/Info.plist' in {tarball.name}, "
                    f"found {[m.name for m in plist_members]}"
                )
            fh = tf.extractfile(plist_members[0])
            if fh is None:
                raise ValueError(f"Could not read {plist_members[0].name} from {tarball.name}")
            info = plistlib.loads(fh.read())
    except (tarfile.TarError, OSError, plistlib.InvalidFileException) as exc:
        raise ValueError(f"Cannot read macOS update tarball {tarball}: {exc}") from exc

    version = str(info.get("CFBundleShortVersionString") or "").strip()
    if not version:
        raise ValueError(f"Missing CFBundleShortVersionString in {tarball.name}")
    return version


def filename_version(tarball: Path) -> str | None:
    m = re.search(r"_(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)_", tarball.name)
    return m.group(1) if m else None


def _decode_minisign_keynum_from_pubkey(pub_path: Path) -> bytes | None:
    if not pub_path.is_file():
        return None
    try:
        raw = base64.b64decode(pub_path.read_text(encoding="utf-8").strip())
        lines = raw.decode("utf-8").splitlines()
        if len(lines) < 2:
            return None
        key_bytes = base64.b64decode(lines[1].strip())
        return key_bytes[2:10] if len(key_bytes) >= 10 else None
    except Exception:
        return None


def _parse_sig_metadata(sig_b64: str) -> tuple[bytes | None, dict[str, str]]:
    """Return (keynum, trusted_comment_fields) from a Tauri base64-encoded minisign signature."""
    try:
        text = base64.b64decode(sig_b64.strip()).decode("utf-8")
        lines = text.splitlines()
        if len(lines) < 4 or not lines[2].startswith("trusted comment: "):
            return None, {}
        sig_bytes = base64.b64decode(lines[1].strip())
        keynum = sig_bytes[2:10] if len(sig_bytes) >= 10 else None
        fields: dict[str, str] = {}
        for part in lines[2][len("trusted comment: "):].split("\t"):
            if ":" in part:
                k, v = part.split(":", 1)
                fields[k.strip()] = v.strip()
        return keynum, fields
    except Exception:
        return None, {}


def _can_reuse_sig(tarball: Path, sig_path: Path, version: str, key_path: Path) -> str | None:
    if not sig_path.is_file():
        return None
    if sig_path.stat().st_mtime_ns < tarball.stat().st_mtime_ns:
        return None
    sig = sig_path.read_text(encoding="utf-8").strip()
    if not sig:
        return None
    sig_keynum, fields = _parse_sig_metadata(sig)
    if fields.get("version") != version or fields.get("file") != tarball.name:
        return None
    pub_keynum = _decode_minisign_keynum_from_pubkey(Path(f"{key_path}.pub"))
    if pub_keynum is not None and sig_keynum != pub_keynum:
        return None
    return sig


def sign_tarball(tarball: Path, version: str, key_path: Path, *, force: bool = False) -> str:
    sig_path = tarball.with_name(tarball.name + ".sig")
    if not force:
        reused = _can_reuse_sig(tarball, sig_path, version, key_path)
        if reused is not None:
            return reused
    if not TAURI.is_file():
        raise FileNotFoundError(f"Tauri CLI not found: {TAURI}. Run `npm ci` in tauri-app first.")
    key_text = key_path.read_text(encoding="utf-8").strip()
    if not key_text:
        raise ValueError(f"Signing key file is empty: {key_path}")
    env = os.environ | {
        "TAURI_SIGNING_PRIVATE_KEY": key_text,
        "TAURI_SIGNING_PRIVATE_KEY_PASSWORD": os.environ.get("TAURI_SIGNING_PRIVATE_KEY_PASSWORD", ""),
    }
    subprocess.run(
        ["node", str(TAURI), "signer", "sign", "--app-version", version, str(tarball.resolve())],
        cwd=APP,
        env=env,
        check=True,
    )
    if not sig_path.is_file():
        raise RuntimeError(f"Expected signature file was not created: {sig_path}")
    return sig_path.read_text(encoding="utf-8").strip()


def infer_mac_url(win_url: str, tarball_name: str) -> str:
    if "/" not in win_url:
        raise ValueError(f"Cannot infer release URL directory from windows-x86_64 url: {win_url!r}")
    return win_url.rsplit("/", 1)[0] + "/" + tarball_name


def add_to_release(
    tarball: Path,
    latest_path: Path,
    *,
    key_path: Path | None = None,
    url: str | None = None,
    force: bool = False,
) -> dict:
    if not tarball.is_file():
        raise FileNotFoundError(f"macOS update tarball not found: {tarball}")
    if not latest_path.is_file():
        raise FileNotFoundError(f"latest.json not found: {latest_path}")

    key = key_path if key_path is not None else default_key_path()
    if not key.is_file():
        raise FileNotFoundError(
            f"Update signing key not found: {key}. Set LITTLE_LULL_KEY or place the backup key there."
        )

    try:
        manifest = json.loads(latest_path.read_text(encoding="utf-8"))
    except ValueError as exc:
        raise ValueError(f"Invalid JSON in {latest_path}: {exc}") from exc

    if not isinstance(manifest, dict):
        raise ValueError(f"Expected JSON object in {latest_path}")
    version = str(manifest.get("version") or "").strip()
    if not version:
        raise ValueError(f"Missing 'version' in {latest_path}")

    platforms = manifest.get("platforms")
    if not isinstance(platforms, dict) or WIN_PLATFORM not in platforms:
        raise ValueError(f"Missing '{WIN_PLATFORM}' entry in {latest_path}; build Windows release first.")
    win_entry = platforms[WIN_PLATFORM]
    if not isinstance(win_entry, dict) or not win_entry.get("url") or not win_entry.get("signature"):
        raise ValueError(f"Incomplete '{WIN_PLATFORM}' entry in {latest_path} (needs both 'url' and 'signature').")

    tar_version = read_tarball_version(tarball)
    if tar_version != version:
        raise ValueError(
            f"Version mismatch: {latest_path.name} has {version}, but {tarball.name} contains {tar_version}."
        )
    name_ver = filename_version(tarball)
    if name_ver is not None and name_ver != version:
        raise ValueError(
            f"Filename version mismatch: {latest_path.name} has {version}, but filename {tarball.name} says {name_ver}."
        )

    mac_url = url or infer_mac_url(str(win_entry["url"]), tarball.name)
    signature = sign_tarball(tarball, version, key, force=force)

    updated = dict(manifest)
    updated_platforms = dict(platforms)
    updated_platforms[MAC_PLATFORM] = {"url": mac_url, "signature": signature}
    updated["platforms"] = updated_platforms

    rendered = json.dumps(updated, indent=2) + "\n"
    if latest_path.read_text(encoding="utf-8") != rendered:
        tmp = latest_path.with_suffix(".json.tmp")
        tmp.write_text(rendered, encoding="utf-8")
        tmp.replace(latest_path)
    return updated


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Sign a macOS arm64 .app.tar.gz updater archive and add darwin-aarch64 to latest.json."
    )
    parser.add_argument("tarball", type=Path, help="Path to Little-Lull_<version>_arm64.app.tar.gz")
    parser.add_argument(
        "latest",
        nargs="?",
        default=DEFAULT_LATEST,
        type=Path,
        help=f"Path to Windows latest.json (default: {DEFAULT_LATEST})",
    )
    parser.add_argument("--key", type=Path, default=None, help="Override LITTLE_LULL_KEY path")
    parser.add_argument("--url", default=None, help="Override download URL for darwin-aarch64")
    parser.add_argument("--force", action="store_true", help="Re-sign even if a matching .sig already exists")
    args = parser.parse_args()
    try:
        result = add_to_release(args.tarball, args.latest, key_path=args.key, url=args.url, force=args.force)
    except (FileNotFoundError, ValueError, RuntimeError, subprocess.CalledProcessError) as exc:
        sys.exit(f"ERROR: {exc}")
    print(f"Updated {args.latest} with {MAC_PLATFORM} ({result['version']}): {result['platforms'][MAC_PLATFORM]['url']}")


if __name__ == "__main__":
    main()
