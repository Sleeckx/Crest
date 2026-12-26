// Run just one inference at a time. A slow phone skips preview samples
// instead of building up old frames. The shutter gets a separate sample.
export class FaceCamera{
  constructor(){
    const script=URL.createObjectURL(new Blob([__FACE_WORKER__],{type:'text/javascript'}));
    try{
      this.worker=new Worker(script,{name:'Crest selfie framing'});
    }finally{URL.revokeObjectURL(script)}
    const canvas=document.createElement('canvas');
    this.ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    this.pending=new Map();this.seq=0;
    this.worker.onmessage=({data:{id,boxes}})=>this.finish(id,boxes);
    this.worker.onerror=()=>this.close();
  }
  finish(id,boxes){
    const job=this.pending.get(id);
    if(!job)return;
    clearTimeout(job.timeout);
    this.pending.delete(id);
    job.resolve(boxes);
  }
  scan(source,mirror,still=false){
    if(!this.worker)return Promise.resolve();
    const w=source.videoWidth||source.width,h=source.videoHeight||source.height;
    const scale=(still?320:224)/Math.max(w,h);
    const usedW=Math.round(w*scale),usedH=Math.round(h*scale);
    const width=Math.ceil(usedW/32)*32,height=Math.ceil(usedH/32)*32;
    const c=this.ctx,canvas=c.canvas;
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height;
      c.imageSmoothingQuality='medium';
    }
    c.setTransform(mirror?-1:1,0,0,1,mirror?usedW:0,0);
    c.drawImage(source,0,0,usedW,usedH);
    c.resetTransform();
    const {data:rgba}=c.getImageData(0,0,width,height);
    c.clearRect(0,0,width,height);
    const id=++this.seq;
    return new Promise(resolve=>{
      const timeout=setTimeout(()=>this.finish(id),still?1450:2200);
      this.pending.set(id,{resolve,timeout});
      this.worker.postMessage({id,rgba,width,height,usedW,usedH},[rgba.buffer]);
    });
  }
  close(){
    this.worker?.terminate();this.worker=null;
    this.ctx.canvas.width=0;
    for(const id of this.pending.keys())this.finish(id);
  }
}
