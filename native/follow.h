// One authorized foreground output. Screen-wide exclusions precede duplication and every read.
enum class ColorMode {sdr,hdr,fallback};
ColorMode colorMode(DXGI_COLOR_SPACE_TYPE value){
    if(value==DXGI_COLOR_SPACE_RGB_FULL_G22_NONE_P709)return ColorMode::sdr;
    if(value==DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020)return ColorMode::hdr;
    return ColorMode::fallback;
}

struct StableOutput {
    HMONITOR current=nullptr,candidate=nullptr;
    double since=0;
    bool ready(HMONITOR target,double now){
        if(target!=candidate){candidate=target;since=now;}
        if(!target || (current && target!=current && now-since<2000))return false;
        current=target;
        return true;
    }
};

bool captureState(QUERY_USER_NOTIFICATION_STATE state,bool full){
    // Busy: something covers a screen, perhaps not the one in use. Only what is in front gets read anyway.
    return state==QUNS_ACCEPTS_NOTIFICATIONS || state==QUNS_BUSY ||
        (full && state==QUNS_RUNNING_D3D_FULL_SCREEN);
}

// Some games overshoot the screen by their hidden frame. So does any maximised window, which is not full screen.
bool covers(const RECT& window,const RECT& screen,bool maximised){
    return EqualRect(&window,&screen) || (!maximised && window.left<=screen.left && window.top<=screen.top &&
        window.right>=screen.right && window.bottom>=screen.bottom);
}

bool safeDesktop(){
    QUERY_USER_NOTIFICATION_STATE state{};
    if(FAILED(SHQueryUserNotificationState(&state)))return false;
    HWND front=GetForegroundWindow();
    MONITORINFO mi{sizeof(MONITORINFO)};
    RECT r{};
    bool full=GetEnvironmentVariableW(L"EYE_FULLSCREEN",nullptr,0)>0 && front &&
        GetMonitorInfoW(MonitorFromWindow(front,MONITOR_DEFAULTTONULL),&mi) &&
        GetWindowRect(front,&r) && covers(r,mi.rcMonitor,IsZoomed(front));
    if(!captureState(state,full))return false;
    auto desktop=OpenInputDesktop(0,FALSE,DESKTOP_READOBJECTS);
    wchar_t name[128]{};DWORD bytes=0;
    bool ok=desktop && GetUserObjectInformationW(desktop,UOI_NAME,name,sizeof(name),&bytes)
        && !_wcsicmp(name,L"Default");
    if(desktop)CloseDesktop(desktop);
    return ok;
}

Features::Region visibleRegion(HWND front,const DXGI_OUTPUT_DESC1& desc){
    Features::Region r;
    r.rotation=desc.Rotation;
    r.hdr=desc.ColorSpace==DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020;
    RECT window{},clip{};
    auto screen=desc.DesktopCoordinates;
    if(front && !IsIconic(front) && SUCCEEDED(DwmGetWindowAttribute(front,DWMWA_EXTENDED_FRAME_BOUNDS,&window,sizeof(window)))
        && IntersectRect(&clip,&screen,&window) && clip.right-clip.left>=320 && clip.bottom-clip.top>=240){
        r.x=clip.left-screen.left;r.y=clip.top-screen.top;
        r.w=clip.right-clip.left;r.h=clip.bottom-clip.top;
    }
    return r;
}

// The share of light left by a screen-wide colour matrix that only darkens, ours or anyone's; 0 for none.
UINT dimmed(){
    MAGCOLOREFFECT e{};
    if(!MagGetFullscreenColorEffect(&e))return 0;
    float k=e.transform[0][0];
    if(k>=.9995f||k<.2f)return 0;
    for(int i=0;i<5;i++)for(int j=0;j<5;j++)
        if(fabs(e.transform[i][j]-(i!=j?0:i<3?k:1))>.001f)return 0;
    return UINT(lround(k*1000));
}

// What is read: the window in front and its screen or, with --beside, the topmost window worth a look on the other of two screens.
struct Subject {
    HWND window=nullptr;
    HMONITOR screen=nullptr;
    bool operator==(const Subject&) const=default;
};
bool beside=false;

// Small things that float above everything (a widget, a toolbar) are not what somebody looks at on a whole screen.
bool worthALook(const RECT& window,const RECT& screen,bool floating){
    RECT part{};
    if(!IntersectRect(&part,&window,&screen))return false;
    double w=part.right-part.left,h=part.bottom-part.top,all=double(screen.right-screen.left)*(screen.bottom-screen.top);
    return w>=320 && h>=240 && w*h>=all*(floating?.5:.1);
}

struct Search {
    RECT area;
    HWND found=nullptr;
    static BOOL CALLBACK look(HWND w,LPARAM data){ // from the top down
        auto& s=*reinterpret_cast<Search*>(data);
        if(!IsWindowVisible(w)||IsIconic(w))return TRUE;
        DWORD hidden=0;
        if(SUCCEEDED(DwmGetWindowAttribute(w,DWMWA_CLOAKED,&hidden,sizeof(hidden)))&&hidden)return TRUE;
        auto kind=GetWindowLongPtrW(w,GWL_EXSTYLE);
        wchar_t name[64]{};
        GetClassNameW(w,name,64);
        RECT r{};
        if(kind&(WS_EX_TOOLWINDOW|WS_EX_TRANSPARENT)||!wcscmp(name,L"Progman")||!wcscmp(name,L"WorkerW")||
           !GetWindowRect(w,&r)||!worthALook(r,s.area,kind&WS_EX_TOPMOST))return TRUE;
        s.found=w;
        return FALSE;
    }
};

Subject subject(){
    HWND front=GetForegroundWindow();
    Subject s{front,front?MonitorFromWindow(front,MONITOR_DEFAULTTONULL):nullptr};
    if(!beside||!s.screen)return s;
    if(GetSystemMetrics(SM_CMONITORS)!=2)return {};
    struct Other{HMONITOR not_this,found;} other{s.screen,nullptr};
    EnumDisplayMonitors(nullptr,nullptr,[](HMONITOR m,HDC,LPRECT,LPARAM data)->BOOL{
        auto& o=*reinterpret_cast<Other*>(data);
        if(m!=o.not_this)o.found=m;
        return TRUE;
    },reinterpret_cast<LPARAM>(&other));
    MONITORINFO mi{sizeof(MONITORINFO)};
    if(!other.found||!GetMonitorInfoW(other.found,&mi))return {};
    Search search{mi.rcMonitor};
    EnumWindows(Search::look,reinterpret_cast<LPARAM>(&search));
    return {search.found,other.found};
}

struct DesktopStream {
    Output output;
    Device device;
    Features features;
    Source source;
    HWND last=nullptr;
    int slow=0;
    explicit DesktopStream(Output o):output(o),device(output),features(device){
        source.open(device,output);
    }
    void sample(Subject seen){
        HWND front=seen.window;
        auto& desc=output.desc;
        auto guard=[&]{
            checkEnabled();
            if(!safeDesktop()||seen.screen!=desc.Monitor||subject()!=seen)throw runtime_error("system_busy");
            if(!Guard{desc.DesktopCoordinates}.isolated())throw runtime_error("shared_display");
        };
        guard();
        if(front!=last){Sleep(120);guard();} // just switched: let the new window be drawn, never read the one before it
        auto region=visibleRegion(front,desc);
        if(front!=last||!features.region.same(region))features.have=false;
        features.region=region;
        auto frame=source.next();
        // After a glance at the other screen, too short to leave this one, nothing may have been drawn here meanwhile. Only a
        // new start hands out the picture that is still on show.
        if(!frame && !features.have){
            source.open(device,output);
            for(int i=0;i<50&&!frame;i++){Sleep(1);frame=source.next();}
        }
        if(!frame && !features.have){puts("timeout");return;}
        guard();
        auto after=visibleRegion(front,desc);
        if(!region.same(after))throw runtime_error("display_changed");
        printf("@%llu %s%s ",static_cast<unsigned long long>(reinterpret_cast<uintptr_t>(front)),
               region.hdr?"hdr":"sdr",region.w?"_roi":"_full");
        if(frame){
            auto start=ms();
            features.region.dim=dimmed();
            features.analyze(frame.get());
            frame=nullptr;source.release();
            trackCost(ms()-start,slow);
        }else puts("no_update");
        last=front;
    }
};

void followDesktop(int seconds,int interval){
    if(GetFileType(GetStdHandle(STD_OUTPUT_HANDLE))!=FILE_TYPE_PIPE)throw runtime_error("pipe_required");
    MagInitialize(); // to read the matrix, on the thread that will; without it pages count as they look
    unique_ptr<DesktopStream> stream;
    StableOutput stable;
    double start=ms(),next=start;
    while(!seconds||ms()-start<seconds*1000.){
        checkEnabled();
        if(double left=next-ms();left>0){Sleep(DWORD(min(50.,ceil(left))));continue;}
        next=max(next+interval,ms()+interval/2.); // on the beat: a reader once a second would otherwise meet an old sample now and then
        auto seen=subject();
        auto target=seen.screen;
        try{
            if(!stable.ready(target,ms()))throw runtime_error("switching");
            if(!safeDesktop())throw runtime_error("system_busy");
            if(stream){
                auto& old=stream->output.desc;
                DXGI_OUTPUT_DESC1 now{};
                if(old.Monitor!=target||FAILED(stream->output.output->GetDesc1(&now))||
                   !now.AttachedToDesktop||now.Monitor!=target||old.Rotation!=now.Rotation||
                   old.ColorSpace!=now.ColorSpace||!EqualRect(&old.DesktopCoordinates,&now.DesktopCoordinates))
                    stream.reset();
            }
            if(!stream){
                for(auto& o:outputs())if(o.desc.Monitor==target){
                    if(!Guard{o.desc.DesktopCoordinates}.isolated())throw runtime_error("shared_display");
                    if(colorMode(o.desc.ColorSpace)==ColorMode::fallback)throw runtime_error("hdr_fallback");
                    stream=make_unique<DesktopStream>(o);
                    break;
                }
            }
            if(!stream)throw runtime_error("display_changed");
            stream->sample(seen);
        }catch(runtime_error const& e){
            string code=e.what();
            if(code=="switching" && stream){
                stream->features.have=false;
                stream->last=nullptr;
            }else stream.reset();
            if(code=="hdr_fallback"||code=="protected_content")next=ms()+6000;
            else if(code!="shared_display"&&code!="system_busy"&&code!="switching"&&code!="display_changed")throw;
            puts(code.c_str());
        }
        if(fflush(stdout)||ferror(stdout))return;
    }
}
