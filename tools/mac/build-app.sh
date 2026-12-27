#!/usr/bin/env bash
# Build, bundle, code-sign, and package the macOS app ("歇一会.app") from a clean clone:
#   - tools/mac/out/歇一会.app
#   - tools/mac/out/Little-Lull_<version>_arm64.app.tar.gz  (in-app updater bundle)
#   - tools/mac/out/Little-Lull_<version>_arm64.dmg         (user download image)
#
# Required environment variables:
#   SIGN_IDENTITY          Code signing identity in login keychain (must contain no '@' / email)
#   PYTHON_STANDALONE_TAR  Local path to cpython-3.13.18+20261215-aarch64-apple-darwin-install_only_stripped.tar.gz
#
# Optional environment variables:
#   PYTHON_STANDALONE_SHA256  Expected SHA-256 of the Python tarball
#   OUT_DIR                   Output directory (default: tools/mac/out)
#   EXTRA_TAURI_CONFIG        Optional additional Tauri JSON config overlay (used for isolated update tests)
#   ARTIFACT_PREFIX           Output archive name prefix (default: Little-Lull)
#   SKIP_DMG                  Set to 1 to skip DMG creation (e.g. isolated updater test builds)
#   CARGO_TARGET_DIR          Optional separate Cargo target directory
set -euo pipefail
export LC_ALL=en_US.UTF-8 # tar spells the Chinese name of the app in octal otherwise

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
HELPER_DIR="$REPO_ROOT/native/mac"
APP_DIR="$REPO_ROOT/tauri-app"
TAURI_DIR="$APP_DIR/src-tauri"
OUT_DIR="${OUT_DIR:-$SCRIPT_DIR/out}"
ARTIFACT_PREFIX="${ARTIFACT_PREFIX:-Little-Lull}"

EXPECTED_PY_SHA256="${PYTHON_STANDALONE_SHA256:-d48c41b0e03bb060c3a87e18b00e4b1947671fb0286fa6c9066e1637f40c82c8}"
ENTITLEMENTS="$TAURI_DIR/entitlements.plist"
PY_ENTITLEMENTS="$TAURI_DIR/python-entitlements.plist"

if [[ -z "${SIGN_IDENTITY:-}" ]]; then
  echo "ERROR: SIGN_IDENTITY environment variable is required (not stored in repository)." >&2
  exit 1
fi
if [[ -z "${PYTHON_STANDALONE_TAR:-}" ]]; then
  echo "ERROR: PYTHON_STANDALONE_TAR environment variable is required." >&2
  exit 1
fi
if [[ ! -f "$PYTHON_STANDALONE_TAR" ]]; then
  echo "ERROR: Python tarball not found: $PYTHON_STANDALONE_TAR" >&2
  exit 1
fi

echo "==> [1/9] Verifying signing certificate and standalone Python tarball..."
CERT_PEM="$(security find-certificate -c "$SIGN_IDENTITY" -p 2>/dev/null || true)"
if [[ -z "$CERT_PEM" ]]; then
  echo "ERROR: Signing certificate '$SIGN_IDENTITY' not found in keychain." >&2
  exit 1
fi
CERT_META="$(printf '%s\n' "$CERT_PEM" | openssl x509 -noout -subject -issuer -dates -ext subjectAltName 2>/dev/null || true)"
echo "$CERT_META"
if printf '%s\n' "$CERT_META" | grep -q '@'; then
  echo "ERROR: Signing certificate '$SIGN_IDENTITY' contains an email address ('@'). Refusing to build." >&2
  exit 1
fi
if printf '%s\n' "$CERT_PEM" | openssl x509 -noout -text 2>/dev/null | grep -q '@'; then
  echo "ERROR: Signing certificate '$SIGN_IDENTITY' text contains '@'. Refusing to build." >&2
  exit 1
fi

ACTUAL_SHA256="$(shasum -a 256 "$PYTHON_STANDALONE_TAR" | awk '{print $1}')"
if [[ "$ACTUAL_SHA256" != "$EXPECTED_PY_SHA256" ]]; then
  echo "ERROR: SHA-256 mismatch for Python tarball!" >&2
  echo "  expected: $EXPECTED_PY_SHA256" >&2
  echo "  actual:   $ACTUAL_SHA256" >&2
  exit 1
fi
echo "SHA-256 OK: $ACTUAL_SHA256"

export PATH="$HOME/.cargo/bin:$PATH"
CARGO_HOME_DIR="${CARGO_HOME:-$HOME/.cargo}"

# Determine effective productName, version, and mainBinaryName across base + macOS + optional overlay configs.
read -r PRODUCT_NAME VERSION MAIN_BIN_NAME < <(python3.13 - "$TAURI_DIR/tauri.conf.json" "$TAURI_DIR/tauri.macos.conf.json" "${EXTRA_TAURI_CONFIG:-}" <<'PY'
import json, sys
cfg = {}
for p in sys.argv[1:]:
    if p:
        with open(p, encoding="utf-8") as f:
            d = json.load(f)
        for k in ("productName", "version", "mainBinaryName"):
            if k in d:
                cfg[k] = d[k]
print(cfg.get("productName", "歇一会"), cfg.get("version", "0.0.0"), cfg.get("mainBinaryName", "adaptive-eye-care"))
PY
)
# productName may contain spaces (e.g. "歇一会 安装测试"), so read each field on its own line.
PRODUCT_NAME="$(python3.13 - "$TAURI_DIR/tauri.conf.json" "$TAURI_DIR/tauri.macos.conf.json" "${EXTRA_TAURI_CONFIG:-}" <<'PY'
import json, sys
v = "歇一会"
for p in sys.argv[1:]:
    if p:
        d = json.load(open(p, encoding="utf-8"))
        if "productName" in d: v = d["productName"]
print(v)
PY
)"
VERSION="$(python3.13 - "$TAURI_DIR/tauri.conf.json" "$TAURI_DIR/tauri.macos.conf.json" "${EXTRA_TAURI_CONFIG:-}" <<'PY'
import json, sys
v = "0.0.0"
for p in sys.argv[1:]:
    if p:
        d = json.load(open(p, encoding="utf-8"))
        if "version" in d: v = d["version"]
print(v)
PY
)"
MAIN_BIN_NAME="$(python3.13 - "$TAURI_DIR/tauri.conf.json" "$TAURI_DIR/tauri.macos.conf.json" "${EXTRA_TAURI_CONFIG:-}" <<'PY'
import json, sys
v = "adaptive-eye-care"
for p in sys.argv[1:]:
    if p:
        d = json.load(open(p, encoding="utf-8"))
        if "mainBinaryName" in d: v = d["mainBinaryName"]
print(v)
PY
)"
APP_BUNDLE_NAME="${PRODUCT_NAME}.app"
echo "Target bundle: $APP_BUNDLE_NAME (version $VERSION, binary $MAIN_BIN_NAME)"

echo "==> [2/9] Building Swift EyeCareHelper (arm64 release, path-remapped)..."
(
  cd "$HELPER_DIR"
  swift build -c release \
    -Xswiftc -debug-prefix-map -Xswiftc "$REPO_ROOT/native/mac/Sources=app/Sources" \
    -Xswiftc -file-prefix-map -Xswiftc "$REPO_ROOT=app" \
    -Xswiftc -file-prefix-map -Xswiftc "$HOME=home"
)
HELPER_BIN="$HELPER_DIR/.build/release/EyeCareHelper"
if [[ ! -x "$HELPER_BIN" ]]; then
  echo "ERROR: EyeCareHelper binary missing at $HELPER_BIN" >&2
  exit 1
fi

echo "==> [3/9] Building Tauri 2 macOS bundle (path-remapped, stripped)..."
RUSTFLAGS_ENCODED="$(python3.13 -c 'import sys; print("\x1f".join(sys.argv[1:]), end="")' \
  "--remap-path-prefix=${CARGO_HOME_DIR}=cargo" \
  "--remap-path-prefix=${REPO_ROOT}=app" \
  "--remap-path-prefix=${HOME}=home" \
  "-Cstrip=symbols")"

TAURI_BUILD_ARGS=(--bundles app --config src-tauri/tauri.macos.conf.json)
if [[ -n "${EXTRA_TAURI_CONFIG:-}" ]]; then
  TAURI_BUILD_ARGS+=(--config "$EXTRA_TAURI_CONFIG")
fi

(
  cd "$APP_DIR"
  if [[ ! -d node_modules ]]; then
    npm ci
  fi
  CARGO_ENCODED_RUSTFLAGS="$RUSTFLAGS_ENCODED" \
    npm run tauri build -- "${TAURI_BUILD_ARGS[@]}"
)

TARGET_BASE="${CARGO_TARGET_DIR:-$TAURI_DIR/target}"
BUILT_APP="$TARGET_BASE/release/bundle/macos/$APP_BUNDLE_NAME"
if [[ ! -d "$BUILT_APP" ]]; then
  echo "ERROR: Built app bundle not found at $BUILT_APP" >&2
  exit 1
fi

echo "==> [4/9] Assembling $OUT_DIR/$APP_BUNDLE_NAME..."
mkdir -p "$OUT_DIR"
OUT_APP="$OUT_DIR/$APP_BUNDLE_NAME"
rm -rf "$OUT_APP"
cp -R "$BUILT_APP" "$OUT_APP"

MACOS_DIR="$OUT_APP/Contents/MacOS"
RES_DIR="$OUT_APP/Contents/Resources"
mkdir -p "$RES_DIR"

# Place Swift helper inside Contents/MacOS beside the main executable and strip local debug stabs.
cp "$HELPER_BIN" "$MACOS_DIR/EyeCareHelper"
chmod +x "$MACOS_DIR/EyeCareHelper"
strip -x "$MACOS_DIR/EyeCareHelper"
strip -x "$MACOS_DIR/$MAIN_BIN_NAME"

# Copy localized InfoPlist.strings (zh-Hans and en) into Contents/Resources.
for lproj in zh-Hans.lproj en.lproj; do
  if [[ -f "$TAURI_DIR/resources/$lproj/InfoPlist.strings" ]]; then
    mkdir -p "$RES_DIR/$lproj"
    cp "$TAURI_DIR/resources/$lproj/InfoPlist.strings" "$RES_DIR/$lproj/InfoPlist.strings"
  fi
done

# Bundle tracked eyecare/ sources into Contents/Resources/eyecare, excluding Windows adapters and binaries.
rm -rf "$RES_DIR/eyecare"
(
  cd "$REPO_ROOT"
  git ls-files -z eyecare | while IFS= read -r -d '' rel; do
    case "$rel" in
      eyecare/platforms/windows/*|*.exe|*.dll|*.cmd|*.pyd)
        continue
        ;;
    esac
    mkdir -p "$RES_DIR/$(dirname "$rel")"
    cp "$rel" "$RES_DIR/$rel"
  done
)

# Extract and prune standalone Python 3.13 into Contents/Resources/runtime.
TMP_WORK="$(mktemp -d)"
trap 'rm -rf "$TMP_WORK"' EXIT
tar -xzf "$PYTHON_STANDALONE_TAR" -C "$TMP_WORK"
rm -rf "$RES_DIR/runtime"
mv "$TMP_WORK/python" "$RES_DIR/runtime"

PY_LIB="$RES_DIR/runtime/lib/python3.13"
for unused in test idlelib tkinter turtledemo ensurepip venv site-packages pydoc_data _pyrepl sqlite3 dbm curses lib2to3 config-3.13-darwin; do
  rm -rf "$PY_LIB/$unused"
done
rm -rf "$RES_DIR/runtime/include" "$RES_DIR/runtime/share"
rm -f "$RES_DIR/runtime/bin/idle3"* "$RES_DIR/runtime/bin/pip"* "$RES_DIR/runtime/bin/pydoc"* "$RES_DIR/runtime/bin/"*-config
rm -rf "$RES_DIR/runtime/lib/tcl"* "$RES_DIR/runtime/lib/tk"* "$RES_DIR/runtime/lib/itcl"* "$RES_DIR/runtime/lib/tdbc"* "$RES_DIR/runtime/lib/thread"*
rm -f "$RES_DIR/runtime/lib/libtcl"* "$RES_DIR/runtime/lib/libtk"* "$RES_DIR/runtime/lib/libitcl"* "$RES_DIR/runtime/lib/libthread"* "$RES_DIR/runtime/lib/libpython3.13.tbd.in"
for unused_so in _tkinter _sqlite3 _curses _curses_panel _dbm readline _lzma _bz2 pyexpat _xxtestfuzz; do
  rm -f "$PY_LIB/lib-dynload/${unused_so}".*.so
done
find "$RES_DIR/runtime" -name "__pycache__" -type d -exec rm -rf {} + 2>/dev/null || true

# Copy licence files and generate macOS THIRD-PARTY-NOTICES.txt into Contents/Resources.
cp "$REPO_ROOT/LICENSE" "$RES_DIR/LICENSE"
cp "$REPO_ROOT/LICENSE-EXCEPTION.md" "$RES_DIR/LICENSE-EXCEPTION.md"
python3.13 "$REPO_ROOT/tools/installer/notices.py" \
  --platform macos \
  --root "$REPO_ROOT" \
  --python "$RES_DIR/runtime" \
  --out "$RES_DIR/THIRD-PARTY-NOTICES.txt"

# Verify no Windows binaries crept into the bundle.
WIN_FILES="$(find "$OUT_APP" -type f \( -name "*.exe" -o -name "*.dll" -o -name "*.cmd" \) || true)"
if [[ -n "$WIN_FILES" ]]; then
  echo "ERROR: Unexpected Windows files found in bundle:" >&2
  echo "$WIN_FILES" >&2
  exit 1
fi

echo "==> [5/9] Checking bundle contains no local paths or username (no_folders)..."
python3.13 - "$OUT_APP" "$REPO_ROOT" "$HOME" <<'PY'
from pathlib import Path
import sys

app = Path(sys.argv[1])
repo = Path(sys.argv[2])
home = Path(sys.argv[3])
username = home.name
path_needles = []
for token in (str(repo), str(home), f"/Users/{username}"):
    if not token:
        continue
    for enc in ("utf-8", "utf-16-le"):
        path_needles.append((token, enc, token.encode(enc).lower()))

user_needles = [(username, enc, username.encode(enc).lower()) for enc in ("utf-8", "utf-16-le")] if username else []
# Tracked public copyright notice intentionally names the repository author; still scanned for paths above.
copyright_files = {"Contents/Resources/LICENSE-EXCEPTION.md"}

hits = []
for f in sorted(app.rglob("*")):
    if not f.is_file() or f.is_symlink():
        continue
    rel = f.relative_to(app).as_posix()
    data = f.read_bytes().lower()
    checks = path_needles if rel in copyright_files else (path_needles + user_needles)
    for token, enc, needle in checks:
        if needle in data:
            hits.append((rel, token, enc))
            break

if hits:
    print("ERROR: Local folder or username leaked into .app bundle:", file=sys.stderr)
    for rel, token, enc in hits:
        print(f"  {rel} matched {token!r} ({enc})", file=sys.stderr)
    sys.exit(1)
print(f"no_folders OK: scanned {app.name}, zero local paths or username matches.")
PY

xattr -cr "$OUT_APP"

echo "==> [6/9] Signing inside-out with hardened runtime..."
sign_file() {
  local target="$1"
  shift
  codesign --force --options runtime --timestamp=none "$@" --sign "$SIGN_IDENTITY" "$target"
}

while IFS= read -r -d '' f; do
  if file -b "$f" | grep -q "Mach-O"; then
    case "$(basename "$f")" in
      python|python3|python3.*)
        sign_file "$f" --entitlements "$PY_ENTITLEMENTS"
        ;;
      *)
        sign_file "$f"
        ;;
    esac
  fi
done < <(find "$RES_DIR/runtime" -type f \( -name "*.dylib" -o -name "*.so" -o -perm -111 \) -print0)

sign_file "$MACOS_DIR/EyeCareHelper"
sign_file "$MACOS_DIR/$MAIN_BIN_NAME" --entitlements "$ENTITLEMENTS"
codesign --force --options runtime --timestamp=none --entitlements "$ENTITLEMENTS" --sign "$SIGN_IDENTITY" "$OUT_APP"

echo "==> [7/9] Verifying signature, entitlements, and standalone Python import..."
codesign --verify --deep --strict --verbose=2 "$OUT_APP"

ENT_DUMP="$(codesign -d --entitlements - --xml "$OUT_APP" 2>/dev/null || true)"
if ! echo "$ENT_DUMP" | grep -q "com.apple.security.device.camera"; then
  echo "ERROR: Expected com.apple.security.device.camera entitlement missing on app!" >&2
  exit 1
fi
if echo "$ENT_DUMP" | grep -qiE "screen-capture|persistent-content-capture|device\.audio-input|device\.microphone"; then
  echo "ERROR: Unexpected screen-capture or microphone entitlement present on app!" >&2
  exit 1
fi

(
  cd /tmp
  PYTHONDONTWRITEBYTECODE=1 PYTHONPATH="$RES_DIR" "$RES_DIR/runtime/bin/python3" -c "import eyecare.bridge, eyecare.platforms.mac.services"
)

echo "==> [8/9] Packaging updater archive (.app.tar.gz)..."
TAR_NAME="${ARTIFACT_PREFIX}_${VERSION}_arm64.app.tar.gz"
TAR_PATH="$OUT_DIR/$TAR_NAME"
rm -f "$TAR_PATH"
COPYFILE_DISABLE=1 tar --no-mac-metadata --no-xattrs --exclude='.DS_Store' -czf "$TAR_PATH" -C "$OUT_DIR" "$APP_BUNDLE_NAME"

# Verify tar structure: strictly top-level <App>.app/, no ./ or ._ entries.
TAR_LIST="$(tar -tzf "$TAR_PATH")"
if printf '%s\n' "$TAR_LIST" | grep -qE '^\./|/\._|^\._'; then
  echo "ERROR: Updater tarball contains './' or AppleDouble '._' entries!" >&2
  exit 1
fi
FIRST_ENTRY="$(printf '%s\n' "$TAR_LIST" | head -n 1)"
if [[ "$FIRST_ENTRY" != "$APP_BUNDLE_NAME/" && "$FIRST_ENTRY" != "$APP_BUNDLE_NAME" ]]; then
  echo "ERROR: Unexpected top-level entry in updater tarball: $FIRST_ENTRY (expected $APP_BUNDLE_NAME/)" >&2
  exit 1
fi

# Unpack tarball into temp dir and verify signature survives archive round-trip.
TAR_VERIFY="$TMP_WORK/tar_verify"
mkdir -p "$TAR_VERIFY"
tar -xzf "$TAR_PATH" -C "$TAR_VERIFY"
codesign --verify --deep --strict "$TAR_VERIFY/$APP_BUNDLE_NAME"
echo "Tarball round-trip signature OK: $TAR_PATH"

DMG_NAME="${ARTIFACT_PREFIX}_${VERSION}_arm64.dmg"
DMG_PATH="$OUT_DIR/$DMG_NAME"
if [[ "${SKIP_DMG:-0}" != "1" ]]; then
  echo "==> [9/9] Packaging and verifying DMG..."
  DMG_STAGE="$TMP_WORK/dmg_stage"
  mkdir -p "$DMG_STAGE"
  cp -R "$OUT_APP" "$DMG_STAGE/$APP_BUNDLE_NAME"
  ln -s /Applications "$DMG_STAGE/Applications"
  cp "$REPO_ROOT/tools/mac/FIRST-OPEN.txt" "$DMG_STAGE/第一次打开 - First Open.txt"
  cp "$REPO_ROOT/LICENSE" "$DMG_STAGE/LICENSE"
  cp "$REPO_ROOT/LICENSE-EXCEPTION.md" "$DMG_STAGE/LICENSE-EXCEPTION.md"
  cp "$RES_DIR/THIRD-PARTY-NOTICES.txt" "$DMG_STAGE/THIRD-PARTY-NOTICES.txt"
  xattr -cr "$DMG_STAGE"

  rm -f "$DMG_PATH"
  hdiutil create -volname "Little Lull" -srcfolder "$DMG_STAGE" -ov -format UDZO "$DMG_PATH"

  DMG_MNT="$TMP_WORK/dmg_mnt"
  mkdir -p "$DMG_MNT"
  hdiutil attach -nobrowse -readonly -mountpoint "$DMG_MNT" "$DMG_PATH" >/dev/null
  DMG_OK=0
  if codesign --verify --deep --strict "$DMG_MNT/$APP_BUNDLE_NAME"; then
    DMG_OK=1
  fi
  hdiutil detach "$DMG_MNT" >/dev/null
  if [[ "$DMG_OK" != "1" ]]; then
    echo "ERROR: codesign verification failed on mounted DMG!" >&2
    exit 1
  fi
  echo "DMG mount signature OK: $DMG_PATH"
else
  echo "==> [9/9] Skipping DMG (SKIP_DMG=1)."
fi

echo ""
echo "=== Release Artifacts ==="
du -sh "$OUT_APP"
for art in "$TAR_PATH" "$DMG_PATH"; do
  if [[ -f "$art" ]]; then
    sz_mb="$(python3.13 -c "import os; print(f'{os.path.getsize(\"$art\") / 1e6:.2f} MB')")"
    sha="$(shasum -a 256 "$art" | awk '{print $1}')"
    echo "$(basename "$art"): $sz_mb, SHA-256 $sha"
  fi
done
echo "SUCCESS: Built and verified $OUT_APP"
