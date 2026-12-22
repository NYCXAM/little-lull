"""Per-user integration. No keyboard hooks or ordinary key events."""
import ctypes as ct
from ctypes import wintypes as wt
from pathlib import Path
import re
import subprocess
import winreg
from PySide6.QtWidgets import QWidget
from PySide6.QtCore import Signal

from eyecare.platforms import KEYS, Availability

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


def command(root=None):
    root=root or Path(__file__).resolve().parents[3]
    return subprocess.list2cmdline([str(root/".venv"/"Scripts"/"pythonw.exe"),str(root/"tray_start.pyw"),"--tray"])


def set_startup(enabled,registry=winreg):
    with registry.CreateKeyEx(registry.HKEY_CURRENT_USER,RUN,0,registry.KEY_SET_VALUE|registry.KEY_QUERY_VALUE) as key:
        if enabled:
            registry.SetValueEx(key,NAME,0,registry.REG_SZ,command())
        else:
            try:
                if registry.QueryValueEx(key,NAME)[0]==command():registry.DeleteValue(key,NAME)
            except FileNotFoundError:pass


def parse_key(text):
    if not text.strip():return None
    parts=[x.strip().upper() for x in text.split("+")]
    mods={"CTRL":2,"ALT":1,"SHIFT":4,"WIN":8}
    key=parts.pop()
    if (not parts or len(set(parts))!=len(parts) or not all(x in mods for x in parts)
            or not re.fullmatch(r"[A-Z0-9]|F(?:[1-9]|1[01]|1[3-9]|2[0-4])",key)):
        raise ValueError("请输入修饰键 + 英文字母、数字或功能键（不含 F12），留空可禁用。")
    return 0x4000|sum(mods[x] for x in parts),ord(key) if len(key)==1 else 111+int(key[1:])


class Hotkeys:
    def __init__(self,window_id,user=ct.windll.user32):
        self.handle=ct.c_void_p(window_id)
        self.user=user
        self.bound={}

    def clear(self):
        for i in self.bound:self.user.UnregisterHotKey(self.handle,i)
        self.bound.clear()

    def apply(self,bindings):
        self.clear()
        errors=[]
        for i,name in enumerate(KEYS,200):
            try:combo=parse_key(bindings.get(name,""))
            except ValueError:
                errors.append(KEYS[name]+"格式错误")
                continue
            if not combo:continue
            if self.user.RegisterHotKey(self.handle,i,*combo):self.bound[i]=name
            else:errors.append(KEYS[name]+"快捷键冲突："+bindings[name])
        return "，".join(errors)


class _GUID(ct.Structure):
    _fields_=[("Data1",wt.DWORD),("Data2",wt.WORD),("Data3",wt.WORD),("Data4",ct.c_ubyte*8)]


class _PowerBroadcastSetting(ct.Structure):
    _fields_=[("PowerSetting",_GUID),("DataLength",wt.DWORD),("Data",ct.c_ubyte*1)]


_GUID_CONSOLE_DISPLAY_STATE=_GUID(
    0x6FE69556,0x704A,0x47A0,(ct.c_ubyte*8)(0x8F,0x24,0xC2,0x8D,0x93,0x6F,0xDA,0x47)
)


class Events(QWidget):
    pressed=Signal(str)
    rebuild=Signal()
    displayChanged=Signal(bool)

    def __init__(self):
        super().__init__()
        self.keys=Hotkeys(int(self.winId()))
        self.wts=ct.windll.wtsapi32
        self.registered=self.wts.WTSRegisterSessionNotification(self.keys.handle,0)
        self.power_notify=None
        try:
            user=ct.windll.user32
            user.RegisterPowerSettingNotification.argtypes=[wt.HANDLE,ct.POINTER(_GUID),wt.DWORD]
            user.RegisterPowerSettingNotification.restype=wt.HANDLE
            user.UnregisterPowerSettingNotification.argtypes=[wt.HANDLE]
            user.UnregisterPowerSettingNotification.restype=wt.BOOL
            self.power_notify=user.RegisterPowerSettingNotification(
                self.keys.handle,ct.byref(_GUID_CONSOLE_DISPLAY_STATE),0
            )
        except Exception:
            self.power_notify=None

    def release(self):
        self.keys.clear()
        if self.registered:self.wts.WTSUnRegisterSessionNotification(self.keys.handle)
        if self.power_notify:
            try:ct.windll.user32.UnregisterPowerSettingNotification(self.power_notify)
            except Exception:pass
            self.power_notify=None

    def nativeEvent(self,event_type,message):
        msg=wt.MSG.from_address(int(message))
        if msg.message==0x312 and hasattr(self,"keys"):
            action=self.keys.bound.get(msg.wParam)
            if action:self.pressed.emit(action)
            return True,0
        if msg.message==0x218 and msg.wParam==0x8013 and msg.lParam:
            try:
                pbs=_PowerBroadcastSetting.from_address(msg.lParam)
                g=pbs.PowerSetting
                if (g.Data1==_GUID_CONSOLE_DISPLAY_STATE.Data1
                        and g.Data2==_GUID_CONSOLE_DISPLAY_STATE.Data2
                        and g.Data3==_GUID_CONSOLE_DISPLAY_STATE.Data3
                        and bytes(g.Data4)==bytes(_GUID_CONSOLE_DISPLAY_STATE.Data4)
                        and pbs.DataLength>=1):
                    self.displayChanged.emit(pbs.Data[0]!=0)
            except Exception:
                pass
        if (msg.message==0x7e or msg.message==0x218 and msg.wParam in (7,18)
                or msg.message==0x2b1 and msg.wParam in (7,8)):
            self.rebuild.emit()
        return super().nativeEvent(event_type,message)


def notification_state():
    state = ct.c_int()
    if ct.windll.shell32.SHQueryUserNotificationState(ct.byref(state)) != 0:
        return Availability.BLOCKED
    return {2: Availability.BUSY, 3: Availability.FULLSCREEN,
            5: Availability.AVAILABLE}.get(state.value, Availability.BLOCKED)


def cue_event(event_type, message):
    if bytes(event_type) == b"windows_generic_MSG":
        if wt.MSG.from_address(int(message)).message == 0x0021:
            return True, 3  # WM_MOUSEACTIVATE -> MA_NOACTIVATE
    return None
