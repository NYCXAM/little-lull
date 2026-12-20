"""Only a foreground executable basename is used, transiently, for classification."""
import sys
from pathlib import PureWindowsPath

LABEL = dict(fps="FPS", fight="格斗", pdf="PDF 阅读器", code="编辑器",
             desktop="桌面 / 资源管理器", unknown="未识别前台", locked="锁屏",
             sleep="睡眠", missing="数据缺失", rest="已确认离屏")


def classify(exe, apps):
    name = exe.casefold()
    return next((k for k, names in apps.items()
                 if name in map(str.casefold, names)), "unknown")


def foreground_exe():
    if sys.platform != "win32":
        return ""
    import ctypes as c
    from ctypes import wintypes as w
    user = c.WinDLL("user32")
    kernel = c.WinDLL("kernel32")

    def api(dll, name, result, *args):
        fn = getattr(dll, name)
        fn.argtypes, fn.restype = args, result
        return fn

    window = api(user, "GetForegroundWindow", w.HWND)
    owner = api(user, "GetWindowThreadProcessId", w.DWORD, w.HWND, c.POINTER(w.DWORD))
    acquire = api(kernel, "OpenProcess", w.HANDLE, w.DWORD, w.BOOL, w.DWORD)
    query = api(kernel, "QueryFullProcessImageNameW", w.BOOL, w.HANDLE,
                w.DWORD, w.LPWSTR, c.POINTER(w.DWORD))
    close = api(kernel, "CloseHandle", w.BOOL, w.HANDLE)
    hwnd, pid = window(), w.DWORD()
    if not hwnd or not owner(hwnd, c.byref(pid)):
        return ""
    handle = acquire(0x1000, False, pid.value)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not handle:
        return ""
    try:
        buf, size = c.create_unicode_buffer(32768), w.DWORD(32768)
        if query(handle, 0, buf, c.byref(size)) and hwnd == window():
            return PureWindowsPath(buf.value).name.casefold()
        return ""
    finally:
        close(handle)

def foreground(apps):
    return classify(foreground_exe(), apps)
