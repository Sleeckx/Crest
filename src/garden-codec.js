// HTTPS carries short groups of encoded frames when Chrome cannot establish a
// direct peer connection. Both sources come from GardenMedia.outgoing().
const copy=chunk=>{
  const data=new Uint8Array(chunk.byteLength);
  chunk.copyTo(data);
  return data;
};
const dimensions=(w,h)=>{
  const k=Math.min(1,480/Math.max(w,h));
  return {width:Math.max(2,Math.round(w*k/2)*2),height:Math.max(2,Math.round(h*k/2)*2)};
};
export class GardenCodec{
  constructor(stream,ctx,failure){
    this.ctx=ctx;
    this.aid=this.vid=this.heard=this.seen=0;
    this.audio=[];this.video=[];this.sources=new Set();
    this.keyNeeded=true;this.askKey=true;
    this.frames=[];this.nextSound=0;
    this.output=ctx.createMediaStreamDestination();
    this.picture=new MediaStreamTrackGenerator({kind:'video'});
    this.writer=this.picture.writable.getWriter();
    this.incoming=new MediaStream([this.picture,...this.output.stream.getAudioTracks()]);
    this.error=()=>{if(!this.closed)failure()};
    const error=this.error;
    const a=stream.getAudioTracks()[0],v=stream.getVideoTracks()[0];
    this.aEnc=new AudioEncoder({output:c=>{
      this.audio.push({id:++this.aid,data:copy(c)});
      if(this.audio.length>35)this.audio.shift();
    },error});
    this.vEnc=new VideoEncoder({output:c=>{
      const key=c.type==='key';
      this.video.push({id:++this.vid,key,time:c.timestamp,data:copy(c)});
      if(this.video.length>12)this.video.shift();
    },error});
    this.aDec=new AudioDecoder({output:f=>this.playSound(f),error});
    this.aDec.configure({codec:'opus',sampleRate:48000,numberOfChannels:2});
    this.vDec=new VideoDecoder({output:f=>this.show(f),error});
    this.vDec.configure({codec:'vp8',optimizeForLatency:true});
    this.audioIn=new MediaStreamTrackProcessor({track:a}).readable.getReader();
    this.videoIn=new MediaStreamTrackProcessor({track:v}).readable.getReader();
    this.capture(this.audioIn,f=>{
      if(!this.sampleRate){
        this.sampleRate=f.sampleRate;
        this.aEnc.configure({codec:'opus',sampleRate:f.sampleRate,numberOfChannels:f.numberOfChannels,
          bitrate:32000,opus:{frameDuration:20000}});
      }
      if(this.aEnc.encodeQueueSize<12)this.aEnc.encode(f);
    });
    this.capture(this.videoIn,f=>{
      if(this.vEnc.encodeQueueSize>2||f.timestamp<this.nextVideo)return;
      const {width,height}=dimensions(f.displayWidth,f.displayHeight);
      if(this.width!==width||this.height!==height){
        this.width=width;this.height=height;
        this.vEnc.configure({codec:'vp8',width,height,bitrate:180000,framerate:12,
          latencyMode:'realtime',bitrateMode:'variable'});
        this.keyNeeded=true;
      }
      const keyFrame=this.keyNeeded||f.timestamp>=this.nextKey;
      this.vEnc.encode(f,{keyFrame});
      if(keyFrame)this.nextKey=f.timestamp+900000;
      this.keyNeeded=false;this.nextVideo=f.timestamp+70000;
    });
  }
  async capture(reader,handle){
    try{
      while(!this.closed){
        const {value,done}=await reader.read();
        if(done){this.error();break}
        try{if(!this.closed)handle(value)}finally{value.close()}
      }
    }catch{this.error()}
  }
  collect(messages){
    Object.assign(messages,{seen:this.seen,heard:this.heard,key:this.askKey});
    // Two batches can cross on the wire. Retain the previous batch until the
    // receiving handset confirms it. Large key frames take priority over deltas.
    let budget=47000;
    const audio=[];
    for(const frame of this.audio){
      if(frame.data.length>1500||frame.data.length>budget)continue;
      audio.push(frame);budget-=frame.data.length;
    }
    let video=this.video;
    const total=()=>video.reduce((sum,c)=>sum+c.data.length,0);
    if(total()>budget){
      video=video.slice(Math.max(0,video.findLastIndex(c=>c.key)));
      if(total()>budget){video=[];this.keyNeeded=true}
    }
    return {messages,audio,video};
  }
  read({messages,audio,video}){
    if(Number.isSafeInteger(messages.seen)&&messages.seen>=0&&messages.seen<=this.vid)
      this.video=this.video.filter(f=>f.id>messages.seen);
    if(Number.isSafeInteger(messages.heard)&&messages.heard>=0&&messages.heard<=this.aid)
      this.audio=this.audio.filter(f=>f.id>messages.heard);
    if(messages.key)this.keyNeeded=true;
    for(const f of audio){
      if(f.id<=this.heard||f.data.length>1500)continue;
      this.aDec.decode(new EncodedAudioChunk({type:'key',timestamp:f.id*20000,data:f.data}));
      this.heard=f.id;
    }
    for(const f of video){
      if(f.id<=this.seen||!Number.isSafeInteger(f.time)||f.time<0)continue;
      if(f.id!==this.seen+1)this.askKey=true;
      if(this.askKey&&!f.key)continue;
      if((f.data[0]&1)===0!==f.key)throw Error('Invalid video frame type');
      if(f.key){
        const d=f.data;
        if(d.length<10||d[3]!==157||d[4]!==1||d[5]!==42||
           ((d[6]|d[7]<<8)&16383)>480||((d[8]|d[9]<<8)&16383)>480)throw Error('Invalid video dimensions');
      }
      this.vDec.decode(new EncodedVideoChunk({type:f.key?'key':'delta',timestamp:f.time,data:f.data}));
      this.seen=f.id;
      this.askKey=false;
    }
  }
  playSound(frame){
    try{
      if(this.closed||frame.numberOfFrames>5760||frame.numberOfChannels>2)return;
      const c=this.ctx,now=c.currentTime;
      const samples=c.createBuffer(frame.numberOfChannels,frame.numberOfFrames,frame.sampleRate);
      for(let i=0;i<frame.numberOfChannels;i++)frame.copyTo(samples.getChannelData(i),{format:'f32-planar',planeIndex:i});
      if(this.nextSound-now>.72)return;
      const sound=c.createBufferSource();
      sound.buffer=samples;sound.connect(this.output);
      this.sources.add(sound);sound.onended=()=>{this.sources.delete(sound);sound.disconnect()};
      if(this.nextSound<now)this.nextSound=now+.088;
      sound.start(this.nextSound);this.nextSound+=samples.duration;
    }finally{frame.close()}
  }
  show(frame){
    if(this.closed){frame.close();return}
    this.frames.push(frame);
    // Keep gestures current after a slow request, without showing a whole
    // batch in a single paint.
    while(this.frames.length>6)this.frames.shift().close();
    if(!this.drawing)this.draw();
  }
  async draw(){
    const frame=this.frames.shift();
    if(!frame||this.closed){frame?.close();this.drawing=false;return}
    this.drawing=true;
    try{await this.writer.write(frame)}catch{this.error()}finally{frame.close()}
    if(!this.closed)this.clock=setTimeout(()=>this.draw(),this.frames.length>=3?53:83);
  }
  close(){
    if(this.closed)return;
    this.closed=true;
    clearTimeout(this.clock);
    for(const r of [this.audioIn,this.videoIn])r?.cancel().catch(()=>{});
    for(const codec of [this.aEnc,this.aDec,this.vEnc,this.vDec])if(codec&&codec.state!=='closed')codec.close();
    for(const source of this.sources)source.stop();
    this.sources.clear();
    for(const f of this.frames)f.close();
    this.frames=this.video=this.audio=[];
    this.writer?.close().catch(()=>{});
    for(const track of this.incoming?.getTracks()||[])track.stop();
  }
}
