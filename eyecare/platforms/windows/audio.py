"""Asynchronous playback of locally synthesized WAV cues."""
from pathlib import Path
from tempfile import TemporaryDirectory
import winsound

from eyecare.core.audio import PRESETS, synth


class Player:
    def __init__(self):
        self.cache=None
        self.active=False

    def play(self,kind,volume,preset="bell"):
        # winsound does not support asynchronous SND_MEMORY. Only generated tones go here.
        if not volume:return
        preset=preset if preset in PRESETS else "bell"
        try:
            if not self.cache:self.cache=TemporaryDirectory(prefix="eye-tones-",ignore_cleanup_errors=True)
            path=Path(self.cache.name)/f"{preset}-{kind}-{volume}.wav"
            if not path.exists():path.write_bytes(synth(kind,volume,preset))
            winsound.PlaySound(str(path),winsound.SND_FILENAME|winsound.SND_ASYNC|winsound.SND_NODEFAULT)
            self.active=True
        except (OSError,RuntimeError):
            self.active=False

    def stop(self):
        if self.active:
            try:winsound.PlaySound(None,0)
            except RuntimeError:pass
            self.active=False
