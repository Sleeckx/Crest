// Outbound media is always made here, entirely from the game. The camera
// scanner is a separate, local-only pipeline and never supplies a track.
export class GardenMedia{
  constructor(scene,audio,video){
    this.scene=scene;this.audio=audio;this.video=video;
    this.canvas=document.createElement('canvas');
    this.ctx=this.canvas.getContext('2d',{alpha:false});
    this.next=0;
  }
  outgoing(){
    const a=this.audio;
    if(!a.ctx)throw new Error('Audio unavailable');
    this.sound=a.ctx.createMediaStreamDestination();
    a.master.connect(this.sound);
    this.resize();
    this.track=this.canvas.captureStream(0).getVideoTracks()[0];
    this.track.contentHint='motion';
    return new MediaStream([this.track,...this.sound.stream.getAudioTracks()]);
  }
  connect(stream){
    this.listener?.disconnect();
    this.volume?.disconnect();
    for(const track of this.video.srcObject?.getTracks()||[])track.stop();
    this.video.muted=true;
    this.video.srcObject=stream;
    this.video.play().catch(()=>{});
    const c=this.audio.ctx;
    this.listener=c.createMediaStreamSource(stream);
    this.volume=c.createGain();this.volume.gain.value=.78;
    this.listener.connect(this.volume);
    // Never route incoming sound back to the sender.
    this.volume.connect(c.destination);
  }
  resize(){
    const {w,h}=this.scene.stage;
    const reduced=this.scene.quality.level>=3;
    const scale=Math.min(1.5,(reduced?460:800)/Math.max(w,h));
    const width=2*Math.ceil(w*scale/2),height=2*Math.ceil(h*scale/2);
    if(this.canvas.width!==width||this.canvas.height!==height){
      this.canvas.width=width;this.canvas.height=height;
      this.ctx.setTransform(width/w,0,0,height/h,0,0);
    }
  }
  frame(t){
    if(t<this.next||!this.track)return;
    this.next=t+(this.scene.quality.level>=3?76:38);
    this.resize();
    this.scene.shareFrame(this.ctx);
    this.track.requestFrame();
  }
  close(){
    if(this.sound){
      this.audio.master.disconnect(this.sound);
      for(const track of this.sound.stream.getTracks())track.stop();
    }
    this.track?.stop();
    this.listener?.disconnect();
    this.volume?.disconnect();
    for(const track of this.video.srcObject?.getTracks()||[])track.stop();
    this.video.srcObject=null;
    this.canvas.width=this.canvas.height=1;
  }
}
