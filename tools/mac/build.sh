#!/usr/bin/env bash
# Build, assemble, and code-sign EyeCareLab.app from a clean clone.
#
# Required environment variable:
#   SIGN_IDENTITY   Code signing identity in login keychain (required, not stored in repo)
#
# Optional environment variables:
#   PYTHON_STANDALONE_TAR  Path to a python-build-standalone 3.13 arm64 tarball to bundle inside .app
#   RUNTIME_LAYOUT         "resources" (default: Contents/Resources/runtime) or "macos" (Contents/MacOS/runtime)
#   ALLOW_LOCAL_NET        "1" to inject NSAllowsLocalNetworking into Info.plist (default "0" for A1 baseline)
#   OUT_DIR                Output directory (default: tools/mac/out)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
HELPER_DIR="$SCRIPT_DIR/helper"
LAB_DIR="$SCRIPT_DIR/lab"
OUT_DIR="${OUT_DIR:-$SCRIPT_DIR/out}"
RUNTIME_LAYOUT="${RUNTIME_LAYOUT:-resources}"
ALLOW_LOCAL_NET="${ALLOW_LOCAL_NET:-0}"
ENTITLEMENTS="$LAB_DIR/src-tauri/entitlements.plist"
PY_ENTITLEMENTS="$LAB_DIR/src-tauri/python-entitlements.plist"

if [[ -z "${SIGN_IDENTITY:-}" ]]; then
  echo "ERROR: SIGN_IDENTITY environment variable is required (not stored in repository)." >&2
  echo "Example: SIGN_IDENTITY=\"<your-signing-identity>\" ./tools/mac/build.sh" >&2
  exit 1
fi

export PATH="$HOME/.cargo/bin:$PATH"

echo "==> [1/5] Building Swift EyeCareHelper (arm64 release)..."
(cd "$HELPER_DIR" && swift build -c release)
HELPER_BIN="$HELPER_DIR/.build/release/EyeCareHelper"
if [[ ! -x "$HELPER_BIN" ]]; then
  echo "ERROR: EyeCareHelper binary missing at $HELPER_BIN" >&2
  exit 1
fi

echo "==> [2/5] Building EyeCareLab Tauri 2 app..."
(
  cd "$LAB_DIR"
  if [[ -f package-lock.json ]]; then
    npm ci
  else
    npm install
  fi
  npm run tauri build -- --bundles app
)

BUILT_APP="$LAB_DIR/src-tauri/target/release/bundle/macos/EyeCareLab.app"
if [[ ! -d "$BUILT_APP" ]]; then
  echo "ERROR: Built app not found at $BUILT_APP" >&2
  exit 1
fi

echo "==> [3/5] Assembling $OUT_DIR/EyeCareLab.app (layout=$RUNTIME_LAYOUT)..."
mkdir -p "$OUT_DIR"
OUT_APP="$OUT_DIR/EyeCareLab.app"
rm -rf "$OUT_APP"
cp -R "$BUILT_APP" "$OUT_APP"

MACOS_DIR="$OUT_APP/Contents/MacOS"
RES_DIR="$OUT_APP/Contents/Resources"
mkdir -p "$RES_DIR"

if [[ "$RUNTIME_LAYOUT" == "resources" ]]; then
  PY_DEST_BASE="$RES_DIR"
else
  PY_DEST_BASE="$MACOS_DIR"
fi

# Always place EyeCareHelper inside Contents/MacOS so Screen Recording attribution belongs to EyeCareLab.app
cp "$HELPER_BIN" "$MACOS_DIR/EyeCareHelper"
chmod +x "$MACOS_DIR/EyeCareHelper"

# Place runner.py and tracked eyecare/ sources (never __pycache__ or untracked files)
cp "$SCRIPT_DIR/runner.py" "$PY_DEST_BASE/runner.py"
rm -rf "$PY_DEST_BASE/eyecare"
(
  cd "$REPO_ROOT"
  git ls-files -z eyecare | while IFS= read -r -d '' rel; do
    mkdir -p "$PY_DEST_BASE/$(dirname "$rel")"
    cp "$rel" "$PY_DEST_BASE/$rel"
  done
)

# Optionally bundle standalone Python 3.13 runtime (G1/G2/G3)
if [[ -n "${PYTHON_STANDALONE_TAR:-}" ]]; then
  if [[ ! -f "$PYTHON_STANDALONE_TAR" ]]; then
    echo "ERROR: PYTHON_STANDALONE_TAR not found: $PYTHON_STANDALONE_TAR" >&2
    exit 1
  fi
  echo "==> [3b/5] Bundling standalone Python 3.13 runtime into $PY_DEST_BASE/runtime..."
  TMP_PY="$(mktemp -d)"
  trap 'rm -rf "$TMP_PY"' EXIT
  tar -xzf "$PYTHON_STANDALONE_TAR" -C "$TMP_PY"
  rm -rf "$PY_DEST_BASE/runtime"
  mv "$TMP_PY/python" "$PY_DEST_BASE/runtime"
  # Prune unused stdlib modules/tools (mirroring tools/installer/build.py)
  PY_LIB="$PY_DEST_BASE/runtime/lib/python3.13"
  for unused in test idlelib tkinter turtledemo ensurepip venv site-packages pydoc_data _pyrepl sqlite3 dbm curses lib2to3 config-3.13-darwin; do
    rm -rf "$PY_LIB/$unused"
  done
  rm -rf "$PY_DEST_BASE/runtime/include" "$PY_DEST_BASE/runtime/share"
  rm -f "$PY_DEST_BASE/runtime/bin/idle3"* "$PY_DEST_BASE/runtime/bin/pip"* "$PY_DEST_BASE/runtime/bin/pydoc"* "$PY_DEST_BASE/runtime/bin/"*-config
  rm -rf "$PY_DEST_BASE/runtime/lib/tcl"* "$PY_DEST_BASE/runtime/lib/tk"* "$PY_DEST_BASE/runtime/lib/itcl"* "$PY_DEST_BASE/runtime/lib/tdbc"*
  find "$PY_DEST_BASE/runtime" -name "__pycache__" -type d -exec rm -rf {} + 2>/dev/null || true
fi

# Optionally add NSAllowsLocalNetworking to Info.plist (for A1 fallback if default fails)
if [[ "$ALLOW_LOCAL_NET" == "1" ]]; then
  PLIST="$OUT_APP/Contents/Info.plist"
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity dict" "$PLIST" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity:NSAllowsLocalNetworking bool true" "$PLIST" 2>/dev/null || \
    /usr/libexec/PlistBuddy -c "Set :NSAppTransportSecurity:NSAllowsLocalNetworking true" "$PLIST"
fi

# Strip quarantine/extended attributes before signing
xattr -cr "$OUT_APP"

echo "==> [4/5] Signing inside-out with hardened runtime..."
sign_file() {
  local target="$1"
  shift
  codesign --force --options runtime --timestamp=none "$@" --sign "$SIGN_IDENTITY" "$target"
}

# Sign bundled Python Mach-O dylibs, .so extensions, and executables from deepest first
if [[ -d "$PY_DEST_BASE/runtime" ]]; then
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
  done < <(find "$PY_DEST_BASE/runtime" -type f \( -name "*.dylib" -o -name "*.so" -o -perm -111 \) -print0)
fi

sign_file "$MACOS_DIR/EyeCareHelper"
sign_file "$MACOS_DIR/eyecare-lab" --entitlements "$ENTITLEMENTS"
codesign --force --options runtime --timestamp=none --entitlements "$ENTITLEMENTS" --sign "$SIGN_IDENTITY" "$OUT_APP"

echo "==> [5/5] Verifying signature (codesign --verify --deep --strict)..."
codesign --verify --deep --strict --verbose=2 "$OUT_APP"
echo "SUCCESS: Built and signed $OUT_APP"
du -sh "$OUT_APP"
