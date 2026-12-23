// Prototype only: measures what dim.exe does to this computer. Prints numbers, never saves an image.
// Pixels are read only inside the probe's own test card and averaged; nothing on the desktop is recorded.
//   probe.exe info                      monitors, colour space, scale, gamma ramp state (read only)
//   probe.exe capture [method] [flags]  test card seen by three capture methods, before / during / after
//   probe.exe input                     are clicks and hit tests passing through
//   probe.exe order                     which shell windows sit above any ordinary overlay
//   probe.exe flip <monitor> <dx11|dx12|gl|vk|exclusive> <method> [flags]   a game-like window with and without the dimmer
//   probe.exe state [flags]             does Windows think a full-screen app is running
//   probe.exe loop [flags]              a brightness rule reading its own dimmed screen
//   probe.exe hang | kill [method]      a frozen or killed dimmer
#include <windows.h>
#include <windowsx.h>
#include <shellapi.h>
#include <shellscalingapi.h>
#include <dwmapi.h>
#include <tlhelp32.h>
#include <pdh.h>
#include <pdhmsg.h>
#include <dxgi1_6.h>
#include <d3d11.h>
#include <winrt/base.h>
#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Graphics.Capture.h>
#include <winrt/Windows.Graphics.DirectX.Direct3D11.h>
#include <windows.graphics.capture.interop.h>
#include <windows.graphics.directx.direct3d11.interop.h>
#include <cstdio>
#include <cmath>
#include <string>
#include <vector>
#include <map>
#include <algorithm>
#include <stdexcept>
#pragma comment(lib,"shcore.lib")
#pragma comment(lib,"advapi32.lib")
using namespace winrt;
using namespace std;
namespace cap=winrt::Windows::Graphics::Capture;
namespace wd=winrt::Windows::Graphics::DirectX;

double now(){LARGE_INTEGER f,t;QueryPerformanceFrequency(&f);QueryPerformanceCounter(&t);return t.QuadPart*1000./f.QuadPart;}
void pump(int msec){
    double end=now()+msec;MSG m;
    do{while(PeekMessageW(&m,nullptr,0,0,PM_REMOVE)){TranslateMessage(&m);DispatchMessageW(&m);}Sleep(2);}while(now()<end);
}
double idle(){LASTINPUTINFO l{sizeof(l)};GetLastInputInfo(&l);return (GetTickCount()-l.dwTime)/1000.;}

// ---- the dimmer under test
struct Dimmer{
    PROCESS_INFORMATION p{};HANDLE out=nullptr;
    bool start(wstring args){
        wchar_t me[MAX_PATH];GetModuleFileNameW(nullptr,me,MAX_PATH);
        wstring dir(me);dir=dir.substr(0,dir.find_last_of(L'\\')+1);
        SECURITY_ATTRIBUTES sa{sizeof(sa),nullptr,TRUE};HANDLE w;
        CreatePipe(&out,&w,&sa,0);SetHandleInformation(out,HANDLE_FLAG_INHERIT,0);
        STARTUPINFOW si{sizeof(si)};si.dwFlags=STARTF_USESTDHANDLES;si.hStdOutput=si.hStdError=w;
        wstring cmd=L"\""+dir+L"dim.exe\" "+args;
        BOOL ok=CreateProcessW(nullptr,cmd.data(),nullptr,nullptr,TRUE,CREATE_NO_WINDOW,nullptr,nullptr,&si,&p);
        CloseHandle(w);
        string got;char c;DWORD n;
        while(ok&&got.find("ready")==string::npos&&ReadFile(out,&c,1,&n,nullptr)&&n)got+=c;
        bool ready=got.find("ready")!=string::npos;
        if(!ready)printf("dimmer failed: %s\n",got.c_str());
        pump(250);
        return ready;
    }
    void kill(){if(p.hProcess){TerminateProcess(p.hProcess,1);WaitForSingleObject(p.hProcess,2000);CloseHandle(p.hProcess);CloseHandle(p.hThread);CloseHandle(out);p={};}}
    ~Dimmer(){kill();}
};

// ---- test card: a small white window that never takes the focus
int clicks=0;
LRESULT CALLBACK cardProc(HWND h,UINT m,WPARAM w,LPARAM l){
    if(m==WM_MOUSEACTIVATE)return MA_NOACTIVATE;
    if(m==WM_LBUTTONDOWN){clicks++;return 0;}
    return DefWindowProcW(h,m,w,l);
}
HWND card(int x,int y,int w,int h,const wchar_t* cls=L"DimProbeCard"){
    static bool done=false;
    if(!done){
        WNDCLASSW c{};c.lpfnWndProc=cardProc;c.hInstance=GetModuleHandleW(nullptr);c.hCursor=LoadCursor(nullptr,IDC_ARROW);
        c.hbrBackground=HBRUSH(GetStockObject(WHITE_BRUSH));c.lpszClassName=L"DimProbeCard";RegisterClassW(&c);
        c.hbrBackground=nullptr;c.lpszClassName=L"DimProbeFlip";RegisterClassW(&c);done=true;
    }
    HWND win=CreateWindowExW(WS_EX_TOPMOST|WS_EX_NOACTIVATE|WS_EX_TOOLWINDOW,cls,L"",WS_POPUP,x,y,w,h,nullptr,nullptr,GetModuleHandleW(nullptr),nullptr);
    ShowWindow(win,SW_SHOWNOACTIVATE);UpdateWindow(win);pump(300);
    return win;
}

// ---- three ways other programs read the screen; each returns the mean level 0-1 of a rectangle
double gdi(RECT r){
    int w=r.right-r.left,h=r.bottom-r.top;HDC s=GetDC(nullptr),m=CreateCompatibleDC(s);
    BITMAPINFO bi{};bi.bmiHeader={sizeof(BITMAPINFOHEADER),w,-h,1,32,BI_RGB,0,0,0,0,0};
    void* bits=nullptr;HBITMAP b=CreateDIBSection(m,&bi,DIB_RGB_COLORS,&bits,nullptr,0);
    auto old=SelectObject(m,b);BitBlt(m,0,0,w,h,s,r.left,r.top,SRCCOPY|CAPTUREBLT);GdiFlush();
    double sum=0;auto px=static_cast<BYTE*>(bits);
    for(int i=0;i<w*h;i++)sum+=px[i*4]+px[i*4+1]+px[i*4+2];
    SelectObject(m,old);DeleteObject(b);DeleteDC(m);ReleaseDC(nullptr,s);
    return sum/(w*h*3*255.);
}
struct Screen{
    com_ptr<IDXGIAdapter1> adapter;com_ptr<IDXGIOutput6> output;DXGI_OUTPUT_DESC1 desc{};
    com_ptr<ID3D11Device> dev;com_ptr<ID3D11DeviceContext> ctx;
};
vector<Screen> screens(){
    com_ptr<IDXGIFactory1> f;check_hresult(CreateDXGIFactory1(IID_PPV_ARGS(f.put())));
    vector<Screen> list;com_ptr<IDXGIAdapter1> a;
    for(UINT i=0;f->EnumAdapters1(i,a.put())==S_OK;i++,a=nullptr){
        com_ptr<IDXGIOutput> o;
        for(UINT j=0;a->EnumOutputs(j,o.put())==S_OK;j++,o=nullptr){
            Screen s;s.adapter=a;s.output=o.as<IDXGIOutput6>();s.output->GetDesc1(&s.desc);
            if(!s.desc.AttachedToDesktop)continue;
            D3D11CreateDevice(a.get(),D3D_DRIVER_TYPE_UNKNOWN,nullptr,D3D11_CREATE_DEVICE_BGRA_SUPPORT,nullptr,0,D3D11_SDK_VERSION,s.dev.put(),nullptr,s.ctx.put());
            list.push_back(s);
        }
    }
    return list;
}
double average(Screen& s,ID3D11Texture2D* t,RECT r){ // r relative to the texture, 8-bit formats only
    D3D11_TEXTURE2D_DESC d{};t->GetDesc(&d);
    if(d.Format!=DXGI_FORMAT_B8G8R8A8_UNORM)return -2;
    D3D11_BOX box{UINT(r.left),UINT(r.top),0,UINT(r.right),UINT(r.bottom),1};
    d.Width=r.right-r.left;d.Height=r.bottom-r.top;d.MipLevels=d.ArraySize=1;d.Usage=D3D11_USAGE_STAGING;
    d.BindFlags=d.MiscFlags=0;d.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
    com_ptr<ID3D11Texture2D> c;check_hresult(s.dev->CreateTexture2D(&d,nullptr,c.put()));
    s.ctx->CopySubresourceRegion(c.get(),0,0,0,0,t,0,&box);
    D3D11_MAPPED_SUBRESOURCE m{};check_hresult(s.ctx->Map(c.get(),0,D3D11_MAP_READ,0,&m));
    double sum=0;
    for(UINT y=0;y<d.Height;y++){auto p=static_cast<BYTE*>(m.pData)+y*m.RowPitch;for(UINT x=0;x<d.Width;x++)sum+=p[x*4]+p[x*4+1]+p[x*4+2];}
    s.ctx->Unmap(c.get(),0);
    return sum/(d.Width*double(d.Height)*765);
}
double duplication(Screen& s,RECT r){
    com_ptr<IDXGIOutputDuplication> dup;
    HRESULT hr=s.output->DuplicateOutput(s.dev.get(),dup.put());
    if(FAILED(hr)){printf("duplication %08X ",unsigned(hr));return -1;}
    OffsetRect(&r,-s.desc.DesktopCoordinates.left,-s.desc.DesktopCoordinates.top);
    for(int i=0;i<20;i++){
        DXGI_OUTDUPL_FRAME_INFO info{};com_ptr<IDXGIResource> res;
        hr=dup->AcquireNextFrame(100,&info,res.put());
        if(hr==DXGI_ERROR_WAIT_TIMEOUT)continue;
        if(FAILED(hr))return -1;
        double v=info.LastPresentTime.QuadPart?average(s,res.as<ID3D11Texture2D>().get(),r):-3;
        dup->ReleaseFrame();
        if(v!=-3)return v;
    }
    return -1;
}
double wgc(Screen& s,RECT r){
    try{
        com_ptr<::IInspectable> insp;check_hresult(CreateDirect3D11DeviceFromDXGIDevice(s.dev.as<IDXGIDevice>().get(),insp.put()));
        auto dev=insp.as<wd::Direct3D11::IDirect3DDevice>();
        auto interop=get_activation_factory<cap::GraphicsCaptureItem,IGraphicsCaptureItemInterop>();
        cap::GraphicsCaptureItem item{nullptr};
        check_hresult(interop->CreateForMonitor(s.desc.Monitor,guid_of<cap::GraphicsCaptureItem>(),put_abi(item)));
        auto pool=cap::Direct3D11CaptureFramePool::CreateFreeThreaded(dev,wd::DirectXPixelFormat::B8G8R8A8UIntNormalized,1,item.Size());
        auto session=pool.CreateCaptureSession(item);
        try{session.IsBorderRequired(false);}catch(...){}
        session.StartCapture();
        OffsetRect(&r,-s.desc.DesktopCoordinates.left,-s.desc.DesktopCoordinates.top);
        double v=-1;
        for(int i=0;i<100&&v<0;i++){
            if(auto f=pool.TryGetNextFrame()){
                com_ptr<ID3D11Texture2D> t;
                check_hresult(f.Surface().as<::Windows::Graphics::DirectX::Direct3D11::IDirect3DDxgiInterfaceAccess>()->GetInterface(IID_PPV_ARGS(t.put())));
                v=average(s,t.get(),r);
            }else Sleep(10);
        }
        session.Close();pool.Close();
        return v;
    }catch(hresult_error const& e){printf("wgc %08X ",unsigned(e.code().value));return -1;}
}
RECT inner(HWND h){RECT r;GetWindowRect(h,&r);InflateRect(&r,-20,-20);return r;}
void report(const char* name,Screen& s,RECT r){
    double a=gdi(r),b=duplication(s,r),c=wgc(s,r);
    printf("%-8s GDI %.3f   DXGI %.3f   WGC %.3f\n",name,a,b,c);fflush(stdout);
}
Screen mainScreen(){
    for(auto& s:screens())if(s.desc.DesktopCoordinates.left==0&&s.desc.DesktopCoordinates.top==0)return s;
    throw runtime_error("no main screen");
}

void info(){
    for(auto& s:screens()){
        UINT dx=0,dy=0;GetDpiForMonitor(s.desc.Monitor,MDT_EFFECTIVE_DPI,&dx,&dy);
        auto& r=s.desc.DesktopCoordinates;UINT flags=0;s.output->CheckHardwareCompositionSupport(&flags);
        UINT over=0;s.output->CheckOverlaySupport(DXGI_FORMAT_B8G8R8A8_UNORM,s.dev.get(),&over);
        printf("%ls %ld,%ld %ldx%ld scale=%u%% colour=%d bits=%u rotation=%d peak=%.0f hwcomp=%u overlay=%u\n",s.desc.DeviceName,r.left,r.top,
               r.right-r.left,r.bottom-r.top,dx*100/96,s.desc.ColorSpace,s.desc.BitsPerColor,s.desc.Rotation,s.desc.MaxLuminance,flags,over);
        HDC dc=CreateDCW(s.desc.DeviceName,nullptr,nullptr,nullptr);WORD ramp[3][256]{};
        BOOL ok=GetDeviceGammaRamp(dc,ramp);int off=0;
        for(auto& ch:ramp)for(int i=0;i<256;i++)off=max(off,abs(ch[i]-i*257));
        printf("  gamma read=%d, largest distance from a neutral ramp=%d of 65535\n",ok,off);DeleteDC(dc);
    }
}
void capture(wstring method,wstring flags){
    auto s=mainScreen();HWND h=card(200,200,400,300);RECT r=inner(h);
    report("before",s,r);
    {Dimmer d;if(!d.start(method+L" 40 12 "+flags))return;report("during",s,r);
     // a topmost window raised later
     HWND late=card(650,200,200,150);RECT q=inner(late);printf("raised later: DXGI %.3f\n",duplication(s,q));DestroyWindow(late);}
    pump(300);report("after",s,r);
    DestroyWindow(h);
}
void input(){
    HWND h=card(200,200,400,300);Dimmer d;if(!d.start(L"overlay 30 8"))return;
    POINT c{400,350},old;GetCursorPos(&old);
    printf("hit test reaches the card: %d\n",WindowFromPoint(c)==h);
    int hits=0,total=0;
    HWND pane=FindWindowW(L"DimProbePane",nullptr);
    for(auto& s:screens())for(LONG x=s.desc.DesktopCoordinates.left+20;x<s.desc.DesktopCoordinates.right;x+=97)
        for(LONG y=s.desc.DesktopCoordinates.top+20;y<s.desc.DesktopCoordinates.bottom;y+=97){
            wchar_t n[64]{};GetClassNameW(WindowFromPoint({x,y}),n,64);total++;hits+=!wcscmp(n,L"DimProbePane");}
    printf("grid points caught by the overlay: %d of %d (pane found %d)\n",hits,total,pane!=nullptr);
    if(idle()<5){puts("someone is using the mouse, real click skipped");return;}
    HWND front=GetForegroundWindow();
    SetCursorPos(c.x,c.y);INPUT in[2]{};in[0].type=in[1].type=INPUT_MOUSE;in[0].mi.dwFlags=MOUSEEVENTF_LEFTDOWN;in[1].mi.dwFlags=MOUSEEVENTF_LEFTUP;
    SendInput(2,in,sizeof(INPUT));pump(150);SetCursorPos(old.x,old.y);
    printf("real click arrived: %d, focus unchanged: %d\n",clicks,front==GetForegroundWindow());
    DestroyWindow(h);
}
void order(){
    auto band=reinterpret_cast<BOOL(WINAPI*)(HWND,DWORD*)>(GetProcAddress(GetModuleHandleW(L"user32"),"GetWindowBand"));
    struct Ctx{decltype(band) f;map<pair<DWORD,wstring>,int> seen;} x{band,{}};
    Dimmer d;d.start(L"overlay 20 4");
    auto look=[](HWND h,LPARAM p)->BOOL{
        auto& c=*reinterpret_cast<Ctx*>(p);DWORD b=0;wchar_t n[128]{};GetClassNameW(h,n,128);wstring k(n);
        if(c.f&&c.f(h,&b)&&(b>1||k==L"Shell_TrayWnd"||k==L"Shell_SecondaryTrayWnd"||k==L"DimProbePane"))c.seen[{b,k}]++;
        return TRUE;};
    // shell surfaces live in higher bands and EnumWindows skips them
    for(HWND h=nullptr;(h=FindWindowExW(nullptr,h,nullptr,nullptr))!=nullptr;)look(h,reinterpret_cast<LPARAM>(&x));
    for(const wchar_t* n:{L"Windows.UI.Core.CoreWindow",L"XamlExplorerHostIslandWindow",L"Shell_TrayWnd",L"ControlCenterWindow",L"TopLevelWindowForOverflowXamlIsland"})
        for(HWND h=nullptr;(h=FindWindowExW(nullptr,h,n,nullptr))!=nullptr;)look(h,reinterpret_cast<LPARAM>(&x));
    for(auto& [k,v]:x.seen)printf("band %2lu  %ls x%d\n",k.first,k.second.c_str(),v);
}
#include "games.h"
DWORD dwmPid(){
    DWORD id=0;PROCESSENTRY32W e{sizeof(e)};HANDLE h=CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS,0);
    for(BOOL ok=Process32FirstW(h,&e);ok;ok=Process32NextW(h,&e))if(!_wcsicmp(e.szExeFile,L"dwm.exe"))id=e.th32ProcessID;
    CloseHandle(h);return id;
}
struct DwmLoad{ // share of the graphics card's 3D engine used by the Windows compositor between two calls
    PDH_HQUERY q=nullptr;PDH_HCOUNTER c=nullptr;
    DwmLoad(){PdhOpenQueryW(nullptr,0,&q);PdhAddEnglishCounterW(q,(L"\\GPU Engine(pid_"+to_wstring(dwmPid())+L"_*)\\Utilization Percentage").c_str(),0,&c);PdhCollectQueryData(q);}
    double read(){
        PdhCollectQueryData(q);DWORD size=0,n=0;PdhGetFormattedCounterArrayW(c,PDH_FMT_DOUBLE,&size,&n,nullptr);
        if(!size)return -1;
        vector<char> b(size);auto p=reinterpret_cast<PDH_FMT_COUNTERVALUE_ITEM_W*>(b.data());
        if(PdhGetFormattedCounterArrayW(c,PDH_FMT_DOUBLE,&size,&n,p))return -1;
        double t=0;for(DWORD i=0;i<n;i++)if(wcsstr(p[i].szName,L"engtype_3D"))t+=p[i].FmtValue.doubleValue;
        return t;
    }
    ~DwmLoad(){PdhCloseQuery(q);}
};
void flip(int index,wstring api,wstring method,wstring flags){
    auto all=screens();auto& s=all.at(index);auto r=s.desc.DesktopCoordinates;int W=r.right-r.left,H=r.bottom-r.top;
    bool ex=api==L"exclusive";HWND front=GetForegroundWindow();
    if(ex&&idle()<8){puts("someone is using the computer, exclusive test skipped");return;}
    HWND h=card(r.left,r.top,W,H,L"DimProbeFlip");
    if(ex){SetWindowLongW(h,GWL_EXSTYLE,0);AttachThreadInput(GetWindowThreadProcessId(front,nullptr),GetCurrentThreadId(),TRUE);SetForegroundWindow(h);
        AttachThreadInput(GetWindowThreadProcessId(front,nullptr),GetCurrentThreadId(),FALSE);pump(100);printf("has focus=%d\n",GetForegroundWindow()==h);}
    {
    unique_ptr<Game> game;
    if(api==L"dx12")game=make_unique<Dx12>(s,h,W,H);
    else if(api==L"gl")game=make_unique<OpenGl>(h);
    else if(api==L"vk")game=make_unique<Vulkan>(h,W,H);
    else game=make_unique<Dx11>(s,h,W,H,ex);
    com_ptr<IDXGISwapChainMedia> media;if(auto c=game->chain())c->QueryInterface(IID_PPV_ARGS(media.put()));
    map<UINT,double> sent;DwmLoad load;
    auto run=[&](const char* name,int msec){
        map<int,int> modes;vector<double> gaps,lag;double end=now()+msec,last=0;UINT seen=0;int n=0;load.read();
        while(now()<end){
            UINT id=0;if(game->chain())game->chain()->GetLastPresentCount(&id);
            double t=now();sent[id+1]=t;game->frame(.36f+.04f*float(sin(now()/400)));t=now();n++;
            if(last)gaps.push_back(t-last);
            last=t;
            DXGI_FRAME_STATISTICS_MEDIA st{};
            if(media&&SUCCEEDED(media->GetFrameStatisticsMedia(&st))){modes[st.CompositionMode]++;
                if(st.PresentCount!=seen&&sent.count(st.PresentCount)){seen=st.PresentCount;LARGE_INTEGER q;QueryPerformanceFrequency(&q);
                    lag.push_back(st.SyncQPCTime.QuadPart*1000./q.QuadPart-sent[seen]);}}
            MSG m;while(PeekMessageW(&m,nullptr,0,0,PM_REMOVE))DispatchMessageW(&m);
        }
        double gpu=load.read();sort(gaps.begin(),gaps.end());sort(lag.begin(),lag.end());
        printf("%-7s fps %.0f  gap p50 %.2f p99 %.2f  frame-to-screen p50 %.1f p95 %.1f ms  compositor GPU %.1f%%  ",name,n*1000./msec,gaps[gaps.size()/2],
               gaps[gaps.size()*99/100],lag.empty()?-1:lag[lag.size()/2],lag.empty()?-1:lag[lag.size()*95/100],gpu);
        for(auto& [m,k]:modes)printf(" %s=%d",m==0?"composed":m==1?"direct":m==2?"none":"failure",k);
        BOOL full=FALSE;if(ex&&game->chain()){game->chain()->GetFullscreenState(&full,nullptr);printf("  exclusive=%d",full);}
        puts("");fflush(stdout);
    };
    // does the picture keep changing, and is it the expected grey
    auto look=[&](const char* name){
        RECT p{r.left+W/2,r.top+H/2,r.left+W/2+80,r.top+H/2+80};double v[2];float g[]={.6f,.2f};
        for(int k=0;k<2;k++){for(int i=0;i<12;i++)game->frame(g[k]);v[k]=index?gdi(p):duplication(s,p);}
        printf("        %s: grey 0.60 reads %.2f, grey 0.20 reads %.2f\n",name,v[0],v[1]);
    };
    printf("other overlay hooked in: %d\n",GetModuleHandleW(L"RTSSHooks64.dll")!=nullptr);
    run("warmup",600);run("without",1500);look("without");
    {Dimmer x;if(x.start(method+L" 30 7 "+flags)){run("settle",300);run("with",1500);look("with   ");}}
    run("settle",400);run("after",1000);look("after  ");
    }
    if(ex)SetForegroundWindow(front);
    DestroyWindow(h);
}
void state(wstring flags){
    auto get=[]{QUERY_USER_NOTIFICATION_STATE q{};SHQueryUserNotificationState(&q);return int(q);};
    auto bar=[]{HWND t=FindWindowW(L"Shell_TrayWnd",nullptr);return (GetWindowLongW(t,GWL_EXSTYLE)&WS_EX_TOPMOST)!=0;};
    printf("before notification state=%d taskbar on top=%d\n",get(),bar());
    {Dimmer d;if(!d.start(L"overlay 25 8 "+flags))return;
     for(int i=0;i<4;i++){pump(800);printf("during notification state=%d taskbar on top=%d\n",get(),bar());}}
    pump(1500);printf("after  notification state=%d taskbar on top=%d\n",get(),bar());
}
void loop(wstring flags){
    auto s=mainScreen();HWND h=card(200,200,400,300);RECT r=inner(h);
    // rule: a page brighter than 60 % gets dimmed by 40 %, a darker one is left alone
    Dimmer d;int percent=0,changes=0;string trace;
    for(int i=0;i<10;i++){
        double v=duplication(s,r);int want=v>.7?40:0;
        char b[64];sprintf_s(b,"%.2f>%d%% ",v,want);trace+=b;
        if(want!=percent){d.kill();if(want&&!d.start(L"overlay 40 10 --rect 180 180 440 340 "+flags))return;percent=want;changes++;pump(150);}
        pump(100);
    }
    printf("%s\nswitched %d times in 10 rounds on an unchanged page\n",trace.c_str(),changes);DestroyWindow(h);
}
void broken(bool hang,wstring method){
    auto s=mainScreen();HWND h=card(200,200,400,300);RECT r=inner(h);Dimmer d;
    if(!d.start(hang?L"overlay 40 6 --hang":(method+L" 40 20").c_str()))return;
    printf("dimmed DXGI %.3f\n",duplication(s,r));
    if(hang){
        pump(5600);printf("frozen for 5.8 s: hit test reaches the card=%d DXGI %.3f\n",WindowFromPoint({400,350})==h,duplication(s,r));
        WaitForSingleObject(d.p.hProcess,5000);pump(200);printf("after the watchdog: DXGI %.3f\n",duplication(s,r));
    }else{
        double t=now();TerminateProcess(d.p.hProcess,1);double v=0;
        while(now()-t<3000&&(v=duplication(s,r))<.99);
        pump(100);HWND other=card(650,200,200,150);printf("another spot reads %.3f\n",duplication(s,inner(other)));DestroyWindow(other);
        printf("killed: back to %.3f within %.0f ms\n",v,now()-t);
    }
    DestroyWindow(h);
}
int wmain(int argc,wchar_t** argv){
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    init_apartment(apartment_type::multi_threaded);
    wstring m=argc>1?argv[1]:L"",flags;
    QUERY_USER_NOTIFICATION_STATE q{};SHQueryUserNotificationState(&q);
    if(m!=L"info"&&m!=L"order"&&q!=QUNS_ACCEPTS_NOTIFICATIONS){printf("busy: a full-screen app or presentation is open (%d)\n",q);return 3;}
    int from=m==L"flip"?5:m==L"capture"?3:2;
    for(int i=from;i<argc;i++)flags+=wstring(argv[i])+L" ";
    try{
        if(m==L"info")info();
        else if(m==L"capture")capture(argc>2?argv[2]:L"overlay",flags);
        else if(m==L"input")input();
        else if(m==L"order")order();
        else if(m==L"flip")flip(argc>2?_wtoi(argv[2]):0,argc>3?argv[3]:L"dx11",argc>4?argv[4]:L"overlay",flags);
        else if(m==L"state")state(flags);
        else if(m==L"loop")loop(flags);
        else if(m==L"hang")broken(true,L"overlay");
        else if(m==L"kill")broken(false,argc>2?argv[2]:L"overlay");
        else puts("info | capture | input | order | flip | state | loop | hang | kill");
    }catch(hresult_error const& e){printf("failed %08X\n",unsigned(e.code().value));return 2;}
    catch(exception const& e){printf("failed %s\n",e.what());return 2;}
    return 0;
}
