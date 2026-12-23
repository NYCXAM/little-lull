"""Prototype only: full-screen Edge with a video, WebGL and page animation, with and without the overlay (about 25 s).
Uses its own throwaway profile and a page served from this computer; the normal Edge is not touched."""
import ctypes as c,http.server,json,os,pathlib,shutil,subprocess,sys,tempfile,threading,time
here=pathlib.Path(__file__).resolve().parent
PAGE="""<!doctype html><meta charset=utf-8><style>body{margin:0;background:#999;overflow:hidden}video,canvas{position:absolute;top:0;height:100vh;width:50vw;object-fit:fill}
canvas{left:50vw}</style><video muted loop playsinline></video><canvas width=1280 height=1080></canvas><script>
const v=document.querySelector('video'),g=document.querySelector('canvas').getContext('webgl');let raf=0,vid=0,gap=0,last=0,mime='';
async function clip(){const k=document.createElement('canvas');k.width=1920;k.height=1080;const x=k.getContext('2d');
 mime=['video/mp4;codecs=avc1.640028','video/webm;codecs=vp9','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
 const r=new MediaRecorder(k.captureStream(60),{mimeType:mime,videoBitsPerSecond:12e6}),parts=[];r.ondataavailable=e=>parts.push(e.data);r.start();
 const t0=performance.now();await new Promise(done=>{(function f(){const t=performance.now()-t0;x.fillStyle='#999';x.fillRect(0,0,1920,1080);x.fillStyle='#333';x.fillRect(t/2%1800,50,120,120);t<2000?requestAnimationFrame(f):done()})()});
 await new Promise(d=>{r.onstop=d;r.stop()});v.src=URL.createObjectURL(new Blob(parts,{type:mime}));await v.play();v.requestVideoFrameCallback(function f(){vid++;v.requestVideoFrameCallback(f)})}
function tick(t){raf++;if(last)gap=Math.max(gap,t-last);last=t;g.clearColor(.6,.6,.6,1);g.clear(g.COLOR_BUFFER_BIT);requestAnimationFrame(tick)}
clip().then(()=>{requestAnimationFrame(tick);const e=g.getExtension('WEBGL_debug_renderer_info');setInterval(()=>{const q=v.getVideoPlaybackQuality();
 fetch('/s',{method:'POST',body:JSON.stringify({raf,vid,gap:Math.round(gap*10)/10,dropped:q.droppedVideoFrames,seen:document.visibilityState,w:innerWidth,h:innerHeight,mime,gl:e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):''})});raf=vid=gap=0},1000)})
</script>"""
rows=[]
class S(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200);self.send_header("content-type","text/html");self.end_headers();self.wfile.write(PAGE.encode())
    def do_POST(self):
        rows.append((time.monotonic(),json.loads(self.rfile.read(int(self.headers["content-length"])))));self.send_response(204);self.end_headers()
    def log_message(self,*a):pass

u=c.WinDLL("user32");g=c.WinDLL("gdi32");u.SetProcessDpiAwarenessContext(c.c_void_p(-4));u.GetDC.restype=c.c_void_p;g.GetPixel.argtypes=[c.c_void_p,c.c_int,c.c_int];g.GetPixel.restype=c.c_uint32
u.GetForegroundWindow.restype=c.c_void_p;u.SetForegroundWindow.argtypes=[c.c_void_p]
class L(c.Structure):_fields_=[("n",c.c_uint),("t",c.c_uint)]
def idle():
    l=L(8);u.GetLastInputInfo(c.byref(l));return ((c.windll.kernel32.GetTickCount()&0xffffffff)-l.t)/1000
def grey(x,y):return (g.GetPixel(u.GetDC(None),x,y)&255)/255
if idle()<8:sys.exit("someone is using the computer, skipped")
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),S);threading.Thread(target=srv.serve_forever,daemon=True).start()
edge=next(p for p in (r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",r"C:\Program Files\Microsoft\Edge\Application\msedge.exe") if os.path.exists(p))
profile=tempfile.mkdtemp(prefix="dimprobe-");front=u.GetForegroundWindow()
p=subprocess.Popen([edge,f"--user-data-dir={profile}","--no-first-run","--no-default-browser-check","--disable-sync","--window-position=0,0","--kiosk",f"http://127.0.0.1:{srv.server_port}/","--edge-kiosk-type=fullscreen","--autoplay-policy=no-user-gesture-required"])
try:
    end=time.monotonic()+15
    while len(rows)<4 and time.monotonic()<end:time.sleep(.1)
    if len(rows)<4:sys.exit("page did not start")
    print({k:rows[-1][1][k] for k in ("w","h","mime","gl")})
    def show(name):print(f"{name}: video reads {grey(800,800):.2f}, webgl reads {grey(2600,800):.2f}")
    show("without");a=time.monotonic()
    d=subprocess.Popen([str(here/"dim.exe"),"overlay","30","6","--tame"],stdout=subprocess.DEVNULL);time.sleep(3);show("with   ");d.wait();b=time.monotonic();time.sleep(3.2);show("after  ")
    for t,r in rows:print("   ","DIM" if a+1<t<b else "   ",f"page {r['raf']} fps, video {r['vid']} fps, longest gap {r['gap']} ms, dropped total {r['dropped']}, {r['seen']}")
finally:
    subprocess.run(["taskkill","/PID",str(p.pid),"/T","/F"],capture_output=True);u.SetForegroundWindow(front);srv.shutdown();time.sleep(1);shutil.rmtree(profile,ignore_errors=True)
