"""macOS desktop adapter package.

Importing this package must not spawn the Swift helper or import macOS-only modules,
so its unit tests can run on Windows as well.
"""
import os
from pathlib import Path


def data_dir() -> Path:
    override = os.environ.get("EYECARE_DATA")
    if override:
        return Path(override)
    return Path.home() / "Library" / "Application Support" / "AdaptiveEyeCare"


DATA = data_dir()
