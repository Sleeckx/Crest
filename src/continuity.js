import {clamp,max,abs} from './math.js';

// A gesture leaves an expectation for a few seconds. Only the same spot
// can fulfil it. Keep this on game time, and forget it on sleep or resume.
export class Continuity {
  constructor(random=Math.random){
    this.random=random;
    this.cooldown={};
    this.clear();
  }
  clear(){
    this.last=null;
    this.playful=0;
  }
  chance(kind,now,probability,wait){
    if(now<this.cooldown[kind]||this.random()>=probability)return false;
    this.cooldown[kind]=now+wait;
    return true;
  }
  recognise(now,d,action){
    const sameFoot=d.pad&&d.side===action.side;
    if(action.name==='encore'&&sameFoot&&action.time>=.57&&action.time<3.96){
      return 'again';
    }
    const last=this.last;
    if(!last||now-last.at>6)return;
    const sameSpot=last.pad?d.pad&&d.side===last.side:
      !d.pad&&!d.head&&abs(d.x-last.x)<.65&&abs(d.y-last.y)<.49;
    if(sameSpot&&last.tickled&&this.playful>1&&this.chance('expect',now,.88,2.4))return 'expect';
    if(action.name==='leanIn'&&!d.pad&&action.time>.21)return 'more';
  }
  remember(now,d,tickled){
    const last=this.last;
    if(tickled){
      const repeat=last?.tickled&&now-last.at<9&&last.pad===d.pad&&(!d.pad||last.side===d.side);
      this.playful=repeat?this.playful+1:d.laughs>1?2:1;
    }else this.playful=0;
    this.last={at:now,side:d.side,x:d.px,y:d.py,pad:d.pad,head:d.head,tickled,
      laughs:d.laughs,held:now-d.time,turns:d.turns,accepted:d.recognised==='again'};
    return this.last;
  }
  // Consider a related gesture before the independent reactions in Personality.
  // Never run an invitation over a new activity or a tired pet's nap.
  follow(g,a){
    const now=g.clock,m=g.feelings,last=a.stroke;
    if(g.calm||m.tired||g.air>0||g.touch||g.responding||g.events.controlsVisible?.())return;
    if(last&&last===this.last&&now-last.at<3){
      const strong=last.laughs>=2||last.turns>=3||last.held>1.17;
      if(last.tickled){
        if(last.pad&&!last.accepted&&this.chance('offer',now,clamp(.24+.27*m.joy+(strong?.37:0)),9)){
          return 'encore';
        }
        if(strong&&this.chance('burst',now,.26+.32*m.tickle,12))return 'holdLaugh';
      }else if(last.held>.58&&this.chance('nudge',now,.23+.42*m.trust+.193*(g.relationship?.trust??0),9)){
        return 'leanIn';
      }
    }
    if(['cheer','jump'].includes(a.name)&&m.joy>.59&&this.chance('distracted',now,.65*m.joy,18))
      return 'sidetracked';
    if(['sneeze','spin','hiccup','kiss','holdLaugh'].includes(a.name)&&
      this.chance('peek',now,a.name==='kiss'?.77:.19+.32*m.surprise,10))return 'flustered';
  }
}

export function reactionSounds(g,a,at){
  const s=g.sound;
  if(a.name==='encore'){
    if(at(.34))s.clip('ruffle',.072,1.14);
    if(at(1.05))s.say('again',.255,1.067);
    if(at(3.88))s.thump(.115);
  }else if(a.name==='leanIn'){
    if(at(.61))s.say('mru',.208,.972);
    if(at(1.56))s.clip('coo',.092,1.07);
  }else if(a.name==='holdLaugh'){
    if(at(.24))s.puff(.036,970,.212);
    if(at(1.029)){g.laugh(.87,.317);g.animator.jiggle(.86)}
    if(at(1.47))s.thump(.24);
  }else if(a.name==='flustered'){
    if(at(.42))s.clip('ruffle',.081,1.18);
    if(at(1.23))s.say('pi',.164,1.097);
  }else if(a.name==='sidetracked'){
    if(at(.16))s.say('ki',.23,1.14);
    if(at(1.18))s.say('pu',.178,.92);
    if(at(2.04))g.laugh(.39,.224);
  }
  if(a.name==='land'&&a.check&&at(.583)){
    g.laugh(.49,.275);g.animator.jiggle(.44);
  }
  if(a.name==='tickle'&&a.recover){
    const stop=max(.37,a.breath);
    if(at(stop+.02))s.puff(.052,765,.196);
    if(a.chuckle&&at(stop+.32))g.laugh(.26,.177);
  }
}
