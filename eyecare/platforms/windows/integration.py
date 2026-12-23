"""Per-user integration: startup entry, single instance, game exit and shell state."""
import ctypes as ct
from ctypes import wintypes as wt
import subprocess
import winreg

from eyecare.platforms import Availability

RUN=r"Software\Microsoft\Windows\CurrentVersion\Run"
NAME="AdaptiveEyeCare"


class GameProcess:
    """A single wait-only handle. No process identifiers are saved."""
    def __init__(self):
        self.handle=None
        self.window=None
        self.kernel=ct.windll.kernel32
        self.kernel.OpenProcess.restype=wt.HANDLE

    def close(self):
        if self.handle:self.kernel.CloseHandle(ct.c_void_p(self.handle))
        self.window=self.handle=None

    def watch(self,window_id):
        if not window_id or self.window==window_id:return
        self.close()
        pid=wt.DWORD()
        if ct.windll.user32.GetWindowThreadProcessId(ct.c_void_p(window_id),ct.byref(pid)):
            self.handle=self.kernel.OpenProcess(0x100000,False,pid.value)
            self.window=window_id

    def exited(self):
        if self.handle and self.kernel.WaitForSingleObject(ct.c_void_p(self.handle),0)==0:
            self.close()
            return True
        return False


def startup_command(exe):
    return subprocess.list2cmdline([str(exe),"--tray"])


def set_startup(enabled,exe,registry=winreg):
    """Add or remove the per-user startup entry. An entry that belongs to someone else stays."""
    with registry.CreateKeyEx(registry.HKEY_CURRENT_USER,RUN,0,registry.KEY_SET_VALUE|registry.KEY_QUERY_VALUE) as key:
        if enabled:
            registry.SetValueEx(key,NAME,0,registry.REG_SZ,startup_command(exe))
            return
        try:
            if registry.QueryValueEx(key,NAME)[0]==startup_command(exe):registry.DeleteValue(key,NAME)
        except FileNotFoundError:pass


def hold_data(name):
    """Named mutex that lives as long as this process. False when another one already holds it."""
    kernel=ct.WinDLL("kernel32",use_last_error=True)
    kernel.CreateMutexW.restype=wt.HANDLE
    handle=kernel.CreateMutexW(None,False,"Local\\"+name)
    if handle and ct.get_last_error()==183:  # ERROR_ALREADY_EXISTS
        kernel.CloseHandle(ct.c_void_p(handle))
        return False
    return True


def notification_state():
    state = ct.c_int()
    if ct.windll.shell32.SHQueryUserNotificationState(ct.byref(state)) != 0:
        return Availability.BLOCKED
    return {2: Availability.BUSY, 3: Availability.FULLSCREEN,
            5: Availability.AVAILABLE}.get(state.value, Availability.BLOCKED)


def time_zone():
    """Windows' name for the zone the computer is set to, the same in every language."""
    try:
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE,r"SYSTEM\CurrentControlSet\Control\TimeZoneInformation") as key:
            return winreg.QueryValueEx(key,"TimeZoneKeyName")[0].split("\0")[0]
    except OSError:
        return ""
