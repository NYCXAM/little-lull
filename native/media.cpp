#include <windows.h>
#include <audiopolicy.h>
#include <mmdeviceapi.h>
#include <algorithm>
#include <map>
#include <mutex>
#include <set>
#include <string>

// Which processes use a microphone or a camera right now, and nothing else about it. No stream is opened here, so there is
// no sound and no picture, and the lamp of the camera stays off. Windows' own record of this (ConsentStore in the registry)
// is no longer kept up to date on newer builds, so the audio service and the camera pipeline are asked instead.

template<class T> struct Ref {
    T* p=nullptr;
    Ref()=default;
    Ref(const Ref&)=delete;
    Ref& operator=(const Ref&)=delete;
    ~Ref(){if(p)p->Release();}
    T* operator->()const{return p;}
    explicit operator bool()const{return p!=nullptr;}
    void** out(){return reinterpret_cast<void**>(&p);}
};

// From mfidl.h. Declared here because not every kit has them; the order of the methods is part of the interface.
struct ProcessActivity:IUnknown {
    virtual HRESULT STDMETHODCALLTYPE GetProcessId(ULONG*)=0;
    virtual HRESULT STDMETHODCALLTYPE GetStreamingState(BOOL*)=0;
};
struct ActivityReport:IUnknown {  // of one camera
    virtual HRESULT STDMETHODCALLTYPE GetFriendlyName(LPWSTR,ULONG,ULONG*)=0;
    virtual HRESULT STDMETHODCALLTYPE GetSymbolicLink(LPWSTR,ULONG,ULONG*)=0;
    virtual HRESULT STDMETHODCALLTYPE GetProcessCount(ULONG*)=0;
    virtual HRESULT STDMETHODCALLTYPE GetProcessActivity(ULONG,ProcessActivity**)=0;
};
struct ActivitiesReport:IUnknown {
    virtual HRESULT STDMETHODCALLTYPE GetCount(ULONG*)=0;
    virtual HRESULT STDMETHODCALLTYPE GetActivityReport(ULONG,ActivityReport**)=0;
};
struct ReportCallback:IUnknown {
    virtual HRESULT STDMETHODCALLTYPE OnActivitiesReport(ActivitiesReport*)=0;
};
struct ActivityMonitor:IUnknown {
    virtual HRESULT STDMETHODCALLTYPE Start()=0;
    virtual HRESULT STDMETHODCALLTYPE Stop()=0;
};
static const GUID CALLBACK_ID={0xde5072ee,0xdbe3,0x46dc,{0x8a,0x87,0xb6,0xf6,0x31,0x19,0x47,0x51}};

static std::mutex guard;
static std::map<std::wstring,std::set<DWORD>> cameras;  // camera: the processes that get pictures from it
static bool told=false;  // whether Windows has said anything about cameras yet

struct Listener:ReportCallback {
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID id,void** out) override {
        if(!out)return E_POINTER;
        const bool known=IsEqualGUID(id,CALLBACK_ID)||IsEqualGUID(id,__uuidof(IUnknown));
        *out=known?this:nullptr;
        return known?S_OK:E_NOINTERFACE;
    }
    // One object that lives as long as the program, so nobody has to count.
    ULONG STDMETHODCALLTYPE AddRef() override {return 2;}
    ULONG STDMETHODCALLTYPE Release() override {return 1;}
    HRESULT STDMETHODCALLTYPE OnActivitiesReport(ActivitiesReport* all) override {
        ULONG count=0;
        if(!all||FAILED(all->GetCount(&count)))return S_OK;
        std::lock_guard lock(guard);
        told=true;
        for(ULONG i=0;i<count;i++){
            Ref<ActivityReport> camera;
            if(FAILED(all->GetActivityReport(i,&camera.p))||!camera)continue;
            WCHAR link[1024]{};ULONG length=0,users=0;
            if(FAILED(camera->GetSymbolicLink(link,1024,&length))||FAILED(camera->GetProcessCount(&users)))continue;
            std::set<DWORD> found;
            for(ULONG n=0;n<users;n++){
                Ref<ProcessActivity> user;
                ULONG pid=0;BOOL streaming=FALSE;  // many programs only open a camera for a moment to list it
                if(SUCCEEDED(camera->GetProcessActivity(n,&user.p))&&user&&SUCCEEDED(user->GetStreamingState(&streaming))
                   &&streaming&&SUCCEEDED(user->GetProcessId(&pid))&&pid)found.insert(pid);
            }
            cameras[link]=std::move(found);
        }
        return S_OK;
    }
};
static Listener listener;
static ActivityMonitor* monitor=nullptr;
static HMODULE platform=nullptr;
static bool com=false;

template<class F> static F from(HMODULE lib,const char* name){
    return lib?reinterpret_cast<F>(reinterpret_cast<void*>(GetProcAddress(lib,name))):nullptr;
}

#define API extern "C" __declspec(dllexport)
// Begin, ask and end on the same thread. Windows without Media Foundation (the N editions) has no word on cameras.
API void beginMedia(){
    com=SUCCEEDED(CoInitializeEx(nullptr,COINIT_MULTITHREADED));
    platform=LoadLibraryExW(L"mfplat.dll",nullptr,LOAD_LIBRARY_SEARCH_SYSTEM32);
    auto startup=from<HRESULT(WINAPI*)(ULONG,DWORD)>(platform,"MFStartup");
    if(!startup||FAILED(startup(0x00020070,1))){  // MF_VERSION, MFSTARTUP_LITE
        if(platform)FreeLibrary(platform);
        platform=nullptr;
        return;
    }
    HMODULE sensors=LoadLibraryExW(L"mfsensorgroup.dll",nullptr,LOAD_LIBRARY_SEARCH_SYSTEM32);
    auto create=from<HRESULT(WINAPI*)(ReportCallback*,ActivityMonitor**)>(sensors,"MFCreateSensorActivityMonitor");
    if(create&&SUCCEEDED(create(&listener,&monitor))&&monitor&&FAILED(monitor->Start())){
        monitor->Release();
        monitor=nullptr;
    }
}
API void endMedia(){
    if(monitor){
        monitor->Stop();
        monitor->Release();
        monitor=nullptr;
    }
    if(platform){
        if(auto shutdown=from<HRESULT(WINAPI*)()>(platform,"MFShutdown"))shutdown();
        FreeLibrary(platform);
        platform=nullptr;
    }
    {
        std::lock_guard lock(guard);
        cameras.clear();
        told=false;
    }
    if(com)CoUninitialize();
    com=false;
}

static int hand(const std::set<DWORD>& found,DWORD* out,int room){
    int n=0;
    for(DWORD pid:found)if(n<room)out[n++]=pid;
    return n;
}
// Both write the processes to `out` and return how many, or -1 when it cannot be told.
API int cameraUsers(DWORD* out,int room){
    std::lock_guard lock(guard);
    if(!monitor||!told)return -1;
    std::set<DWORD> found;
    for(auto& [link,users]:cameras)found.insert(users.begin(),users.end());
    return hand(found,out,room);
}
API int microphoneUsers(DWORD* out,int room){
    Ref<IMMDeviceEnumerator> devices;
    Ref<IMMDeviceCollection> microphones;
    UINT count=0,answered=0;
    if(FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator),nullptr,CLSCTX_ALL,__uuidof(IMMDeviceEnumerator),devices.out()))
       ||FAILED(devices->EnumAudioEndpoints(eCapture,DEVICE_STATE_ACTIVE,&microphones.p))||FAILED(microphones->GetCount(&count)))return -1;
    std::set<DWORD> found;
    for(UINT i=0;i<count;i++){
        Ref<IMMDevice> device;
        Ref<IAudioSessionManager2> manager;
        Ref<IAudioSessionEnumerator> sessions;
        int streams=0;
        if(FAILED(microphones->Item(i,&device.p))||FAILED(device->Activate(__uuidof(IAudioSessionManager2),CLSCTX_ALL,nullptr,manager.out()))
           ||FAILED(manager->GetSessionEnumerator(&sessions.p))||FAILED(sessions->GetCount(&streams)))continue;
        answered++;
        for(int n=0;n<streams;n++){
            Ref<IAudioSessionControl> session;
            Ref<IAudioSessionControl2> owner;
            AudioSessionState state=AudioSessionStateInactive;
            DWORD pid=0;  // 0: Windows itself
            if(SUCCEEDED(sessions->GetSession(n,&session.p))&&SUCCEEDED(session->GetState(&state))&&state==AudioSessionStateActive
               &&SUCCEEDED(session->QueryInterface(__uuidof(IAudioSessionControl2),owner.out()))&&SUCCEEDED(owner->GetProcessId(&pid))&&pid)
                found.insert(pid);
        }
    }
    return count&&!answered?-1:hand(found,out,room);
}
