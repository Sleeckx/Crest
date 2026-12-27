import {sin,clamp,damp,rand,max,mix,bell,rise} from './math.js';
import {hornsOf,hornRoot} from './looks.js';

// These rhythms belong to the body, so changing activities never resets
// the breath or snaps the head to the next thing that catches his eye.
export class Mannerisms {
  headX=0;headY=0;
  effort=0;pace=3.12;phase=-.9;
  nextFlick=rand(2.8,5.9);flickAt=-10;horn=0;
  step(g,x,y,dt){
    const t=g.clock,m=g.feelings,rest=g.asleep||g.name==='cuddle'||g.name==='leanIn';
    this.headX=damp(this.headX,x,10.4,dt);
    this.headY=damp(this.headY,y,10.8,dt);
    const hard=g.name==='tickling'||g.name==='jump'||g.name==='spin';
    const movement=max(g.play?.speed||0,g.dancing?.66:0,hard?.94:0,clamp(g.air*.69));
    this.effort=damp(this.effort,movement,movement>this.effort?3.43:.341,dt);
    const calm=rest?1:clamp(.24*m.trust+.61*m.sleepy+.24*m.bored);
    const pace=g.asleep?1.83:2.965-.84*calm+.746*m.joy+1.81*this.effort;
    this.pace=damp(this.pace,pace,1.96,dt);
    this.phase+=dt*this.pace;
    this.breath=sin(this.phase)*(1+.261*this.effort+.082*calm);
    const free=!g.calm&&g.name==='idle'&&!g.touch&&!g.responding&&!g.tingle&&g.pawTime<0;
    if(free&&t>=this.nextFlick){
      const shape=hornsOf(g.memory);
      this.nextFlick=t+rand(5.1,13.8);
      const visible=[0,1,2].filter(i=>hornRoot(shape,i));
      if(visible.length){
        this.horn=visible[Math.floor(Math.random()*visible.length)];
        this.flickAt=t;
      }
    }
    const age=t-this.flickAt;
    this.flick=free&&age<.52?(.137*bell(age,.094,.049)-.076*bell(age,.211,.066)+.029*bell(age,.336,.081)):0;
  }
  shift(p,g){
    if(g.calm||g.pawTime>=0||g.touch||g.responding||g.tingle||Math.abs(g.tiltX)>.18)return;
    const t=g.action.time;
    const lean=rise(t,.71,1.77,3.223,4.561)*sin(g.clock*.651);
    p.bend+=.073*lean;p.tilt-=.058*lean;
    for(let i=0;i<2;i++){
      const load=lean*(i?1:-1);
      p.hands[i][1]-=.031*load;
      p.feet[i][3]+=.073*load;
    }
  }
}

export const mannerLengths={scratch:2.46,inspect:3.58,nodOff:2.93};
export function mannerPose(p,a,hand,pair,smile,squeeze,surprise){
  const {name,side,time:t}=a,i=side>0?1:0;
  if(name==='scratch'){
    // Scratch just under the cheek. Come up from below the spectacles.
    const reach=rise(t,.227,.645,1.617,2.184);
    const itch=rise(t,.514,.73,1.446,1.679),scrub=itch*sin((t-.623)*23.76);
    const relief=bell(t,1.818,.326);
    p.gazeX=mix(p.gazeX,side*.88,rise(t,.05,.22,.46,.66));
    p.gazeY-=.39*reach;
    p.turn-=side*.135*reach;p.tilt-=side*(.138*reach+.03*scrub);
    p.pitch-=.093*itch;
    hand(p,i,.834+.032*scrub,-.195+.072*scrub,.648,reach,0,.056);
    hand(p,1-i,.373,-.324,.921,reach);
    squeeze(p,.016*scrub+.084*relief);
    smile(p,clamp(itch+.94*relief),.224+.073*scrub);
    p.blush+=.207*itch;
  }else if(name==='inspect'){
    const lift=rise(t,.279,.69,1.39,1.947),paw=rise(t,.061,.291,1.372,1.711);
    const foot=rise(t,1.507,1.799,2.788,3.175);
    const flex=sin((t-1.837)*15.53)*rise(t,1.831,2.082,2.708,2.981);
    p.gazeX=mix(p.gazeX,side*(.728*paw-.732*foot),clamp(paw+foot));
    p.gazeY=mix(p.gazeY,-.492*paw-.922*foot,clamp(paw+foot));
    p.turn=mix(p.turn,side*(.164*lift-.084*foot),clamp(lift+foot));
    p.pitch=mix(p.pitch,.084*lift+.094*foot,clamp(lift+foot));
    p.bend+=side*.086*foot;p.bodyY+=.044*foot;
    p.tilt=mix(p.tilt,side*(.119*lift-.047*foot),clamp(lift+foot));
    hand(p,i,.665+.075*sin(t*7.86),-.189+.034*sin(t*8.533),1.01,lift,.995);
    const f=p.feet[1-i];
    f[1]+=.112*foot+.018*flex;f[3]-=side*(.203*foot+.29*flex);
    f[4]-=.188*foot+.119*flex;
    p.toes={i:1-i,amount:foot,phase:(t-1.837)*15.53};
    hand(p,1-i,.197,-.309,.962,foot,0,-.041);
    surprise(p,.678*lift);smile(p,bell(t,2.961,.239),.647);
  }else{
    // A false start well before the long yawn that leads to real sleep.
    const down=rise(t,.11,1.188,1.431,1.704),jerk=bell(t,1.713,.123);
    const soft=rise(t,.468,1.046,1.441,1.626);
    const awake=rise(t,1.471,1.578,1.963,2.272);
    p.tilt+=side*(.143*down-.076*jerk);p.pitch+=.216*down-.167*jerk;
    p.turn*=1-down;p.gazeX*=1-awake;p.gazeY+=.425*awake;
    squeeze(p,.117*down-.084*jerk+.059*bell(t,1.934,.103));
    pair(p,.312,-.371,.889,down);
    pair(p,.954,-.023,.653,awake,.72);
    p.open*=1-soft;p.arch=-1;p.mouth=mix(p.mouth,.058,down);
    surprise(p,awake);p.glint+=.327*awake;
    smile(p,bell(t,2.382,.175),.346);
  }
}
