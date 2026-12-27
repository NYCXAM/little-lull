// Each thread summarizes one full-resolution scanline in one sparse patch.
// Only per-frame numbers leave this process. No OCR and nothing on disk. Between two samples
// it keeps the patch averages and the brightness of the 64x64 pixels in the middle (for the crosshair).
#include <array>
#include <cstddef>
#include <fcntl.h>
#include <io.h>
struct Features {
    static constexpr int N=12*8, rows=96;
    struct Region {
        UINT x=0,y=0,w=0,h=0,rotation=1,hdr=0;
        UINT dim=0,pad=0; // how bright the screen is kept, in thousandths; 0 when nothing darkens it
        bool same(const Region& r) const{return !memcmp(this,&r,offsetof(Region,dim));}
        float light() const{return dim?min(dim,1000u)/1000.f:1.f;}
    } region,previous;
    com_ptr<ID3D11Buffer> constants;
    Device& d;
    com_ptr<ID3D11ComputeShader> shader;
    com_ptr<ID3D11Texture2D> result,stage,around,copy;
    com_ptr<ID3D11UnorderedAccessView> view;
    array<float,N> prior{},priorX{},priorY{},priorWide{},priorTall{};
    array<unsigned char,N> runs{};
    static constexpr int C=64;
    com_ptr<ID3D11Texture2D> middle;
    array<float,C*C> centre{};
    array<unsigned char,C*C> pinned{};
    bool haveCentre=false;
    uint64_t signature=0;
    UINT lastWidth=0,lastHeight=0;
    bool have=false;
    explicit Features(Device& device):d(device){
        const char* code=R"(
cbuffer Area:register(b0){uint2 offset;uint2 extent;uint rotation;uint hdr;uint dim;uint padding;};
Texture2D<float4> src:register(t0);
RWTexture2D<float4> outData:register(u0);
[numthreads(8,8,1)]
void main(uint3 id:SV_DispatchThreadID){
 uint w,h;src.GetDimensions(w,h);
 uint2 xy=uint2(id.x%12,id.x/12);
 uint2 origin=offset+((2*xy+1)*(extent-uint2(128,96)))/uint2(24,16);
 float sum=0,bright=0,sat=0,tint=0,low=1,high=0,prev=0;
 float balance=0,wide=0;
 int edges=0,thin=0,last=-10,sign=0,weak=0;
 [loop] for(int i=0;i<128;i++){
   uint2 p=origin+uint2(i,id.y);
   if(rotation==2)p=uint2(p.y,h-1-p.x);
   else if(rotation==3)p=uint2(w-1-p.x,h-1-p.y);
   else if(rotation==4)p=uint2(w-1-p.y,p.x);
   float3 rgb=src.Load(int3(p,0)).rgb;
   if(dim)rgb=hdr?rgb*1000/dim:saturate(rgb*1000/dim); // the page as it is, not as we darkened it
   if(hdr)rgb=sqrt(saturate(rgb/(1+max(rgb,0))));
   float v=dot(rgb,float3(.2126,.7152,.0722));
   float peak=max(rgb.r,max(rgb.g,rgb.b));
   sum+=v;bright+=v>=.8?1:0;
   balance+=((i/32)%2==0?v:-v);wide+=i<64?v:-v;
   sat+=(peak-min(rgb.r,min(rgb.g,rgb.b)))/max(.001,peak);
   tint+=rgb.r-rgb.b;
   low=min(low,v);high=max(high,v);
   float diff=v-prev;
   if(i>0 && abs(diff)>.16){
     int dir=diff>0?1:-1;
     if(dir!=sign && i-last<=4)thin++;
     last=i;sign=dir;edges++;
   }else if(i>0 && abs(diff)>.045)weak++;
   prev=v;
 }
 outData[id.xy]=float4(sum,bright,sat,tint)/128;
 outData[id.xy+uint2(96,0)]=float4(edges,thin,high-low,balance/128);
 outData[id.xy+uint2(192,0)]=float4(wide/128,weak,0,0);
})";
        D3D11_BUFFER_DESC bd{sizeof(Region),D3D11_USAGE_DEFAULT,D3D11_BIND_CONSTANT_BUFFER};
        check_hresult(d.dev->CreateBuffer(&bd,nullptr,constants.put()));
        com_ptr<ID3DBlob> blob,err;
        auto hr=D3DCompile(code,strlen(code),nullptr,nullptr,nullptr,"main","cs_5_0",0,0,blob.put(),err.put());
        if(FAILED(hr)&&err)fprintf(stderr,"%s",(char*)err->GetBufferPointer());
        check_hresult(hr);
        check_hresult(d.dev->CreateComputeShader(blob->GetBufferPointer(),blob->GetBufferSize(),nullptr,shader.put()));
        D3D11_TEXTURE2D_DESC td{3*N,rows,1,1,DXGI_FORMAT_R32G32B32A32_FLOAT,{1,0},D3D11_USAGE_DEFAULT,D3D11_BIND_UNORDERED_ACCESS};
        check_hresult(d.dev->CreateTexture2D(&td,nullptr,result.put()));
        check_hresult(d.dev->CreateUnorderedAccessView(result.get(),nullptr,view.put()));
        td.Usage=D3D11_USAGE_STAGING;td.BindFlags=0;td.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
        check_hresult(d.dev->CreateTexture2D(&td,nullptr,stage.put()));
        check_hresult(d.dev->CreateTexture2D(&td,nullptr,around.put()));
    }
    void analyze(ID3D11Texture2D* texture){
        auto start=ms();
        D3D11_TEXTURE2D_DESC td{};texture->GetDesc(&td);
        if(td.Format!=(region.hdr?DXGI_FORMAT_R16G16B16A16_FLOAT:DXGI_FORMAT_B8G8R8A8_UNORM)||td.Width<128||td.Height<128)
            throw runtime_error("invalid_surface");
        auto area=region;
        bool portrait=area.rotation==2||area.rotation==4;
        UINT width=portrait?td.Height:td.Width,screenHeight=portrait?td.Width:td.Height;
        if(!area.w){area.w=width;area.h=screenHeight;}
        if(area.w<128||area.h<96||area.x+area.w>width||area.y+area.h>screenHeight)
            throw runtime_error("display_changed");
        if(!area.same(previous))have=false;
        const bool shaded=area.dim!=previous.dim; // our own doing, so not a change of the page
        previous=area;
        auto buffer=constants.get();
        d.ctx->UpdateSubresource(buffer,0,nullptr,&area,0,0);
        d.ctx->CSSetConstantBuffers(0,1,&buffer);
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
        d.ctx->CopyResource(stage.get(),result.get());
        // How bright the rest of the screen is, for a window that shares it with others. Apps the user excluded are not
        // in it: with one of them anywhere on the screen, nothing is read at all (Guard).
        const double share=double(area.w)*area.h/(double(width)*screenHeight);
        const bool shared=share<.97;
        if(shared){
            auto whole=area;
            whole.x=whole.y=0;whole.w=width;whole.h=screenHeight;
            d.ctx->UpdateSubresource(buffer,0,nullptr,&whole,0,0);
            d.ctx->Dispatch(N/8,rows/8,1);
            d.ctx->CopyResource(around.get(),result.get());
        }
        s=nullptr;u=nullptr;
        d.ctx->CSSetShaderResources(0,1,&s);
        d.ctx->CSSetUnorderedAccessViews(0,1,&u,nullptr);
        D3D11_MAPPED_SUBRESOURCE map{};
        check_hresult(d.ctx->Map(stage.get(),0,D3D11_MAP_READ,0,&map));
        if(td.Width!=lastWidth||td.Height!=lastHeight)have=false;
        lastWidth=td.Width;lastHeight=td.Height;
        array<float,N> means{},balanceX{},balanceY{},wide{},tall{},sats{},spans{},moved{};
        array<unsigned char,N> textual{};
        vector<int> sizes;
        array<int,N> single{},pale{};
        array<int,12> columnHits{};
        uint64_t current=1469598103934665603ULL;
        int patches=0,changed=0,inkRows=0;
        double faint=0;
        double bright=0,sat=0,tint=0,contrast=0;
        for(int x=0;x<N;x++){
            vector<pair<int,int>> bands;
            array<float,rows> edge{};
            int from=-1,last=-1,quiet=0,blank=0,gaps=0,paleRows=0,paleBands=0,inkCount=0;
            float ink=0;
            for(int y=0;y<rows;y++){
                auto p=(float*)((BYTE*)map.pData+y*map.RowPitch)+4*x;
                // Equality of row summaries only. No retained scanlines or identifiers.
                for(int k=0;k<12;k++){
                    uint32_t bits;
                    memcpy(&bits,p+(k/4)*4*N+k%4,sizeof(bits));
                    current=(current^bits)*1099511628211ULL;
                }
                means[x]+=p[0]/rows;bright+=p[1];sat+=p[2];tint+=p[3];sats[x]+=p[2]/rows;
                balanceY[x]+=p[0]*((y/24)%2==0?1.f:-1.f)/rows;
                tall[x]+=p[0]*(y<48?1.f:-1.f)/rows;
                wide[x]+=p[8*N]/rows;
                const float weak=p[8*N+1];
                p+=4*N;contrast+=p[2];spans[x]+=p[2]/rows;edge[y]=p[0];
                // Text too close to its background to count as ordinary lines of glyphs.
                if(p[0]+weak>=9&&p[2]>.055f&&p[2]<=.28f)paleRows++;
                else{if(paleRows>=4&&paleRows<=30)paleBands++;paleRows=0;}
                balanceX[x]+=p[3]/rows;
                if(p[0]<3)quiet++;
                // Separate rows of glyphs with actual flat space. Sparse edges
                // alone also occur within unstructured high-contrast textures.
                blank=p[0]<3 && p[2]<.16f ? blank+1 : 0;
                if(blank==3)gaps++;
                if(p[0]>=7&&p[0]<=85&&p[1]>=3&&p[2]>.28f){
                    if(from<0)from=y;
                    last=y;
                    ink+=p[2];inkCount++;
                }else if(from>=0 && y-last>=3){
                    int height=last-from+1;
                    if(from>0&&height>=5&&height<=42)bands.push_back({from,last});
                    from=-1;
                }
            }
            // Chinese glyphs fill their band. Latin ones only fill the x-height, with sparse
            // rows of ascenders and descenders around it, so the line is measured with those.
            auto sorted=edge;sort(sorted.begin(),sorted.end());
            const float base=sorted[rows/5]+.5f;
            auto line=[&](pair<int,int> band){
                int top=band.first,bottom=band.second,reach=(bottom-top+1)*7/10;
                while(top>0&&band.first-top<reach&&edge[top-1]>base)top--;
                while(bottom<rows-1&&bottom-band.second<reach&&edge[bottom+1]>base)bottom++;
                return min(42,bottom-top+1);
            };
            if(quiet>=12&&gaps>=1&&bands.size()>=2){
                patches++;textual[x]=1;
                columnHits[x%12]++;
                for(auto& b:bands){inkRows+=b.second-b.first+1;sizes.push_back(line(b));}
                if(ink<.42f*inkCount)faint+=.5; // grey on white: legible, but tiring
            }else if(quiet>=18&&gaps>=2&&bands.size()==1&&bands.front().second-bands.front().first>=7){
                single[x]=bands.front().second-bands.front().first+1;
                pale[x]=line(bands.front());
                columnHits[x%12]++;
            }else if(bands.empty()&&paleBands>=2)faint++;
            // Translation can conserve average luminance. Two scales of signed contrast
            // per patch capture redistribution without retaining pixel samples.
            float luminance=fabs(means[x]-prior[x]);
            float redistribution=max(fabs(balanceX[x]-priorX[x])+fabs(balanceY[x]-priorY[x]),
                                     fabs(wide[x]-priorWide[x])+fabs(tall[x]-priorTall[x]));
            if(luminance>.055f || redistribution>.045f)changed++;
            moved[x]=have?min(1.f,(luminance+redistribution)*4):0;
            runs[x]=have && (luminance>.02f||redistribution>.02f)
                ? static_cast<unsigned char>(min(3,runs[x]+1)) : 0;
        }
        d.ctx->Unmap(stage.get(),0);
        double rest=-1,all=0; // `all` is the whole screen, the same whichever window on it is in front
        if(!shared)for(float v:means)all+=v/N;
        if(shared){
            check_hresult(d.ctx->Map(around.get(),0,D3D11_MAP_READ,0,&map));
            double sum=0;int count=0;
            for(int x=0;x<N;x++){
                double patch=0;
                for(int y=0;y<rows;y++)patch+=((float*)((BYTE*)map.pData+y*map.RowPitch))[4*x]/rows;
                all+=patch/N;
                const UINT cx=(2*(x%12)+1)*(width-128)/24+64,cy=(2*(x/12)+1)*(screenHeight-96)/16+48;
                if(cx>=area.x&&cx<area.x+area.w&&cy>=area.y&&cy<area.y+area.h)continue;
                sum+=patch;count++;
            }
            d.ctx->Unmap(around.get(),0);
            if(count)rest=sum/count;
        }
        // Widely spaced lines may only fit once in a 96-row patch. Require
        // corroboration vertically, so subtitles and single toolbars don't qualify.
        for(int x=0;x<N;x++)if(single[x]&&columnHits[x%12]>=3){
            patches++;textual[x]=1;inkRows+=single[x];sizes.push_back(pale[x]);
        }
        const int aim=crosshair(texture,td);
        if(copy){
            // No full-frame copy retained between samples.
            copy=nullptr;
            d.ctx->Flush();
        }
        prior=means;priorX=balanceX;priorY=balanceY;priorWide=wide;priorTall=tall;
        const auto unsorted=means;
        sort(means.begin(),means.end());sort(sizes.begin(),sizes.end());
        const double n=N*rows;
        if(means.back()<.001f){have=false;puts("black");}
        else {
            int cluster=0;
            for(int y=0;y<6;y++)for(int x=0;x<10;x++){
                int count=0;
                for(int j=0;j<3;j++)for(int i=0;i<3;i++)
                    count+=runs[(y+j)*12+x+i]>=3;
                cluster=max(cluster,count);
            }
            // How fast the middle of the picture moves compared with its edges.
            double mid=0,rim=0;
            for(int x=0;x<N;x++){
                bool inside=x%12>=4&&x%12<8&&x/12>=2&&x/12<6;
                (inside?mid:rim)+=moved[x]/(inside?16.:80.);
            }
            printf("%.4f %.4f %.4f %.4f %.4f %.4f %.4f %.4f %d %.4f %.4f %.3f",
                means[9],means[48],means[86],bright/n,sat/n,tint/n,contrast/n,
                double(patches)/N,sizes.size()>=6?sizes[sizes.size()/2]:-1,
                have?double(changed)/N:-1.,inkRows/n,ms()-start);
            printf(" %d %d %.4f %d %.4f %.4f",cluster,int(have && (current==signature || (shaded && !changed))),faint/N,aim,mid,rim);
            // Page layout: averages over four columns and four rows of the window, then the spread.
            auto shares=[&](auto& v,bool column){
                array<double,4> part{};
                for(int x=0;x<N;x++)part[column?x%12/3:x/24]+=v[x]/24.;
                for(double share:part)printf(" %.3f",share);
            };
            shares(textual,true);shares(textual,false);shares(unsorted,true);
            shares(sats,true);shares(sats,false);shares(spans,true);
            auto spread=[&](auto& v){
                double sum=0,sq=0;
                for(auto a:v){sum+=a;sq+=double(a)*a;}
                printf(" %.3f",sqrt(max(0.,sq/N-sum*sum/N/N)));
            };
            spread(textual);spread(unsorted);spread(sats);spread(spans);
            printf(" %.4f %.4f %.4f",rest,share,all);
            signature=current;
            putchar('\n');
            have=true;
        }
        fflush(stdout);
    }
    // A crosshair is a small symmetrical mark in the exact middle that stays put while the
    // scene behind it moves. Returns its size in pixels, 0 for none, -1 when it cannot be read.
    int crosshair(ID3D11Texture2D* texture,D3D11_TEXTURE2D_DESC td){
        const auto& a=previous;
        if(td.Format!=DXGI_FORMAT_B8G8R8A8_UNORM||a.rotation>1){haveCentre=false;return -1;}
        if(!middle){
            D3D11_TEXTURE2D_DESC m{C,C,1,1,td.Format,{1,0},D3D11_USAGE_STAGING,0,D3D11_CPU_ACCESS_READ};
            check_hresult(d.dev->CreateTexture2D(&m,nullptr,middle.put()));
        }
        const UINT left=a.x+a.w/2-C/2,top=a.y+a.h/2-C/2;
        D3D11_BOX box{left,top,0,left+C,top+C,1};
        d.ctx->CopySubresourceRegion(middle.get(),0,0,0,0,texture,0,&box);
        D3D11_MAPPED_SUBRESOURCE map{};
        check_hresult(d.ctx->Map(middle.get(),0,D3D11_MAP_READ,0,&map));
        const float light=a.light();
        array<float,C*C> now{};
        for(int y=0;y<C;y++)for(int x=0;x<C;x++){
            auto p=(BYTE*)map.pData+y*map.RowPitch+4*x;
            now[y*C+x]=(.0722f*p[0]+.7152f*p[1]+.2126f*p[2])/255/light;
        }
        d.ctx->Unmap(middle.get(),0);
        const bool compare=haveCentre&&have;
        auto before=centre;
        centre=now;haveCentre=true;
        if(!compare){pinned.fill(0);return 0;}
        auto away=[](int x,int y){return hypot(x-C/2+.5,y-C/2+.5);};
        int ring=0,moving=0;
        for(int y=0;y<C;y++)for(int x=0;x<C;x++)if(away(x,y)>22){
            ring++;moving+=fabs(now[y*C+x]-before[y*C+x])>.035f;
        }
        if(moving*100>=ring*45)for(int i=0;i<C*C;i++)
            pinned[i]=fabs(now[i]-before[i])<.03f?static_cast<unsigned char>(min(9,pinned[i]+1)):0;
        int mark=0,mirrored=0,stray=0;
        for(int y=0;y<C;y++)for(int x=0;x<C;x++)if(pinned[y*C+x]>=4){
            if(away(x,y)>18){stray++;continue;}
            mark++;
            bool twin=false;
            for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)
                twin|=pinned[clamp(C-1-y+j,0,C-1)*C+clamp(C-1-x+i,0,C-1)]>=4;
            mirrored+=twin;
        }
        return mark>=4&&mark<=420&&mirrored*10>=mark*7&&stray<=mark/2?mark:0;
    }
};
// Test textures arrive on stdin. No desktop duplication or window access.
void fixtures(){
    _setmode(_fileno(stdin),_O_BINARY);
    auto o=outputs().at(0);Device d(o);Features f(d);
    UINT dim[2];
    com_ptr<ID3D11Texture2D> frame;
    D3D11_TEXTURE2D_DESC prior{};
    vector<UINT> pixels;
    while(fread(dim,sizeof(UINT),2,stdin)==2){
        if(dim[0]>4096||dim[1]>2160||!dim[0]||!dim[1])throw runtime_error("fixture_size");
        if(fread(&f.region,sizeof(f.region),1,stdin)!=1)throw runtime_error("fixture_region");
        UINT stride=f.region.hdr?8:4;
        pixels.resize(dim[0]*dim[1]*(stride/4));
        if(fread(pixels.data(),4,pixels.size(),stdin)!=pixels.size())throw runtime_error("fixture_short");
        D3D11_TEXTURE2D_DESC td{dim[0],dim[1],1,1,f.region.hdr?DXGI_FORMAT_R16G16B16A16_FLOAT:DXGI_FORMAT_B8G8R8A8_UNORM,{1,0},D3D11_USAGE_DEFAULT,D3D11_BIND_SHADER_RESOURCE};
        if(!frame||td.Width!=prior.Width||td.Height!=prior.Height||td.Format!=prior.Format){
            frame=nullptr;
            d.ctx->Flush();
            check_hresult(d.dev->CreateTexture2D(&td,nullptr,frame.put()));
            prior=td;
        }
        d.ctx->UpdateSubresource(frame.get(),0,nullptr,pixels.data(),dim[0]*stride,0);
        f.analyze(frame.get());
    }
}
