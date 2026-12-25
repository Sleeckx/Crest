import {neutral} from './pose.js';
import {palette,emblem,original,hatOf} from './looks.js';

function square(size){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  return canvas.getContext('2d');
}

// Render the actual clothed model into a small viewport on the existing
// context. No second WebGL context, cloned rig or image downloads.
export function portraits(scene,looks,size=126){
  const {pet}=scene,r=pet.renderer,c=pet.camera;
  const before=pet.canvas.width,n=Math.min(before,size);
  const old=[c.left,c.right,c.top,c.bottom];
  const extent=2.84,center=1.255;
  c.top=center+extent*.5;c.bottom=center-extent*.5;c.left=-extent*.5;c.right=extent*.5;
  c.updateProjectionMatrix();
  const p=neutral();
  Object.assign(p,{bodyY:.969,glint:1.188,open:1.094,mouth:.80,wide:1.102,blush:1.06,
    tilt:size>200?-.063:0,pitch:-.027,gazeY:.045,turn:.022,
    hands:[[-.285,-.349,.947],[.266,-.344,.935]],plumes:[.025,-.03,.024]});
  try{
    if(size>before&&size>200)r.setSize(size,size,false);
    const span=size>200?size:n;
    r.setViewport(0,0,span,span);
    r.setScissor(0,0,span,span);r.setScissorTest(true);
    return looks.map(look=>{
      p.look=look;p.hat=hatOf(look);pet.draw(p);
      const ctx=square(size);
      ctx.drawImage(pet.canvas,0,pet.canvas.height-span,span,span,0,0,size,size);
      return ctx.canvas;
    });
  }finally{
    r.setScissorTest(false);
    if(before!==pet.canvas.width)r.setSize(before,before,false);
    r.setViewport(0,0,before,before);
    [c.left,c.right,c.top,c.bottom]=old;c.updateProjectionMatrix();
    pet.draw(scene.game.pose);
  }
}
function shine(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r,1.25*r);
  c.beginPath();c.moveTo(0,-1);
  for(let i=0;i<4;i++){c.quadraticCurveTo(.12,-.12,1,0);c.rotate(Math.PI/2)}
  c.fillStyle='#fff9dc';c.fill();c.restore();
}
export function iconCanvas(photo,size,adaptive=false){
  const c=square(size);
  c.scale(size/512,size/512);
  const back=c.createLinearGradient(81,0,362,512);
  back.addColorStop(0,'#ffb3cf');back.addColorStop(.59,'#ffccd1');back.addColorStop(1,'#fa739d');
  c.fillStyle=back;c.fillRect(0,0,512,512);
  const glow=c.createRadialGradient(246,280,12,255,275,250);
  glow.addColorStop(0,'#fff1c4');glow.addColorStop(.71,'#ffe9d68e');glow.addColorStop(1,'#fff4d400');
  c.fillStyle=glow;c.fillRect(0,0,512,512);
  shine(c,adaptive?121:80,154,17);shine(c,adaptive?383:426,198,13);shine(c,401,106,9);
  const u=adaptive?374:476,x=256-u/2,y=adaptive?63:16;
  c.save();c.translate(256,y+.94*u);c.scale(1,.129);
  const shadow=c.createRadialGradient(0,0,2,0,0,u*.437);
  shadow.addColorStop(0,'#74194688');shadow.addColorStop(1,'#90245300');
  c.fillStyle=shadow;c.fillRect(-256,-256,512,512);c.restore();
  c.imageSmoothingQuality='high';c.drawImage(photo,x,y,u,u);
  return c.canvas;
}

export function padArt(m=original,print=m.print,size=128){
  const c=square(size);
  c.scale(size/128,size/128);
  const puff=(key,x,y,w,h,mark)=>{
    const [low,mid,high,gloss]=palette[key];
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(-.36,-.62,.09,0,0,1.19);
    g.addColorStop(0,gloss);g.addColorStop(.38,high);g.addColorStop(.733,mid);g.addColorStop(1,low);
    c.fillStyle=g;c.beginPath();
    if(mark&&mark!=='beans'){
      for(const [a,b] of emblem(mark))c.lineTo(a,-b);
      c.closePath();
    }else c.arc(0,0,1,0,Math.PI*2);
    c.fill();c.lineWidth=.043;c.strokeStyle=low+'75';c.stroke();c.restore();
  };
  puff(m.coat,64,69,55,49);
  for(let i=-1;i<=1;i++)puff(m.padColor,64+i*24,36+Math.abs(i)*7,8.35,8.96);
  puff(m.padColor,64,77,print==='beans'?28:31,print==='beans'?22:27,print);
  return c.canvas.toDataURL('image/png');
}
