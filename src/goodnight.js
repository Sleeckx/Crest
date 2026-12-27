import {clamp,cos,mix,ramp,rise,sin} from './math.js';
import {solveRig} from './rig.js';

// He always asks on the first chosen nap of a visit. An unprompted
// bedtime is a surprise and never uses up that first invitation.
export function offerGoodnight(g,auto=false){
  const c=g.continuity;
  if(auto)return c.random()<.36;
  return c.chance('goodnight',g.clock,c.cooldown.goodnight===undefined?1:.42,9);
}

const ready=3.67,waitUntil=7.213,contact=.782;
export function invite(a){
  a.goodnight={answer:waitUntil,accepted:false};
  // Both dream bubbles and the soft giggle still have time to finish.
  a.dreamAt+=5.119;
  a.duration=Math.max(a.duration,a.dreamAt+11.926);
}

// Project the forehead of the actual plush, including its little
// sideways tilt and the squash of a hug. Coordinates match Game.down.
export function forehead(g){
  const p=solveRig(g.pose),f=p.friend;
  if(!f)return;
  const size=1.106*p.plush,up=.225*size*(1+.064*p.snug),front=.136*size;
  const pitch=.061,yaw=-.106*p.toySide;
  const u=-up*sin(f.tilt),v=up*cos(f.tilt);
  const depth=sin(pitch)*v+cos(pitch)*front;
  const x=f.x+cos(yaw)*u+sin(yaw)*depth;
  const z=f.z+cos(yaw)*depth-sin(yaw)*u;
  const y=f.y+cos(pitch)*v-sin(pitch)*front;
  return {x:g.shownX+g.petScale*(cos(p.spin)*x+sin(p.spin)*z),y:g.pathY+p.air+g.petScale*y};
}

function smooch(g,at,copy){
  const s=g.sound;
  s.puff(.036,1570,.078);
  s.pop(copy?1.493:1.689,copy?.094:.079,.105);
  s.pop(copy?1.071:1.218,.044,.069,true,.057);
  g.fx.spawn(copy?'kiss':'heart',at.x,at.y,1,.6);
  if(!copy)g.buzz(0);
}

export function kissPlush(g,x,y){
  const {time:t,goodnight:n}=g.action;
  if(!n||t<ready||t>=n.answer+(n.accepted?1.548:0))return false;
  const at=forehead(g);
  if(!at)return false;
  const radius=clamp(23/g.stage.u,.271,.334);
  if(Math.hypot(x-at.x,y-at.y+.044)>radius)return false;
  if(!n.accepted){
    n.accepted=true;
    n.answer=t+.147;
    g.firstTap=false;
    g.action.dreamAt-=Math.max(0,waitUntil-n.answer);
    smooch(g,at,false);
  }
  // Holding a kiss or tapping the same toy again is still a kiss.
  return true;
}

export function goodnightCues(g,a,at){
  const n=a.goodnight,t=a.time;
  if(t>n.answer+1.79)return false;
  if(!n.accepted){
    if(at(3.83))g.sound.clip('peep',.059,.949);
    if(at(4.004))g.sound.clip('peep',.048,1.238);
    if(at(4.127)||at(5.93)){
      const tip=forehead(g);
      if(tip){
        g.fx.spawn('ring',tip.x,tip.y,1,.476);
        g.fx.spawn('heart',tip.x,tip.y,1,.426);
      }
    }
  }
  if(at(n.answer+contact)){
    const tip=forehead(g);
    if(tip)smooch(g,tip,true);
  }
  if(at(n.answer+1.268))g.sound.clip('ruffle',.057,.812);
  return t>2.91;
}

export function offerPlush(p,a,calm,squeeze){
  const t=a.time,n=a.goodnight,s=a.side,r=t-n.answer;
  if(t<=3.06||r>=1.841)return;
  // The head starts rising while the eyes are still closed. Glance
  // down at the toy twice, then lean in as the paws lift its forehead.
  const ask=rise(t,3.064,3.998,n.answer+.035,n.answer+.558);
  const show=rise(t,3.262,4.087,n.answer+.796,n.answer+1.56);
  const look=rise(t,3.17,3.39,3.766,4.139)+rise(t,5.118,5.413,5.712,6.115);
  const dip=rise(r,.078,.647,.956,1.469);
  const kiss=rise(r,.366,.635,.83,1.094);
  const smile=rise(r,.908,1.163,1.454,1.841);
  const joy=n.accepted?rise(r,-.147,.071,.132,.397):0;
  const lift=show*(.087*sin((t-4.1)*4.1)*ask+.167*joy);
  const motion=calm?.52:1;
  const blink=rise(t,4.815,4.898,4.941,5.066);
  const eyes=rise(t,3.54,3.781,n.answer+.231,n.answer+.42);
  p.open=mix(p.open,(1-blink)*(.977+.12*joy),eyes);
  p.arch=mix(p.arch,-1,ask);p.arch=mix(p.arch,1,clamp(dip+smile));
  p.gazeY=mix(p.gazeY,-.247-.66*look,ask);
  p.gazeX=mix(p.gazeX,s*.112*look,ask);
  p.glint+=.259*ask;p.blush+=.196*ask+.441*joy+.347*smile;
  p.mouth=mix(p.mouth,.319+.12*joy,ask);
  p.mouth=mix(p.mouth,.21,kiss);p.wide=mix(p.wide,.408,kiss);
  p.smile=mix(p.smile,.083,kiss);
  p.mouth+=.163*smile;
  p.turn=mix(p.turn,0,show);
  p.tilt=mix(p.tilt,s*.062*motion*ask,show);
  p.pitch=mix(p.pitch,motion*(.054*look*ask+.089*dip-.071*joy-.089*ask),show);
  p.bend*=1-show;
  squeeze(p,(p.height-1.055)*show-motion*(.047*joy+.033*lift)+.034*dip);
  p.snug=mix(p.snug,.14+.335*dip+.451*smile,show);
  p.offer=show;
  p.offerY=show*(.016+.124*dip+motion*(.023*look*ask+lift*.298));
}
