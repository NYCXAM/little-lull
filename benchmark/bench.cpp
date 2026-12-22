#include <windows.h>
#include <dwmapi.h>
#include <shellapi.h>
#include <dxgi1_6.h>
#include <d3d11.h>
#include <d3dcompiler.h>
#include <pdh.h>
#include <pdhmsg.h>
#include <psapi.h>
#include <winrt/base.h>
#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Graphics.Capture.h>
#include <winrt/Windows.Graphics.DirectX.Direct3D11.h>
#include <windows.graphics.capture.interop.h>
#include <windows.graphics.directx.direct3d11.interop.h>
#include <cstdio>
#include <fstream>
#include <cmath>
#include <algorithm>
#include <vector>
#include <memory>
#include <string>
#include <chrono>
#include <stdexcept>
using namespace winrt;
using namespace winrt::Windows::Graphics::Capture;
using namespace winrt::Windows::Graphics::DirectX;
using namespace std;
using Clock=chrono::steady_clock;
double ms(){return chrono::duration<double,milli>(Clock::now().time_since_epoch()).count();}
struct Output {
    com_ptr<IDXGIAdapter1> adapter;
    com_ptr<IDXGIOutput6> output;
    DXGI_OUTPUT_DESC1 desc{};
};
vector<Output> outputs(){
    com_ptr<IDXGIFactory1> f;
    check_hresult(CreateDXGIFactory1(IID_PPV_ARGS(f.put())));
    vector<Output> list;
    for(UINT i=0;;i++){
        com_ptr<IDXGIAdapter1> a;
        auto hr=f->EnumAdapters1(i,a.put());
        if(hr==DXGI_ERROR_NOT_FOUND)break;
        check_hresult(hr);
        for(UINT j=0;;j++){
            com_ptr<IDXGIOutput> o;
            hr=a->EnumOutputs(j,o.put());
            if(hr==DXGI_ERROR_NOT_FOUND)break;
            check_hresult(hr);
            Output x{a,o.as<IDXGIOutput6>()};
            check_hresult(x.output->GetDesc1(&x.desc));
            if(x.desc.AttachedToDesktop)list.push_back(x);
        }
    }
    return list;
}
// Explicit, process-local opt-in. The desktop client owns the saved opt-in.
bool monitorMode=false;
vector<wstring> excluded;
struct Guard {
    RECT area;
    HWND own;
    int foreign=0;
    bool overlaps(const RECT& window) const{
        RECT overlap{};
        return IntersectRect(&overlap,&window,&area)!=FALSE;
    }
    static BOOL CALLBACK inspect(HWND w,LPARAM data){
        auto &g=*reinterpret_cast<Guard*>(data);
        if(w==g.own || !IsWindowVisible(w) || IsIconic(w) || (!monitorMode && w==GetShellWindow()))return TRUE;
        DWORD hidden=0;
        if(SUCCEEDED(DwmGetWindowAttribute(w,DWMWA_CLOAKED,&hidden,sizeof(hidden))) && hidden)return TRUE;
        RECT r{};
        if(!GetWindowRect(w,&r)){++g.foreign;return TRUE;}
        if(!g.overlaps(r))return TRUE;
        if(!monitorMode){++g.foreign;return TRUE;}
        if(excluded.empty())return TRUE;
        DWORD pid=0;
        if(!GetWindowThreadProcessId(w,&pid)){++g.foreign;return TRUE;}
        HANDLE proc=OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION,FALSE,pid);
        if(!proc){++g.foreign;return TRUE;}
        wchar_t path[32768];DWORD len=32768;
        BOOL ok=QueryFullProcessImageNameW(proc,0,path,&len);
        CloseHandle(proc);
        if(!ok){++g.foreign;return TRUE;}
        const wchar_t* base=wcsrchr(path,L'\\');
        for(auto& name:excluded)
            if(!_wcsicmp(base?base+1:path,name.c_str())){++g.foreign;break;}
        return TRUE;
    }
    bool isolated(){
        foreign=0;
        return EnumWindows(inspect,reinterpret_cast<LPARAM>(this)) && !foreign;
    }
};
void inventory(){
    int i=0;
    for(auto &x:outputs()){
        auto d=x.desc;auto r=d.DesktopCoordinates;Guard g{r,nullptr};g.isolated();
        printf("%d %ldx%ld rotation=%d color=%d bpc=%u foreign=%d\n",i++,r.right-r.left,r.bottom-r.top,
               int(d.Rotation),int(d.ColorSpace),d.BitsPerColor,g.foreign);
    }
}

struct Scene {
    HWND hwnd{};
    bool changed=false;
    static LRESULT CALLBACK proc(HWND w,UINT msg,WPARAM a,LPARAM b){
        if(msg==WM_DISPLAYCHANGE || msg==WM_DPICHANGED){
            auto p=reinterpret_cast<Scene*>(GetWindowLongPtr(w,GWLP_USERDATA));
            if(p)p->changed=true;
        }
        if(msg==WM_NCHITTEST)return HTTRANSPARENT;
        return DefWindowProc(w,msg,a,b);
    }
    Scene(RECT r){
        WNDCLASS wc{};wc.lpfnWndProc=proc;wc.lpszClassName=L"EyeBenchScene";
        wc.hInstance=GetModuleHandle(nullptr);RegisterClass(&wc);
        hwnd=CreateWindowEx(WS_EX_TOOLWINDOW|WS_EX_NOACTIVATE|WS_EX_TRANSPARENT,
            wc.lpszClassName,L"Eye care · synthetic benchmark",WS_POPUP,
            r.left+24,r.top+24,480,270,nullptr,nullptr,wc.hInstance,nullptr);
        if(!hwnd)throw runtime_error("scene_creation");
        SetWindowLongPtr(hwnd,GWLP_USERDATA,reinterpret_cast<LONG_PTR>(this));
        ShowWindow(hwnd,SW_SHOWNOACTIVATE);
    }
    void draw(int n){
        MSG m{};
        while(PeekMessage(&m,nullptr,0,0,PM_REMOVE)){TranslateMessage(&m);DispatchMessage(&m);}
        if(changed || !IsWindowVisible(hwnd))throw runtime_error("display_or_window_changed");
        HDC dc=GetDC(hwnd);
        if(!dc)throw runtime_error("scene_lost");
        for(int j=0;j<12;++j){
            int v=65+abs((j*14+n*2)%240-120);
            SetDCBrushColor(dc,RGB(v-20,v,v+15));
            RECT r{40*j,0,40*j+40,270};
            FillRect(dc,&r,(HBRUSH)GetStockObject(DC_BRUSH));
        }
        ReleaseDC(hwnd,dc);
    }
    ~Scene(){if(hwnd)DestroyWindow(hwnd);}
};
struct Device{
    com_ptr<ID3D11Device> dev;
    com_ptr<ID3D11DeviceContext> ctx;
    Device(Output& o){
        check_hresult(D3D11CreateDevice(o.adapter.get(),D3D_DRIVER_TYPE_UNKNOWN,nullptr,
            D3D11_CREATE_DEVICE_BGRA_SUPPORT,nullptr,0,D3D11_SDK_VERSION,dev.put(),nullptr,ctx.put()));
    }
};
#include "features.h"
struct Source{
    Direct3D11CaptureFramePool pool{nullptr};
    GraphicsCaptureSession session{nullptr};
    Direct3D11CaptureFrame held{nullptr};
    com_ptr<IDXGIOutputDuplication> dup;
    bool acquired=false;
    int discarded=0,width=480,height=270;
    void open(bool wgc,Device& d,Output& o,HWND w){
        if(!wgc){
            if(o.desc.ColorSpace==DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020){
                DXGI_FORMAT format=DXGI_FORMAT_R16G16B16A16_FLOAT;
                if(FAILED(o.output->DuplicateOutput1(d.dev.get(),0,1,&format,dup.put())))
                    throw runtime_error("hdr_fallback");
                DXGI_OUTDUPL_DESC desc{};dup->GetDesc(&desc);
                if(desc.ModeDesc.Format!=format)throw runtime_error("hdr_fallback");
            }else check_hresult(o.output->DuplicateOutput(d.dev.get(),dup.put()));
            return;
        }
        if(!GraphicsCaptureSession::IsSupported())throw runtime_error("unsupported");
        auto interop=get_activation_factory<GraphicsCaptureItem,IGraphicsCaptureItemInterop>();
        GraphicsCaptureItem item{nullptr};
        if(monitorMode){
            check_hresult(interop->CreateForMonitor(o.desc.Monitor,guid_of<GraphicsCaptureItem>(),put_abi(item)));
            auto r=o.desc.DesktopCoordinates;width=r.right-r.left;height=r.bottom-r.top;
        }else check_hresult(interop->CreateForWindow(w,guid_of<GraphicsCaptureItem>(),put_abi(item)));
        com_ptr<::IInspectable> inspect;
        check_hresult(CreateDirect3D11DeviceFromDXGIDevice(d.dev.as<IDXGIDevice>().get(),inspect.put()));
        pool=Direct3D11CaptureFramePool::CreateFreeThreaded(inspect.as<Direct3D11::IDirect3DDevice>(),
            DirectXPixelFormat::B8G8R8A8UIntNormalized,2,item.Size());
        session=pool.CreateCaptureSession(item);
        session.IsCursorCaptureEnabled(false);
        session.StartCapture();
    }
    com_ptr<ID3D11Texture2D> next(){
        if(dup){
            DXGI_OUTDUPL_FRAME_INFO info{};
            com_ptr<IDXGIResource> res;
            auto hr=dup->AcquireNextFrame(0,&info,res.put());
            if(hr==DXGI_ERROR_WAIT_TIMEOUT)return nullptr;
            check_hresult(hr);
            acquired=true;
            if(info.ProtectedContentMaskedOut)throw runtime_error("protected_content");
            if(!info.LastPresentTime.QuadPart){release();return nullptr;}
            discarded+=max(0,int(info.AccumulatedFrames)-1);
            LARGE_INTEGER q,f;QueryPerformanceCounter(&q);QueryPerformanceFrequency(&f);
            double age=1000.*(q.QuadPart-info.LastPresentTime.QuadPart)/f.QuadPart;
            if(age>150 || age< -5){++discarded;release();return nullptr;}
            return res.as<ID3D11Texture2D>();
        }
        held=pool.TryGetNextFrame();
        if(!held)return nullptr;
        auto newer=pool.TryGetNextFrame();
        if(newer){held.Close();held=std::move(newer);++discarded;}
        auto size=held.ContentSize();
        if(size.Width!=width || size.Height!=height)throw runtime_error("size_changed");
        LARGE_INTEGER q,f;QueryPerformanceCounter(&q);QueryPerformanceFrequency(&f);
        double age=1000.*q.QuadPart/f.QuadPart-held.SystemRelativeTime().count()/10000.;
        if(age>150 || age< -5){++discarded;release();return nullptr;}
        auto access=held.Surface().as<::Windows::Graphics::DirectX::Direct3D11::IDirect3DDxgiInterfaceAccess>();
        com_ptr<ID3D11Texture2D> t;
        check_hresult(access->GetInterface(IID_PPV_ARGS(t.put())));
        return t;
    }
    void release(){
        if(held){held.Close();held=nullptr;}
        if(acquired){acquired=false;check_hresult(dup->ReleaseFrame());}
    }
    ~Source(){
        try{release();}catch(...){}
        try{if(session)session.Close();}catch(...){}
        try{if(pool)pool.Close();}catch(...){}
    }
};
constexpr int W=64,H=36;
struct Pipeline{
    Device& d;
    com_ptr<ID3D11ComputeShader> shader;
    com_ptr<ID3D11Texture2D> reduced,staging,copy;
    com_ptr<ID3D11UnorderedAccessView> uav;
    float previous[16]{};
    bool have=false;
    int cues=0;
    explicit Pipeline(Device& device):d(device){
        const char* code=R"(
Texture2D<float4> src:register(t0);
RWTexture2D<float> dst:register(u0);
[numthreads(8,4,1)]
void main(uint3 p:SV_DispatchThreadID){
 uint w,h;src.GetDimensions(w,h);
 float3 sum=0;
 [unroll] for(uint j=0;j<4;j++)
 [unroll] for(uint i=0;i<4;i++){
    uint2 pos=(p.xy*4+uint2(i,j))*uint2(w,h)/uint2(256,144);
    sum+=src.Load(int3(pos,0)).rgb;
 }
 dst[p.xy]=dot(sum,float3(0.2126,0.7152,0.0722))/16;
})";
        com_ptr<ID3DBlob> blob;
        check_hresult(D3DCompile(code,strlen(code),nullptr,nullptr,nullptr,"main","cs_5_0",0,0,blob.put(),nullptr));
        check_hresult(d.dev->CreateComputeShader(blob->GetBufferPointer(),blob->GetBufferSize(),nullptr,shader.put()));
        D3D11_TEXTURE2D_DESC td{W,H,1,1,DXGI_FORMAT_R32_FLOAT,{1,0},D3D11_USAGE_DEFAULT,D3D11_BIND_UNORDERED_ACCESS};
        check_hresult(d.dev->CreateTexture2D(&td,nullptr,reduced.put()));
        check_hresult(d.dev->CreateUnorderedAccessView(reduced.get(),nullptr,uav.put()));
        td.Usage=D3D11_USAGE_STAGING;td.BindFlags=0;td.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
        check_hresult(d.dev->CreateTexture2D(&td,nullptr,staging.put()));
    }
    void dispatch(ID3D11Texture2D* src){
        D3D11_TEXTURE2D_DESC td{};src->GetDesc(&td);
        if(td.Format!=DXGI_FORMAT_B8G8R8A8_UNORM || !td.Width || !td.Height)
            throw runtime_error("invalid_surface");
        if(!(td.BindFlags&D3D11_BIND_SHADER_RESOURCE)){
            if(!copy){
                td.BindFlags=D3D11_BIND_SHADER_RESOURCE;td.MiscFlags=0;
                check_hresult(d.dev->CreateTexture2D(&td,nullptr,copy.put()));
            }
            d.ctx->CopyResource(copy.get(),src);src=copy.get();
        }
        com_ptr<ID3D11ShaderResourceView> view;
        check_hresult(d.dev->CreateShaderResourceView(src,nullptr,view.put()));
        auto v=view.get();auto u=uav.get();
        d.ctx->CSSetShader(shader.get(),nullptr,0);
        d.ctx->CSSetShaderResources(0,1,&v);
        d.ctx->CSSetUnorderedAccessViews(0,1,&u,nullptr);
        d.ctx->Dispatch(W/8,H/4,1);
        v=nullptr;u=nullptr;
        d.ctx->CSSetShaderResources(0,1,&v);
        d.ctx->CSSetUnorderedAccessViews(0,1,&u,nullptr);
        d.ctx->Flush();
    }
    void read(bool analyze,double& readMs,double& analysisMs){
        auto start=ms();
        d.ctx->CopyResource(staging.get(),reduced.get());
        D3D11_MAPPED_SUBRESOURCE mapped{};
        check_hresult(d.ctx->Map(staging.get(),0,D3D11_MAP_READ,0,&mapped));
        auto mid=ms();
        readMs=mid-start;
        if(analyze){
            float hist[16]{},sum=0,sq=0;
            for(int j=0;j<H;++j){
                auto row=(const float*)((BYTE*)mapped.pData+j*mapped.RowPitch);
                for(int i=0;i<W;++i){
                    float v=row[i];
                    if(!isfinite(v)||v<0||v>1.001f){
                        d.ctx->Unmap(staging.get(),0);throw runtime_error("invalid_pixels");
                    }
                    hist[min(15,int(v*16))]++;sum+=v;sq+=v*v;
                }
            }
            float avg=sum/(W*H),contrast=sqrtf(max(0.f,sq/(W*H)-avg*avg)),delta=0;
            for(int k=0;k<16;k++){
                delta+=fabsf(hist[k]-previous[k]);previous[k]=hist[k];
            }
            if(avg<0.001f || !isfinite(contrast) || (have && delta>2*W*H)){
                d.ctx->Unmap(staging.get(),0);throw runtime_error("invalid_summary");
            }
            // Experimental indicators only, not luminance or measured strain.
            cues=int(avg>=.75f)+int(contrast>=.30f)+int(have && delta>=.70f*W*H);
            have=true;
        }
        d.ctx->Unmap(staging.get(),0);
        analysisMs=ms()-mid;
    }
};
struct Gpu {
    double system=-1,systemCopy=-1;
    PDH_HQUERY query{};PDH_HCOUNTER counter{};
    wstring prefix=L"pid_"+to_wstring(GetCurrentProcessId())+L"_";
    Gpu(){
        if(PdhOpenQuery(nullptr,0,&query)==ERROR_SUCCESS &&
           PdhAddEnglishCounter(query,L"\\GPU Engine(*)\\Utilization Percentage",0,&counter)==ERROR_SUCCESS)
            PdhCollectQueryData(query);
    }
    pair<double,double> sample(){
        system=systemCopy=-1;
        if(!counter || PdhCollectQueryData(query)!=ERROR_SUCCESS)return {-1,-1};
        DWORD size=0,count=0;
        if(PdhGetFormattedCounterArray(counter,PDH_FMT_DOUBLE,&size,&count,nullptr)!=PDH_MORE_DATA)return {-1,-1};
        vector<BYTE> buf(size);
        auto p=reinterpret_cast<PDH_FMT_COUNTERVALUE_ITEM*>(buf.data());
        if(PdhGetFormattedCounterArray(counter,PDH_FMT_DOUBLE,&size,&count,p)!=ERROR_SUCCESS)return {-1,-1};
        system=systemCopy=0;
        double total=0,copy=0;bool found=false;
        for(DWORD i=0;i<count;i++){
            wstring name=p[i].szName;
            if(p[i].FmtValue.CStatus>1)continue;
            system+=p[i].FmtValue.doubleValue;
            if(name.find(L"engtype_Copy")!=wstring::npos)systemCopy+=p[i].FmtValue.doubleValue;
            if(!name.starts_with(prefix))continue;
            found=true;
            total+=p[i].FmtValue.doubleValue;
            if(name.find(L"engtype_Copy")!=wstring::npos)copy+=p[i].FmtValue.doubleValue;
        }
        if(!found)return {-1,-1};
        return {total,copy};
    }
    ~Gpu(){if(query)PdhCloseQuery(query);}
};
struct SystemTime {
    ULONGLONG idle,total;
    SystemTime(){
        FILETIME a,k,u;check_bool(GetSystemTimes(&a,&k,&u));
        auto ticks=[](FILETIME t){return (ULONGLONG(t.dwHighDateTime)<<32)|t.dwLowDateTime;};
        idle=ticks(a);total=ticks(k)+ticks(u);
    }
    double load()const{
        SystemTime end;
        return end.total==total?-1:100.*(1.-double(end.idle-idle)/(end.total-total));
    }
};
double cpu(){
    FILETIME c,e,k,u;
    check_bool(GetProcessTimes(GetCurrentProcess(),&c,&e,&k,&u));
    auto ticks=[](FILETIME t){return (ULONGLONG(t.dwHighDateTime)<<32)|t.dwLowDateTime;};
    return (ticks(k)+ticks(u))/10000.;
}
double memory(){
    PROCESS_MEMORY_COUNTERS m{};
    check_bool(GetProcessMemoryInfo(GetCurrentProcess(),&m,sizeof(m)));
    return m.WorkingSetSize/1048576.;
}
struct Stats {
    vector<double> wall,draw,acq,dispatch,read,analyze,latency,attempts;
    int misses=0;
    static double pct(vector<double> v,double p){
        if(v.empty())return -1;
        sort(v.begin(),v.end());return v[size_t(ceil(p*v.size()))-1];
    }
};
void requireSDR(DXGI_COLOR_SPACE_TYPE color){
    if(color!=DXGI_COLOR_SPACE_RGB_FULL_G22_NONE_P709)throw runtime_error("hdr_or_unknown");
}
void checkOutput(Output& o){
    DXGI_OUTPUT_DESC1 d{};check_hresult(o.output->GetDesc1(&d));
    if(!d.AttachedToDesktop || d.Monitor!=o.desc.Monitor ||
        !EqualRect(&d.DesktopCoordinates,&o.desc.DesktopCoordinates) || d.Rotation!=o.desc.Rotation)
        throw runtime_error("display_changed");
    requireSDR(d.ColorSpace);
}
void checkEnabled(){
    if(GetFileAttributes(L"STOP")!=INVALID_FILE_ATTRIBUTES || GetLastError()!=ERROR_FILE_NOT_FOUND)
        throw runtime_error("capture_disabled");
}
void trackCost(double cost,int& slow){
    slow=cost>50?slow+1:0;
    if(slow>=3)throw runtime_error("sustained_overhead");
}
void run(Output& o,Scene& scene,Device& device,Pipeline& pipe,Gpu& gpu,bool wgc,
         int stage,int rep,int duration,int interval){
    auto r=o.desc.DesktopCoordinates;
    Guard guard{r,scene.hwnd};
    auto gate=[&](){
        checkEnabled();checkOutput(o);
        if((monitorMode||!wgc) && !guard.isolated())throw runtime_error("shared_display");
    };
    gate();
    Stats s;
    int slow=0;
    double memBefore=memory(),begin=0,elapsed=0,proc=0,mem=0,lastDraw=0;
    pair<double,double> engines{};
    int dropped=0;SystemTime systemStart;double systemCpu=-1;
    {
        Source source;
        pipe.have=false;
        if(stage)source.open(wgc,device,o,scene.hwnd);
        for(int pass=0;pass<2;pass++){
            if(pass){s=Stats{};source.discarded=0;gpu.sample();systemStart=SystemTime{};proc=cpu();}
            begin=ms();lastDraw=0;
            double spent=0,next=begin+200,nextDraw=begin,until=begin+(pass?duration:1200);
            int n=0;
            while(ms()<until){
                auto now=ms();
                if(now>=nextDraw){
                    gate();scene.draw(n++);
                    if(lastDraw)s.draw.push_back(now-lastDraw);
                    lastDraw=now;nextDraw=now+33;
                }
                if(stage>=2 && now>=next){
                    gate();
                    auto start=ms();
                    auto frame=source.next();
                    spent+=ms()-start;
                    if(!frame){
                        if(ms()-next>350){++s.misses;next+=interval;spent=0;}
                        else Sleep(2);
                        continue;
                    }
                    if(monitorMode && !excluded.empty())gate();
                    auto a=ms();
                    if(stage>=3)pipe.dispatch(frame.get());
                    auto b=ms();
                    frame=nullptr;source.release();
                    double read=0,analysis=0;
                    if(stage>=4)pipe.read(stage>=5,read,analysis);
                    double wall=ms()-start;
                    s.latency.push_back(ms()-next);s.attempts.push_back(spent);spent=0;
                    s.acq.push_back(a-start);s.wall.push_back(wall);
                    if(stage>=3)s.dispatch.push_back(b-a);
                    if(stage>=4)s.read.push_back(read);
                    if(stage>=5)s.analyze.push_back(analysis);
                    trackCost(wall,slow);
                    next+=interval;
                }
                Sleep(1);
            }
        }
        elapsed=ms()-begin;proc=cpu()-proc;systemCpu=systemStart.load();mem=memory();
        engines=gpu.sample();dropped=source.discarded;
    }
    device.ctx->ClearState();device.ctx->Flush();
    if(stage>=2 && s.wall.empty())throw runtime_error("no_valid_frames");
    auto p=Stats::pct;
    printf("%s,%d,%d,%.2f,%.4f,%.5f,%.5f,%.2f,%.2f,%.2f,%zu,%d,%d,%.4f,%.4f,%.4f,%.4f,%.4f,%.4f,%.3f,%.3f,%.3f,%.3f,%.4f,%.4f,%.5f,%.5f\n",
        monitorMode?(wgc?"wgc-monitor":"dxgi-monitor"):(wgc?"wgc":"dxgi"),rep,stage,elapsed,100.*proc/elapsed,engines.first,engines.second,
        memBefore,mem,memory(),s.wall.size(),s.misses,dropped,p(s.wall,.5),p(s.wall,.95),
        p(s.acq,.5),p(s.dispatch,.5),p(s.read,.5),p(s.analyze,.5),p(s.draw,.95),p(s.draw,.99),p(s.latency,.5),p(s.latency,.95),p(s.attempts,.5),systemCpu,gpu.system,gpu.systemCopy);
    fflush(stdout);
}
// Optional IPC stream for the isolated shadow trial. No window, overlay or image output.
void shadow(Output& o,bool wgc,int seconds,int interval,bool detailed){
    if(GetFileType(GetStdHandle(STD_OUTPUT_HANDLE))!=FILE_TYPE_PIPE)
        throw runtime_error("pipe_required");
    MONITORINFO mi{sizeof(MONITORINFO)};
    if(!GetMonitorInfoW(o.desc.Monitor,&mi) || !(mi.dwFlags&MONITORINFOF_PRIMARY))
        throw runtime_error("not_primary");
    Guard guard{o.desc.DesktopCoordinates,nullptr};
    wchar_t allowed[32]{};
    DWORD length=GetEnvironmentVariableW(L"EYE_TRIAL_PID",allowed,32);
    if(length>=32)throw runtime_error("trial_focus");
    DWORD trialPid=length?stoul(allowed):0;
    auto gate=[&]{
        checkEnabled();checkOutput(o);
        if(!guard.isolated())throw runtime_error("shared_display");
        if(detailed){
            QUERY_USER_NOTIFICATION_STATE state{};
            if(FAILED(SHQueryUserNotificationState(&state)) || state!=QUNS_ACCEPTS_NOTIFICATIONS)
                throw runtime_error("system_busy");
            auto desktop=OpenInputDesktop(0,FALSE,DESKTOP_READOBJECTS);
            wchar_t name[128]{};DWORD bytes=0;
            bool unlocked=desktop && GetUserObjectInformationW(desktop,UOI_NAME,name,sizeof(name),&bytes)
                && !_wcsicmp(name,L"Default");
            if(desktop)CloseDesktop(desktop);
            if(!unlocked)throw runtime_error("locked");
        }
        if(length){
            DWORD owner=0;
            auto hwnd=GetForegroundWindow();
            if(!trialPid||!hwnd||!GetWindowThreadProcessId(hwnd,&owner)||owner!=trialPid||
               MonitorFromWindow(hwnd,MONITOR_DEFAULTTONULL)!=o.desc.Monitor||!IsZoomed(hwnd))
                throw runtime_error("trial_focus");
        }
    };
    gate();
    Device device(o);Pipeline pipe(device);Source source;
    unique_ptr<Features> features;
    if(detailed)features=make_unique<Features>(device);
    if(detailed)features->extended=GetEnvironmentVariableW(L"EYE_LOCAL_MOTION",nullptr,0)>0;
    source.open(wgc,device,o,nullptr);
    int slow=0;
    int retries=0;
    HWND lastFront=nullptr;
    const bool scoped=detailed && GetEnvironmentVariableW(L"EYE_SCOPE_WINDOW",nullptr,0)>0;
    int discardedAtSample=0;
    double start=ms(),next=start+150;
    while(!seconds || ms()-start<seconds*1000.){
        if(detailed && ms()<next){Sleep(40);continue;}
        gate();
        if(ms()<next){Sleep(40);continue;}
        double ts=ms();
        com_ptr<ID3D11Texture2D> frame;
        auto acquiredFor=GetForegroundWindow();
        try{frame=source.next();}
        catch(hresult_error const& err){
            if(!detailed || wgc || err.code()!=DXGI_ERROR_ACCESS_LOST || ++retries>2)throw;
            features->have=false;
            lastFront=nullptr;
            source.dup=nullptr;
            puts("restarting");fflush(stdout);
            Sleep(500);gate();
            source.open(false,device,o,nullptr);
            next=ms()+150;
            continue;
        }
        if(!frame && ms()-next<(detailed?850:300)){Sleep(detailed?35:10);continue;}
        int indicators=-1;
        if(detailed){
            HWND front=GetForegroundWindow();
            if(!front||front!=acquiredFor||MonitorFromWindow(front,MONITOR_DEFAULTTONULL)!=o.desc.Monitor){
                frame=nullptr;source.release();
                lastFront=nullptr;
                features->have=false;puts("other_monitor");
            }else if(frame){
                gate();
                if(front!=lastFront)features->have=false;
                if(scoped)printf("@%llu ",static_cast<unsigned long long>(reinterpret_cast<uintptr_t>(front)));
                features->analyze(frame.get());
                lastFront=features->have?front:nullptr;
                frame=nullptr;source.release();
                trackCost(ms()-ts,slow);
            }else if(features->extended && lastFront==front && source.dup &&
                     discardedAtSample==source.discarded){
                // Duplication is healthy but saw no desktop presentation. Reuse only same-window static scalars.
                if(scoped)printf("@%llu ",static_cast<unsigned long long>(reinterpret_cast<uintptr_t>(front)));
                puts("no_update");
            }else {lastFront=nullptr;features->have=false;puts("timeout");}
            discardedAtSample=source.discarded;
            if(fflush(stdout)||ferror(stdout))return;
        }else if(frame){
            gate();
            pipe.dispatch(frame.get());frame=nullptr;source.release();
            double read=0,analysis=0;
            pipe.read(true,read,analysis);
            trackCost(ms()-ts,slow);
            indicators=pipe.cues;
        }else pipe.have=false;
        if(!detailed && (printf("%d\n",indicators)<0 || fflush(stdout)))return;
        next+=interval;
        if(next<ms())next=ms()+interval;
    }
}
#include "follow.h"
int main(int argc,char** argv){
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    init_apartment(apartment_type::multi_threaded);
    try{
        if(argc==1){inventory();return 0;}
        if(argc==2 && string(argv[1])=="--roi-fixtures"){fixtures(true);return 0;}
        if(argc==2 && string(argv[1])=="--fixtures"){fixtures();return 0;}
        if(argc==2 && string(argv[1])=="--self-test"){
            Guard screen{{-3440,0,0,1440},nullptr};
            RECT excludedPane{-3440,0,-3300,250},document{-2200,50,-1000,1400};
            if(!screen.overlaps(excludedPane)||Guard{document,nullptr}.overlaps(excludedPane))
                throw runtime_error("wrong_isolation_area");
            if(colorMode(DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020)!=ColorMode::hdr ||
               colorMode(DXGI_COLOR_SPACE_CUSTOM)!=ColorMode::fallback ||
               colorMode(DXGI_COLOR_SPACE_RGB_FULL_G22_NONE_P709)!=ColorMode::sdr)
                throw runtime_error("color_recovery");
            if(!captureState(QUNS_BUSY,true)||!captureState(QUNS_RUNNING_D3D_FULL_SCREEN,true)||
               captureState(QUNS_BUSY,false)||captureState(QUNS_PRESENTATION_MODE,true)||
               captureState(QUNS_NOT_PRESENT,true))throw runtime_error("fullscreen_gate");
            StableOutput stable;
            auto a1=reinterpret_cast<HMONITOR>(1),a2=reinterpret_cast<HMONITOR>(2);
            if(!stable.ready(a1,0)||stable.ready(a2,1000)||!stable.ready(a1,2000)||
               stable.ready(a2,3000)||stable.ready(a2,4999)||!stable.ready(a2,5000))
                throw runtime_error("unstable_output");
            int slow=0;
            trackCost(51,slow);trackCost(51,slow);trackCost(2,slow);
            if(slow)throw runtime_error("cost_reset_failed");
            auto expect=[](auto fn,string reason){
                try{fn();}catch(runtime_error const& e){if(e.what()==reason)return;throw;}
                throw runtime_error("missing_guard");
            };
            expect([&]{for(int i=0;i<3;i++)trackCost(51,slow);},"sustained_overhead");
            expect([]{requireSDR(DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020);},"hdr_or_unknown");
            expect([]{requireSDR(DXGI_COLOR_SPACE_CUSTOM);},"hdr_or_unknown");
            auto o=outputs().at(0);o.desc.DesktopCoordinates.right++;
            expect([&]{checkOutput(o);},"display_changed");
            Device d(o);Pipeline pipeline(d);
            float black[4]{};
            d.ctx->ClearUnorderedAccessViewFloat(pipeline.uav.get(),black);
            double a,b;
            expect([&]{pipeline.read(true,a,b);},"invalid_summary");
            black[0]=0.5f;
            d.ctx->ClearUnorderedAccessViewFloat(pipeline.uav.get(),black);
            pipeline.read(true,a,b);
            puts("passed: slow_reset sustained_overhead hdr unknown display_changed black_frame valid_frame");
            return 0;
        }
        bool preflight=argc==8 && string(argv[7])=="--check-monitor-only";
        bool detailed=argc==8 && string(argv[7])=="--features";
        bool stream=detailed || (argc==8 && string(argv[7])=="--shadow-monitor");
        monitorMode=stream || preflight || (argc==8 && string(argv[7])=="--monitor");
        if((argc!=7 && !monitorMode) || string(argv[1])!="--enable")throw runtime_error("capture_disabled");
        string api=argv[2];bool wgc=api=="wgc";
        if(!wgc && api!="dxgi")throw runtime_error("bad_api");
        auto list=outputs();
        auto o=list.at(stoul(argv[3]));
        if(detailed)for(auto& candidate:list){
            MONITORINFO mi{sizeof(MONITORINFO)};
            if(GetMonitorInfoW(candidate.desc.Monitor,&mi)&&(mi.dwFlags&MONITORINFOF_PRIMARY))o=candidate;
        }
        int reps=stoi(argv[4]),duration=stoi(argv[5]),interval=stoi(argv[6]);
        if(stream ? (reps!=1||((duration<5||duration>3600)&&!(detailed&&!wgc&&duration==0))||interval<1000||interval>10000)
                  : (reps<1||reps>10||duration<1000||duration>60000||interval<250||interval>duration-500))
            throw runtime_error("bad_parameters");
        bool follow=detailed&&!wgc&&GetEnvironmentVariableW(L"EYE_FOLLOW",nullptr,0)
            && !GetEnvironmentVariableW(L"EYE_TRIAL_PID",nullptr,0);
        checkEnabled();if(!follow)checkOutput(o);
        // Load immutable exclusions for this trial before any session starts.
        wchar_t path[32768]{};
        DWORD len=GetModuleFileName(nullptr,path,32768);
        if(!len||len==32768)throw runtime_error("identity_unknown");
        wstring exe=wstring(path).substr(wstring(path).find_last_of(L"\\")+1);
        wifstream exclusions("exclude.txt");
        if(!exclusions)throw runtime_error("missing_exclusions");
        wstring line;
        while(getline(exclusions,line)){
            if(line.empty() || line[0]==L'#')continue;
            if(line.find_first_of(L"/\\:*?")!=wstring::npos || line.size()<5 ||
               _wcsicmp(line.c_str()+line.size()-4,L".exe"))throw runtime_error("invalid_exclusions");
            excluded.push_back(line);
            if(!_wcsicmp(exe.c_str(),line.c_str()))
                throw runtime_error("excluded_app");
        }
        if(!exclusions.eof())throw runtime_error("invalid_exclusions");
        if(!follow && (monitorMode||!wgc) && !Guard{o.desc.DesktopCoordinates,nullptr}.isolated())throw runtime_error("shared_display");
        if(preflight){puts("eligible");return 0;}
        if(stream){
            wchar_t names[8192]{};
            auto lenNames=GetEnvironmentVariableW(L"EYE_EXCLUSIONS",names,8192);
            if(lenNames>=8192)throw runtime_error("invalid_exclusions");
            wstring all(names);
            for(size_t i=0;i<all.size();){
                auto end=all.find(L'|',i);
                excluded.push_back(all.substr(i,end-i));
                if(end==wstring::npos)break;
                i=end+1;
            }
            if(follow){followDesktop(duration,interval);return 0;}
            shadow(o,wgc,duration,interval,detailed);return 0;
        }
        Scene scene(o.desc.DesktopCoordinates);scene.draw(0);
        Device device(o);Pipeline pipe(device);Gpu gpu;
        puts("api,rep,stage,elapsed_ms,cpu_core_pct,gpu_sum_pct,gpu_copy_pct,before_mb,active_mb,after_mb,samples,misses,discarded,wall_p50,wall_p95,acquire_p50,dispatch_p50,read_p50,analysis_p50,draw_p95,draw_p99,latency_p50,latency_p95,attempts_p50,system_cpu,system_gpu,system_copy");
        for(int rep=0;rep<reps;rep++)for(int j=0;j<6;j++){
            int stage=(j+rep*2)%6;
            run(o,scene,device,pipe,gpu,wgc,stage,rep,duration,interval);
        }
        return 0;
    }catch(hresult_error const& e){fprintf(stderr,"blocked: HRESULT %08X\n",unsigned(e.code().value));}
    catch(exception const& e){fprintf(stderr,"blocked: %s\n",e.what());}
    return 2;
}
