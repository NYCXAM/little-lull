// Four tiny "games" that only clear the screen to a grey, one per graphics API. Used by probe.cpp.
#pragma once
#include <d3d12.h>
#include <GL/gl.h>
#include <memory>
struct Game{
    virtual ~Game()=default;
    virtual void frame(float grey)=0;
    virtual IDXGISwapChain1* chain(){return nullptr;}
};
struct Dx11:Game{
    Screen& s;com_ptr<IDXGISwapChain1> sc;HANDLE ready=nullptr;bool exclusive;
    Dx11(Screen& s,HWND h,int W,int H,bool ex):s(s),exclusive(ex){
        com_ptr<IDXGIFactory2> f;check_hresult(s.adapter->GetParent(IID_PPV_ARGS(f.put())));
        DXGI_SWAP_CHAIN_DESC1 d{};d.Width=W;d.Height=H;d.Format=DXGI_FORMAT_B8G8R8A8_UNORM;d.SampleDesc.Count=1;d.BufferUsage=DXGI_USAGE_RENDER_TARGET_OUTPUT;
        // the old swap effect is what older games use; it is the one that can still take the screen exclusively
        if(ex){d.BufferCount=1;d.SwapEffect=DXGI_SWAP_EFFECT_DISCARD;d.Flags=DXGI_SWAP_CHAIN_FLAG_ALLOW_MODE_SWITCH;}
        else{d.BufferCount=3;d.SwapEffect=DXGI_SWAP_EFFECT_FLIP_DISCARD;d.Flags=DXGI_SWAP_CHAIN_FLAG_FRAME_LATENCY_WAITABLE_OBJECT;}
        check_hresult(f->CreateSwapChainForHwnd(s.dev.get(),h,&d,nullptr,nullptr,sc.put()));
        if(!ex){auto two=sc.as<IDXGISwapChain2>();two->SetMaximumFrameLatency(1);ready=two->GetFrameLatencyWaitableObject();}
        else printf("exclusive request: %08X\n",unsigned(sc->SetFullscreenState(TRUE,nullptr)));
    }
    ~Dx11(){if(exclusive)sc->SetFullscreenState(FALSE,nullptr);}
    void frame(float g)override{
        if(ready)WaitForSingleObjectEx(ready,200,TRUE);
        com_ptr<ID3D11Texture2D> b;sc->GetBuffer(0,IID_PPV_ARGS(b.put()));com_ptr<ID3D11RenderTargetView> v;
        s.dev->CreateRenderTargetView(b.get(),nullptr,v.put());float c[]={g,g,g,1};s.ctx->ClearRenderTargetView(v.get(),c);
        sc->Present(1,0);
    }
    IDXGISwapChain1* chain()override{return sc.get();}
};
struct Dx12:Game{
    com_ptr<ID3D12Device> dev;com_ptr<ID3D12CommandQueue> q;com_ptr<IDXGISwapChain3> sc;com_ptr<ID3D12DescriptorHeap> heap;
    com_ptr<ID3D12CommandAllocator> alloc[3];com_ptr<ID3D12GraphicsCommandList> list;com_ptr<ID3D12Fence> fence;com_ptr<ID3D12Resource> img[3];
    UINT64 value=0,used[3]{};HANDLE ev=CreateEventW(nullptr,FALSE,FALSE,nullptr),ready=nullptr;UINT step=0;com_ptr<IDXGISwapChain1> one;
    Dx12(Screen& s,HWND h,int W,int H){
        check_hresult(D3D12CreateDevice(s.adapter.get(),D3D_FEATURE_LEVEL_11_0,IID_PPV_ARGS(dev.put())));
        D3D12_COMMAND_QUEUE_DESC qd{};check_hresult(dev->CreateCommandQueue(&qd,IID_PPV_ARGS(q.put())));
        com_ptr<IDXGIFactory2> f;check_hresult(s.adapter->GetParent(IID_PPV_ARGS(f.put())));
        DXGI_SWAP_CHAIN_DESC1 d{};d.Width=W;d.Height=H;d.Format=DXGI_FORMAT_B8G8R8A8_UNORM;d.SampleDesc.Count=1;d.BufferUsage=DXGI_USAGE_RENDER_TARGET_OUTPUT;
        d.BufferCount=3;d.SwapEffect=DXGI_SWAP_EFFECT_FLIP_DISCARD;d.Flags=DXGI_SWAP_CHAIN_FLAG_FRAME_LATENCY_WAITABLE_OBJECT;
        check_hresult(f->CreateSwapChainForHwnd(q.get(),h,&d,nullptr,nullptr,one.put()));sc=one.as<IDXGISwapChain3>();
        sc->SetMaximumFrameLatency(1);ready=sc->GetFrameLatencyWaitableObject();
        D3D12_DESCRIPTOR_HEAP_DESC hd{D3D12_DESCRIPTOR_HEAP_TYPE_RTV,3};check_hresult(dev->CreateDescriptorHeap(&hd,IID_PPV_ARGS(heap.put())));
        step=dev->GetDescriptorHandleIncrementSize(D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
        for(UINT i=0;i<3;i++){sc->GetBuffer(i,IID_PPV_ARGS(img[i].put()));auto p=heap->GetCPUDescriptorHandleForHeapStart();p.ptr+=i*step;dev->CreateRenderTargetView(img[i].get(),nullptr,p);
            check_hresult(dev->CreateCommandAllocator(D3D12_COMMAND_LIST_TYPE_DIRECT,IID_PPV_ARGS(alloc[i].put())));}
        check_hresult(dev->CreateCommandList(0,D3D12_COMMAND_LIST_TYPE_DIRECT,alloc[0].get(),nullptr,IID_PPV_ARGS(list.put())));list->Close();
        check_hresult(dev->CreateFence(0,D3D12_FENCE_FLAG_NONE,IID_PPV_ARGS(fence.put())));
    }
    void wait(UINT64 v){if(fence->GetCompletedValue()<v){fence->SetEventOnCompletion(v,ev);WaitForSingleObject(ev,1000);}}
    ~Dx12(){q->Signal(fence.get(),++value);wait(value);}
    void frame(float g)override{
        WaitForSingleObjectEx(ready,200,TRUE);UINT i=sc->GetCurrentBackBufferIndex();wait(used[i]);
        alloc[i]->Reset();list->Reset(alloc[i].get(),nullptr);
        auto turn=[&](D3D12_RESOURCE_STATES a,D3D12_RESOURCE_STATES b){D3D12_RESOURCE_BARRIER x{};x.Transition={img[i].get(),0,a,b};list->ResourceBarrier(1,&x);};
        turn(D3D12_RESOURCE_STATE_PRESENT,D3D12_RESOURCE_STATE_RENDER_TARGET);
        auto p=heap->GetCPUDescriptorHandleForHeapStart();p.ptr+=i*step;float c[]={g,g,g,1};list->ClearRenderTargetView(p,c,0,nullptr);
        turn(D3D12_RESOURCE_STATE_RENDER_TARGET,D3D12_RESOURCE_STATE_PRESENT);list->Close();
        ID3D12CommandList* l=list.get();q->ExecuteCommandLists(1,&l);sc->Present(1,0);q->Signal(fence.get(),++value);used[i]=value;
    }
    IDXGISwapChain1* chain()override{return one.get();}
};
struct OpenGl:Game{
    HDC dc;HGLRC rc;
    explicit OpenGl(HWND h):dc(GetDC(h)){
        PIXELFORMATDESCRIPTOR p{sizeof(p),1,PFD_DRAW_TO_WINDOW|PFD_SUPPORT_OPENGL|PFD_DOUBLEBUFFER,PFD_TYPE_RGBA,32};
        SetPixelFormat(dc,ChoosePixelFormat(dc,&p),&p);rc=wglCreateContext(dc);wglMakeCurrent(dc,rc);
        if(auto f=reinterpret_cast<BOOL(WINAPI*)(int)>(wglGetProcAddress("wglSwapIntervalEXT")))f(1);
        printf("driver: %s\n",reinterpret_cast<const char*>(glGetString(GL_VERSION)));
    }
    ~OpenGl(){wglMakeCurrent(nullptr,nullptr);wglDeleteContext(rc);}
    void frame(float g)override{glClearColor(g,g,g,1);glClear(GL_COLOR_BUFFER_BIT);SwapBuffers(dc);glFinish();}
};
// Just enough of Vulkan to clear and present; the SDK is not installed here, so the few structures are written out.
namespace vk{
    using H=uint64_t;using P=void*;
    struct App{int t=0;const void* n=nullptr;const char* a="probe";uint32_t av=1;const char* e="probe";uint32_t ev=1,api=1u<<22;};
    struct InstCI{int t=1;const void* n=nullptr;uint32_t f=0;const App* app;uint32_t lc=0;const char*const* l=nullptr;uint32_t ec;const char*const* e;};
    struct QueueCI{int t=2;const void* n=nullptr;uint32_t f=0,family=0,count=1;const float* pr;};
    struct DevCI{int t=3;const void* n=nullptr;uint32_t f=0,qc=1;const QueueCI* q;uint32_t lc=0;const char*const* l=nullptr;uint32_t ec;const char*const* e;const void* feat=nullptr;};
    struct SurfCI{int t=1000009000;const void* n=nullptr;uint32_t f=0;HINSTANCE i;HWND h;};
    struct ChainCI{int t=1000001000;const void* n=nullptr;uint32_t f=0;H surf;uint32_t count=3;int fmt=44,space=0;uint32_t w,h,layers=1,usage=0x12;int share=0;uint32_t fc=0;const uint32_t* fi=nullptr;int pre=1,alpha=1,mode=2;uint32_t clip=1;H old=0;};
    struct Simple{int t;const void* n=nullptr;uint32_t f=0;};
    struct PoolCI{int t=39;const void* n=nullptr;uint32_t f=2,family=0;};
    struct Alloc{int t=40;const void* n=nullptr;H pool;int level=0;uint32_t count=1;};
    struct Begin{int t=42;const void* n=nullptr;uint32_t f=1;const void* inh=nullptr;};
    struct Range{uint32_t aspect=1,mip=0,mips=1,layer=0,layers=1;};
    struct Barrier{int t=45;const void* n=nullptr;uint32_t from=0,to=0;int a=0,b=0;uint32_t qa=~0u,qb=~0u;H img=0;Range r;};
    struct Submit{int t=4;const void* n=nullptr;uint32_t wc=1;const H* w;const uint32_t* stage;uint32_t cc=1;const P* c;uint32_t sc=1;const H* s;};
    struct PresentI{int t=1000001001;const void* n=nullptr;uint32_t wc=1;const H* w;uint32_t cc=1;const H* c;const uint32_t* i;int* r=nullptr;};
}
struct Vulkan:Game{
    HMODULE lib=LoadLibraryW(L"vulkan-1.dll");vk::P inst=nullptr,gpu=nullptr,dev=nullptr,queue=nullptr,cmd=nullptr;vk::H surf=0,chainH=0,pool=0,got=0,fence=0,img[8]{},done[8]{};uint32_t n=8;
    template<class... A> int call(const char* name,A... a){
        auto f=reinterpret_cast<int(WINAPI*)(A...)>(GetProcAddress(lib,name));if(!f)throw runtime_error(string("no ")+name);return f(a...);}
    void need(int r,const char* what){if(r<0)throw runtime_error(string(what)+" "+to_string(r));}
    Vulkan(HWND h,int W,int H_){
        using namespace vk;const void* z=nullptr;
        const char* ie[]={"VK_KHR_surface","VK_KHR_win32_surface"};App app;InstCI ic{.app=&app,.ec=2,.e=ie};need(call("vkCreateInstance",&ic,z,&inst),"instance");
        SurfCI sci{.i=GetModuleHandleW(nullptr),.h=h};need(call("vkCreateWin32SurfaceKHR",inst,&sci,z,&surf),"surface");
        uint32_t one=1;need(call("vkEnumeratePhysicalDevices",inst,&one,&gpu),"gpu");
        uint32_t ok=0;call("vkGetPhysicalDeviceSurfaceSupportKHR",gpu,0u,surf,&ok);if(!ok)throw runtime_error("no present queue");
        const char* de[]={"VK_KHR_swapchain"};float pr=1;QueueCI qc{.pr=&pr};DevCI dc{.q=&qc,.ec=1,.e=de};need(call("vkCreateDevice",gpu,&dc,z,&dev),"device");
        call("vkGetDeviceQueue",dev,0u,0u,&queue);
        ChainCI cc{.surf=surf,.w=uint32_t(W),.h=uint32_t(H_)};need(call("vkCreateSwapchainKHR",dev,&cc,z,&chainH),"swapchain");
        need(call("vkGetSwapchainImagesKHR",dev,chainH,&n,&img[0]),"images");
        PoolCI pc;need(call("vkCreateCommandPool",dev,&pc,z,&pool),"pool");Alloc al{.pool=pool};need(call("vkAllocateCommandBuffers",dev,&al,&cmd),"buffer");
        Simple sem{9},fc{8};call("vkCreateSemaphore",dev,&sem,z,&got);for(auto& d:done)call("vkCreateSemaphore",dev,&sem,z,&d);call("vkCreateFence",dev,&fc,z,&fence);
    }
    ~Vulkan(){if(dev){const void* z=nullptr;call("vkDeviceWaitIdle",dev);call("vkDestroySwapchainKHR",dev,chainH,z);call("vkDestroySurfaceKHR",inst,surf,z);}}
    void frame(float g)override{
        using namespace vk;uint32_t i=0;int r=call("vkAcquireNextImageKHR",dev,chainH,uint64_t(1000000000),got,H(0),&i);need(r,"acquire");
        Begin b;call("vkBeginCommandBuffer",cmd,&b);float c[]={g,g,g,1};Range rg;
        Barrier in{.to=0x1000,.a=0,.b=7,.img=img[i]},out{.from=0x1000,.to=0,.a=7,.b=1000001002,.img=img[i]};const void* z=nullptr;
        call("vkCmdPipelineBarrier",cmd,0x1000u,0x1000u,0u,0u,z,0u,z,1u,&in);
        call("vkCmdClearColorImage",cmd,img[i],7,&c[0],1u,&rg);
        call("vkCmdPipelineBarrier",cmd,0x1000u,0x2000u,0u,0u,z,0u,z,1u,&out);call("vkEndCommandBuffer",cmd);
        uint32_t stage=0x1000;Submit s{.w=&got,.stage=&stage,.c=&cmd,.s=&done[i]};need(call("vkQueueSubmit",queue,1u,&s,fence),"submit");
        PresentI p{.w=&done[i],.c=&chainH,.i=&i};need(call("vkQueuePresentKHR",queue,&p),"present");
        call("vkWaitForFences",dev,1u,&fence,1u,uint64_t(1000000000));call("vkResetFences",dev,1u,&fence);
    }
};
