// Prototype only, not part of the app: dims the screen for a few seconds, then always goes away.
//   dim.exe <method> <percent> <seconds> [--hide] [--tame] [--rect x y w h] [--hang]
//   method   overlay  one black click-through window per monitor
//            plane    the same, but drawn through DirectComposition so the card may blend it in hardware
//            color    the system full-screen colour matrix (Magnification API)
//   percent  how much light to take away, capped at 50
//   seconds  capped at 30; a watchdog ends the process even if the window code hangs
//   --hide   keep the overlay out of screenshots and screen sampling
//   --tame   tell Windows the overlay is not a full-screen app
//   --hang   stop answering messages, to see what a frozen dimmer does
#include <windows.h>
#include <magnification.h>
#include <d3d11.h>
#include <dxgi1_3.h>
#include <dcomp.h>
#include <winrt/base.h>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>
#include <thread>
#include <algorithm>
using namespace std;

vector<HWND> panes;
BYTE alphaValue=0;
bool hide=false,tame=false,plane=false;
struct Pane{winrt::com_ptr<IDXGISwapChain1> sc;winrt::com_ptr<IDCompositionTarget> target;winrt::com_ptr<IDCompositionVisual> visual;};
vector<Pane> drawn;winrt::com_ptr<ID3D11Device> dev;winrt::com_ptr<ID3D11DeviceContext> ctx;winrt::com_ptr<IDCompositionDevice> comp;

void draw(HWND h,int w,int t){
    using namespace winrt;
    if(!dev){
        check_hresult(D3D11CreateDevice(nullptr,D3D_DRIVER_TYPE_HARDWARE,nullptr,D3D11_CREATE_DEVICE_BGRA_SUPPORT,nullptr,0,D3D11_SDK_VERSION,dev.put(),nullptr,ctx.put()));
        check_hresult(DCompositionCreateDevice(dev.as<IDXGIDevice>().get(),IID_PPV_ARGS(comp.put())));
    }
    com_ptr<IDXGIAdapter> a;com_ptr<IDXGIFactory2> f;dev.as<IDXGIDevice>()->GetAdapter(a.put());check_hresult(a->GetParent(IID_PPV_ARGS(f.put())));
    DXGI_SWAP_CHAIN_DESC1 d{};d.Width=w;d.Height=t;d.Format=DXGI_FORMAT_B8G8R8A8_UNORM;d.SampleDesc.Count=1;d.BufferUsage=DXGI_USAGE_RENDER_TARGET_OUTPUT;
    d.BufferCount=2;d.SwapEffect=DXGI_SWAP_EFFECT_FLIP_SEQUENTIAL;d.AlphaMode=DXGI_ALPHA_MODE_PREMULTIPLIED;
    Pane p;check_hresult(f->CreateSwapChainForComposition(dev.get(),&d,nullptr,p.sc.put()));
    com_ptr<ID3D11Texture2D> b;p.sc->GetBuffer(0,IID_PPV_ARGS(b.put()));com_ptr<ID3D11RenderTargetView> v;dev->CreateRenderTargetView(b.get(),nullptr,v.put());
    float c[]={0,0,0,alphaValue/255.f};ctx->ClearRenderTargetView(v.get(),c);p.sc->Present(1,0);
    check_hresult(comp->CreateTargetForHwnd(h,TRUE,p.target.put()));check_hresult(comp->CreateVisual(p.visual.put()));
    p.visual->SetContent(p.sc.get());p.target->SetRoot(p.visual.get());comp->Commit();drawn.push_back(p);
}

void pane(RECT r){
    HWND h=CreateWindowExW(WS_EX_LAYERED|WS_EX_TRANSPARENT|WS_EX_TOPMOST|WS_EX_NOACTIVATE|WS_EX_TOOLWINDOW|(plane?WS_EX_NOREDIRECTIONBITMAP:0),
        L"DimProbePane",L"",WS_POPUP,r.left,r.top,r.right-r.left,r.bottom-r.top,nullptr,nullptr,GetModuleHandleW(nullptr),nullptr);
    if(!h)return;
    if(tame)SetPropW(h,L"NonRudeHWND",HANDLE(1)); // tells the taskbar this is not a full-screen app
    SetLayeredWindowAttributes(h,0,plane?255:alphaValue,LWA_ALPHA);
    if(plane)draw(h,r.right-r.left,r.bottom-r.top);
    BOOL ok=!hide||SetWindowDisplayAffinity(h,WDA_EXCLUDEFROMCAPTURE);
    ShowWindow(h,SW_SHOWNOACTIVATE);
    RECT now{};GetWindowRect(h,&now);
    printf("pane %ld,%ld %ldx%ld exact=%d hidden=%d\n",now.left,now.top,now.right-now.left,now.bottom-now.top,
           EqualRect(&now,&r)!=0,hide&&ok);
    panes.push_back(h);
}

int wmain(int argc,wchar_t** argv){
    if(argc<4){puts("dim.exe overlay|plane|color percent seconds [--hide] [--tame] [--rect x y w h] [--hang]");return 1;}
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    wstring method=argv[1];
    int percent=clamp(_wtoi(argv[2]),0,50),seconds=clamp(_wtoi(argv[3]),1,30);
    bool hang=false,custom=false;RECT area{};
    for(int i=4;i<argc;i++){
        wstring a=argv[i];
        if(a==L"--hide")hide=true;
        else if(a==L"--tame")tame=true;
        else if(a==L"--hang")hang=true;
        else if(a==L"--rect"&&i+4<argc){
            int x=_wtoi(argv[i+1]),y=_wtoi(argv[i+2]);
            area={x,y,x+_wtoi(argv[i+3]),y+_wtoi(argv[i+4])};custom=true;i+=4;
        }
    }
    thread([seconds]{Sleep(seconds*1000+1500);TerminateProcess(GetCurrentProcess(),9);}).detach();
    alphaValue=BYTE(percent*255/100);
    plane=method==L"plane";
    if(method==L"color"){
        float k=1-percent/100.f;
        MAGCOLOREFFECT dim{{{k,0,0,0,0},{0,k,0,0,0},{0,0,k,0,0},{0,0,0,1,0},{0,0,0,0,1}}};
        MAGCOLOREFFECT before{},none{{{1,0,0,0,0},{0,1,0,0,0},{0,0,1,0,0},{0,0,0,1,0},{0,0,0,0,1}}};
        if(!MagInitialize()){printf("MagInitialize failed %lu\n",GetLastError());return 2;}
        MagGetFullscreenColorEffect(&before);
        printf("matrix before %.2f\n",before.transform[0][0]);
        printf("set=%d\nready\n",MagSetFullscreenColorEffect(&dim));fflush(stdout);
        Sleep(seconds*1000);
        MagSetFullscreenColorEffect(&none);
        MagUninitialize();
        return 0;
    }
    WNDCLASSW c{};c.lpfnWndProc=DefWindowProcW;c.hInstance=GetModuleHandleW(nullptr);
    c.hbrBackground=HBRUSH(GetStockObject(BLACK_BRUSH));c.lpszClassName=L"DimProbePane";
    RegisterClassW(&c);
    if(custom)pane(area);
    else EnumDisplayMonitors(nullptr,nullptr,[](HMONITOR,HDC,LPRECT r,LPARAM)->BOOL{pane(*r);return TRUE;},0);
    puts("ready");fflush(stdout);
    if(hang)Sleep(INFINITE); // the watchdog still ends this
    SetTimer(nullptr,0,seconds*1000,nullptr);
    MSG m;
    while(GetMessageW(&m,nullptr,0,0)>0){
        if(m.message==WM_TIMER)break;
        DispatchMessageW(&m);
    }
    for(HWND h:panes)DestroyWindow(h);
    return 0;
}
