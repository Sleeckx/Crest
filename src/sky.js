import {PI,sin,cos,min,max,clamp,seeded,ramp,mix} from './math.js';
import {sticker,sparkle,shadow,oval} from './effects.js';

function gradient(c,end,stops,start=0){
  const g=c.createLinearGradient(0,start,0,end);
  stops.forEach(([stop,color])=>g.addColorStop(stop,color));return g;
}

function cloud(c,x,y,u,night,alpha=1,flip=false){
  c.save();c.translate(x,y);c.scale(flip?-u:u,u);c.globalAlpha*=alpha;
  const g=gradient(c,.18,night?[[0,'#9998dd'],[.56,'#787dcb'],[1,'#6971bd']]:
    [[0,'#fffef7'],[.67,'#fff5ee'],[1,'#ffe8eb']],-.68);
  c.fillStyle=g;
  c.beginPath();c.moveTo(-1.06,0);
  c.bezierCurveTo(-1.21,-.117,-1.082,-.326,-.802,-.293);
  c.bezierCurveTo(-.71,-.552,-.436,-.581,-.31,-.457);
  c.bezierCurveTo(-.133,-.902,.507,-.682,.534,-.318);
  c.bezierCurveTo(.876,-.401,1.103,.026,.813,.073);
  c.bezierCurveTo(.453,.153,-.877,.155,-1.06,0);c.fill();
  c.restore();
}

function hill(c,x,y,rx,ry,col,other){
  const g=c.createRadialGradient(x-.32*rx,y-.8*ry,.02*ry,x,y,ry);
  g.addColorStop(0,col);g.addColorStop(1,other);
  oval(c,x,y,rx,ry,g);
}

function sprig(c,x,y,u,side,art,night){
  c.save();c.translate(x,y);c.scale(u*side,u);
  shadow(c,-.047,.015,.42,.048,.29);
  for(const [a,sz,one,two] of [[.98,.411,'#8bdaca','#39aaaf'],[.33,.576,'#b3ebd2','#54c3ba'],[-.44,.452,'#96dccb','#48b7b6'],[-.99,.321,'#ffbcca','#f48aaa']]){
    c.save();c.rotate(a);
    const g=gradient(c,.015,night?[[0,'#82b2d8'],[1,'#5458a8']]:[[0,one],[1,two]],-sz);
    oval(c,0,-sz*.46,.113,sz*.515,g);
    c.restore();
  }
  sticker(c,art.daisy,.115,-.34,.426,-.195,night?.85:1);
  sticker(c,art.daisy,-.191,-.157,.291,.223,night?.84:1);
  c.restore();
}

function sugar(c,x,y,u,r,color,rot){
  c.save();c.translate(x,y);c.rotate(rot);
  shadow(c,0,1.82*r,r*3.13,r*.925,.16);
  const g=gradient(c,r,[[0,'#fffcee'],[.37,color],[1,color]],-r);
  oval(c,0,0,r*u,r*.836,g);c.restore();
}

// A static landscape is cached once per size. The near ornaments have their own
// parallax and casting plane so the horizon doesn't move under the pet's feet.
export function landscape(stage,art,dpr,night=false){
  const {w,h,u,floor}=stage,canvas=document.createElement('canvas');
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const c=canvas.getContext('2d',{alpha:false});
  c.scale(dpr,dpr);
  const r=seeded(1212),center=h*.41;
  const span=min(h,w*.94),line=floor-.409*u;
  const sky=gradient(c,line,night?[[0,'#202657'],[.47,'#515da2'],[.82,'#a08acd'],[1,'#d59bc9']]:
      [[0,'#ffb4c9'],[.45,'#ffc4cf'],[.81,'#ffdad2'],[1,'#ffe6d2']]);
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  const glow=c.createRadialGradient(.5*w,center+.01*h,.039*span,.5*w,center+.06*h,.59*span);
  glow.addColorStop(0,night?'#ffd3fb36':'#fff3da89');glow.addColorStop(.68,night?'#ffdeee16':'#fff6df37');glow.addColorStop(1,'#fff3d800');
  c.fillStyle=glow;c.fillRect(0,0,w,h);
  const col=night?'#fffcf1':'#fffdfa';
  for(let i=0;i<Math.floor(37*w/span)+(night?61:0);i++){
    const x=r()*w,y=r()*line,k=1.1+r()**3*span*.0056;
    if(Math.abs(x-w*.5)<u*.94&&y>floor-u*2.311)continue;
    c.globalAlpha=night?.56+r()*.4:.26+r()*.31;
    oval(c,x,y,k,k,col);
  }
  c.globalAlpha=1;
  skyline(c,stage,art,night,r);
  drawGround(c,stage,art,night,r);
  return canvas;
}

// Reuse the exact same silhouettes to hide the sun and moon behind
// the clouds, hills and candy. The cutout needs no confetti or shading.
function skyline(c,stage,art,night,r){
  const {w,h,u,floor}=stage,span=min(h,w*.94),line=floor-.409*u;
  const compact=w<.86*h;
  const cw=compact?min(.211*w,.149*h):.142*span;
  cloud(c,w*(compact?.038:.151),line*.421,cw,night,.66);
  cloud(c,w*(compact?.904:.842),line*.539,cw*.875,night,.69,true);
  cloud(c,w*(compact?.992:.95),line*.547,cw*.635,night,.55,true);
  if(!compact){
    cloud(c,w*.015,line*.692,cw*.928,night,.53,true);
    cloud(c,w*.69,line*.242,cw*.508,night,.51);
    cloud(c,w*.952,line*.188,cw*.439,night,.42,true);
  }
  for(const s of [-1,1]){
    const edge=s<0?0:w,k=s<0?1:.859;
    const base=compact?w*.41:min(.326*w,.483*h);
    hill(c,edge-s*base*.666,line+.122*base,base*.714,base*.324*k,night?'#af93d1':'#ffc6d1',night?'#897ec6':'#ffbccc');
    hill(c,edge-s*base*.31,line+.21*base,base*.778,base*(s<0?.561:.67),night?'#9791d9':'#ffb5c6',night?'#7271b6':'#fca6c2');
    hill(c,edge+s*base*.081,line+.1*base,base*.626,base*.636*k,night?'#9284cf':'#f79dba',night?'#625da7':'#fca4bc');
    if(r)for(let i=0;i<13;i++){
      const x=r()*.54,off=min(.152,.364-x*.48)*r()*k;
      const sz=base*(.003+r()*.009);
      oval(c,edge-s*base*x,line-base*off,sz,sz,night?'#e7c7ff50':'#fff2e478');
    }
    const l=compact?w*.082:min(w*.088,h*.136),scale=compact?w*.275:span*.263;
    const y=line-scale*(s<0?.221:.178);
    c.save();c.globalAlpha=night?.52:.83;
    sticker(c,art.pop,edge-s*l,y,scale*(s<0?1:.819),s*.246);
    sticker(c,art.gum,edge-s*l*1.44,line-scale*.049,scale*.451,-.11*s);
    c.restore();
  }
}

function floorCurve(c,w,h,span,line){
  c.beginPath();c.moveTo(0,line);
  c.quadraticCurveTo(w*.44,line-.071*span,w,line+.008*span);
  c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fill();
}

function drawGround(c,stage,art,night,r){
  const {w,h,u,floor}=stage,span=min(h,w*.94),line=floor-.409*u;
  const compact=w<.86*h;
  const ground=gradient(c,h,night?[[0,'#c894d2'],[.324,'#a987cb'],[1,'#655ba0']]:
    [[0,'#ffbdc8'],[.261,'#ffb4c3'],[1,'#f596b6']],line);
  c.fillStyle=ground;floorCurve(c,w,h,span,line);
  const floorGlow=c.createRadialGradient(w*.5,floor,0,w*.5,floor,span*.58);
  floorGlow.addColorStop(0,night?'#e4b7ed73':'#ffe0ce92');floorGlow.addColorStop(1,'#fff9e400');
  c.fillStyle=floorGlow;c.fillRect(0,line,w,h-line);
  for(let i=0;i<Math.round(34*w/span);i++){
    const x=r()*w,y=line+r()*(h-line);
    if(Math.abs(x-w/2)<min(w*.39,u*1.339))continue;
    const sz=(.0023+r()*.0032)*span;
    sugar(c,x,y,1+r()*1.39,sz,night?'#dabfe6':['#fff6c3','#fff8ee','#ffa3b2','#eb849f','#c6eee1'][i%5],r()*.94-.46);
  }
  // Near foliage and confections frame the stage without covering the controls.
  const fx=min(.176*w,.17*h);
  sprig(c,fx*.278,line+.357*fx,fx*1.022,1,art,night);
  sprig(c,w-fx*.166,line+.431*fx,fx*.786,-1,art,night);
  if(!compact){
    let edge=.134*w;
    shadow(c,edge,floor+.37*u,u*.286,u*.064,.182);
    sticker(c,art.sweet,edge,floor+.279*u,u*.431,.28,night?.72:.873);
    shadow(c,w-edge*.79,floor+.24*u,u*.236,u*.061,.179);
    sticker(c,art.star,w-edge*.79,floor+.169*u,u*.245,-.253,night?.81:.901);
  }
}

// The big half-circle behind Crest is the sun. Keep its original position
// and size at noon and slide the last sliver out from behind Crest at dusk.
function sunset(c,stage,night,calm){
  const {w,h,u,floor,cx}=stage,span=min(h,w*.94),playing=stage.mode!=='home';
  const radius=playing?min(span*.469,u*2.35):min(span*.431,u*1.67);
  const line=floor-.409*u,noon=floor-u*(playing?1.32:.83);
  const travel=calm?0:ramp(.015,.72,night);
  const sy=mix(noon,line+radius,travel);
  const sx=cx-.58*radius*sin(travel*PI*.5);
  if(sy-radius>=line)return;
  const warmth=ramp(0,.39,night);
  const fill=gradient(c,line,[[0,'#fffce46f'],[1,'#fffbe642']],sy-radius);
  c.save();
  c.globalAlpha=calm?1-ramp(.02,.65,night):1;
  oval(c,sx,sy,radius,radius,fill);
  if(warmth>0){
    c.globalAlpha*=warmth;
    const edge=c.createRadialGradient(sx,sy,.55*radius,sx,sy,1.17*radius);
    edge.addColorStop(0,'#ffb16000');edge.addColorStop(.64,'#ffd56f77');edge.addColorStop(1,'#ffce6800');
    oval(c,sx,sy,radius*1.17,radius*1.17,edge);
    const gold=gradient(c,sy,[[0,'#fffee6ee'],[.32,'#fff198e0'],[1,'#ff9766cb']],sy-radius);
    oval(c,sx,sy,radius,radius,gold);
  }
  c.restore();
}

function moonrise(c,stage,art,night,calm){
  const {w,h,u,floor,top}=stage,span=min(h,w*.94);
  const size=min(span*.174,.69*u),line=floor-.409*u;
  const high=min(line*.47,max(.188*h,top+.59*size+4));
  // Rise through the cloud layer early enough to clear it when a dim
  // room holds the garden at dusk. Ease the final climb into moonlight.
  const below=calm?0:(1-ramp(.24,1,night))**2;
  const opacity=calm?ramp(.28,.92,night):1-ramp(.84,1,below);
  if(!opacity)return;
  const x=.5*w+min(.367*w,.406*span)*(.604+.396*sin(below*PI*.5));
  const y=mix(high,line,below);
  c.save();c.globalAlpha=opacity;
  c.translate(x,y);c.rotate(-.11+.45*below);
  const light=c.createRadialGradient(0,0,.17*size,0,0,1.73*size);
  light.addColorStop(0,'#fff5b485');light.addColorStop(.33,'#ffcd8745');light.addColorStop(1,'#ffdea000');
  oval(c,0,0,1.73*size,1.73*size,light);
  sticker(c,art.nap,0,0,size);
  sparkle(c,.37*size,.22*size,.053*size,'#fffeee',.95);
  sparkle(c,-.44*size,-.375*size,.036*size,'#fff5ed',.94);
  c.restore();
}

// Keep the sky painting separate from the pet's per-frame effects. The
// overlay only changes during a fade and is reused for photos and music.
export function daylight(stage,art,dpr){
  const {w,u,floor}=stage,line=floor-.409*u,scale=min(dpr,1.5);
  const canvas=document.createElement('canvas'),mask=document.createElement('canvas');
  canvas.width=mask.width=Math.ceil(w*scale);
  canvas.height=mask.height=Math.ceil(line*scale);
  canvas.style.height=line+'px';
  const c=canvas.getContext('2d'),m=mask.getContext('2d');
  for(const ctx of [c,m])ctx.scale(canvas.width/w,canvas.height/line);
  skyline(m,stage,art,false);
  m.fillStyle='#000';floorCurve(m,w,stage.h,min(stage.h,w*.94),line);
  const dusk=gradient(c,line,[[0,'#8047ae24'],[.36,'#ff85ae55'],[.69,'#ffb587a0'],[.88,'#ffe6929e'],[1,'#fff4cd80']]);
  let lastNight,lastCalm;
  function paint(night,calm){
    if(night===lastNight&&calm===lastCalm)return;
    lastNight=night;lastCalm=calm;
    c.clearRect(0,0,w,line);
    const twilight=ramp(0,.43,night)*(1-ramp(.43,.88,night));
    if(twilight){
      c.globalAlpha=twilight;c.fillStyle=dusk;
      c.fillRect(0,0,w,line);
      c.globalAlpha=1;
    }
    sunset(c,stage,night,calm);
    moonrise(c,stage,art,night,calm);
    c.globalCompositeOperation='destination-out';
    c.drawImage(mask,0,0,w,line);
    c.globalCompositeOperation='source-over';
  }
  return {canvas,paint,draw:c=>c.drawImage(canvas,0,0,w,line)};
}

export function ornaments(c,stage,art,game){
  const {w,h,u,floor,cx}=stage;
  const t=game.calm?0:game.clock,tilt=game.tiltX;
  for(let i=0;i<10;i++){
    const s=i%2?1:-1;
    const shift=[1.47,1.18,1.72,1.71,1.02,1.95,2.38,2.84,2.92,1.25][i];
    const x=cx+s*min((.407+.053*cos(i*2.05))*w,shift*u)+u*(.079*tilt+.026*sin(t*1.11+i));
    const y=floor-u*(1.384+cos(i*4.11)*1.13+.042*sin(t*1.28+i));
    if(y<stage.top*.718||y>floor-.439*u||x<9||x>w-9)continue;
    const sz=u*(.048+.025*cos(t*2.4+i))*clamp(1.3-Math.abs(stage.px(game.x)-x)/w,.48,1);
    sparkle(c,x,y,sz,game.night>.7?'#fffbd9':'#fffcf1',.88);
  }
  if(game.performing||game.gameActive||game.night>=.51)return;
  const ax=min(.349*w,1.322*u);
  // Give the little star that arcs into a paw clear sky on either side.
  const sneeze=game.name==='sneeze'||game.name==='sniffle';
  const time=game.action.time-(game.name==='sneeze'?1.404:.968);
  const bubble=game.name==='solo'&&game.action.prop==='bubbles';
  const fade=sneeze?ramp(-.44,0,time)*(1-ramp(.94,1.42,time)):
    bubble?ramp(0,.56,game.action.time)*(1-ramp(4.73,5.47,game.action.time)):0;
  const alpha=.89*(1-ramp(.18,.51,game.night))*(1-fade);
  const x=cx-ax+(.124*tilt+.041*cos(t*1.275))*u;
  const y=floor-u*(1.883+.067*sin(1.68*t));
  sticker(c,art.star,x,y,.323*u,-.194+sin(1.626*t)*.188,alpha);
  sticker(c,art.heart,cx+ax*.901+(.109*tilt+.052*sin(t*1.28))*u,floor-u*(2.219+.061*cos(1.841*t)),.337*u,.269+.189*sin(t*1.41),alpha);
}
