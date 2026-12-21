// Each thread summarizes one full-resolution scanline in one sparse patch.
// Only per-frame scalars leave this process. No OCR or per-location history on disk.
#include <array>
#include <fcntl.h>
#include <io.h>
struct Features {
    static constexpr int N=12*8, rows=96;
    Device& d;
    com_ptr<ID3D11ComputeShader> shader;
    com_ptr<ID3D11Texture2D> result,stage,copy;
    com_ptr<ID3D11UnorderedAccessView> view;
    array<float,N> prior{};
    bool have=false;
    explicit Features(Device& device):d(device){
        const char* code=R"(
Texture2D<float4> src:register(t0);
RWTexture2D<float4> outData:register(u0);
[numthreads(8,8,1)]
void main(uint3 id:SV_DispatchThreadID){
 uint w,h;src.GetDimensions(w,h);
 uint2 xy=uint2(id.x%12,id.x/12);
 uint2 origin=((2*xy+1)*uint2(w-128,h-96))/uint2(24,16);
 float sum=0,bright=0,sat=0,tint=0,low=1,high=0,prev=0;
 int edges=0,thin=0,last=-10,sign=0;
 [loop] for(int i=0;i<128;i++){
   float3 rgb=src.Load(int3(origin+uint2(i,id.y),0)).rgb;
   float v=dot(rgb,float3(.2126,.7152,.0722));
   float peak=max(rgb.r,max(rgb.g,rgb.b));
   sum+=v;bright+=v>=.8?1:0;
   sat+=(peak-min(rgb.r,min(rgb.g,rgb.b)))/max(.001,peak);
   tint+=rgb.r-rgb.b;
   low=min(low,v);high=max(high,v);
   float diff=v-prev;
   if(i>0 && abs(diff)>.16){
     int dir=diff>0?1:-1;
     if(dir!=sign && i-last<=4)thin++;
     last=i;sign=dir;edges++;
   }
   prev=v;
 }
 outData[id.xy]=float4(sum,bright,sat,tint)/128;
 outData[id.xy+uint2(96,0)]=float4(edges,thin,high-low,0);
})";
        com_ptr<ID3DBlob> blob,err;
        auto hr=D3DCompile(code,strlen(code),nullptr,nullptr,nullptr,"main","cs_5_0",0,0,blob.put(),err.put());
        if(FAILED(hr)&&err)fprintf(stderr,"%s",(char*)err->GetBufferPointer());
        check_hresult(hr);
        check_hresult(d.dev->CreateComputeShader(blob->GetBufferPointer(),blob->GetBufferSize(),nullptr,shader.put()));
        D3D11_TEXTURE2D_DESC td{2*N,rows,1,1,DXGI_FORMAT_R32G32B32A32_FLOAT,{1,0},D3D11_USAGE_DEFAULT,D3D11_BIND_UNORDERED_ACCESS};
        check_hresult(d.dev->CreateTexture2D(&td,nullptr,result.put()));
        check_hresult(d.dev->CreateUnorderedAccessView(result.get(),nullptr,view.put()));
        td.Usage=D3D11_USAGE_STAGING;td.BindFlags=0;td.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
        check_hresult(d.dev->CreateTexture2D(&td,nullptr,stage.put()));
    }
    void analyze(ID3D11Texture2D* texture){
        auto start=ms();
        D3D11_TEXTURE2D_DESC td{};texture->GetDesc(&td);
        if(td.Format!=DXGI_FORMAT_B8G8R8A8_UNORM||td.Width<640||td.Height<480)
            throw runtime_error("invalid_surface");
        if(!(td.BindFlags&D3D11_BIND_SHADER_RESOURCE)){
            td.BindFlags=D3D11_BIND_SHADER_RESOURCE;td.MiscFlags=0;
            if(!copy)check_hresult(d.dev->CreateTexture2D(&td,nullptr,copy.put()));
            d.ctx->CopyResource(copy.get(),texture);texture=copy.get();
        }
        com_ptr<ID3D11ShaderResourceView> srv;
        check_hresult(d.dev->CreateShaderResourceView(texture,nullptr,srv.put()));
        auto s=srv.get();auto u=view.get();
        d.ctx->CSSetShader(shader.get(),nullptr,0);
        d.ctx->CSSetShaderResources(0,1,&s);
        d.ctx->CSSetUnorderedAccessViews(0,1,&u,nullptr);
        d.ctx->Dispatch(N/8,rows/8,1);
        s=nullptr;u=nullptr;
        d.ctx->CSSetShaderResources(0,1,&s);
        d.ctx->CSSetUnorderedAccessViews(0,1,&u,nullptr);
        d.ctx->CopyResource(stage.get(),result.get());
        D3D11_MAPPED_SUBRESOURCE map{};
        check_hresult(d.ctx->Map(stage.get(),0,D3D11_MAP_READ,0,&map));
        array<float,N> means{};
        vector<int> sizes;
        int patches=0,changed=0,inkRows=0;
        double bright=0,sat=0,tint=0,contrast=0;
        for(int x=0;x<N;x++){
            vector<int> bands;
            int from=-1,last=-1,quiet=0;
            for(int y=0;y<rows;y++){
                auto p=(float*)((BYTE*)map.pData+y*map.RowPitch)+4*x;
                means[x]+=p[0]/rows;bright+=p[1];sat+=p[2];tint+=p[3];
                p+=4*N;contrast+=p[2];
                if(p[0]<3)quiet++;
                if(p[0]>=7&&p[0]<=85&&p[1]>=3&&p[2]>.28f){
                    if(from<0)from=y;
                    last=y;
                }else if(from>=0 && y-last>=3){
                    int height=last-from+1;
                    if(from>0&&height>=5&&height<=42)bands.push_back(height);
                    from=-1;
                }
            }
            if(quiet>=12&&bands.size()>=2){
                patches++;
                for(int height:bands)inkRows+=height;
                sizes.insert(sizes.end(),bands.begin(),bands.end());
            }
            if(fabs(means[x]-prior[x])>.055)changed++;
        }
        d.ctx->Unmap(stage.get(),0);
        if(copy){
            // No full-frame copy retained between samples.
            copy=nullptr;
        }
        prior=means;
        sort(means.begin(),means.end());sort(sizes.begin(),sizes.end());
        const double n=N*rows;
        if(means.back()<.001f){have=false;puts("black");}
        else {
            printf("%.4f %.4f %.4f %.4f %.4f %.4f %.4f %.4f %d %.4f %.4f %.3f\n",
                means[9],means[48],means[86],bright/n,sat/n,tint/n,contrast/n,
                double(patches)/N,sizes.size()>=6?sizes[sizes.size()/2]:-1,
                have?double(changed)/N:-1.,inkRows/n,ms()-start);
            have=true;
        }
        fflush(stdout);
    }
};
// Test textures arrive on stdin. No desktop duplication or window access.
void fixtures(){
    _setmode(_fileno(stdin),_O_BINARY);
    auto o=outputs().at(0);Device d(o);Features f(d);
    UINT dim[2];
    while(fread(dim,sizeof(UINT),2,stdin)==2){
        if(dim[0]>4096||dim[1]>2160||!dim[0]||!dim[1])throw runtime_error("fixture_size");
        vector<UINT> pixels(dim[0]*dim[1]);
        if(fread(pixels.data(),4,pixels.size(),stdin)!=pixels.size())throw runtime_error("fixture_short");
        D3D11_TEXTURE2D_DESC td{dim[0],dim[1],1,1,DXGI_FORMAT_B8G8R8A8_UNORM,{1,0},D3D11_USAGE_DEFAULT,D3D11_BIND_SHADER_RESOURCE};
        D3D11_SUBRESOURCE_DATA data{pixels.data(),dim[0]*4,0};
        com_ptr<ID3D11Texture2D> frame;
        check_hresult(d.dev->CreateTexture2D(&td,&data,frame.put()));
        f.analyze(frame.get());
    }
}
