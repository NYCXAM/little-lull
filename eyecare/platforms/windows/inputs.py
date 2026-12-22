"""Raw Input and controller measurements. Keep the DLL ABI private."""
from contextlib import contextmanager
import ctypes as ct

from eyecare.core.config import ROOT
from eyecare.core.inputs import Summary as InputSummary
from .focus import foreground_exe


class Summary(ct.Structure):
    _fields_ = [(k,ct.c_int) for k in ("releases","clicks","moving","valid","session")]


def library():
    lib=ct.CDLL(str(ROOT.parent/"silent"/"aggregate_v6.dll"))
    lib.sample.argtypes=[ct.POINTER(Summary)]
    lib.sample.restype=lib.endProbe.restype=None
    return lib


@contextmanager
def input_session():
    lib = library()
    registered = lib.beginProbe()
    try:
        if not registered:
            raise RuntimeError("input registration failed")
        yield lambda: read_sample(lib)
    finally:
        lib.endProbe()


def read_sample(lib):
    before = foreground_exe()
    raw = Summary()
    lib.sample(ct.byref(raw))
    sample = InputSummary(raw.releases, raw.clicks, raw.moving, raw.valid, raw.session,
                          lib.scrollSlots(), lib.controllerActive(), lib.desktopActive(),
                          lib.sessionInputSlots(), lib.mouseTurns())
    return before, foreground_exe(), sample, lib.controllerChanges(), lib.singleController()
