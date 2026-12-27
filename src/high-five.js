import {abs,bell,clamp,hypot,mix,ramp,rise,sin} from './math.js';
import {solveRig,projectPoint,padDepth,padScale} from './rig.js';

export const fiveLengths={highFive:4.08,fiveHit:1.26};

// The first win of each visit gets a turn. A missed invitation never
// starts play or asks again. Only an actual slap can earn the other paw.
export function fiveOffer(g,hit){
  if(g.feelings.tired||g.feelings.fatigue>.98||g.air||g.touch||g.response||g.tingle||
    g.driver!==null||g.treats.length||g.peek.held||g.peek.waiting.size||
    g.events.panel?.()||g.events.controlsVisible?.())return;
  const c=g.continuity;
  let side;
  if(hit){
    side=-hit.side;
    if(hit.second||g.calm||g.stage.half-side*g.x<1.76||!c.chance('otherPaw',g.clock,.178,59))return;
  }else{
    if(g.name!=='watch'||g.mode==='bath'||!g.gameActive||!(g.score>0))return;
    const chance=c.cooldown.highFive===undefined?1:.287+.18*g.feelings.joy;
    if(!c.chance('highFive',g.clock,chance,22))return;
    side=abs(g.x)>.069?-Math.sign(g.x):c.random()<.5?-1:1;
  }
  // Give the last bite in Cravings time to finish its little call.
  return {auto:true,personal:true,side,second:!!hit,askAt:Math.max(.677,g.tastingUntil-g.clock+.026)};
}

function padPoint(g){
  const {side,time}=g.action;
  if(time<.34)return; // The outgoing game pose may have both paws up.
  const p=solveRig(g.pose),i=side>0?1:0;
  if(padScale(p,i)<.104)return;
  const arm=p.arms[i],[x,y]=arm.b;
  const q=projectPoint(p,x,y,padDepth(arm));
  return {x:g.shownX+q.x*g.petScale,y:g.pathY+p.air+q.y*g.petScale};
}

export function tapFive(g,x,y){
  const pad=padPoint(g);
  if(!pad||hypot(x-pad.x,y-pad.y)>clamp(23/g.stage.u,.275,.388)*g.petScale)return false;
  const {side,second}=g.action;
  g.attend();
  g.firstTap=false;
  g.begin('fiveHit',{side,second,personal:true,auto:true});
  // A soft low pat under the brief snap of the two paws meeting.
  g.sound.pop(second?.93:.84,.117,.086,true);
  g.sound.puff(.204,1870,.064);
  g.sound.puff(.111,708,.094,.009);
  g.buzz(1);
  g.fx.spawn('ring',pad.x,pad.y,1,.61);
  g.fx.spawn('twinkle',pad.x,pad.y,g.calm?2:5,.514);
  g.feelings.add('joy',.32);g.feelings.add('trust',.119);
  return true;
}

export function fiveCues(g,a,at){
  if(a.name==='highFive'&&at(a.askAt)){
    g.sound.say(a.second?'again':'ask',.236,a.second?1.179:1.102);
    const pad=padPoint(g);
    if(pad)g.fx.spawn('twinkle',pad.x,pad.y+.166,2,.334);
  }
  if(a.name==='fiveHit'){
    if(at(.169))g.laugh(a.second?.83:.651,.311);
    if(at(.254))g.fx.spawn('heart',g.shownX-.547*a.side,1.767,2,.704);
    if(!g.calm&&at(.572))g.sound.thump(.19);
  }
}

export function fivePose(p,a,calm,hand,smile,squeeze,arc){
  const {side,time:t}=a,i=side>0?1:0;
  // Sweep out below the cheek before raising the pad. Reverse this arc
  // on the way home so the paw never cuts through the side of the face.
  const offer=a.name==='highFive';
  const reach=offer?rise(t,.161,.505,3.456,3.932):1-ramp(.608,1.014,t);
  const raise=offer?rise(t,.293,.578,3.33,3.721):1-ramp(.474,.853,t);
  const lift=offer?bell(t,.566,.097)+.763*bell(t,2.273,.139):0;
  const bounce=calm?0:lift;
  const recoil=offer?0:bell(t,.139,.089);
  const hop=offer?0:arc(t,.157,.415);
  const y=p.hat==='phones'?.296:.366;
  hand(p,i,1.097+.041*hop,-.309+(y+.309)*raise+.052*bounce-.104*recoil,
    .765-.12*recoil-.073*(1-raise),reach,raise,-.014);
  hand(p,1-i,.279,-.337,.94,reach);
  if(offer){
    const peek=rise(t,.18,.39,.607,.846)+rise(t,1.891,2.079,2.268,2.569);
    const ask=bell(t,.927,.176)+.54*bell(t,2.583,.236);
    p.gazeX=mix(p.gazeX,side*.959*peek,reach);
    p.gazeY=mix(p.gazeY,.146+.19*peek,reach);
    p.turn=mix(p.turn,side*(.107*peek-.084),reach);
    p.tilt=mix(p.tilt,side*(.088+.053*ask-.054*peek),reach);
    p.pitch=mix(p.pitch,-.046-.037*ask,reach);
    p.mouth=mix(p.mouth,.246+.387*ask,raise);
    p.wide-=.264*ask;
    p.open+=.111*raise;p.glint+=.273*raise;p.blush+=.19*reach;
    squeeze(p,.061*bell(t,.258,.142)-.028*bounce+.048*bell(t,3.698,.136));
    smile(p,rise(t,3.459,3.61,3.746,3.957),.534);
  }else{
    const settle=bell(t,.61,.09),joy=rise(t,.042,.154,.594,.86);
    p.air+=.173*hop;
    p.tilt=mix(p.tilt,side*(.076-.175*recoil+.092*hop),reach);
    p.turn=mix(p.turn,-side*.095,reach);
    p.pitch+=.076*recoil-.095*hop;
    // Curl the other paw in to the chest, even when pressed against a
    // wall. Another overhead wave here could reach outside a narrow phone.
    hand(p,1-i,.199,-.256+.068*hop,.992,rise(t,.172,.349,.53,.895),0,-.045);
    squeeze(p,.118*recoil-.077*hop+.115*settle);
    p.feet[i][3]+=side*.227*hop;
    p.feet[1-i][3]-=side*.144*hop;
    p.glint+=.24*joy;p.blush+=.28*joy;
    smile(p,joy,.835+.094*sin(t*24));
  }
}
