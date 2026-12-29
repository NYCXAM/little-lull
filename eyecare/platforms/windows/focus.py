"""Read only foreground and visible process basenames."""
from pathlib import PureWindowsPath

def window_exe(hwnd=None):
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
    foreground = hwnd is None
    hwnd, pid = hwnd or window(), w.DWORD()
    if not hwnd or not owner(hwnd, c.byref(pid)):
        return ""
    handle = acquire(0x1000, False, pid.value)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not handle:
        return ""
    try:
        buf, size = c.create_unicode_buffer(32768), w.DWORD(32768)
        if query(handle, 0, buf, c.byref(size)) and (not foreground or hwnd == window()):
            return PureWindowsPath(buf.value).name.casefold()
        return ""
    finally:
        close(handle)

def foreground_exe():
    return window_exe()


def processes():
    """All running programs, with or without a window: process number to name and number of the parent."""
    import ctypes as c
    from ctypes import wintypes as w
    class Entry(c.Structure):
        _fields_=[("size",w.DWORD),("usage",w.DWORD),("pid",w.DWORD),("heap",c.c_size_t),("module",w.DWORD),
                  ("threads",w.DWORD),("parent",w.DWORD),("priority",w.LONG),("flags",w.DWORD),("name",w.WCHAR*260)]
    kernel=c.WinDLL("kernel32")
    kernel.CreateToolhelp32Snapshot.restype=w.HANDLE
    for name in ("Process32FirstW","Process32NextW"):getattr(kernel,name).argtypes=(w.HANDLE,c.POINTER(Entry))
    kernel.CloseHandle.argtypes=(w.HANDLE,)
    handle=kernel.CreateToolhelp32Snapshot(2,0)
    if handle in (None,w.HANDLE(-1).value):return {}
    entry,found=Entry(),{}
    entry.size=c.sizeof(entry)
    try:
        more=kernel.Process32FirstW(handle,c.byref(entry))
        while more:
            found[entry.pid]=entry.name.casefold(),entry.parent
            more=kernel.Process32NextW(handle,c.byref(entry))
    finally:kernel.CloseHandle(handle)
    return found


def running_apps():
    return {name for name,_ in processes().values()}


def open_apps():
    """Enumerate visible top-level app owners without reading window titles."""
    import ctypes as c
    from ctypes import wintypes as w
    import os
    user=c.WinDLL("user32")
    names=set()
    callback=c.WINFUNCTYPE(w.BOOL,w.HWND,w.LPARAM)
    @callback
    def collect(hwnd,_):
        handle=w.HWND(hwnd)
        if not user.IsWindowVisible(handle) or user.GetWindowLongW(handle,-20)&0x80:return True
        pid=w.DWORD()
        user.GetWindowThreadProcessId(handle,c.byref(pid))
        if pid.value==os.getpid():return True
        name=window_exe(hwnd)
        if name.endswith(".exe") and name not in {"shellexperiencehost.exe","startmenuexperiencehost.exe"}:
            names.add(name)
        return True
    user.EnumWindows(collect,0)
    return sorted(names)


BROWSERS={"chrome.exe","msedge.exe","firefox.exe","brave.exe","vivaldi.exe","opera.exe","arc.exe","zen.exe"}
