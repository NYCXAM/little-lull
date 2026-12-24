#!/usr/bin/env bash
# Emergency screen restore for Experiment D (gamma + overlay).
# Safe to run at any time: restores ColorSync gamma tables on all displays
# and stops any running EyeCareHelper dimmer overlay.
set -euo pipefail

pkill -9 -x EyeCareHelper 2>/dev/null || true

python3 - <<'PY'
import ctypes
cg = ctypes.CDLL("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics")
cg.CGDisplayRestoreColorSyncSettings()
print("CGDisplayRestoreColorSyncSettings() called successfully.")
PY
