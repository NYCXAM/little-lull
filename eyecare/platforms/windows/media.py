"""Which other programs use a microphone or a camera, from the record that Windows keeps for its own privacy page.

Windows notes for every program when it last began and stopped to use either device. This reads the times of those
that have not stopped, and never opens a device itself."""
from ctypes import c_ulonglong, windll
import time
import winreg

from eyecare.platforms import MediaUse
from .focus import running_apps

STORE = r"Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore"
OWN = {"adaptive-eye-care.exe"}
WEBVIEW = "msedgewebview2.exe"  # shows our own pages, and those of other programs too
# These listen all day long without anybody being in a call.
ALWAYS_ON = {"nvidia share.exe", "nvcontainer.exe", "nvidia broadcast.exe", "nvidia overlay.exe", "krisp.exe", "voiceaccess.exe",
             "steelseriessonar.exe", "voicemeeter.exe", "voicemeeterpro.exe", "voicemeeter8.exe", "voicemeeter8x64.exe"}
EPOCH_S = 11644473600  # from 1601, where Windows starts to count, to 1970


def booted():
    """When the computer was started, in the units of the store."""
    ticks = windll.kernel32.GetTickCount64
    ticks.restype = c_ulonglong
    return int((time.time() + EPOCH_S - ticks() / 1000) * 1e7)


def _entries(key):
    for i in range(winreg.QueryInfoKey(key)[0]):
        try:
            name = winreg.EnumKey(key, i)
            with winreg.OpenKey(key, name) as sub:
                yield name, sub
        except OSError:  # gone since they were counted, or not for us to read
            continue


def _in_use(key, since):
    try:
        started, stopped = (winreg.QueryValueEx(key, name)[0] for name in ("LastUsedTimeStart", "LastUsedTimeStop"))
    except OSError:
        return False
    return stopped == 0 and started >= since  # one from before the start of the computer was cut off, not left running


def users(device, since):
    """Names of the programs that use the device, None when Windows keeps no such record."""
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, STORE + "\\" + device) as store:
            found = set()
            for name, key in _entries(store):
                if name == "NonPackaged":  # ordinary programs, by their path with # for each backslash
                    found |= {path.rsplit("#", 1)[-1].casefold() for path, sub in _entries(key) if _in_use(sub, since)}
                elif _in_use(key, since):  # from the store, by the name of the package without its publisher
                    found.add(name.rsplit("_", 1)[0].casefold())
            return found
    except OSError:
        return None


def media_use(own_camera):
    since = booted() - 10 ** 8  # ten seconds of tolerance, as the clock may have been set
    microphone, camera = users("microphone", since), users("webcam", since)
    if own_camera and camera:
        camera.discard(WEBVIEW)
    listed = (microphone or set()) | (camera or set())
    if not listed:
        return MediaUse(None if microphone is None else False, None if camera is None else False)
    # A program that crashed never said that it stopped.
    gone = {name for name in listed if name.endswith(".exe")} - running_apps()
    left = OWN | ALWAYS_ON | gone
    microphone, camera = (None if found is None else found - left for found in (microphone, camera))
    return MediaUse(None if microphone is None else bool(microphone), None if camera is None else bool(camera),
                    tuple(sorted((microphone or set()) | (camera or set()))))
