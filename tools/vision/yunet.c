// YuNet 2023mar, specialized for a small phone camera preview. See LICENSE.
// HWC layout with four adjacent channels in each WebAssembly SIMD lane group.
// All workspace is reused. No allocator, imports, file access or networking.
#include <wasm_simd128.h>
typedef v128_t V;
typedef unsigned char byte;
#define EXPORT(name) __attribute__((export_name(#name)))
#define N (320*320)
static const float weights[] __attribute__((aligned(16))) = {
#include "weights.h"
};
static byte pixels[4*N];
static V a[N], b[N], mid[N/4], deep[N/16], last[N/64];
static V result[2*(N/64 + N/256 + N/1024)];
static const V *params;
static const V *take(int n) { const V *base=params; params+=n; return base; }
static inline V mul(V a,V b){ return wasm_f32x4_mul(a,b); }
static inline V add(V a,V b){ return wasm_f32x4_add(a,b); }
static inline V pos(V a){return wasm_f32x4_pmax(a,wasm_f32x4_splat(0));}

// Strided 3x3 with zero padding. Model input is raw B,G,R in [0,255].
static void first(int w,int h){
    const V *bias=take(4),*filter=take(9*3*4);
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){
        V q[4]={bias[0],bias[1],bias[2],bias[3]};
        for(int j=0;j<3;j++)for(int i=0;i<3;i++){
            int u=2*x+i-1,v=2*y+j-1;
            if(u<0||v<0)continue;
            const byte *rgb=pixels+4*(v*2*w+u);
            const V *p=filter+(3*j+i)*12;
            for(int k=0;k<3;k++){
                V s=wasm_f32x4_splat(rgb[2-k]);
                for(int l=0;l<4;l++)q[l]=add(q[l],mul(s,*p++));
            }
        }
        for(int l=0;l<4;l++)a[(y*w+x)*4+l]=pos(q[l]);
    }
}

// Read the input pixel once per group of 8 output channels. The input
// and output tensors are separate so a layer can change channel count.
static void point(const V *input,int count,int channels,int n){
    const V *bias=take(n),*w=take(channels*n);
    const float *data=(const float *)input;
    for(int j=0;j<count;j++,data+=channels){
        for(int k=0;k<n;k+=2){
            V x=bias[k],y=bias[k+1];
            for(int i=0;i<channels;i++){
                V s=wasm_f32x4_splat(data[i]);
                x=add(x,mul(s,w[i*n+k]));
                y=add(y,mul(s,w[i*n+k+1]));
            }
            b[j*n+k]=x;b[j*n+k+1]=y;
        }
    }
}

static void depth(V *output,int w,int h,int n,int relu){
    const V *bias=take(n),*filter=take(9*n);
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){
        int id=(y*w+x)*n;
        for(int k=0;k<n;k++){
            V s=bias[k];
            for(int j=0;j<3;j++){
                if(y+j==0||y+j>h)continue;
                int off=id+(j-1)*w*n+k;
                const V *f=filter+3*n*j+k;
                if(x>0)s=add(s,mul(b[off-n],f[0]));
                s=add(s,mul(b[off],f[n]));
                if(x+1<w)s=add(s,mul(b[off+n],f[2*n]));
            }
            output[id+k]=relu?pos(s):s;
        }
    }
}

static void block(V *input,V *output,int w,int h,int channels,int n){
    point(input,w*h,channels,n);
    depth(output,w,h,n,1);
}

static void pool(const V *input,int w,int h,int n){
    for(int y=0;y<h;y++)for(int x=0;x<w;x++)for(int k=0;k<n;k++){
        const V *p=input+(y*4*w+2*x)*n+k;
        V row=wasm_f32x4_pmax(p[0],p[n]);
        p+=2*w*n;
        a[(y*w+x)*n+k]=wasm_f32x4_pmax(row,wasm_f32x4_pmax(p[0],p[n]));
    }
}
static void merge(V *fine,const V *coarse,int w,int h){
    for(int y=0;y<h;y++)for(int x=0;x<w;x++)for(int i=0;i<16;i++){
        int k=(y*w+x)*16+i;
        fine[k]=add(fine[k],coarse[((y/2)*(w/2)+x/2)*16+i]);
    }
    block(fine,fine,w,h,64,16);
}
EXPORT(input) byte *input(void){return pixels;}
EXPORT(run) V *run(int w,int h){
    if(w<32||h<32||w>320||h>320||(w%32)||(h%32))return 0;
    params=(const V *)weights;
    w/=2;h/=2;
    first(w,h);
    block(a,a,w,h,16,4);
    w/=2;h/=2;
    pool(a,w,h,4);
    block(a,a,w,h,16,4);block(a,a,w,h,16,8);
    block(a,a,w,h,32,8);block(a,a,w,h,32,16);
    w/=2;h/=2;
    pool(a,w,h,16);
    block(a,a,w,h,64,16);block(a,mid,w,h,64,16);
    pool(mid,w/2,h/2,16);
    block(a,a,w/2,h/2,64,16);block(a,deep,w/2,h/2,64,16);
    pool(deep,w/4,h/4,16);
    block(a,a,w/4,h/4,64,16);block(a,a,w/4,h/4,64,16);
    block(a,last,w/4,h/4,64,16);
    merge(deep,last,w/2,h/2);
    merge(mid,deep,w,h);
    V *out=result;
    for(int i=0;i<3;i++){
        point(i==0?mid:i==1?deep:last,w*h,64,2);
        depth(out,w,h,2,0);
        out+=w*h*2;w/=2;h/=2;
    }
    return result;
}
