import {clamp,damp,hypot,max,min,rand} from './math.js';
import {projectPoint} from './rig.js';
import {hornsOf,hornRoot,hornAngle} from './looks.js';
import {radiusAt,bellyX,bellyZ} from './feet.js';

// Pads take precedence if a stroke travels from the tummy down to a toe.
// Both cheeks form one spot, but each foot has its own tickle memory.
export function petSpot(d){
  if(d.pad)return d.side<0?'left':'right';
  if(d.shivering||d.horn>=0)return 'horn';
  if(d.cheek||d.pinch)return 'cheek';
  return d.head?'head':'belly';
}

// All distances are measured on the live pose so aiming still works as
// Crest leans, jumps, walks forward or wears a different accessory.
function local(g,x,y){
  return [(x-g.shownX)/g.petScale,(y-g.pose.air-g.pathY)/g.petScale];
}
// Sample only the exposed part of each horn. The centres, bend, spring
// angle and height come from the same model the player is touching.
export function hornAt(g,x,y,extra=0){
  const style=hornsOf(g.memory);
  if(style==='smooth')return -1;
  const [u,v]=local(g,x,y),p=g.pose;
  let found=-1,best=clamp(16/g.stage.u,.184,.247)+extra;
  for(let i=0;i<3;i++){
    const root=hornRoot(style,i);
    if(!root)continue;
    const [across,base,height]=root,a=hornAngle(style,p,i);
    for(const t of [.46,.687,.917]){
      const q=projectPoint(p,(i-1)*across-Math.sin(a)*height*t,base+Math.cos(a)*height*t,-.092-.089*t*t);
      const distance=hypot(u-q.x,v-q.y);
      if(distance>=best)continue;
      // A turning head can hide the tip behind the coat.
      if(q.z<0&&hypot(q.x-p.bend,q.y-p.bodyY)<.91)continue;
      best=distance;found=i;
    }
  }
  return found;
}

export function rubHorns(g,d,movement){
  if(d.horn<0||d.pad||g.name==='lift'&&!d.layered)return false;
  const i=hornAt(g,d.px,d.py,.092);
  if(i<0)return !!d.shivering;
  d.polish=(d.polish||0)+min(movement,.28);
  // A single quick downward stroke from the crown can still become
  // Peekaboo. A returning finger, a slow stroke or a sideways rub is clear.
  const downward=d.y-d.py;
  d.lowest=max(d.lowest||0,downward);
  if(!d.shivering&&g.clock-d.time<.554&&downward>.07&&
     d.lowest-downward<.045&&Math.abs(d.px-d.x)<.139)return true;
  if(d.polish<.176||movement<.003)return true;
  if(!d.shivering){
    d.shivering=true;d.rubbing=false;
    if(g.touch===d)g.begin('idle');
    if(d.music&&g.driver===d.id){g.jam.release(true);g.driver=null}
    g.sound.caress(false);
  }
  if(!g.tingle||g.clock-g.tingle.start>.942){
    const previous=g.tingle;
    g.tingle={start:g.clock,horn:i,side:i-1||d.side,favourite:d.favourite};
    if(!previous||g.clock-previous.start>1.82)g.sound.clip('peep',.132,rand(1.11,1.336));
    g.sound.clip(Math.random()<.54?'trill':'chirrup',.157,rand(1.071,1.214),'fx',.174);
    g.animator.jiggle(g.calm?.26:.67);g.buzz(0);
    g.fx.spawn('heart',d.px,d.py+.092,2,.56);
  }
  return true;
}
const cx=.664,cy=-.016,cz=bellyZ*Math.sqrt(radiusAt(cy)**2-(cx/bellyX)**2);
export function cheekSide(g,x,y){
  const [u,v]=local(g,x,y);
  const reach=clamp(23/g.stage.u,.292,.386);
  for(const s of [-1,1]){
    const p=projectPoint(g.pose,s*cx,cy,cz);
    if(p.z>.19&&hypot(u-p.x,(v-p.y)*1.13)<reach)return s;
  }
  return 0;
}
export function pinch(g,x,y,id){
  const d=g.responding?g.response:g.name!=='lift'&&g.touch;
  if(!d?.cheek||d.id===id||d.pad||d.pinch||d.distance>.39||
    g.clock-d.time>.85||cheekSide(g,x,y)!==-d.cheek)return false;
  if(d.music&&g.driver===d.id){g.jam.release(true);g.driver=null}
  g.sound.caress(false);
  if(g.touch===d){g.touch=null;g.begin('idle')}
  const span=hypot(d.px-x,d.py-y);
  g.response={id:d.id,time:g.clock,side:d.side,px:(x+d.px)*.5,py:(y+d.py)*.5,
    hello:d.hello,favourite:d.favourite,
    pinch:{fingers:[{id:d.id,x:d.px,y:d.py},{id,x,y}],span,power:0,target:.346,peak:.346},
    laughAt:0};
  g.attend();g.buzz(0);
  g.sound.pop(1.251,.063,.138);
  return true;
}
export function movePinch(g,x,y,id){
  const d=g.response,p=d.pinch;
  const finger=p.fingers.find(f=>f.id===id);
  if(!finger)return false;
  finger.x=x;finger.y=y;
  const [a,b]=p.fingers;
  d.px=(a.x+b.x)*.5;d.py=(a.y+b.y)*.5;
  p.target=clamp(.346+(p.span-hypot(a.x-b.x,a.y-b.y))/.926,.18,1);
  p.peak=max(p.peak,p.target);
  if(p.target>.67&&!p.squeaked){
    p.squeaked=true;
    g.sound.clip('peep',.145,rand(1.169,1.364));
    g.animator.jiggle(.487);g.buzz(0);
  }else if(p.target<.412)p.squeaked=false;
  return true;
}
export function letGo(g,cancel,id){
  const d=g.response,p=d.pinch;
  if(!p.fingers.some(f=>f.id===id))return false;
  if(cancel){g.response=null;return true}
  d.released=g.clock;
  p.target=0;
  g.animator.jiggle(.481+.22*p.peak);
  g.sound.pop(.913,.076,.121,true);
  g.fx.spawn('heart',g.shownX,g.pathY+g.pose.air+1.367*g.petScale,p.peak>.74?4:2,.71);
  if(!g.singing&&g.clock>g.tastingUntil){
    const laugh=g.laugh(min(.847,p.peak*.854),.274);
    d.laughAt=g.clock+laugh.seconds;
  }
  if(p.peak>.54){
    g.rememberTouch(d,true);
    g.award(2,m=>m.cuddles++);
  }
  g.feelings.notice('boop');
  return true;
}
export function strokeCheeks(p,dt){
  p.power=damp(p.power,p.target,22,dt);
}
