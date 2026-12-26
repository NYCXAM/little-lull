#!/usr/bin/env bash
# Build, bundle, and code-sign the macOS app ("歇一会.app") from a clean clone.
#
# Required environment variables:
#   SIGN_IDENTITY          Code signing identity in login keychain (never stored in repo)
#   PYTHON_STANDALONE_TAR  Local path to cpython-3.13.18+20261215-aarch64-apple-darwin-install_only_stripped.tar.gz
#
# Optional environment variables:
#   PYTHON_STANDALONE_SHA256  Expected SHA-256 of the Python tarball (defaults to official 20261215 arm64 hash)
#   OUT_DIR                   Output directory (default: tools/mac/out)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
HELPER_DIR="$REPO_ROOT/native/mac"
APP_DIR="$REPO_ROOT/tauri-app"
TAURI_DIR="$APP_DIR/src-tauri"
OUT_DIR="${OUT_DIR:-$SCRIPT_DIR/out}"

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

echo "==> [1/6] Verifying standalone Python tarball SHA-256..."
ACTUAL_SHA256="$(shasum -a 256 "$PYTHON_STANDALONE_TAR" | awk '{print $1}')"
if [[ "$ACTUAL_SHA256" != "$EXPECTED_PY_SHA256" ]]; then
  echo "ERROR: SHA-256 mismatch for Python tarball!" >&2
  echo "  expected: $EXPECTED_PY_SHA256" >&2
  echo "  actual:   $ACTUAL_SHA256" >&2
  exit 1
fi
echo "SHA-256 OK: $ACTUAL_SHA256"

export PATH="$HOME/.cargo/bin:$PATH"

echo "==> [2/6] Building Swift EyeCareHelper (arm64 release)..."
(cd "$HELPER_DIR" && swift build -c release)
HELPER_BIN="$HELPER_DIR/.build/release/EyeCareHelper"
if [[ ! -x "$HELPER_BIN" ]]; then
  echo "ERROR: EyeCareHelper binary missing at $HELPER_BIN" >&2
  exit 1
fi

echo "==> [3/6] Building Tauri 2 macOS bundle..."
(
  cd "$APP_DIR"
  npm ci
  npm run tauri build -- --bundles app --config src-tauri/tauri.macos.conf.json
)

BUILT_APP="$TAURI_DIR/target/release/bundle/macos/歇一会.app"
if [[ ! -d "$BUILT_APP" ]]; then
  echo "ERROR: Built app bundle not found at $BUILT_APP" >&2
  exit 1
fi

echo "==> [4/6] Assembling $OUT_DIR/歇一会.app..."
mkdir -p "$OUT_DIR"
OUT_APP="$OUT_DIR/歇一会.app"
rm -rf "$OUT_APP"
cp -R "$BUILT_APP" "$OUT_APP"

MACOS_DIR="$OUT_APP/Contents/MacOS"
RES_DIR="$OUT_APP/Contents/Resources"
mkdir -p "$RES_DIR"

# Place Swift helper inside Contents/MacOS so it lives beside the main executable.
cp "$HELPER_BIN" "$MACOS_DIR/EyeCareHelper"
chmod +x "$MACOS_DIR/EyeCareHelper"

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
TMP_PY="$(mktemp -d)"
trap 'rm -rf "$TMP_PY"' EXIT
tar -xzf "$PYTHON_STANDALONE_TAR" -C "$TMP_PY"
rm -rf "$RES_DIR/runtime"
mv "$TMP_PY/python" "$RES_DIR/runtime"

PY_LIB="$RES_DIR/runtime/lib/python3.13"
for unused in test idlelib tkinter turtledemo ensurepip venv site-packages pydoc_data _pyrepl sqlite3 dbm curses lib2to3 config-3.13-darwin; do
  rm -rf "$PY_LIB/$unused"
done
rm -rf "$RES_DIR/runtime/include" "$RES_DIR/runtime/share"
rm -f "$RES_DIR/runtime/bin/idle3"* "$RES_DIR/runtime/bin/pip"* "$RES_DIR/runtime/bin/pydoc"* "$RES_DIR/runtime/bin/"*-config
rm -rf "$RES_DIR/runtime/lib/tcl"* "$RES_DIR/runtime/lib/tk"* "$RES_DIR/runtime/lib/itcl"* "$RES_DIR/runtime/lib/tdbc"*
find "$RES_DIR/runtime" -name "__pycache__" -type d -exec rm -rf {} + 2>/dev/null || true

# Verify no Windows binaries crept into the bundle.
WIN_FILES="$(find "$OUT_APP" -type f \( -name "*.exe" -o -name "*.dll" -o -name "*.cmd" \) || true)"
if [[ -n "$WIN_FILES" ]]; then
  echo "ERROR: Unexpected Windows files found in bundle:" >&2
  echo "$WIN_FILES" >&2
  exit 1
fi

xattr -cr "$OUT_APP"

echo "==> [5/6] Signing inside-out with hardened runtime..."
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
sign_file "$MACOS_DIR/adaptive-eye-care" --entitlements "$ENTITLEMENTS"
codesign --force --options runtime --timestamp=none --entitlements "$ENTITLEMENTS" --sign "$SIGN_IDENTITY" "$OUT_APP"

echo "==> [6/6] Verifying signature and standalone Python import..."
codesign --verify --deep --strict --verbose=2 "$OUT_APP"

# Verify only the camera entitlement is present (no screen-capture or microphone entitlements).
ENT_DUMP="$(codesign -d --entitlements - --xml "$OUT_APP" 2>/dev/null || true)"
if ! echo "$ENT_DUMP" | grep -q "com.apple.security.device.camera"; then
  echo "ERROR: Expected com.apple.security.device.camera entitlement missing on app!" >&2
  exit 1
fi
if echo "$ENT_DUMP" | grep -qiE "screen-capture|persistent-content-capture|device\.audio-input|device\.microphone"; then
  echo "ERROR: Unexpected screen-capture or microphone entitlement present on app!" >&2
  exit 1
fi

# Verify bundled Python imports eyecare.bridge and macOS services from an unrelated working directory.
(
  cd /tmp
  PYTHONDONTWRITEBYTECODE=1 PYTHONPATH="$RES_DIR" "$RES_DIR/runtime/bin/python3" -c "import eyecare.bridge, eyecare.platforms.mac.services"
)

echo "SUCCESS: Built and verified $OUT_APP"
du -sh "$OUT_APP"
