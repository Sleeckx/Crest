import {PI,TAU,sin,cos,min,max,ramp,mix,clamp,abs} from './math.js';
import {sticker,sparkle,shadow,oval} from './effects.js';
import {drumArt} from './play.js';
import {bathView} from './bath-view.js';

function halo(c,x,y,size,core,edge){
  const light=c.createRadialGradient(x,y,0,x,y,size);
  light.addColorStop(0,core);light.addColorStop(1,edge);oval(c,x,y,size,size,light);
}
function fireflies(c,g,s,art){
  const u=s.u,p=g.play;
  const light=p.halo;
  if(light&&p.time-light.time<1.53){
    const x=s.px(light.x),y=s.py(light.y);
    const alpha=clamp(1.47-(p.time-light.time));
    c.save();c.globalAlpha=alpha*.761;
    c.lineWidth=.039*u;c.strokeStyle='#ffed9f';
    c.setLineDash([u*.014,u*.196]);c.lineCap='round';c.lineDashOffset=-p.time*u*.714;
    c.beginPath();c.moveTo(s.px(g.x),s.py(g.air+1.182));
    c.quadraticCurveTo(s.px(g.x+.296),y,x,y);c.stroke();
    c.setLineDash([]);c.lineWidth=.021*u;
    c.beginPath();c.arc(x,y,u*(.48+.034*cos(p.time*7.22)),0,TAU);c.stroke();c.restore();
  }
  for(const b of p.bugs){
    const x=s.px(b.x),y=s.py(b.y),t=p.time+b.phase;
    const k=sin(5.41*t),z=.787*u*ramp(0,.334,b.age);
    if(z<.1)continue;
    halo(c,x,y+z*.149,z*(1+.139*k),'#ffed80c1','#ffdc7800');
    c.save();c.translate(x,y);c.rotate(.115*sin(t*4.82));
    for(let i=0;i<5;i++){
      const a=i*TAU/5+t*.623,dist=z*(.48+.196*sin(i+6.721*t));
      sparkle(c,dist*cos(a),dist*sin(a),.059*z,'#fffedc',.721+.219*sin(t*5+i));
    }
    for(const d of [-1,1]){
      const flap=g.calm?.6:.5+.5*sin(t*28);
      oval(c,d*z*(.217+.074*flap),-.031*z,z*(.094+.061*flap),.216*z,'#bbf5ffeb',d*(.603+.393*flap));
      oval(c,d*.27*z,.092*z,z*.105,.081*z,'#ffecffee',d*.287);
    }
    sticker(c,art.glowbug,0,0,z);
    halo(c,0,.24*z,z*.257,'#fffbaebd','#ffec6700');
    c.restore();
  }
}

function drums(c,g,s,art){
  const {u,spread}=s,p=g.play;
  const size=min(1.209,spread*.874)*u;
  const py=s.py(s.tableY);
  for(let i=0;i<3;i++){
    const x=s.px((i-1)*spread),flash=p.flash[i];
    const y=py+.085*size*sin(flash*PI);
    shadow(c,x,py+.401*size,.686*size,.147*size,.36);
    if(flash>0){
      halo(c,x,y,size*.93,'#fffbb8f9','#fff6c000');
      c.save();c.strokeStyle='#fffced';c.globalAlpha=flash;
      c.lineWidth=.042*size;c.beginPath();c.arc(x,y,size*(.509+.268*(1-flash)),0,TAU);c.stroke();c.restore();
    }
    c.save();c.translate(x,y);c.scale(1+flash*.166,1-.121*flash);
    sticker(c,art[drumArt(i)],0,0,size,0);
    if(flash>0){sparkle(c,0,-.196*size,.165*size,'#ffffff',flash)}
    c.restore();
  }
  const dot=min(8,u*.075),n=p.pattern.length;
  for(let i=0;i<n;i++){
    const x=s.cx+(i-.5*(n-1))*dot*3.176;
    const y=py+.653*size;
    const hit=p.phase==='cheer'||i<p.index&&p.phase!=='retry';
    oval(c,x,y,dot,dot,hit?'#026974':'#fff7dd');
  }
}
function cups(c,g,s,art){
  const p=g.play,u=s.u;
  const list=p.cups().sort((a,b)=>a.front-b.front);
  for(const cup of list) {
    const x=s.px(cup.x),size=cup.size*u,y=s.py(cup.baseY);
    shadow(c,x,y+.409*size,.641*size,.103*size,.354-.18*cup.lift);
    if(cup.id===p.star&&cup.lift>.03){
      const blink=.514+.1*sin(p.time*7.35);
      halo(c,x,y+.14*size,size*blink,'#fff7acdf','#ffe48000');
      sticker(c,art.star,x,y+.096*size,size*.781,.175*sin(p.time*5.31));
      sparkle(c,x+.274*size,y-.103*size,size*.102,'#fffce6');
    }
    if(p.phase==='guess') {
      c.save();c.strokeStyle='#fff7d3';c.globalAlpha=.6+.2*sin(p.time*6.05+cup.i);
      c.lineWidth=.032*size;c.beginPath();c.ellipse(x,y+.307*size,.492*size,.145*size,0,0,TAU);c.stroke();c.restore();
    }
    sticker(c,art.cup,x,s.py(cup.y),size,cup.angle);
  }
}
export function playView(c,g,s,art,photo=false){
  const p=g.play;if(!p)return;
  if(p.mode==='bath')bathView(c,g,s,art,photo);
  if(p.mode==='flies')fireflies(c,g,s,art);
  if(p.mode==='cups')cups(c,g,s,art);
  if(p.mode==='echo')drums(c,g,s,art);
  if(p.mode==='bounce')bounce(c,g,s,art);
  if(p.mode==='pairs')pairs(c,g,s,art);
  if(p.mode==='snacks')cravings(c,g,s,art);
}

// Activity art is drawn in world coordinates, so the view, hit tests and photo
// capture all use the same positions even if the phone's browser bar resizes.
function panel(c,x,y,w,h,r,col){
  c.fillStyle=col;c.beginPath();c.roundRect(x-w*.5,y-h*.5,w,h,r);c.fill();
}
function gradient(c,y,sz,a,b){
  const g=c.createLinearGradient(0,y-sz*.5,0,y+sz*.5);
  g.addColorStop(0,a);g.addColorStop(1,b);return g;
}
export function trampoline(c,g,s) {
  const b=g.play.extra,u=s.u,x=s.px(b.pad),y=s.floor;
  shadow(c,x,y+.31*u,1.336*u,.201*u,.46);
  const squish=sin(PI*b.press);
  c.save();c.translate(x,y+u*.145*squish);c.scale(u*(1+squish*.055),u*(1-squish*.434));
  for(const d of [-1,1]){
    for(const z of [-1,1]){
      const x=d*(z<0?.793:.694),y=.158+.129*z;
      panel(c,x,y-.078,.113,.342,.055,'#7260cc');
      oval(c,x,y+.076,.122,.089,gradient(c,y+.076,.178,'#ddb4ff','#9254c4'));
    }
  }
  oval(c,0,.098,1.032,.239,'#257d9f');
  oval(c,0,.052,1.047,.25,gradient(c,.052,.5,'#88f4eb','#13acb2'));
  oval(c,0,-.041,1.005,.229,'#acf9ef');
  oval(c,0,-.045,.866,.167,gradient(c,-.045,.34,'#705dcf','#c6adff'));
  c.lineWidth=.039;c.strokeStyle='#fffbcc';
  for(let i=0;i<6;i++){
    c.beginPath();c.ellipse(0,.026,1.009,.238,0,i*PI/6+.072,(i+1)*PI/6-.181);c.stroke();
  }
  c.restore();
}
function bounce(c,g,s,art){
  const p=g.play,a=p.extra,t=p.time,u=s.u;
  if(!a.collected){
    const x=s.px(a.star.x),y=s.py(a.star.y+.06*cos(t*4.44)),z=u*ramp(0,.3,t-a.star.born);
    if(z>.01){
      halo(c,x,y,z*.749,'#ffec96cd','#fff7af00');
      sticker(c,art.star,x,y,.804*z,sin(t*4)*.169);
      sparkle(c,x+.32*z,y-.119*z,.125*z,'#fffcf5');
      sparkle(c,x-.28*z,y+.2*z,.093*z,'#fffada');
    }
  }
  const x=s.px(a.pad),y=s.floor;
  if(p.phase==='rest'||p.phase==='ready'){
    const k=sin(p.time*6.6);
    c.save();c.strokeStyle='#fffcf6';c.lineWidth=.065*u;c.lineCap='round';c.lineJoin='round';
    for(const dir of [-1,1]){
      const dx=x+dir*(1.346+.086*k)*u;
      c.beginPath();c.moveTo(dx-dir*.112*u,y-.061*u);c.lineTo(dx,y+.057*u);c.lineTo(dx-dir*.112*u,y+.17*u);
      c.stroke();
    }
    c.restore();
  }
}
function pairs(c,g,s,art){
  const p=g.play,a=p.extra;
  for(const card of a.cards){
    const pos=a.pos(card.i);
    const x=s.px(pos.x),y=s.py(pos.y),size=pos.size*s.u;
    const glow=card.glow;
    const k=cos(card.face*PI);
    shadow(c,x,y+.528*size,.686*size,.194*size,.344);
    if(glow>.01)halo(c,x,y,size*.922,'#ffe421ca','#ffe4a000');
    c.save();
    c.translate(x,y-size*.058*glow*(1+sin(p.time*7.26)));
    c.scale(max(.042,abs(k)),1);
    c.rotate(glow*sin(p.time*8.46)*.087);
    const found=card.found,r=size*.216,h=size*1.094;
    panel(c,0,.046*size,size,h,r,found?'#69babe':'#ce7896');
    panel(c,0,0,size,h,r,found?'#dcfff2':'#fffdf3');
    panel(c,0,0,size*.914,h*.916,r*.859,k<0?
      gradient(c,0,h,'#fffef7',found?'#b4f1d0':'#ffedde'):
      gradient(c,0,h,'#c7a6ff','#8971ed'));
    if(k<0){
      sticker(c,art[card.id],0,0,size*.821,0);
      if(found){
        oval(c,size*.33,-size*.403,size*.128,size*.128,'#16968c');
        c.lineWidth=size*.031;c.lineCap='round';c.strokeStyle='white';c.beginPath();
        c.moveTo(size*.264,-size*.407);c.lineTo(size*.312,-size*.352);c.lineTo(size*.389,-size*.449);c.stroke();
      }
    }else{
      const fw=size*.488;
      sticker(c,art.paw,0,0,fw,-.142,.93);
      sparkle(c,-size*.295,-size*.312,size*.072,'#fff9d8');
      sparkle(c,size*.295,size*.312,size*.072,'#fff9d8');
    }
    c.restore();
  }
}
function cravings(c,g,s,art){
  const p=g.play,a=p.extra,t=p.phaseTime,z=s.u;
  const hover=a.dragged;
  if(p.phase==='show'&&!hover){
    const show=ramp(0,.184,t)*(1-ramp(a.showTime-.176,a.showTime,t));
    const remaining=a.order.slice(a.item),x=s.cx,y=s.py(a.thought)-sin(t*3.48)*.052*z;
    const size=.848*z;
    c.save();c.globalAlpha=show;
    const w=remaining.length*size+size*.475;
    panel(c,x,y+.052*z,w,size*1.124,.451*z,'#e7959e');
    panel(c,x,y,w,size*1.124,.451*z,'#fffdf6');
    oval(c,x-.172*z,y+.573*z,.087*z,.087*z,'#fffdf5');
    oval(c,x-.261*z,y+.712*z,.05*z,.05*z,'#fffdf5');
    for(let i=0;i<remaining.length;i++){
      const left=x+(i-.5*(remaining.length-1))*size;
      const weight=.931+.096*sin(5.631*t-i*1.15);
      sticker(c,art[remaining[i]],left,y,weight*size,-.078);
    }
    c.restore();
  }
  for(let i=0;i<3;i++){
    const {x,y}=a.plate(i);
    const px=s.px(x),py=s.py(y);
    const wobble=i===a.wrong?sin(t*23.9)*p.wiggle*.128*z:0;
    const size=a.plateSize*z;
    shadow(c,px,py+.287*size,.596*size,.174*size,.42);
    oval(c,px,py+.198*size,size*.558,size*.188,'#b67b86');
    oval(c,px,py+.158*size,size*.559,size*.2,'#fffaf5');
    oval(c,px,py+.155*size,size*.478,size*.141,gradient(c,py+.155*size,size*.271,'#e7b5ee','#ffeddd'));
    if(hover?.i===i||a.munch?.i===i||a.served(i))continue;
    const snack=a.snack(i);
    sticker(c,art[a.food[i]],px+wobble,s.py(snack.y),snack.size*z,snack.angle);
  }
  if(hover){
    const snack=a.snack(hover.i),x=s.px(snack.x),y=s.py(snack.y);
    if(hover.move>.082)halo(c,x,y,.748*z,'#fffcdead','#ffede200');
    sticker(c,art[a.food[hover.i]],x,y,snack.size*z,snack.angle);
  }else if(a.munch&&!a.munch.chewed){
    const snack=a.flight(),x=s.px(snack.x),y=s.py(snack.y),size=z*snack.size;
    shadow(c,x,y+.115*size,.526*size,.311*size,.255);
    sticker(c,art[a.food[a.munch.i]],x,y,size,snack.angle);
  }
}
