"""Synthetic textures only. Never opens a duplication session."""
import ctypes as ct
from ctypes import wintypes as wt
import struct
import statistics
import subprocess
import unittest
from pathlib import Path

EXE=Path(__file__).resolve().parents[1]/"native"/"capture.exe"

def texture(w,h,pixels,x=0,y=0,width=0,height=0,rotation=1,hdr=0):
    return struct.pack("<10I",w,h,x,y,width,height,rotation,hdr,0,0)+pixels

def analyze(*frames):
    p=subprocess.run([EXE,"--fixtures"],input=b"".join(frames),capture_output=True,check=True)
    return [list(map(float,line.split())) for line in p.stdout.splitlines()]

def resources(child):
    class Counters(ct.Structure):
        _fields_=[("size",wt.DWORD),("faults",wt.DWORD)]+[(name,ct.c_size_t) for name in
            ("peak","working","peak_paged","paged","peak_nonpaged","nonpaged","page","peak_page","private")]
    process=wt.HANDLE(int(child._handle))
    handles=wt.DWORD()
    counts=Counters()
    counts.size=ct.sizeof(counts)
    if not ct.windll.kernel32.GetProcessHandleCount(process,ct.byref(handles)):raise ct.WinError()
    if not ct.windll.psapi.GetProcessMemoryInfo(process,ct.byref(counts),counts.size):raise ct.WinError()
    return handles.value,round(counts.private/1048576,2)


@unittest.skipUnless(EXE.exists(),"run native/build.cmd first")
class Regions(unittest.TestCase):
    def test_document(self):
        dark=b"\x10"*4
        white=b"\xff"*4
        side=dark*1200
        ink=(dark*2+white*6)*130
        pixels=b"".join(side+(ink if y%24<10 else white*1040)+side for y in range(1440))
        full=texture(3440,1440,pixels)
        center=texture(3440,1440,pixels,1200,0,1040,1440)
        a,b=analyze(full,center)
        self.assertGreater(b[3],a[3]+.4)
        self.assertGreater(b[7],a[7]+.4)
        self.assertEqual(b[9],-1)
    def test_hdr_rotation(self):
        raw=struct.pack("<4e",4,4,4,1)*640*480
        hdr=texture(640,480,raw,0,0,480,640,2,1)
        sdr=texture(640,480,b"\xff"*640*480*4)
        a,b=analyze(hdr,sdr)
        self.assertAlmostEqual(a[1],.8**.5,places=3)
        self.assertEqual(b[1],1)
        self.assertEqual(b[9],-1)
    def test_timing(self):
        frame=texture(3440,1440,b"\xee"*3440*1440*4,900,100,1400,1200)
        with subprocess.Popen([EXE,"--fixtures"],stdin=subprocess.PIPE,stdout=subprocess.PIPE) as p:
            costs=[]
            snapshots=[]
            for i in range(150):
                p.stdin.write(frame)
                costs.append(float(p.stdout.readline().split()[11]))
                if i in (19,74,149):snapshots.append(resources(p))
            p.stdin.close()
            self.assertEqual(p.wait(),0)
        print("ROI synthetic p95 ms",statistics.quantiles(costs[20:],n=20)[18],"handles/private MiB",snapshots)
        self.assertLess(snapshots[-1][1]-snapshots[0][1],128)
        self.assertLess(snapshots[-1][0]-snapshots[0][0],32)
