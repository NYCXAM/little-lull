// Foreground-screen sampler. Prints one line of numbers per second; no image leaves this process.
//   capture.exe --follow [seconds]   analyse the screen that holds the foreground window
//   capture.exe --beside [seconds]   analyse the other one of two screens
//   capture.exe --fixtures           analyse synthetic textures from stdin (tests)
//   capture.exe --self-test          check the guards without opening a capture session
#include <windows.h>
#include <dwmapi.h>
#include <shellapi.h>
#include <dxgi1_6.h>
#include <d3d11.h>
#include <d3dcompiler.h>
#include <magnification.h>
#include <winrt/base.h>
#include <cstdio>
#include <cmath>
#include <algorithm>
#include <vector>
#include <memory>
#include <string>
#include <chrono>
#include <stdexcept>
using namespace winrt;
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
// Apps the user excluded. Any of them visible on the target screen stops the sampling.
vector<wstring> excluded;
struct Guard {
    RECT area;
    int foreign=0;
    bool overlaps(const RECT& window) const{
        RECT overlap{};
        return IntersectRect(&overlap,&window,&area)!=FALSE;
    }
    static BOOL CALLBACK inspect(HWND w,LPARAM data){
        auto &g=*reinterpret_cast<Guard*>(data);
        if(!IsWindowVisible(w) || IsIconic(w))return TRUE;
        DWORD hidden=0;
        if(SUCCEEDED(DwmGetWindowAttribute(w,DWMWA_CLOAKED,&hidden,sizeof(hidden))) && hidden)return TRUE;
        RECT r{};
        if(!GetWindowRect(w,&r)){++g.foreign;return TRUE;}
        if(!g.overlaps(r))return TRUE;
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
        return excluded.empty() || (EnumWindows(inspect,reinterpret_cast<LPARAM>(this)) && !foreign);
    }
};
void readExclusions(){
    wchar_t names[8192]{};
    if(GetEnvironmentVariableW(L"EYE_EXCLUSIONS",names,8192)>=8192)throw runtime_error("invalid_exclusions");
    wstring all(names);
    for(size_t i=0;i<all.size();){
        auto end=all.find(L'|',i);
        excluded.push_back(all.substr(i,end-i));
        if(end==wstring::npos)break;
        i=end+1;
    }
}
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
    com_ptr<IDXGIOutputDuplication> dup;
    bool acquired=false;
    void open(Device& d,Output& o){
        dup=nullptr;
        if(o.desc.ColorSpace==DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020){
            DXGI_FORMAT format=DXGI_FORMAT_R16G16B16A16_FLOAT;
            if(FAILED(o.output->DuplicateOutput1(d.dev.get(),0,1,&format,dup.put())))
                throw runtime_error("hdr_fallback");
            DXGI_OUTDUPL_DESC desc{};dup->GetDesc(&desc);
            if(desc.ModeDesc.Format!=format)throw runtime_error("hdr_fallback");
        }else check_hresult(o.output->DuplicateOutput(d.dev.get(),dup.put()));
    }
    com_ptr<ID3D11Texture2D> next(){
        DXGI_OUTDUPL_FRAME_INFO info{};
        com_ptr<IDXGIResource> res;
        auto hr=dup->AcquireNextFrame(0,&info,res.put());
        if(hr==DXGI_ERROR_WAIT_TIMEOUT)return nullptr;
        check_hresult(hr);
        acquired=true;
        if(info.ProtectedContentMaskedOut)throw runtime_error("protected_content");
        if(!info.LastPresentTime.QuadPart){release();return nullptr;}
        // However long ago it was drawn, nothing newer exists: this is what the screen shows now.
        return res.as<ID3D11Texture2D>();
    }
    void release(){
        if(acquired){acquired=false;check_hresult(dup->ReleaseFrame());}
    }
    ~Source(){try{release();}catch(...){}}
};
void checkEnabled(){
    if(GetFileAttributes(L"STOP")!=INVALID_FILE_ATTRIBUTES || GetLastError()!=ERROR_FILE_NOT_FOUND)
        throw runtime_error("capture_disabled");
}
void trackCost(double cost,int& slow){
    slow=cost>50?slow+1:0;
    if(slow>=3)throw runtime_error("sustained_overhead");
}
#include "follow.h"
void selfTest(){
    Guard screen{{-3440,0,0,1440}};
    RECT excludedPane{-3440,0,-3300,250},document{-2200,50,-1000,1400};
    if(!screen.overlaps(excludedPane)||Guard{document}.overlaps(excludedPane))
        throw runtime_error("wrong_isolation_area");
    // The rest of the screen is measured too, so an excluded app must stop it from beside the window in front. This one is ours
    // and fully transparent.
    HWND pane=CreateWindowExW(WS_EX_LAYERED|WS_EX_TRANSPARENT|WS_EX_TOOLWINDOW|WS_EX_NOACTIVATE,L"STATIC",L"",WS_POPUP,40,40,90,90,nullptr,nullptr,nullptr,nullptr);
    if(!pane)throw runtime_error("no_test_window");
    SetLayeredWindowAttributes(pane,0,0,LWA_ALPHA);
    auto before=move(excluded);
    excluded={L"CAPTURE.exe"};
    Guard whole_screen{{0,0,1000,1000}},half{{500,0,1000,1000}};
    whole_screen.isolated();half.isolated();
    int without=whole_screen.foreign,other=half.foreign;
    ShowWindow(pane,SW_SHOWNOACTIVATE);
    const bool stopped=!whole_screen.isolated();
    half.isolated();
    const bool counted=whole_screen.foreign==without+1&&half.foreign==other;
    DestroyWindow(pane);
    excluded=move(before);
    if(!stopped||!counted)throw runtime_error("excluded_app_beside");
    if(colorMode(DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020)!=ColorMode::hdr ||
       colorMode(DXGI_COLOR_SPACE_CUSTOM)!=ColorMode::fallback ||
       colorMode(DXGI_COLOR_SPACE_RGB_FULL_G22_NONE_P709)!=ColorMode::sdr)
        throw runtime_error("color_recovery");
    if(!captureState(QUNS_BUSY,true)||!captureState(QUNS_RUNNING_D3D_FULL_SCREEN,true)||
       !captureState(QUNS_BUSY,false)||captureState(QUNS_RUNNING_D3D_FULL_SCREEN,false)||
       captureState(QUNS_PRESENTATION_MODE,true)||
       captureState(QUNS_NOT_PRESENT,true))throw runtime_error("fullscreen_gate");
    RECT whole{0,0,3440,1440},over{-8,-31,3448,1448},part{0,0,3440,1400};
    if(!covers(whole,whole,true)||!covers(over,whole,false)||covers(over,whole,true)||covers(part,whole,false))
        throw runtime_error("fullscreen_size");
    if(!worthALook({0,0,900,700},{0,0,1080,1920},false)||worthALook({700,1600,1050,1900},{0,0,1080,1920},true)||
       worthALook({-2000,0,-1000,900},{0,0,1080,1920},false)||worthALook({0,0,900,700},{0,0,1080,1920},true)||
       !worthALook({0,0,1080,1920},{0,0,1080,1920},true))throw runtime_error("wrong_window_beside");
    StableOutput stable;
    auto a1=reinterpret_cast<HMONITOR>(1),a2=reinterpret_cast<HMONITOR>(2);
    if(!stable.ready(a1,0)||stable.ready(a2,1000)||!stable.ready(a1,2000)||
       stable.ready(a2,3000)||stable.ready(a2,4999)||!stable.ready(a2,5000))
        throw runtime_error("unstable_output");
    int slow=0;
    trackCost(51,slow);trackCost(51,slow);trackCost(2,slow);
    if(slow)throw runtime_error("cost_reset_failed");
    try{for(int i=0;i<3;i++)trackCost(51,slow);}
    catch(runtime_error const& e){
        if(string(e.what())!="sustained_overhead")throw;
        puts("passed");
        return;
    }
    throw runtime_error("missing_guard");
}
int main(int argc,char** argv){
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    init_apartment(apartment_type::multi_threaded);
    try{
        string mode=argc>1?argv[1]:"";
        if(mode=="--fixtures")fixtures();
        else if(mode=="--self-test")selfTest();
        else if(mode=="--follow"||mode=="--beside"){
            beside=mode=="--beside";
            readExclusions();
            checkEnabled();
            followDesktop(argc>2?stoi(argv[2]):0,1000);
        }else throw runtime_error("capture_disabled");
        return 0;
    }catch(hresult_error const& e){fprintf(stderr,"blocked: HRESULT %08X\n",unsigned(e.code().value));}
    catch(exception const& e){fprintf(stderr,"blocked: %s\n",e.what());}
    return 2;
}
