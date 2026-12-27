"""Synthetic textures only. Never opens a duplication session."""
import ctypes as ct
import struct
import statistics
import subprocess
import sys
import unittest
from pathlib import Path

if sys.platform == "win32":
    from ctypes import wintypes as wt
    EXE = Path(__file__).resolve().parents[1] / "native" / "capture.exe"
elif sys.platform == "darwin":
    from eyecare.platforms.mac.helper import find_helper_binary
    EXE = find_helper_binary()
else:
    EXE = Path(__file__).resolve().parents[1] / "native" / "capture.exe"

def texture(w,h,pixels,x=0,y=0,width=0,height=0,rotation=1,hdr=0,dim=0):
    return struct.pack("<10I",w,h,x,y,width,height,rotation,hdr,dim,0)+pixels

def analyze(*frames):
    p=subprocess.run([EXE,"--fixtures"],input=b"".join(frames),capture_output=True,check=True)
    return [list(map(float,line.split())) for line in p.stdout.splitlines()]

def resources(child):
    if sys.platform == "win32":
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
    rss_kb=int(subprocess.check_output(["ps","-o","rss=","-p",str(child.pid)],text=True).strip() or "0")
    out=subprocess.check_output(["lsof","-n","-P","-p",str(child.pid),"-Fn"],text=True,stderr=subprocess.DEVNULL)
    fds=sum(1 for line in out.splitlines() if len(line)>1 and line[0]=="f" and line[1:].isdigit())
    return fds,round(rss_kb/1024,2)


@unittest.skipUnless(EXE.exists(),"build native capture helper first")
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
    def test_darkened_screen_reads_like_the_page(self):
        shade=lambda pixels,k:bytes(round(v*k) for v in pixels)
        for paper,ink in ((255,40),(38,200)):  # a white page and a dark one
            row=bytes([ink]*8+[paper]*24)*160
            page=b"".join(row if y%24<10 else bytes([paper])*5120 for y in range(720))
            plain,dim,less=[texture(1280,720,shade(page,k),dim=round(k*1000)%1000) for k in (1,.5,.75)]
            a,b,c,again=analyze(plain,dim,less,less)
            for i in (0,1,2,3,4,5,6,7,8,10):self.assertAlmostEqual(a[i],b[i],delta=.02,msg=f"{paper} {i}")
            self.assertGreater(a[7],.5)
            self.assertEqual((b[9],c[9]),(0,0))  # dimming is no movement
            self.assertEqual((b[13],c[13],again[13]),(1,1,1))
            wrong=analyze(texture(1280,720,shade(page,.7)))[0]
            if paper==255:self.assertLess(wrong[3],a[3]-.5)  # what it would say without knowing
    @unittest.skipUnless(sys.platform == "win32", "only Windows measures it so far")
    def test_the_rest_of_the_screen(self):
        row=b"\xf0"*4*640+b"\x20"*4*640
        page=row*720
        left=texture(1280,720,page,0,0,640,720)
        right=texture(1280,720,page,640,0,640,720)
        a,b,full=(analyze(t)[0] for t in (left,right,texture(1280,720,page)))
        self.assertEqual(len(a),49)
        self.assertAlmostEqual(a[1],240/255,places=2)
        self.assertAlmostEqual(a[46],32/255,delta=.03)
        self.assertAlmostEqual(b[46],240/255,delta=.03)
        self.assertEqual((a[47],full[46],full[47]),(.5,-1,1))
        for v in (a,b,full):self.assertAlmostEqual(v[48],136/255,delta=.02)
        half=bytes(v//2 for v in page)
        dim=analyze(texture(1280,720,half,0,0,640,720,dim=500))[0]
        self.assertAlmostEqual(dim[46],a[46],delta=.02)
    @unittest.skipUnless(sys.platform == "win32", "Windows guards")
    def test_an_excluded_app_beside_the_window_stops_it(self):
        self.assertEqual(subprocess.run([EXE,"--self-test"],capture_output=True,text=True,check=True).stdout.strip(),"passed")
    @unittest.skipUnless(sys.platform == "win32", "HDR fixture test is Windows-only")
    def test_hdr_rotation(self):
        raw=struct.pack("<4e",4,4,4,1)*640*480
        hdr=texture(640,480,raw,0,0,480,640,2,1)
        sdr=texture(640,480,b"\xff"*640*480*4)
        a,b=analyze(hdr,sdr)
        self.assertAlmostEqual(a[1],.8**.5,places=3)
        self.assertEqual(b[1],1)
        self.assertEqual(b[9],-1)

    @unittest.skipUnless(sys.platform == "darwin", "Mac explicit HDR rejection test")
    def test_mac_hdr_explicit_error(self):
        hdr=texture(640,480,b"\x00"*640*480*4,0,0,640,480,1,1)
        p=subprocess.run([EXE,"--fixtures"],input=hdr,capture_output=True)
        self.assertNotEqual(p.returncode,0)
        self.assertIn(b"hdr_unsupported",p.stderr)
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
