import {bell,clamp,mix,ramp,rise} from './math.js';
import {gameArt} from './play.js';
import {treats} from './memory.js';

const pictures={...gameArt,...Object.fromEntries(treats.map(t=>[t,t])),dance:'dance',sing:'dance'};

// Take a snapshot when he curls up. A change of date or another open
// window can't change the memory in a bubble that's already on screen.
export function dreamPlan(g,random=Math.random){
  const one=list=>list[Math.floor(random()*list.length)];
  const today=g.relationship?.today?.();
  const recent=[];
  const keep=id=>{
    if(typeof id==='string'&&Object.hasOwn(pictures,id)&&!recent.includes(id))recent.push(id);
  };
  if(today)for(let i=today.length-1;i>=0;i--)keep(today[i]);
  else if(g.clock-g.lastPlay<75)keep(g.lastGame);
  const event=recent[0],other=recent.length>1?one(recent.slice(1,5)):event;
  return {dreamAt:4.2+random()*1.08,event,dream:pictures[event]||one(['heart','star',g.memory.snack]),
    other,second:pictures[other]||'heart',giggle:one(['teehee','giggle','titter','chuckle'])};
}

// Two short, wordless dreams, with a quiet interval for the slipping toy.
// After the second one a manual nap stays peaceful until the player returns.
const nextDream=7.65,slipAt=4.37,laughAt=nextDream+.98;
export function dreamFrame(a){
  const age=a.time-a.dreamAt,later=age>=nextDream;
  const t=age-(later?nextDream:0);
  if(t<0||t>=4.03)return;
  return {t,art:later?a.second:a.dream,event:later?a.other:a.event,
    weight:rise(t,0,.53,3.126,4.03),later};
}

export function sleepingMotion(p,a,calm,squeeze){
  const age=a.time-a.dreamAt,t=age-slipAt,s=a.side;
  const power=calm?.57:1;
  if(t>=0&&t<3.12){
    // The toy slips first. A paw takes a moment to find it, scoops under
    // the belly and tugs it back into a two-paw hug before he settles.
    const slide=rise(t,.08,1.077,1.296,1.984);
    const reach=rise(t,.829,1.312,1.512,2.096);
    const hug=rise(t,1.431,1.988,2.225,3.095);
    const dip=bell(t,1.326,.353),nod=bell(t,2.208,.263);
    p.slip=power*slide;p.scoop=power*reach;
    p.bend+=s*power*.058*dip;p.turn+=s*power*.077*dip;
    p.tilt-=s*power*(.051*dip+.03*nod);
    p.pitch+=power*(.051*dip+.034*nod-.04*bell(t,1.824,.248));
    squeeze(p,power*(.029*dip-.027*bell(t,1.811,.273)+.028*nod));
    p.snug=clamp(p.snug+.96*hug);p.arch=mix(p.arch,1,hug);
    p.blush+=.292*hug;p.cheek+=.022*hug;p.mouth+=.102*dip+.089*hug;
  }
  const u=age-laughAt;
  if(u<-.49||u>1.92)return;
  // A soft peal followed by a smaller one. Each heel pivots in place as
  // the pad kicks forward.
  const smile=rise(u,-.457,.028,.858,1.88);
  const laugh=bell(u,.14,.103)+.78*bell(u,.394,.107)+.42*bell(u,.623,.118);
  p.arch=mix(p.arch,1,smile);p.smile+=.093*smile;
  p.mouth+=.112*smile+.281*laugh;p.blush+=.298*smile;
  p.snug=clamp(p.snug+.41*laugh);
  p.tilt+=s*power*.032*laugh;p.pitch-=power*.039*laugh;
  squeeze(p,power*(.024*laugh-.012*bell(u,.804,.19)));
  for(let i=0;i<2;i++){
    const side=i?1:-1,f=p.feet[i],near=s===side;
    const kick=power*(near?bell(u,.223,.171)+.47*bell(u,.786,.179):.71*bell(u,.503,.171));
    f[0]+=side*.039*kick;f[2]+=.062*kick;
    f[3]+=side*.267*kick;f[4]-=.261*kick;
  }
  if(!calm)p.toes={i:s>0?1:0,amount:.79*smile,phase:u*13.9};
}

// Eye contact arrives a beat before the happy rush of recognition.
export function wakingMotion(p,a,hand,pair,squeeze){
  const t=a.time,s=a.side;
  const stretch=bell(t,.476,.201),search=rise(t,.479,.744,1.028,1.34);
  const orient=rise(t,.638,.881,1.17,1.478);
  const find=rise(t,1.041,1.261,1.984,2.309);
  const beam=rise(t,1.325,1.483,1.731,1.979);
  const lean=rise(t,1.195,1.546,1.847,2.314);
  const nod=bell(t,1.28,.116)-.68*bell(t,1.519,.142)+.49*bell(t,1.816,.138);
  p.gazeX=mix(p.gazeX,s*.791*search,clamp(search+orient+find));
  p.gazeY=mix(p.gazeY,-.364*search+.106*find,clamp(search+orient+find));
  p.turn=mix(p.turn,s*.143*orient,clamp(orient+find));
  const specs=p.hat==='glasses';
  p.tilt+=s*((specs?.151:.203)*orient-.121*lean);
  p.pitch+=(specs?.025:.069)*orient+.061*nod;
  p.open=ramp(.553,.718,t)*(1-.967*beam)*(1+.158*find+.055*search);
  p.arch=mix(-1,1,ramp(1.11,1.314,t));
  p.mouth=mix(.097+.739*stretch+.186*search,.885,find);
  p.wide=mix(1-.27*stretch-.529*search,1.1,find);
  p.smile=mix(1-.872*stretch-.99*search,1,find);
  p.glint+=.39*find;p.blush+=.373*find;p.cheek+=.032*beam;
  squeeze(p,.048*orient+.087*nod);
  if(specs)pair(p,.834,-.118,1.153,stretch,1);
  else pair(p,1.046,.428,.431,stretch,1);
  hand(p,s>0?1:0,specs?.247:.583,specs?-.39:-.238,specs?.72:.916,orient,.213);
  pair(p,.958,.025+.166*beam,.699,lean,.949);
}

export function sleepSounds(g,a,at){
  const {side:s,dreamAt:d}=a;
  const audio=g.sound;
  if(a.name==='wake'){
    // A rub or tickle is already speaking for him.
    if(g.response?.rubbing||g.response?.pinch)return;
    if(at(.661))audio.say('mru',.102,.863);
    if(at(1.316)){
      audio.say('hello',.19,a.auto?.896:.857);
      g.fx.spawn('twinkle',g.x,1.57,5,.909);
      g.fx.spawn('heart',g.x-s*.507,1.512,2,.56);
    }
    return;
  }
  if(at(d+slipAt+.879))audio.clip('ruffle',.048,.82);
  if(at(d+slipAt+1.768))audio.clip('ruffle',.072,.938);
  if(at(d+slipAt+2.03))g.fx.spawn('heart',g.x+s*.402,1.49,1,.41);
  if(at(d+laughAt))audio.say(a.giggle,.112,.906);
  if(at(d+laughAt+.561))g.fx.spawn('heart',g.x-s*.49,1.485,1,.473);
}
