import {clamp,damp,hypot,max,min,rand} from './math.js';
import {projectPoint} from './rig.js';
import {radiusAt,bellyX,bellyZ} from './feet.js';

// All distances are measured on the live pose so aiming still works as
// Crest leans, jumps, walks forward or wears a different accessory.
function local(g,x,y){
  return [(x-g.shownX)/g.petScale,(y-g.pose.air-g.pathY)/g.petScale];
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
  if(p.peak>.54)g.award(2,m=>m.cuddles++);
  g.feelings.notice('boop');
  return true;
}
export function strokeCheeks(p,dt){
  p.power=damp(p.power,p.target,22,dt);
}
