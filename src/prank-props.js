import {PI,bell,clamp,max,mix,ramp,rise,sin,cos} from './math.js';
import {bellyPoint} from './rig.js';

// Neither trick invents a real snack, a bond point or a second plush.
// Both props move with the solved paw.
export const propLengths={hideSweet:5.594,perchToy:5.892};
const launch=1.311,land=2.035,slip=3.664,catchAt=4.344;
const rampTime=(a,b,t)=>clamp((t-a)/(b-a));
const wrap=t=>rise(t,1.481,2.052,3.336,3.876);
const stash=t=>1-rise(t,.243,.814,4.638,5.224);
const pocket=t=>1-rise(t,.369,.887,4.986,5.548);

export function propSounds(g,a,at){
  const s=g.sound;
  if(a.name==='hideSweet'){
    if(at(.423)||at(1.697)||at(3.622)||at(4.898))s.clip('ruffle',.092,1.125);
    if(at(.876))s.say('mmm',.183,1.162);
    if(at(1.525))s.pop(1.49,.077,.113);
    if(at(2.626))s.say('pu',.157,1.072);
    if(at(3.99))g.laugh(.47,.218);
  }else if(a.name==='perchToy'){
    if(at(.416)||at(5.261))s.clip('ruffle',.091,1.127);
    if(at(launch))s.puff(.078,988,.216);
    if(at(land)){s.thump(.273);g.animator.jiggle(.419)}
    if(at(2.824))s.say('mru',.138,1.261);
    if(at(slip))s.clip('peep',.138,1.113);
    if(at(catchAt)){s.thump(.327);g.animator.jiggle(.383)}
    if(at(catchAt+.151))g.laugh(.616,.231);
  }
}

// Roll the shoulder behind the hip. The paw moves around the outside of
// the fleece even on the way back in, when the head turns to the player.
function reachBehind(p,i,phase,show,hand){
  const across=sin(PI*phase);
  const low=p.hat==='phones'?ramp(.016,.372,phase):0;
  hand(p,i,.834+.229*phase+(.296+.106*low)*across,-.216+.04*phase-.247*low,.847-1.352*phase,show,0,.059+.119*phase);
}
export function propPose(p,a,hand,pair,smile,squeeze,surprise){
  const {name,side,time:t}=a,i=side>0?1:0;
  if(name==='hideSweet'){
    const behind=wrap(t),hide=max(behind,stash(t)),show=rise(t,.021,.236,5.251,5.541);
    const spot=rise(t,.147,.463,1.121,1.475);
    const gasp=rise(t,1.288,1.449,1.65,1.933);
    const hush=rise(t,1.814,2.189,3.191,3.703),glance=rise(t,2.508,2.697,2.942,3.119);
    const laugh=rise(t,3.831,4.048,4.371,4.761);
    const rock=sin((t-3.885)*20.024)*laugh;
    p.prop={name,side,hide,scale:rise(t,.181,.299,5.146,5.276)};
    p.tilt=mix(p.tilt,side*(.139*spot-.072*hush+.048*rock),show);
    p.turn=mix(p.turn,side*(.173*spot+.426*hide),show);
    p.pitch=mix(p.pitch,.016*spot-.081*hush,show);
    p.bend-=side*(.057*behind+(p.hat==='phones'?.172:.072)*sin(PI*hide));
    p.gazeX=mix(p.gazeX,side*(.88*spot-.671*hush+.551*glance),show);
    p.gazeY=mix(p.gazeY,.551*hush-.143*spot-.362*glance,show);
    p.mouth=mix(p.mouth,.124,clamp(hush+.61*spot));
    p.wide-=.277*hush;
    p.blush+=.367*behind;
    p.puff=.304*hush;
    p.glint+=.336*hush;
    p.open+=.061*hush;
    surprise(p,gasp);
    smile(p,laugh,.748+.079*rock);
    squeeze(p,.043*spot-.077*gasp+.039*rock);
    reachBehind(p,i,hide,show,hand);
    hand(p,1-i,.234,-.254,.96,show);
    hand(p,1-i,.234,-.263,.981,hush);
  }else{
    const show=rise(t,.027,.293,5.59,5.864);
    const gather=rise(t,.213,.768,1.318,1.768);
    const crouch=bell(t,.994,.154),toss=rise(t,1.018,launch,launch+.063,1.792);
    const impact=bell(t,land+.061,.094);
    const watching=rise(t,1.247,1.543,4.046,4.386);
    const balance=rise(t,1.761,2.229,3.549,4.225);
    const flutter=sin((t-land)*6.441)*balance;
    const topple=rise(t,3.251,slip,3.79,4.279);
    const catchIt=rise(t,3.665,4.101,4.917,5.201);
    const delight=rise(t,4.416,4.609,4.914,5.23);
    const relieved=bell(t,catchAt+.095,.123);
    const hide=pocket(t),fetch=hide*show;
    p.prop={name,side,t,who:a.toy,flutter,topple,hide};
    p.gazeX=mix(p.gazeX,side*(.914*gather-.617*flutter-.862*catchIt),show);
    p.gazeY=mix(p.gazeY,.979*watching,show);
    p.pitch=mix(p.pitch,-.143*watching,show);
    p.bend+=side*(.084*gather+.11*flutter-.072*topple-.054*catchIt-(t<2?.193:-.179)*sin(PI*hide));
    p.turn=mix(p.turn,side*(.106*gather-.136*catchIt),show);
    p.turn=mix(p.turn,(t<2?1:-1)*side*.489,fetch);
    p.tilt=mix(p.tilt,side*(.156*flutter+.15*topple+.073*toss-.126*catchIt),show);
    squeeze(p,.114*crouch-.053*toss+.079*impact+.084*relieved);
    p.mouth=mix(p.mouth,.154,balance);
    p.glint+=.247*watching;
    surprise(p,clamp(.431*toss+.477*watching+.513*topple));
    pair(p,.992,-.091,.687,balance,.742);
    hand(p,i,1.062,-.275,.623,gather);
    hand(p,i,1.093,.138,.744,toss);
    hand(p,1-i,1.052,.112-.112*relieved,.776,catchIt);
    hand(p,1-i,.912,-.139,.866,delight);
    if(t<1.084)reachBehind(p,i,hide,show*(1-ramp(.758,1.063,t)),hand);
    if(t>4.834)reachBehind(p,1-i,hide,show*ramp(4.834,5.084,t),hand);
    smile(p,delight,.746);
  }
}

// Base contact follows the curved crown, with a higher support for the
// pointy winter hats. The plush sits just in front of a centre horn.
function seat(p,prop){
  const warm=p.hat==='santa'||p.hat==='elf';
  const x=warm?(p.hat==='santa'?.296:-.349):0;
  const [u,v,w]=bellyPoint(p,x,warm?1.574:.943,warm?0:.243);
  const tilt=.462*p.tilt+prop.side*(.176*prop.flutter+.281*prop.topple);
  const pivot=.267*.887;
  return {x:u-pivot*sin(tilt),y:v+pivot*cos(tilt),z:w,tilt};
}
function paw(p,sign){
  const [x,y,z]=bellyPoint(p,...p.arms[sign>0?1:0].b);
  return {x:x+.054*sign,y:y+.372,z:z+.055,tilt:-sign*.131};
}
function flight(from,to,v,lift,direction){
  const arc=4*v*(1-v);
  return {x:mix(from.x,to.x,v),y:mix(from.y,to.y,v)+lift*arc,z:mix(from.z,to.z,v)+.198*arc,
    tilt:mix(from.tilt,to.tilt,v)-direction*.371*arc};
}
export function heldProp(p){
  const prop=p.prop;
  if(!prop)return;
  const {side,t,hide}=prop;
  const clear=(p.hat==='phones'?.226:.048)*sin(PI*hide);
  if(prop.name==='hideSweet'){
    const [x,y,z]=bellyPoint(p,...p.arms[side>0?1:0].b);
    return {x:x+side*(mix(.178,-.051,hide)+.26*clear),y:y+.179,z:z+mix(.128,-.315,hide),
      tilt:side*(.638+.427*hide)+p.tilt,scale:prop.scale,hidden:hide>.88};
  }
  const who=prop.who,anchor=seat(p,prop);
  const up=rampTime(launch,land,t),down=rampTime(slip,catchAt,t);
  let pose;
  if(t<launch||t>catchAt){
    const sign=t<launch?side:-side;
    pose=paw(p,sign);
    pose.x+=sign*(clear-.151*hide);pose.y-=.275*hide;pose.z-=.439*hide;
    pose.tilt-=sign*.403*hide;
  }else if(t<land){
    const hand=paw(p,side),w=ramp(.031,.208,up),ready=ramp(.658,.961,up);
    const from={x:mix(hand.x,side*1.229,w),y:mix(hand.y,1.572,w),z:mix(hand.z,.665,w),tilt:hand.tilt};
    const warm=p.hat==='santa'||p.hat==='elf';
    const to={...anchor,y:mix(warm?2.798:2.156,anchor.y,ready)};
    pose=flight(from,to,up,warm?.64:.652,side);
  }else if(t>slip){
    const hand=paw(p,-side),w=ramp(.372,.819,down);
    const to={x:mix(-side*1.21,hand.x,w),y:mix(1.569,hand.y,w),z:mix(.746,hand.z,w),tilt:hand.tilt};
    pose=flight(anchor,to,down,.214,side);
  }else pose=anchor;
  const bounce=bell(t,land+.157,.071);
  pose.y+=.061*bounce;
  pose.tilt+=side*.144*bounce;
  const scale=.887*rise(t,.266,.402,5.516,5.625);
  return {...pose,scale,who,hidden:hide>.816};
}
