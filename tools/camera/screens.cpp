// How long does it take to read both screens every second? Prints times and a few numbers, keeps nothing.
// Built and run by screens.cmd. The app's own guards apply: excluded apps, lock screen, STOP file.
#define main captureMain
#include "../../native/capture.cpp"
#undef main
int main(int argc,char** argv){
    try{
        SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
        init_apartment(apartment_type::multi_threaded);
        readExclusions();
        struct Screen{Output o;Device d;Features f;Source s;Screen(Output x):o(x),d(x),f(d){s.open(d,o);}};
        vector<unique_ptr<Screen>> all;
        double t0=ms();
        for(auto& o:outputs())all.push_back(make_unique<Screen>(o));
        fprintf(stderr,"%zu screens opened in %.0f ms\n",all.size(),ms()-t0);
        for(int n=0,seconds=argc>1?atoi(argv[1]):8;n<seconds;n++){
            double begin=ms();
            for(size_t i=0;i<all.size();i++){
                auto& x=*all[i];
                auto& r=x.o.desc.DesktopCoordinates;
                checkEnabled();
                if(!safeDesktop()||!Guard{r}.isolated()){fprintf(stderr,"screen %zu skipped\n",i);continue;}
                x.f.region={};
                x.f.region.rotation=x.o.desc.Rotation;
                x.f.region.hdr=x.o.desc.ColorSpace==DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020;
                double a=ms();
                auto frame=x.s.next();
                double b=ms();
                if(frame){printf("%zu ",i);x.f.analyze(frame.get());frame=nullptr;x.s.release();}
                double c=ms();
                fprintf(stderr,"screen %zu %ldx%ld wait %.1f read %.1f ms\n",i,r.right-r.left,r.bottom-r.top,b-a,c-b);
            }
            if(double left=1000-(ms()-begin);left>0)Sleep(DWORD(left));
        }
    }catch(hresult_error const& e){fprintf(stderr,"HRESULT %08X\n",unsigned(e.code().value));return 1;}
    catch(exception const& e){fprintf(stderr,"%s\n",e.what());return 1;}
}
