import {oval,sparkle} from './effects.js';
import {friendBubble} from './phone.js';
import {sin,cos,TAU,clamp,mix,ramp,bell} from './math.js';

function gloss(c,x,y,r,light,base,shade){
  const g=c.createRadialGradient(x-.32*r,y-.58*r,.03*r,x,y,1.14*r);
  g.addColorStop(0,light);g.addColorStop(.64,base);g.addColorStop(1,shade);
  return g;
}

function paw(c,x,y,angle,pad,coat){
  c.save();c.translate(x,y);c.rotate(angle);
  oval(c,0,4,19,21,'#6245a632');
  oval(c,0,0,19,21,gloss(c,0,0,18,...coat));
  if(pad){
    c.globalAlpha*=pad;
    oval(c,0,4,9,7,'#ff95bb');
    for(let i=-1;i<=1;i++)oval(c,8*i,-8+3*Math.abs(i),3,3,'#ffaccc');
  }
  c.restore();
}

// A miniature of Crest's pink, gold-banded receiver. Bake the highlights
// once. The middle of the curved handle is the pivot under the paw.
let handset;
function receiverArt(){
  const tile=document.createElement('canvas');
  tile.width=192;tile.height=448;
  const c=tile.getContext('2d');
  c.translate(88,224);c.scale(4,4);
  c.lineCap=c.lineJoin='round';
  c.beginPath();c.moveTo(9,-39);c.quadraticCurveTo(-9,0,9,39);
  c.lineWidth=13;c.strokeStyle='#c12a69';c.stroke();
  c.lineWidth=10;c.strokeStyle='#ff5685';c.stroke();
  c.lineWidth=3;c.strokeStyle='#ff99b8';c.stroke();
  for(const s of [-1,1]){
    c.save();c.translate(8,39*s);c.rotate(-s*.34);
    oval(c,0,2,15,12,'#91276552');
    oval(c,-2,0,14,12,gloss(c,-2,0,14,'#ffc7e6','#ff427e','#ba155d'));
    oval(c,5,0,6,13,'#ffdb59');
    oval(c,9,0,6,13,gloss(c,9,0,13,'#fff0ed','#ff89b6','#dc3374'));
    oval(c,13,0,3.8,10,'#fff2dd');
    oval(c,-8,-7,4,1.8,'#fff6f1ad',-.43);
    if(s<0){
      c.beginPath();
      for(let j=0;j<10;j++){
        const r=j%2?4.2:7.8,a=TAU*j/10;
        c.lineTo(-4+r*sin(a),1-r*cos(a));
      }
      c.closePath();c.lineWidth=1.6;c.strokeStyle=c.fillStyle='#ffe359';c.stroke();c.fill();
    }
    c.restore();
  }
  return tile;
}

function holdReceiver(c,coat,side,lower,sway){
  c.save();
  c.translate(side*(56-15*lower),16+14*lower+1.6*sway);
  c.rotate(side*(.51+.38*lower+.027*sway));
  oval(c,0,4,19,30,'#65204d29');
  c.save();c.scale(-side,1);
  c.drawImage(handset??=receiverArt(),-22,-56,48,112);
  c.restore();
  // Hide only the grip, leaving the two cushioned ends visible.
  c.scale(.91,.83);paw(c,0,0,side*.62,false,coat);
  c.restore();
}

// Each silhouette has its own moving detail. These are drawn behind the face.
function ears(c,guest,wag){
  const {style,coat}=guest; // Each paw uses the same palette as its owner.
  if(style==='sprout'){
    const leaf=gloss(c,0,-66,32,'#d7ffe0','#69dfc9','#299aa1');
    for(const s of [-1,1]){
      const a=-s*.64+wag*.18;
      oval(c,s*13,-62,19,10,leaf,a);
      oval(c,s*13,-65,11,3,'#c4fff2a1',a);
    }
  }else if(style==='bunny'){
    for(const s of [-1,1]){
      c.save();c.translate(s*30,-42);c.rotate(s*.41+wag*.12);
      oval(c,0,-18,14,31,gloss(c,0,-18,26,...coat));
      oval(c,0,-23,6,17,'#ffb3cb');c.restore();
    }
  }else if(style==='bee'){
    for(const s of [-1,1]){
      c.save();c.translate(s*19,-45);c.rotate(s*.45+wag*.23);
      c.lineCap='round';c.lineWidth=5;c.strokeStyle='#723c57';
      c.beginPath();c.moveTo(0,0);c.lineTo(0,-29);c.stroke();
      oval(c,0,-29,10,10,gloss(c,0,-29,11,'#ffcaee','#f6759e','#b64176'));
      c.restore();
    }
  }else if(style==='fin'){
    for(const s of [-1,1]){
      c.save();c.translate(s*52,0);c.scale(s,1);c.rotate(wag*.12);
      for(const j of [-1,0,1]){
        const flap=-.49+j*.67;
        oval(c,16,-7+j*19,21,10,gloss(c,16,-7+j*19,19,'#fff0f8','#ff9bc4','#db61ac'),flap);
        oval(c,22,-11+j*19,8,2,'#ffdee7',flap);
      }
      c.restore();
    }
  }else if(style==='flower'){
    for(let i=0;i<7;i++){
      c.save();c.translate(0,5);c.rotate((i-3)*.505+.052*wag);
      oval(c,0,-63,19,23,gloss(c,0,-63,24,'#fffef1','#ffdf77','#ff9f3c'));
      oval(c,-4,-74,8,4,'#fff8ddab',-.45);c.restore();
    }
  }else if(style==='moon'){
    for(const s of [-1,1]){
      c.save();c.translate(s*38,-29);c.scale(s,1);c.rotate(wag*.08);
      c.beginPath();c.moveTo(-26,-13);c.quadraticCurveTo(-11,-37,10,-49);
      c.quadraticCurveTo(22,-56,23,-34);c.lineTo(26,12);
      c.fillStyle=gloss(c,0,-24,36,...coat);c.fill();
      oval(c,8,-22,9,16,'#f197bc',.4);c.restore();
    }
  }
}

function markings(c,style,sway){
  if(style==='moon'){
    c.save();c.translate(-1,-33);c.rotate(-.56+.12*sway);
    c.beginPath();c.arc(0,0,14,-1.05,1.05,true);
    c.bezierCurveTo(-8,8,-8,-8,7,-12);
    c.fillStyle='#ffe587';c.fill();c.restore();
    sparkle(c,15,-37,5,'#fff8b6');
  }else if(style==='bee'){
    for(let j=-1;j<=1;j++)oval(c,j*17,-47+3*Math.abs(j),5,10-Math.abs(j)*2,'#b5633d',j*.38);
    oval(c,0,49,32,8,'#be7045');
    oval(c,0,69,34,8,'#be7045');
  }else if(style==='fin'){
    for(const j of [-1,0,1])oval(c,14*j,-34+Math.abs(j)*6,4,8,'#cfffff',j*.66);
  }else if(style==='flower'){
    for(let j=-1;j<=1;j++)oval(c,9*j,-37+2*Math.abs(j),3,3,'#fffbdd');
  }
}

// Only the current speaker's mouth follows the recorded syllables.
function caller(c,time,call,bye,calm,hangupAge){
  const age=time-call.started,friend=call.speaker==='friend';
  const speaking=friend&&!bye?call.level:0;
  const opening=ramp(1.46,1.88,time);
  const guest=call.guest,{style,coat,pace}=guest;
  const nod=calm?0:friend?.06*speaking:.068*sin(age*6.41*pace);
  const farewell=call.farewells&&friend?ramp(0,.248,age)*(1-ramp(call.length,call.length+.318,age)):0;
  const happy=bye||farewell>.46||call.tone==='laugh'||call.turn===1&&age>.65;
  const blink=(time*pace)%3.39;
  const closed=happy||blink<.094;
  const sway=calm?0:sin(time*2.841*pace);
  const bounce=calm?0:happy?sin(time*14.36)*3.3:2.81*sway;
  const surprised=call.tone==='curious'&&!friend&&!bye;
  const curl=surprised?bell(age,.46,.315):0;
  c.save();
  c.translate(0,12+102*(1-opening)+bounce-5*speaking);
  c.rotate(.079*sway+nod+.09*(call.tone==='curious')+curl*.071);
  ears(c,guest,calm?0:sin(time*pace*5.03)+.48*speaking);
  const fur=gloss(c,0,2,77,...coat);
  const face=style==='flower'?61:style==='fin'?64:style==='bunny'?67:72;
  oval(c,0,41,71,57,fur);
  oval(c,0,6,face,style==='flower'?58:65,fur);
  markings(c,style,sway);
  for(const s of [-1,1]){
    const x=s*27,y=-3;
    oval(c,s*47,13,14,9,gloss(c,s*47,13,14,'#ffd3dd','#ff829b','#ec618a'));
    if(closed||(style==='moon'&&s===1&&time>2.2&&time<2.56)){
      c.lineCap='round';c.lineWidth=7;c.strokeStyle='#352656';
      c.beginPath();c.moveTo(x-9,y+3);c.quadraticCurveTo(x,y-13,x+9,y+3);c.stroke();
    }else{
      const iris=c.createLinearGradient(0,y-16,0,y+16);
      iris.addColorStop(0,'#493264');iris.addColorStop(.56,'#180f3b');iris.addColorStop(1,style==='moon'?'#ffcd56':coat[1]);
      oval(c,x,y,12+1.3*curl,15+1.4*curl,iris);
      oval(c,x-3.54,y-6,4.87,5.08,'#fff');
      oval(c,x+4.15,y-1.42,1.86,1.86,'#fff');
      oval(c,x,y+9.18,5.05,1.67,'#ffffff8c');
    }
    oval(c,s*46,-24,4.9,3.54,'#ffffff68',s*.72);
    oval(c,s*54,-16,2.77,2.54,'#ffffff51');
  }
  const w=happy?13:mix(11,7,speaking)+3*(call.wide||1)-6*curl;
  const h=happy?12+8*speaking:4+17*speaking+11*curl;
  c.beginPath();c.moveTo(-w,8);c.quadraticCurveTo(0,14,w,8);
  c.bezierCurveTo(w*.68,12+h,-w*.68,12+h,-w,8);
  c.fillStyle='#42204f';c.fill();
  if(h>7){
    c.save();c.clip();oval(c,0,12+h*.696,w*.81,h*.381,'#ff99b8');c.restore();
  }
  // Face Crest with the receiver. Only the free paw waves or gestures.
  const lower=calm?0:1-ramp(1.49,1.91,time)+ramp(.085,.44,hangupAge);
  holdReceiver(c,coat,-call.side,clamp(lower),sway);
  const wave=Math.max(1-ramp(2.49,2.84,time),farewell,ramp(0,.14,hangupAge));
  const hello=calm?0:mix(.067*sway,sin(time*17*pace)*.45,wave);
  const shy=style==='bunny';
  const flap=style==='fin'&&!calm?8*sway:0;
  const giggle=style==='flower'&&happy;
  const x=mix(giggle?24+6*sway:shy?31:47,65+hello*10,wave);
  const y=mix((giggle?37:shy?27:42)-3*sway-flap,2+5*sway,wave);
  paw(c,call.side*x,y,call.side*(.32+hello),wave,coat);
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
  oval(c,0,0,94,94,gloss(c,3,-4,102,...call.guest.sky));
  c.save();c.beginPath();c.arc(0,0,93,0,TAU);c.clip();
  sparkle(c,-58,-36,8,'#fffef9',.82);
  sparkle(c,59,-42,6+remote*3,'#fffef9');
  if(time<1.88){
    const appear=1-ramp(1.46,1.78,time);
    for(let i=-1;i<=1;i++)oval(c,i*27,-10*clamp(sin(12*time-i*1.34)),7*appear,7*appear,'#fffdf7');
  }
  if(time>1.46)caller(c,time,call,bye,calm,age);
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
