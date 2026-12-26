import {oval,sparkle} from './effects.js';
import {friendBubble} from './phone.js';
import {sin,cos,TAU,clamp,mix,ramp,bell} from './math.js';

function gloss(c,x,y,r,light,base,shade){
  const g=c.createRadialGradient(x-.32*r,y-.58*r,.03*r,x,y,1.14*r);
  g.addColorStop(0,light);g.addColorStop(.64,base);g.addColorStop(1,shade);
  return g;
}

function paw(c,x,y,angle,pad){
  c.save();c.translate(x,y);c.rotate(angle);
  oval(c,0,4,19,21,'#6245a632');
  oval(c,0,0,19,21,gloss(c,0,0,18,'#f9d6ff','#c68bf7','#8957ca'));
  if(pad){
    oval(c,0,4,9,7,'#ff95bb');
    for(let i=-1;i<=1;i++)oval(c,8*i,-8+3*Math.abs(i),3,3,'#ffaccc');
  }
  c.restore();
}

// A little lavender caller in a round video bubble. Only the friend moves
// their mouth during the filtered voice. During Crest's turn they listen.
function caller(c,time,call,bye,calm){
  const age=time-call.started,friend=call.speaker==='friend';
  const speaking=friend&&!bye?call.level:0;
  const opening=ramp(1.46,1.88,time);
  const nod=calm?0:friend?.06*speaking:.068*sin(age*6.41);
  const happy=bye||call.tone==='laugh'||call.turn===1&&age>.65;
  const blink=(time*1.12)%3.39;
  const closed=happy||blink<.094;
  const sway=calm?0:sin(time*2.841);
  const waving=bye||time<2.74;
  const bounce=calm?0:happy?sin(time*14.36)*3.3:2.81*sway;
  c.save();
  c.translate(0,12+102*(1-opening)+bounce-5*speaking);
  c.rotate(.079*sway+nod+.09*(call.tone==='curious'));
  const leaf=gloss(c,0,-66,32,'#d7ffe0','#69dfc9','#299aa1');
  for(const s of [-1,1]){
    oval(c,s*13,-62,19,10,leaf,-s*.64);
    oval(c,s*13,-65,11,3,'#c4fff2a1',-s*.64);
  }
  // Body, cheeks, two soft antenna buds and sparkling eyes.
  const fur=gloss(c,0,2,77,'#f9dcff','#c494fc','#814fc3');
  oval(c,0,41,71,57,fur);
  oval(c,0,6,72,65,fur);
  for(const s of [-1,1]){
    const x=s*28,y=-3;
    oval(c,s*47,13,14,9,gloss(c,s*47,13,14,'#ffc4d8','#ff8eb9','#dd6aaf'));
    if(closed){
      c.lineCap='round';c.lineWidth=7;c.strokeStyle='#352656';
      c.beginPath();c.moveTo(x-9,y+3);c.quadraticCurveTo(x,y-13,x+9,y+3);c.stroke();
    }else{
      const iris=c.createLinearGradient(0,y-16,0,y+16);
      iris.addColorStop(0,'#493264');iris.addColorStop(.56,'#180f3b');iris.addColorStop(1,'#755cd8');
      oval(c,x,y,12,15,iris);
      oval(c,x-3.54,y-6,4.87,5.08,'#fff');
      oval(c,x+4.15,y-1.42,1.86,1.86,'#fff');
      oval(c,x,y+9.18,5.05,1.67,'#b4baff');
    }
    oval(c,s*46,-24,4.9,3.54,'#ffffff68',s*.72);
    oval(c,s*54,-16,2.77,2.54,'#ffffff51');
  }
  const w=happy?13:mix(11,7,speaking)+3*(call.wide||1),h=happy?16:4+17*speaking;
  c.beginPath();c.moveTo(-w,8);c.quadraticCurveTo(0,14,w,8);
  c.bezierCurveTo(w*.68,12+h,-w*.68,12+h,-w,8);
  c.fillStyle='#42204f';c.fill();
  if(h>7){
    c.save();c.clip();oval(c,0,12+h*.696,w*.81,h*.381,'#ff99b8');c.restore();
  }
  paw(c,-48,42+3*sway,.35,false);
  const hello=waving&&!calm?sin(time*17)*.45:.067*sway;
  paw(c,waving?67+hello*13:46,waving?2+5*sway:42-3*sway,.32+hello,waving);
  c.restore();
}

export function paintCall(c,game){
  const b=friendBubble(game);
  if(!b||b.alpha<=.005)return;
  const {x,y,r,side,alpha,time,call,age}=b;
  const calm=game.calm,bye=!!game.hangup;
  const show=calm?1:.75+.25*alpha+.105*bell(time,1.037,.142);
  c.save();
  c.globalAlpha*=alpha;
  c.translate(x,y+age*r*.276);c.scale(r*show/100,r*show/100);
  const remote=call.speaker==='friend'&&!bye?call.level:0;
  // Glass rim, a soft contact shadow and the two little trailing beads.
  for(let i=0;i<2;i++){
    const dx=-side*(52+10*i),dy=105+22*i,s=11-4*i;
    oval(c,dx,dy+4,s,s,'#b7487330');
    oval(c,dx,dy,s,s,gloss(c,dx,dy,s,'#fffeff','#fff8ee','#ffceb9'));
  }
  oval(c,0,7,100,100,'#b2547b26');
  oval(c,0,4,100,100,'#ec91a4');
  oval(c,0,0,100,100,'#fffdf3');
  oval(c,0,0,94,94,gloss(c,3,-4,102,'#e2feff','#99e4f6','#8c97e9'));
  c.save();c.beginPath();c.arc(0,0,93,0,TAU);c.clip();
  sparkle(c,-58,-36,8,'#fffef9',.82);
  sparkle(c,59,-42,6+remote*3,'#fffef9');
  if(time<1.88){
    const appear=1-ramp(1.46,1.78,time);
    for(let i=-1;i<=1;i++)oval(c,i*27,-10*clamp(sin(12*time-i*1.34)),7*appear,7*appear,'#fffdf7');
  }
  if(time>1.46)caller(c,time,call,bye,calm);
  c.restore();
  oval(c,-39,-74,19,5,'#fffefa9e',-.52);
  oval(c,-62,-57,5,4,'#fffeffbd');
  if(!bye&&(remote>.1||time<1.73)){
    const a=remote||.58;
    c.lineCap='round';c.strokeStyle='#fff9ea';c.lineWidth=5;
    for(let i=0;i<2;i++){
      const radius=14+i*11;
      c.beginPath();
      const p=side>0?0:Math.PI;
      c.arc(side*102,-6,radius,p-.49-.39*a,p+.49+.39*a);
      c.stroke();
    }
  }
  if(bye){
    const k=clamp(age/.58);
    c.save();c.translate(-53*side,-63-34*k);c.scale(1.1+k*.27,1.1+k*.27);
    c.beginPath();c.moveTo(0,16);c.bezierCurveTo(-40,-5,-11,-27,0,-10);
    c.bezierCurveTo(11,-27,40,-5,0,16);c.fillStyle='#ff5685';c.fill();
    c.strokeStyle='#fff2e8';c.lineWidth=3;c.stroke();c.restore();
  }
  c.restore();
}
