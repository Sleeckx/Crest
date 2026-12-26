import {RenderQuality} from './quality.js';
import {clamp,max,min,ramp} from './math.js';
import {blend} from './pose.js';
import {selfiePose,poses} from './selfie-pose.js';

// The pet canvas is transparent. Use the same WebGL context, geometry,
// outfit and feet solver for the viewfinder, pose buttons and finished photo.
function position(c,pet,pixels,spot){
  const u=pixels*spot.size/2.57;
  const x=pixels*spot.x,y=pixels*spot.y+u*1.285;
  const camera=pet.camera;
  const size=(camera.right-camera.left)*u;
  // Soft contact on clothing, then a short soft shadow under the silhouette.
  c.save();
  c.translate(x,y);
  c.save();c.scale(u,u*.157);
  const contact=c.createRadialGradient(0,0,.026,0,0,1.19);
  contact.addColorStop(0,'#2c162948');contact.addColorStop(.71,'#331a2d24');contact.addColorStop(1,'#29162200');
  c.fillStyle=contact;c.fillRect(-1.2,-1.2,2.4,2.4);c.restore();
  c.shadowColor='#220e2636';c.shadowBlur=.105*u;c.shadowOffsetY=.043*u;
  c.drawImage(pet.canvas,camera.left*u,-camera.top*u,size,size);
  c.restore();
}

export class SelfieView {
  constructor(scene,layer){
    this.scene=scene;this.pet=scene.pet;this.layer=layer;
    this.ctx=layer.getContext('2d');this.ctx.imageSmoothingQuality='high';
    this.quality=new RenderQuality(scene.quality.level);
  }
  swatches(items){
    const pet=this.pet;
    pet.resize(40,2.6,2100,1);
    const memory=this.scene.game.memory;
    items.forEach((canvas,i)=>{
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';
      pet.draw(selfiePose(memory,i,1,0,true));
      const size=canvas.width;
      const scale=3.84/3.51;
      ctx.drawImage(pet.canvas,.5*size*(1-scale),-.123*size,size*scale,size*scale);
    });
  }
  // The camera is a native video layer. Only the small, transparent
  // rectangle for Crest needs repainting each frame, never the video.
  draw(size,style,side,time,ready,voice,bounce=0){
    const {layer,ctx,pet}=this;
    if(!size||!poses[style])return;
    const level=this.quality.level;
    const dpr=clamp(max(1.48,devicePixelRatio)*[1,.9,.82,.72,.68,.6,.54][level],.88,2.1);
    // Quantise and retain the texture while dragging or pinch-zooming.
    // Reallocating a framebuffer on each 1 px change stalls mobile GPUs.
    const desired=clamp(size*dpr,96,580);
    if(!layer.width||desired>this.pixels*1.08||desired<this.pixels*.74||level!==this.level){
      this.pixels=Math.ceil(desired/32)*32;
      this.level=level;
      layer.width=layer.height=Math.round(this.pixels*1.53);
      ctx.imageSmoothingQuality='high';
    }else ctx.clearRect(0,0,layer.width,layer.height);
    const pixels=this.pixels;
    pet.resize(pixels/2.57,1,min(12000,this.quality.settings.fibres),level);
    const memory=this.scene.game.memory;
    let p=selfiePose(memory,style,side,time,false,ready,voice);
    // Blend in body space before solving paws and feet. Cross the middle
    // of the photo with a two-paw handoff instead of flipping the model.
    if(this.last&&(this.style!==style||this.side!==side)){
      this.from=this.last;this.changed=time;
    }
    this.style=style;this.side=side;
    if(this.from){
      const k=ramp(0,memory.calm?.175:.34,time-this.changed);
      if(k<1){
        p=blend(this.from,p,k);
        if(p.plush>0)p.collect=1;
      }else this.from=null;
    }
    this.last=p;
    pet.draw(p);
    position(ctx,pet,pixels,{x:.765,y:.765-bounce,size:1});
  }
  // Compose once at the real camera resolution, with the exact mirrored
  // background, position and pose from the review. No UI, metadata or borders.
  export(frame,spot,style,side){
    const out=document.createElement('canvas');
    out.width=frame.width;out.height=frame.height;
    const ctx=out.getContext('2d',{alpha:false});
    ctx.drawImage(frame,0,0);
    ctx.imageSmoothingQuality='high';
    const pixels=min(out.width,out.height);
    this.pet.resize(pixels*spot.size/2.57,1.36);
    this.pet.draw(selfiePose(this.scene.game.memory,style,side,0,true));
    position(ctx,this.pet,pixels,spot);
    return out;
  }
  restore(){
    this.scene.fitPet();
    this.scene.quality.reset();
    if(!document.body.classList.contains('lost'))this.scene.draw();
  }
}

export function previewFrame(video,mirror){
  const c=document.createElement('canvas');
  const w=video.videoWidth,h=video.videoHeight;
  const k=min(1,2560/max(w,h),Math.sqrt(4_000_000/(w*h)));
  c.width=Math.round(w*k);c.height=Math.round(h*k);
  const ctx=c.getContext('2d',{alpha:false});
  if(mirror){ctx.translate(c.width,0);ctx.scale(-1,1)}
  ctx.drawImage(video,0,0,c.width,c.height);
  return c;
}
