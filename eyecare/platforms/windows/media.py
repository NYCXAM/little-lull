"""Which other programs use a microphone or a camera. native/media.cpp asks Windows; no device is opened for it."""
import ctypes as ct
import threading
import time

from eyecare.core.config import ROOT
from eyecare.platforms import MediaUse
from .focus import processes

OWN = "adaptive-eye-care.exe"
WEBVIEW = "msedgewebview2.exe"  # shows the pages of other programs, ours included; the program itself is above it
# These hold a microphone all day long without anybody being in a call.
ALWAYS_ON = {"nvidia share.exe", "nvidia overlay.exe", "nvidia broadcast.exe", "nvcontainer.exe", "krisp.exe", "voiceaccess.exe",
             "steelseriessonar.exe", "voicemod.exe", "voicemeeter.exe", "voicemeeterpro.exe", "voicemeeter8.exe", "voicemeeter8x64.exe"}
ROOM = 64  # processes at most


def library():
    lib = ct.CDLL(str(ROOT.parent / "native" / "media.dll"))
    lib.beginMedia.restype = lib.endMedia.restype = None
    for ask in (lib.microphoneUsers, lib.cameraUsers):
        ask.argtypes = [ct.POINTER(ct.c_uint32), ct.c_int]
    return lib


def users(ask):
    """The process numbers, None when Windows does not say."""
    found = (ct.c_uint32 * ROOM)()
    count = ask(found, ROOM)
    return None if count < 0 else found[:count]


def names(pids, running):
    """The programs behind these processes, without our own and those that always listen."""
    found = set()
    for pid in pids:
        name, parent = running.get(pid, ("", 0))
        for _ in range(4):
            if name != WEBVIEW or parent not in running:
                break
            name, parent = running[parent]
        found.add(name)
    return found - ALWAYS_ON - {OWN, ""}


class Watch:
    """Asks in the background, as the audio service may take its time. Stops when nobody has wanted to know for a while."""
    EVERY, PATIENCE = 2, 10  # seconds

    def __init__(self, load=library, running=processes, clock=time.monotonic):
        self.load, self.running, self.clock = load, running, clock
        self.lock = threading.Lock()
        self.wake = threading.Event()
        self.thread = None
        self.wanted = self.read_at = -1e9
        self.last = MediaUse()

    def use(self):
        with self.lock:
            now = self.wanted = self.clock()
            if not self.thread:
                self.thread = threading.Thread(target=self._loop, name="media-use", daemon=True)
                self.thread.start()
            return self.last if now - self.read_at < self.PATIENCE else MediaUse()

    def read(self, lib):
        microphone, camera = users(lib.microphoneUsers), users(lib.cameraUsers)
        running = self.running() if microphone or camera else {}
        microphone, camera = (None if pids is None else names(pids, running) for pids in (microphone, camera))
        return MediaUse(None if microphone is None else bool(microphone), None if camera is None else bool(camera),
                        tuple(sorted((microphone or set()) | (camera or set()))))

    def _loop(self):
        try:
            lib = self.load()
        except (OSError, AttributeError):
            return  # not built: the thread stays set, so nobody tries again every other second
        lib.beginMedia()
        try:
            while True:
                last = self.read(lib)
                with self.lock:
                    self.last, self.read_at = last, self.clock()
                    if self.read_at - self.wanted > self.PATIENCE:
                        self.thread = None
                        return
                self.wake.wait(self.EVERY)
        finally:
            lib.endMedia()


_watch = Watch()


def media_use(own_camera):
    """Our own camera is known by its process, so it makes no difference whether it is open."""
    return _watch.use()
