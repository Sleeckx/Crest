import {PI,abs,bell,clamp,cos,damp,hypot,max,min,mix,ramp,rise,sin} from './math.js';
import {projectPoint} from './rig.js';
import {charms} from './charms.js';

const landing=1.68,waiting=5.52,recover=1.29;
export const butterflyLength=waiting+recover;
const transfer=a=>a.finger?ramp(0,.481,a.time-a.finger.at):0;
const land=t=>ramp(.953,landing,t);
const perched=a=>land(a.time)*(1-transfer(a));

// The finger points to the bottom of the butterfly. Keep the wings visible
// above the touch even if the player slides all the way to a screen edge.
function target(stage,x,y){
  return {x:stage.safe(x,.285),y:clamp(y+.287,-stage.front+.278,stage.ceiling-.29)};
}
function leaveAt(a,t){a.sneeze=t;a.finishAt=t+recover}
export function visit(g,a){
  a.personal=true;
  a.start=charms(g).star;
  a.side=g.shownX>.15?-1:1;
  leaveAt(a,waiting);
}

// This path is also the gaze target. Do not solve the face from its own
// gaze: only the last few millimetres of the landing follow the real nose.
function flight(g,a){
  const t=a.time,x=g.shownX,s=a.side,f=a.finger;
  const u=ramp(0,landing,t),turn=ramp(0,.929,t);
  const perch=land(t),arc=sin(PI*turn);
  const high=min(2.813,g.stage.ceiling-.32);
  const cross=g.stage.safe(x+s*1.075,.301);
  const near=mix(a.start.x,cross,turn);
  const v=transfer(a);
  return {
    x:mix(mix(near,x,perch),f?.x??x,v),
    y:mix(mix(mix(a.start.y,1.918,turn)+arc*(high-1.92)+.062*sin(17*t)*(1-u),1.08,perch),f?.y??1.08,v)+.213*sin(v*PI)
  };
}
export function butterflyPoint(g){
  const a=g.action;
  if(a.name!=='butterfly')return;
  const {time:t,side:s}=a,d=t-a.sneeze;
  const fly=ramp(-.035,1.034,d),lift=sin(PI*fly);
  const weight=perched(a),free=1-weight;
  const moving=max(1-land(t),sin(transfer(a)*PI),ramp(-.08,.12,d));
  const {x,y}=flight(g,a);
  const nose=projectPoint(g.pose,0,.154,.936);
  const tx=g.shownX+nose.x*g.petScale,ty=g.pathY+g.pose.air+nose.y*g.petScale;
  const base=a.depart??{x:x+(tx-g.shownX)*weight,y:y+(ty-1.08)*weight};
  const exit=g.stage.safe(g.shownX+s*1.37,.24);
  const speed=g.calm?.57:1;
  const flutter=cos(t*9.67*speed+.34+sin(5.5*t)*.49+min(t,landing)*24*speed+
    (a.finger?min(.48,t-a.finger.at)*22*speed:0)+max(0,d)*25*speed);
  return {
    x:mix(base.x,exit,fly),y:mix(base.y,min(3.043,g.stage.ceiling-.24),fly)+.21*lift,
    size:.401+.119*free+.044*moving,opacity:rise(t,.021,.252,a.sneeze+.63,a.sneeze+1.017),
    tilt:.116*sin(t*5.2)+.314*sin(t*4.8)*moving-.466*s*lift,
    spread:.691+.276*flutter+.024*free,ground:weight*(1-fly)
  };
}
export function offerFinger(g,x,y,id){
  const a=g.action,t=a.time,b=butterflyPoint(g);
  if(!b||a.finger||t<.53||t>a.sneeze-.838)return false;
  const direct=hypot(b.x-x,b.y-y)<clamp(22/g.stage.u,.282,.374);
  const nearby=t>=landing-.09&&!g.hit(x,y)&&y>.49&&y<2.77&&abs(x-g.shownX)<1.76;
  if(!direct&&!nearby)return false;
  const dest=target(g.stage,x,y);
  a.finger={...dest,dest,id,at:t};
  leaveAt(a,t+7.13);
  g.feelings.attend();g.feelings.add('trust',.234);g.quietAfter=g.clock+4.6;
  g.sound.pop(1.363,.068,.106);g.buzz(0);
  return true;
}
export function carryButterfly(g,x,y,id,end=false,cancel=false){
  const a=g.action,f=a.finger;
  if(!f||f.id!==id)return false;
  if(!cancel)f.dest=target(g.stage,x,y);
  if(end){
    f.id=null;
    if(a.time<a.sneeze-.85)leaveAt(a,min(a.sneeze,max(f.at+2.146,a.time+1.221)));
  }
  return true;
}

export function butterflyCues(g,a,old,at){
  const s=g.sound,f=a.finger,t=a.time;
  if(f&&!a.depart){
    const dest=target(g.stage,f.dest.x,f.dest.y-.287);
    const dt=t-old;
    f.x=damp(f.x,dest.x,22,dt);f.y=damp(f.y,dest.y,22,dt);
    if(at(f.at+.494)){
      s.say('coo',.212,1.136);
      g.fx.spawn('heart',f.x,f.y+.119,1,.486);
    }
  }
  if(at(.251))s.clip('ruffle',.074,1.414);
  if(at(.57)&&!f)s.say('pi',.176,1.109);
  if(at(landing)&&!f)s.pop(1.72,.054,.102);
  if(at(a.sneeze-.604))s.puff(.078,2910,.167);
  if(at(a.sneeze-.134))s.say('achoo',.396,1.107);
  if(at(a.sneeze-.035)){
    const {x,y}=butterflyPoint(g);
    a.depart={x,y};
  }
  if(at(a.sneeze)){
    s.puff(.192,2461,.203);g.buzz(1);
    g.fx.spawn('cloud',g.shownX,1.01,6,.681);
    g.animator.jiggle(.87);g.feelings.notice('sneeze');
  }
  if(at(a.sneeze+.649))g.laugh(.33,.209);
}

export function butterflyPose(p,a,g,pair,smile,squeeze,surprise){
  const t=a.time,d=t-a.sneeze,target=flight(g,a),w=rise(t,.02,.28,a.sneeze+.897,a.finishAt);
  const watch=perched(a)*(1-ramp(-.65,-.18,d));
  const breathe=rise(d,-.766,-.321,-.162,-.032);
  const burst=bell(d,.046,.09),spring=bell(d,.312,.156),grin=rise(d,.435,.633,.876,1.216);
  const x=clamp((target.x-g.shownX)*.934,-1,1);
  const y=clamp((target.y-1.24)*1.3,-1,1);
  const follow=rise(d,.137,.474,.846,1.217);
  const interest=rise(t,.184,.441,1.708,2.218)*(1-transfer(a));
  const shiver=watch*(bell(t,2.122,.145)+bell(t,3.349,.155));
  p.gazeX=mix(p.gazeX,mix(x,a.side*.97,follow),w);
  p.gazeY=mix(p.gazeY,mix(y-.453*watch,.915,follow),w);
  p.converge=watch;
  p.turn=mix(p.turn,.198*p.gazeX,w);
  p.pitch=mix(p.pitch,-.125*p.gazeY-.233*breathe+.292*burst-.091*spring,w);
  p.tilt=mix(p.tilt,-.117*x+.052*a.side*watch+.024*shiver*sin(47*t)+.104*breathe-.077*burst,w);
  p.glint+=.361*w;
  p.blush+=.252*w;
  p.mouth=mix(p.mouth,.104+.09*shiver,watch);
  surprise(p,max(interest,breathe));
  p.open*=1-max(.275*shiver,rise(d,-.243,-.115,.193,.374));
  p.mouth+=.364*burst;
  p.puff=.191*watch+.332*breathe;
  squeeze(p,-.033*interest-.102*breathe+.179*burst-.056*spring+.024*grin*sin(d*22));
  pair(p,.254,-.286,.951,rise(t,.33,1.439,a.sneeze-.22,a.sneeze+.066));
  pair(p,1.018,-.196,.612,rise(d,-.165,.038,.206,.528));
  smile(p,grin,.618);
}
