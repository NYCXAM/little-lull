"""Windows native adapters. Qt integration is loaded only for desktop use."""
import os
from pathlib import Path

from eyecare.core.config import ROOT

DATA = Path(os.getenv("LOCALAPPDATA", ROOT)) / "AdaptiveEyeCare"
