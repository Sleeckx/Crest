import {PI,TAU,sin,cos,min,max,ramp,rand,pick,clamp} from './math.js';

import {bathArt} from './bath-art.js';

export const toyData={...__ART__,...bathArt};
export async function loadToys(){
  const graphics={};
  await Promise.all(Object.entries(toyData).map(async([name,src])=>{
    // Menu thumbnails are already decoded on demand by their <img> tags.
    if(name==='crest'||name.startsWith('pose-')||name.startsWith('wear-'))return;
    const i=new Image();i.src=src;await i.decode();
    // Rotating the duck and shower would replay every vector fill in
    // Chrome. Keep the SVGs for the UI, one raster per toy in the scene.
    graphics[name]=bathArt[name]?await createImageBitmap(i):i;
  }));
  return graphics;
}

export function sticker(c,image,x,y,size,rot=0,alpha=1) {
  if(!image||alpha<=.001||size<=.02)return;
  c.save();c.translate(x,y);
  c.rotate(rot);c.globalAlpha*=alpha;
  c.drawImage(image,-size*.5,-size*.5,size,size);
  c.restore();
}
export function sparkle(c,x,y,size,color,alpha=1) {
  if(alpha<.001||size<.1)return;
  c.save();c.translate(x,y);c.scale(size,size*1.24);c.globalAlpha*=alpha;
  c.fillStyle=color;c.beginPath();c.moveTo(0,-1);
  for(let i=0;i<4;i++){c.quadraticCurveTo(0,0,1,0);c.rotate(PI/2)}
  c.fill();c.restore();
}
export function oval(c,x,y,rx,ry,col,angle=0){
  c.fillStyle=col;c.beginPath();c.ellipse(x,y,max(0,rx),max(0,ry),angle,0,TAU);c.fill();
}
// Reuse a tiny penumbra per palette colour. With the simple shadow the
// caller only needs a single translucent oval under the contact point.
const penumbra=new Map();
export function shadow(c,x,y,rx,ry,alpha,shade='#953b64'){
  if(alpha<.001)return;
  let sprite=penumbra.get(shade);
  if(!sprite){
    sprite=document.createElement('canvas');sprite.width=192;sprite.height=64;
    const ctx=sprite.getContext('2d');
    ctx.scale(96,32);
    const g=ctx.createRadialGradient(1,1,0,1,1,1);
    g.addColorStop(0,shade);g.addColorStop(.42,shade+'a6');g.addColorStop(1,shade+'00');
    ctx.fillStyle=g;ctx.fillRect(0,0,2,2);
    penumbra.set(shade,sprite);
  }
  const opacity=c.globalAlpha;
  c.globalAlpha=opacity*clamp(alpha);
  c.drawImage(sprite,x-rx,y-ry,2*rx,2*ry);
  c.globalAlpha=opacity;
}
const colors=['#fff5b4','#fc648b','#ffca51','#95fae1','#d5a0fe','#fffcf6','#8bcaff'];

export class Effects {
  constructor(stage,toys){
    this.list=[];this.stage=stage;this.art=toys;this.calm=false;this.density=1;
  }
  spawn(type,x,y,n=1,force=1){
    const count=this.calm?Math.min(n,3):Math.max(1,Math.round(n*this.density));
    for(let i=0;i<count&&this.list.length<100;i++){
      const dir=i%2===0?-1:1;
      const p={type,x,y,age:0,delay:0,life:rand(.8,1.31),vx:rand(-.77,.77),vy:rand(.974,1.45),g:.131,
        angle:rand(-.447,.53),spin:rand(-1.32,1.32),size:rand(.204,.298),color:pick(colors),drift:rand(-1,1)};
      if(type==='heart'||type==='dance'||type==='star'){
        p.delay=rand(.02,.096)*i;
        p.vx=(dir*rand(.523,1.312))*force;p.vy*=force;
        p.size*=type==='dance'?1.35:1;
        p.y+=rand(-.113,.113);
      }else if(type==='kiss'){
        p.size=.428;p.vx=.26;p.vy=1.55;p.life=1.65;p.g=.26;p.angle=-.11;p.spin=.27;
      }else if(type==='twinkle'||type==='shower'||type==='crumb'){
        const angle=i*TAU/count+rand(-.27,.27);
        p.vx=cos(angle)*force*rand(.49,1.653);p.vy=sin(angle)*force*1.51+.489;p.g=2.79;
        p.life=rand(.442,.786);p.size=rand(.06,.158);
        if(type==='crumb'){p.size*=.478;p.life*=.71;p.g=6.9;p.color=pick(['#ffe57d','#fff3d4','#ff829b'])}
      }else if(type==='paper'){
        p.vx=rand(-1.86,1.86)*force;p.vy=rand(1.34,4.35)*force;p.g=5.28;
        p.spin*=4.74;p.size=rand(.048,.108);p.life=rand(1.227,1.942);
      }else if(type==='cloud'){
        const a=i*TAU/count;
        p.vx=cos(a)*rand(1.16,2.025);p.vy=sin(a)*.56-.19;p.g=-.11;
        p.life=rand(.337,.587);p.size=rand(.143,.352);
      }else if(type==='z'){
        p.life=2.173;p.size=rand(.18,.249);p.g=0;p.vx=x<0?-.32:.32;p.vy=.563;p.spin=-.07;
      }else if(type==='film'){
        p.life=.242;p.size=force;p.vx=p.vy=p.g=p.drift=0;
      }else if(type==='ring'){
        p.life=.53;p.size=.558*force;p.vx=0;p.vy=0;p.g=0;
      }
      if(this.calm){p.vx*=.38;p.vy*=.48;p.g*=.46}
      this.list.push(p);
    }
  }
  step(dt) {
    for(let i=this.list.length-1;i>=0;i--){
      const p=this.list[i];p.age+=dt;
      if(p.age-p.delay>=p.life){this.list.splice(i,1);continue}
      if(p.age<p.delay)continue;
      p.x+=dt*p.vx;p.y+=dt*p.vy-dt*dt*p.g*.5;p.vy-=p.g*dt;p.angle+=p.spin*dt;
    }
  }
  paint(c,layer='all') {
    const {u}=this.stage;
    for(const p of this.list){
      if(layer!=='all'&&(p.type==='dance'||p.type==='paper')!==(layer==='behind'))continue;
      const t=(p.age-p.delay)/p.life;
      if(t<0)continue;
      const x=this.stage.px(p.x+.106*sin(t*4.283)*p.drift),y=this.stage.py(p.y);
      let sz=u*p.size*(ramp(0,.176,t)+sin(PI*t)*.246);
      const alpha=1-ramp(.515,1,t);
      c.save();c.globalAlpha=alpha;
      switch(p.type) {
        case 'kiss':
          sticker(c,this.art.heart,x+u*.125*sin(8*t),y,sz,p.angle);
          sparkle(c,x+.33*sz,y-.31*sz,.137*sz,'#fffada');
          break;
        case 'z': {
          c.translate(x,y);c.rotate(p.angle);c.textAlign='center';c.fillStyle='#fffbec';
          c.font='600 '+sz+'px Fredoka,sans-serif';c.fillText('Z',0,0);
          break;
        }
        case 'crumb':oval(c,x,y,sz*.54,sz*.42,p.color,p.angle);break;
        case 'film':
          c.strokeStyle='#fffcff';c.lineWidth=(1-t)*.039*u;c.globalAlpha=(1-t)*.874;
          c.beginPath();c.arc(x,y,p.size*u*(1+.264*(1-(1-t)**3)),0,TAU);c.stroke();break;
        case 'ring':
          c.strokeStyle='#ffffff';c.lineWidth=(1-t)*.031*u;c.globalAlpha=(1-t)*.81;
          c.beginPath();c.arc(x,y,p.size*u*(1-(1-t)**3),0,TAU);c.stroke();break;
        case 'twinkle':case 'shower':
          sparkle(c,x,y,sz*.78,p.type==='twinkle'?'#fffae2':p.color);break;
        case 'paper':{
          c.translate(x,y);c.rotate(p.angle);c.scale(cos(11*t+p.angle),1);
          c.fillStyle=p.color;c.fillRect(-sz*.46,-sz*.32,sz*.92,sz*.64);break;
        }
        case 'cloud':
          c.globalAlpha=.78*(1-t);oval(c,x,y,sz*.82,sz*.64,'#fffaf5');break;
        default:sticker(c,this.art[p.type],x,y,sz,p.angle);
      }
      c.restore();
    }
  }
}
