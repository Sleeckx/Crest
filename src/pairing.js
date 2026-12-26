import {joinBase,readCode} from './link.js';

export async function showQR(canvas,code){
  const {default:qrcode}=await import('qrcode-generator');
  const qr=qrcode(0,'M');
  qr.addData(joinBase+code);qr.make();
  const n=qr.getModuleCount(),side=12;
  canvas.width=canvas.height=(n+8)*side;
  const c=canvas.getContext('2d',{alpha:false});
  c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);
  c.fillStyle='#15364a';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    if(qr.isDark(y,x))c.fillRect((x+4)*side,(y+4)*side,side,side);
  }
}

export class CodeScanner{
  async start(video,finish){
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
      this.stream=stream;
      if(this.closed){this.close();return}
      this.video=video;video.srcObject=stream;
      await video.play();
      const {default:decode}=await import('jsqr');
      const canvas=document.createElement('canvas');
      const c=canvas.getContext('2d',{willReadFrequently:true});
      const scan=()=>{
        if(this.closed)return;
        if(!stream.active){finish('');return}
        if(video.readyState>=2&&video.videoWidth>0){
          const size=Math.min(video.videoWidth,video.videoHeight),dim=Math.min(540,size);
          if(canvas.width!==dim)canvas.width=canvas.height=dim;
          c.drawImage(video,(video.videoWidth-size)/2,(video.videoHeight-size)/2,size,size,0,0,dim,dim);
          const pixels=c.getImageData(0,0,dim,dim);
          const qr=decode(pixels.data,dim,dim,{inversionAttempts:'dontInvert'});
          const code=readCode(qr?.data);
          if(code){finish(code);return}
        }
        this.timer=setTimeout(scan,175);
      };
      scan();
    }catch{if(!this.closed)finish('')}
  }
  close(){
    this.closed=true;
    clearTimeout(this.timer);
    for(const track of this.stream?.getTracks()||[])track.stop();
    if(this.video)this.video.srcObject=null;
  }
}
