#include <windows.h>
#include <wtsapi32.h>
#include <algorithm>
#include <bit>
#include <vector>
#include <Xinput.h>
#pragma comment(lib,"Xinput.lib")

// No key code, text, pointer coordinate or device identifier crosses this boundary.
struct Summary { int releases, clicks, moving, valid, session; };
struct Bucket {
    int releases=0, clicks=0;
    unsigned active=0,scroll=0;
    bool valid=true, keysOrMouse=false;
    void keyboard(USHORT flags){
        keysOrMouse=true;
        // Only releases: repeated make messages while holding a key have no effect.
        if(flags & RI_KEY_BREAK)releases=std::min(30,releases+1);
    }
    void mouse(const RAWMOUSE& m,unsigned slot){
        if(m.usButtonFlags & (RI_MOUSE_LEFT_BUTTON_DOWN|RI_MOUSE_RIGHT_BUTTON_DOWN|
           RI_MOUSE_MIDDLE_BUTTON_DOWN|RI_MOUSE_BUTTON_4_DOWN|RI_MOUSE_BUTTON_5_DOWN))
            clicks=std::min(30,clicks+1);
        keysOrMouse|=m.usButtonFlags!=0 || m.lLastX!=0 || m.lLastY!=0;
        if(m.usButtonFlags & (RI_MOUSE_WHEEL|RI_MOUSE_HWHEEL))scroll|=1u<<std::min(19u,slot);
        if(!(m.usFlags&MOUSE_MOVE_ABSOLUTE) && (m.lLastX||m.lLastY))
            active|=1u<<std::min(19u,slot);
    }
};
static HWND sink=nullptr;
static Bucket bucket;
static ULONGLONG startTick=0;
static bool ready=false;

static LRESULT CALLBACK handle(HWND w,UINT msg,WPARAM wp,LPARAM lp){
    if(msg==WM_INPUT_DEVICE_CHANGE)bucket.valid=false;
    if(msg==WM_INPUT){
        RAWINPUT raw{};
        UINT bytes=sizeof(raw);
        if(GetRawInputData((HRAWINPUT)lp,RID_INPUT,&raw,&bytes,sizeof(RAWINPUTHEADER))==UINT(-1)){
            bucket.valid=false;
        }else if(raw.header.dwType==RIM_TYPEKEYBOARD){
            bucket.keyboard(raw.data.keyboard.Flags);
        }else if(raw.header.dwType==RIM_TYPEMOUSE){
            bucket.mouse(raw.data.mouse,unsigned((GetTickCount64()-startTick)/50));
        }
        SecureZeroMemory(&raw,sizeof(raw));
    }
    return DefWindowProc(w,msg,wp,lp);
}
static bool devicesPresent(){
    UINT n=0;
    if(GetRawInputDeviceList(nullptr,&n,sizeof(RAWINPUTDEVICELIST))!=0 || !n || n>1024)return false;
    std::vector<RAWINPUTDEVICELIST> devices(n);
    if(GetRawInputDeviceList(devices.data(),&n,sizeof(RAWINPUTDEVICELIST))==UINT(-1))return false;
    bool mouse=false,keyboard=false;
    for(auto& d:devices){
        mouse|=d.dwType==RIM_TYPEMOUSE;
        keyboard|=d.dwType==RIM_TYPEKEYBOARD;
    }
    return mouse && keyboard;
}
static int sessionState(){
    LPWSTR data=nullptr;DWORD len=0;
    if(!WTSQuerySessionInformationW(WTS_CURRENT_SERVER_HANDLE,WTS_CURRENT_SESSION,
                                   WTSSessionInfoEx,&data,&len))return -1;
    int result=-1;
    auto info=reinterpret_cast<WTSINFOEXW*>(data);
    if(len>=sizeof(WTSINFOEXW) && info->Level==1){
        auto& s=info->Data.WTSInfoExLevel1;
        if(s.SessionState==WTSActive){
            if(s.SessionFlags==WTS_SESSIONSTATE_LOCK)result=0;
            if(s.SessionFlags==WTS_SESSIONSTATE_UNLOCK)result=1;
        }
    }
    WTSFreeMemory(data);
    return result;
}
#define API extern "C" __declspec(dllexport)
API int beginProbe(){
    WNDCLASS wc{};wc.lpfnWndProc=handle;wc.lpszClassName=L"EyeLocalSummary";
    wc.hInstance=GetModuleHandle(nullptr);
    if(!RegisterClass(&wc) && GetLastError()!=ERROR_CLASS_ALREADY_EXISTS)return 0;
    sink=CreateWindow(wc.lpszClassName,L"",0,0,0,0,0,HWND_MESSAGE,nullptr,wc.hInstance,nullptr);
    if(!sink)return 0;
    DWORD flags=RIDEV_INPUTSINK|RIDEV_DEVNOTIFY;
    RAWINPUTDEVICE sources[]={{1,2,flags,sink},{1,6,flags,sink}};
    ready=RegisterRawInputDevices(sources,2,sizeof(RAWINPUTDEVICE))!=FALSE;
    return ready;
}
API void endProbe(){
    if(ready){
        RAWINPUTDEVICE removed[]={{1,2,RIDEV_REMOVE,nullptr},{1,6,RIDEV_REMOVE,nullptr}};
        RegisterRawInputDevices(removed,2,sizeof(RAWINPUTDEVICE));
    }
    if(sink)DestroyWindow(sink);
    UnregisterClass(L"EyeLocalSummary",GetModuleHandle(nullptr));
    sink=nullptr;ready=false;bucket={};
}
// XInput is the only controller path. Never register the matching HID gamepad.
struct PadCounter {
    int previous=-1, changes=0;
    bool active=false;
    void observe(int held){
        active|=held!=0;
        if(previous>=0 && held!=previous)changes=std::min(30,changes+1);
        previous=held;
    }
};
static int padChanges=-1, padActive=-1, otherActive=-1;
API int controllerActive(){return padActive;}
API int desktopActive(){return otherActive;}
API int controllerChanges(){return padChanges;}
API int singleController(){
    int index=-1;
    for(DWORD i=0;i<XUSER_MAX_COUNT;i++){
        XINPUT_CAPABILITIES caps{};
        if(XInputGetCapabilities(i,0,&caps)==ERROR_SUCCESS){
            if(index>=0)return -2;
            index=int(i);
        }
    }
    return index;
}
API int checkController(){
    PadCounter p;
    for(int count:{0,0,1,1,1,2,0,0})p.observe(count);
    PadCounter held;
    held.observe(1);held.observe(2);held.observe(2);
    return p.changes==3 && held.changes==1 && held.active;
}
static bool analogActive(const XINPUT_GAMEPAD& g){
    return g.bLeftTrigger>XINPUT_GAMEPAD_TRIGGER_THRESHOLD ||
        g.bRightTrigger>XINPUT_GAMEPAD_TRIGGER_THRESHOLD ||
        abs(int(g.sThumbLX))>XINPUT_GAMEPAD_LEFT_THUMB_DEADZONE ||
        abs(int(g.sThumbLY))>XINPUT_GAMEPAD_LEFT_THUMB_DEADZONE ||
        abs(int(g.sThumbRX))>XINPUT_GAMEPAD_RIGHT_THUMB_DEADZONE ||
        abs(int(g.sThumbRY))>XINPUT_GAMEPAD_RIGHT_THUMB_DEADZONE;
}
// Only a boolean crosses the DLL boundary. A new desktop input cancels the corner.
API int desktopQuiet(){
    LASTINPUTINFO info{sizeof(LASTINPUTINFO)};
    return GetLastInputInfo(&info) && GetTickCount()-info.dwTime>=9000;
}
API int padIdle(int index){
    XINPUT_STATE state{};
    if(index<0 || index>=XUSER_MAX_COUNT || XInputGetState(DWORD(index),&state)!=ERROR_SUCCESS)return 0;
    bool idle=!state.Gamepad.wButtons && !analogActive(state.Gamepad);
    SecureZeroMemory(&state,sizeof(state));
    return int(idle);
}
static int wheel=-1;
API int scrollSlots(){return wheel;}
API void sample(Summary* out){
    bucket={};startTick=GetTickCount64();
    int before=sessionState();
    int index=before==1?singleController():-1;
    padChanges=padActive=otherActive=-1;
    PadCounter pad;
    ULONGLONG nextPoll=startTick;
    while(GetTickCount64()-startTick<1000){
        ULONGLONG elapsed=GetTickCount64()-startTick;
        if(elapsed>=1000)break;
        if(index>=0 && GetTickCount64()>=nextPoll){
            XINPUT_STATE state{};
            if(XInputGetState(DWORD(index),&state)==ERROR_SUCCESS)
            {
                // Only the digital mask is compared, transiently, within this second.
                // Reject a pause during held buttons, triggers or substantial stick movement.
                auto& g=state.Gamepad;
                pad.observe(g.wButtons);
                pad.active|=analogActive(g);
            }
            else index=-1;
            SecureZeroMemory(&state,sizeof(state));
            nextPoll=GetTickCount64()+16;
        }
        DWORD wait=DWORD(1000-elapsed);
        if(index>=0)wait=std::min(wait,16ul);
        if(!ready){Sleep(wait);continue;}
        MsgWaitForMultipleObjectsEx(0,nullptr,wait,QS_RAWINPUT,MWMO_INPUTAVAILABLE);
        MSG msg;
        for(int n=0;n<256 && PeekMessage(&msg,sink,0,0,PM_REMOVE);++n)DispatchMessage(&msg);
    }
    int after=sessionState();
    if(index>=0 && before==1 && after==1 && bucket.valid && singleController()==index)
    {
        padChanges=pad.changes;
        padActive=int(pad.active);
    }
    SecureZeroMemory(&pad,sizeof(pad));
    bool usable=ready && bucket.valid && before==1 && after==1 && devicesPresent();
    *out={0,0,0,0,before==after?after:-1};
    otherActive=usable?int(bucket.keysOrMouse):-1;
    wheel=usable?std::popcount(bucket.scroll):-1;
    if(usable)*out={bucket.releases,bucket.clicks,std::popcount(bucket.active),1,1};
    bucket={};
}
API int checkBuckets(){
    Bucket b;
    for(int i=0;i<1000;i++)b.keyboard(RI_KEY_MAKE);
    b.keyboard(RI_KEY_BREAK);
    RAWMOUSE m{};m.lLastX=1;
    for(int i=0;i<8000;i++)b.mouse(m,i/400);
    m.usButtonFlags=RI_MOUSE_WHEEL;
    for(int i=0;i<8000;i++)b.mouse(m,i/400);
    return std::popcount(b.scroll)==20 && b.releases==1 && std::popcount(b.active)==20 && !b.clicks;
}
