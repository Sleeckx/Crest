import {PI,TAU,sin,cos,min,max,ramp,mix,clamp,abs} from './math.js';
import {sticker,sparkle,shadow,oval} from './effects.js';
import {projectPoint} from './rig.js';
import {coatFrame} from './bath.js';

// The moving highlights cost one small sprite each, even with a full
// crown of foam. Drawing with local coordinates keeps snapshots sharp.
const beads=new Map();
function bead(c,x,y,r,kind='foam',alpha=1){
  if(r<.003||alpha<=.005)return;
  if(!beads.has(kind)){
    const sheet=document.createElement('canvas');
    sheet.width=sheet.height=128;
    const a=sheet.getContext('2d');a.translate(64,64);a.scale(62,62);
    const hollow=kind==='film';
    const g=a.createRadialGradient(-.215,-.356,.04,-.032,-.029,1.016);
    const tones=hollow?[[0,'#e1fdff18'],[.54,'#8bdff52e'],[.829,'#ac89fa6b'],[.933,'#fcfff5ba'],[1,'#73cee8']]:
      kind==='water'?[[0,'#cffbff'],[.46,'#7ceef8'],[.82,'#45bdea'],[1,'#66c9ff']]:
      [[0,'#ffffff'],[.48,'#f5feff'],[.731,'#d7f0ff'],[.931,'#adbff4'],[1,'#beddfc']];
    for(const [at,col] of tones)g.addColorStop(at,col);
    oval(a,0,0,1,1,g);
    a.lineCap='round';
    a.strokeStyle=hollow?'#fff9ffee':'#ffffffae';a.lineWidth=hollow?.06:.032;
    a.beginPath();a.arc(0,0,.972,2.973,5.576);a.stroke();
    if(hollow){
      a.strokeStyle='#ffcbefe3';a.lineWidth=.117;a.beginPath();a.arc(0,0,.862,4.212,5.491);a.stroke();
      a.strokeStyle='#92fffada';a.beginPath();a.arc(0,0,.884,.318,2.17);a.stroke();
    }
    oval(a,-.435,-.549,.25,.109,'#ffffff',-.63);
    oval(a,-.688,-.203,.082,.083,'#ffffffda');
    oval(a,.514,.552,.157,.056,'#fff6ffde',-.639);
    beads.set(kind,sheet);
  }
  const tile=beads.get(kind);
  if(alpha===1){
    c.drawImage(tile,x-r,y-r,2*r,2*r);
    return;
  }
  const was=c.globalAlpha;c.globalAlpha=was*alpha;
  c.drawImage(tile,x-r,y-r,2*r,2*r);c.globalAlpha=was;
}
function glaze(c,y0,y1,...colors){
  const g=c.createLinearGradient(0,y0,0,y1);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function stroke(c,width,color){
  c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke();
}
function heart(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r,r);
  c.beginPath();c.moveTo(0,.866);c.bezierCurveTo(-.161,.772,-1,.182,-1,-.221);
  c.bezierCurveTo(-.999,-.842,-.415,-1.074,0,-.619);
  c.bezierCurveTo(.544,-1.122,1,-.75,1,-.221);c.bezierCurveTo(1,.15,.273,.723,0,.866);
  c.fillStyle=glaze(c,-.88,.866,'#ffbcca','#ff729f','#d93a7d');c.fill();
  oval(c,-.649,-.491,.208,.102,'#fff2e4',-.635);c.restore();
}
export function behindTub(c,g,s,simple){
  const {u,floor,cx,w,h}=s,b=g.play.extra;
  c.save();
  c.fillStyle=glaze(c,0,h,'#9886f220','#bcfbff80','#86d1f87d','#fdcefb38');c.fillRect(0,0,w,h);
  c.translate(cx,floor);c.scale(u,u);
  if(simple)oval(c,.065,.654,1.403,.152,'#8a529738');
  else{
    shadow(c,.137,.656,1.64,.261,.366,'#8d467c');
    shadow(c,0,.648,1.332,.135,.262,'#61357b');
  }
  oval(c,0,-.236,1.479,.395,glaze(c,-.631,.149,'#fffefd','#c3effe','#7295d7'));
  oval(c,0,-.24,1.369,.32,'#8775c9');
  oval(c,0,-.18,1.354,.342,glaze(c,-.56,.15,'#58d8eb','#95f8fb','#62bfeb'));
  for(let i=0;i<17;i++){
    const x=(i-8)*.16;
    bead(c,x,-.533+.112*x*x-.029*cos(4.33*i+2*b.time),.119+.051*sin(8.92*i));
  }
  c.restore();
}
// The porcelain, rim and dense banks of suds can be painted once.
// Keep the water, reflections, duck and every interactive tuft live.
function basin(c,b,t,small){
  // Two little gold feet, a glazed ceramic basin and a rolled porcelain lip.
  for(const x of [-.874,.874]){
    if(!small)shadow(c,x,.667,.279,.067,.49,'#924576');
    oval(c,x,.556,.157,.127,glaze(c,.429,.683,'#fff695','#ffb73b','#d66b55'));
  }
  c.fillStyle=glaze(c,-.159,.648,'#45b3d9','#73e4e6','#4acbde','#53a6da','#6677ce');
  c.beginPath();c.moveTo(-1.442,-.248);c.lineTo(1.442,-.248);
  c.bezierCurveTo(1.387,.449,1.106,.598,.582,.641);
  c.bezierCurveTo(.256,.664,-.256,.66,-.582,.641);
  c.bezierCurveTo(-1.106,.597,-1.387,.449,-1.442,-.248);
  c.fill();
  c.beginPath();c.moveTo(-1.261,.074);c.quadraticCurveTo(-1.208,.299,-1.018,.387);
  stroke(c,.049,'#e4fffd94');
  oval(c,-.907,.426,.047,.021,'#eeffff94',.33);
  for(let i=0;i<7;i++){
    const x=(i-3)*.338;
    if(i!==3)oval(c,x,.318-.102*x*x,.039,.037,'#e3ffffa6');
  }
  if(!small)shadow(c,.014,.361,.266,.258,.31,'#633a8b');
  oval(c,0,.29,.221,.209,glaze(c,.078,.494,'#ffffed','#fcf6ff','#b3cafa'));
  heart(c,0,.291,.143+.009*b.bob);
  // A low wave hides the submerged feet but leaves the paws and face free.
  c.beginPath();c.moveTo(-1.422,-.226);
  for(let i=0;i<=36;i++){
    const x=(i-18)*.077,y=surface(x,t,b);
    c.lineTo(x,y);
  }
  c.bezierCurveTo(1.276,.144,-1.254,.166,-1.422,-.226);
  c.fillStyle=glaze(c,-.462,.108,'#cbfff9','#67e3ed','#51bded');c.fill();
  c.beginPath();c.moveTo(-1.403,-.233);
  c.bezierCurveTo(-1.408,.104,1.411,.104,1.403,-.233);
  stroke(c,.206,'#519fc9');stroke(c,.179,glaze(c,-.177,.128,'#feffff','#fff9ff','#a2c6fa'));
  c.beginPath();c.moveTo(-1.403,-.246);c.bezierCurveTo(-1.357,.052,1.361,.052,1.403,-.246);
  stroke(c,.037,'#ffffff');
  for(let i=0;i<24;i++){
    const x=(i-11.5)*.11;
    bead(c,x,surface(x,t,b)+.012+.027*cos(i*2.31),.064+.029*sin(i*9.91),i%4?'foam':'film');
  }
  for(const side of [-1,1]){
    for(let i=0;i<9;i++){
      const d=(i-3)*.073;
      bead(c,side*(1.008+d),-.223+.077*sin(i*7.72+t*.426),.156+.043*sin(i*4.54));
    }
    bead(c,.917*side,-.04,.113);
    bead(c,side*1.058,-.026,.082);
    bead(c,side*.859,.061,.064);
    bead(c,side*.586,-.264+.015*sin(t*4.31),.052,'film');
  }
}

let ceramic;
function tub(c,b,small){
  const t=b.time;
  if(small){
    if(!ceramic){
      ceramic=document.createElement('canvas');
      ceramic.width=480;ceramic.height=192;
      const ctx=ceramic.getContext('2d');
      ctx.translate(240,86);ctx.scale(144,144);
      basin(ctx,{bob:0},0,true);
    }
    c.drawImage(ceramic,-240/144,-86/144,480/144,192/144);
    // Let the foam respond to each splash over the glazed lip.
    for(let i=-4;i<=4;i++){
      const x=i*.263;
      bead(c,x,surface(x,t,b)-.008,.056+.023*sin(i*5.45),i%4?'foam':'film');
    }
  }else basin(c,b,t,false);
  for(let i=0;i<4;i++){
    const x=.526*sin(i*16.1+t*.39);
    oval(c,x,-.187+.053*sin(t*2.767+i*4.27),.096+.045*sin(i),.013,'#edffffbd');
  }
}
function surface(x,t,b){
  return -.366+.088*x*x+.031*sin(x*5.47+t*2.629)+.017*cos(t*4.61-8.78*x)+b.bob*.063*sin(x*3.12-t*12);
}

// Each shape has a distinct silhouette. A row is [x, height, radius] in
// local crown coordinates, painted from the base to the highest tuft.
const shapes={
  swirl:[[.03,.333,.52],[-.369,.44,.33],[.404,.379,.31],[.118,.649,.394],[-.109,.813,.271],
    [-.124,1.013,.167],[.027,1.105,.107],[.105,1.194,.047]],
  buns:[[-.603,.533,.392],[.603,.533,.392],[-.471,.746,.271],[.471,.746,.271],
    [-.748,.607,.228],[.748,.607,.228],[0,.252,.38],[-.158,.213,.231],[.158,.213,.231]],
  spikes:[[-.516,.426,.296],[.532,.415,.299],[-.319,.68,.236],[.339,.66,.23],[0,.533,.348],
    [0,.894,.24],[0,1.114,.144],[.05,1.283,.072],[-.531,.736,.106],[.573,.73,.106]],
  bunny:[[-.378,.509,.254],[.378,.509,.254],[-.43,.816,.222],[.43,.816,.222],
    [-.478,1.083,.177],[.478,1.083,.177],[0,.213,.39]],
  heart:[[0,.219,.246],[0,.448,.401],[-.212,.592,.374],[.212,.592,.374],[-.318,.811,.309],[.318,.811,.309]]
};
const caps=new Map();
function foamCap(c,style,t,wiggle,small,locks){
  const left=locks?.[0]??1,center=locks?.[1]??1,right=locks?.[2]??1;
  const fullness=x=>x<-.221?left:x>.221?right:center;
  if(!small)shadow(c,0,-.091,.909,.328,.143*(left+center+right),'#54458a');
  for(const [x,y,size] of shapes[style]){
    const f=fullness(x),r=size*Math.sqrt(f),top=-y*f;
    if(!f)continue;
    bead(c,x,top+.023*sin(3.2*t+6*x)*wiggle,r);
    if(!small&&r>.233){
      bead(c,x+r*.552,top-r*.376,r*.32);
      bead(c,x-r*.559,top-r*.418,r*.26);
    }
  }
  if(style==='bunny'){
    for(const d of [-1,1]){
      const f=fullness(d);
      if(!f)continue;
      c.save();c.translate(.429*d,-.867*f);c.scale(1,f);c.rotate(d*.177);
      oval(c,0,0,.096,.292,glaze(c,-.301,.301,'#fff2ff','#ffbfde','#ffe6f4'));
      c.restore();
    }
  }
  if(style==='buns'){
    for(const d of [-1,1])if(fullness(d))heart(c,d*.571,-.338*fullness(d),.142*fullness(d));
  }
  if(style==='heart'&&center)heart(c,0,-.638*center,.388*center);
  for(let i=0;i<13;i++){
    const x=(i-6)*.124;
    const f=fullness(x);
    if(!f)continue;
    const y=(.246-.461*x*x+.031*sin(4.57*i+.913*t))*f;
    bead(c,x,-y,(.171+.052*sin(5.067*i))*Math.sqrt(f));
    if(i%3===0)bead(c,x+.026,.098-y,.094*f);
  }
}
function hairstyle(c,g,b,small){
  if(!b.crown)return;
  const p=g.pose,o=projectPoint(p,0,.769,.491),t=b.time;
  const style=b.hair;
  const amount=ramp(0,.55,b.crown),full=ramp(.073,.986,b.crown);
  const a=1-ramp(.0,.45,t-b.lastStyle);
  const spring=g.calm?1:1-.091*a*cos(23*(t-b.lastStyle));
  const move=g.calm?.21:1;
  c.save();
  c.translate(o.x,-o.y-p.air+.061);
  c.rotate(-p.tilt);
  c.scale((.452+.583*amount)*spring,.321+.646*full+.05*amount+b.height*full);
  c.transform(1,0,-b.bend-.05*move*sin(t*4.623)*b.wiggle,1,0,0);
  c.globalAlpha=.88+.12*amount;
  if(small&&b.locks.every(f=>f===1)){
    // Five silhouettes share the same live scale, bend and spring. At
    // low detail paint the tiny individual beads only once per style.
    if(!caps.has(style)){
      const tile=document.createElement('canvas');
      tile.width=304;tile.height=240;
      const ctx=tile.getContext('2d');
      ctx.translate(152,192);ctx.scale(128,128);
      foamCap(ctx,style,0,0,true);
      caps.set(style,tile);
    }
    c.drawImage(caps.get(style),-152/128,-192/128,304/128,240/128);
  }else foamCap(c,style,t,move*b.wiggle,small,b.locks);
  c.scale(.5,.5);
  for(const [x,y] of [[-.681,.467],[.16,.403],[.623,.189],[-.36,.063]]){
    const glow=.5+.5*sin(t*3.21+6.46*x);
    if(b.locks[x<-.221?0:x>.221?2:1]<.8)continue;
    sparkle(c,2*x,-2*y,.108+.047*glow,'#ffffff',.32+.68*glow);
  }
  c.restore();
}
function water(c,b,art,small){
  // The spray ends at the fingertip. Leave space for the handle even
  // above a tall hairstyle on a short phone.
  const t=b.time,x=b.x,y=-b.y;
  const top=max(y-.737,.449-b.p.stage.ceiling);
  const shift=clamp(x,-1.15,1.15);
  sticker(c,art.shower,shift+.091,top,.924,-.536);
  const streams=small?2:3,dots=small?1:3;
  c.beginPath();
  for(let i=-streams;i<=streams;i++){
    const dx=.156*i/streams,startX=shift+dx,startY=top+.052;
    const endX=x+dx*2.39,endY=y+.036*cos(t*12+i);
    c.moveTo(startX,startY);c.lineTo(endX,endY);
    for(let j=0;j<dots;j++){
      const k=(j/dots+t*2.918+i*.571+10)%1;
      bead(c,mix(startX,endX,k),mix(startY,endY,k),.026,'water');
    }
  }
  stroke(c,.038,'#77c0ec9e');stroke(c,.017,'#ecffffdc');
}
export function bathView(c,g,s,art,photo=false){
  const b=g.play.extra,t=b.time,u=s.u;
  const small=!photo&&g.fx.density<.54;
  c.save();c.translate(s.cx,s.floor);c.scale(u,u);
  tub(c,b,small);
  const face=coatFrame(g.pose);
  c.save();
  c.translate(face.x,-face.y);
  c.rotate(-g.pose.tilt);
  for(const soap of b.suds){
    const age=t-soap.at;
    const size=.64+.57*ramp(0,.16,age)+.071*sin(age*4.5);
    const r=soap.r*size*(.789+.436*ramp(0,.19,soap.amount));
    const {x,y}=soap;
    bead(c,x,-y,r);
    if(!small){
      bead(c,x-.752*r,-y-.358*r,r*.55);
      bead(c,x+.588*r,-y+.624*r,r*.42);
    }
  }
  c.restore();
  hairstyle(c,g,b,small);
  const duck=b.duck,turn=duck.facing>0?1:-1;
  if(!small)shadow(c,duck.x,-.336,.319,.082,.351,'#4356ab');
  c.save();c.translate(duck.x,-duck.y);
  c.scale(turn*(.674+.326*abs(duck.facing)),1);
  c.rotate(.124*sin(t*3.21)+.229*duck.hop+.103*turn*clamp(duck.v,-2,2));
  sticker(c,art.duck,0,0,.619);
  bead(c,.139,.191,.063);bead(c,-.114,.193,.047);
  c.restore();
  if(abs(duck.v)>.47&&!g.calm){
    const trail=clamp(duck.v,-1,1);
    for(let i=1;i<=4;i++){
      const x=duck.x-trail*(.245+.071*i);
      if(abs(x)<1.307)bead(c,x,-.369-.034*sin(t*27+i),.062-i*.009,'foam',.77);
    }
  }
  for(const bbl of b.bubbles){
    const a=ramp(0,.26,bbl.age)*(1-ramp(bbl.life-.32,bbl.life,bbl.age));
    // Let floating bubbles drift past without hiding an eye or a smile.
    const dx=bbl.x-face.x,dy=bbl.y-face.y;
    const x=abs(dx*face.a+dy*face.b),h=dy*face.a-dx*face.b;
    const edge=max(x-.804,(h>0?h-.447:-h-.394)+max(x-.484,0)*.463);
    bead(c,bbl.x,-bbl.y,bbl.r*a,'film',.098+.886*ramp(bbl.r-.027,bbl.r+.077,edge));
  }
  for(const d of b.drops)bead(c,d.x,-d.y,d.r,'water',1-ramp(.49,.966,d.age));
  for(const d of b.flecks)bead(c,d.x,-d.y,d.r,'foam',1-ramp(.38,.866,d.age));
  if(b.shower)water(c,b,art,small);
  if(b.held==='wash'){
    const x=b.x,y=-b.y;
    if(!small)shadow(c,x,y+.094,.33,.15,.317,'#543466');
    sticker(c,art.sponge,x,y,.681,.221+.173*sin(17*t));
    for(let i=0;i<4;i++)bead(c,x+.18+.047*i,y+.131-.074*i,.042+.035*cos(7*t+i));
  }
  if(b.held==='style'&&b.y>.269)sticker(c,art.comb,b.x,-b.y,.598,-.67+.12*sin(12*t));
  c.restore();
}
