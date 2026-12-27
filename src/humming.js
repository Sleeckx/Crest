import {humPhrase,pitchAt,vocalSongs} from './singing.js';
import {bpm} from './jam.js';
import {TAU,bell,clamp,mix,rise,sin} from './math.js';

// During a quiet visit, hum one of four little extracts. No extra player,
// background track or companion instrument. Pause for the player's touch.
export function idleTune(g,random=g.chatter.random??Math.random){
  if(g.calm||!g.memory.music||g.feelings.tired||g.feelings.alone<17||
    g.clock<(g.chatter.nextHum??0)||g.clock<g.quietAfter||g.clock<g.tastingUntil+1)return;
  const choice=g.relationship?.favouriteSong;
  const favourite=vocalSongs.includes(choice)?choice:null;
  if(random()>=(favourite?.72:.312))return;
  const song=favourite||vocalSongs[Math.floor(random()*vocalSongs.length)];
  const choices=[0,1,2,3].filter(i=>i!==g.chatter.lastVerse);
  const verse=g.chatter.lastVerse=choices[Math.floor(random()*choices.length)];
  const tune=humPhrase(song,bpm[song]/60,verse);
  g.chatter.nextHum=g.clock+66+random()*48;
  g.nextChat=Math.max(g.nextChat,g.clock+tune.duration+8);
  return tune;
}

export function startHum(g,a){
  a.personal=true;
  a.start=.49;
  a.finishAt=a.start+a.tune.duration+.886;
  a.index=0;
}
export function humCues(g,a,at){
  if(!g.memory.music){g.sound.hush?.();a.finishAt=a.time;return}
  if(at(.241))g.sound.puff(.036,1342,.166);
  if(!a.started&&at(a.start)){
    a.started=true;
    const voice=g.sound.hum?.(a.tune);
    voice?.then?.(v=>{
      if(!v||g.action!==a)return;
      a.start=a.time;a.finishAt=a.start+a.tune.duration+.886;
    });
  }
  const elapsed=a.time-a.start;
  while(a.index<a.tune.notes.length&&elapsed>=a.tune.notes[a.index].time){
    if(a.index!==1)g.fx.spawn('dance',g.shownX+(a.index===0?1:-1)*a.side*1.261,1.653,1,.391);
    a.index++;
  }
}

export function humPose(p,a,hand,smile,squeeze){
  const {time:t,side,start,tune}=a;
  const i=side===1?1:0,age=t-start;
  const sway=sin(age*tune.tempo*TAU*.25-.51);
  const settle=rise(age,-.48,.08,tune.duration,tune.duration+.832);
  const breath=bell(age,-.197,.141);
  let voice=0,pitch=0,tap=0;
  for(const note of tune.notes){
    const u=age-note.time;
    tap+=bell(u,.041,.134);
    if(u<0||u>note.duration)continue;
    voice=rise(u,0,.112,note.duration-.105,note.duration);
    pitch=pitchAt(note.pitch,note.glides,u)/9*voice;
  }
  p.turn*=1-settle;p.gazeX*=1-settle;
  p.tilt+=side*(.136*sway+.046)*settle;
  p.bend+=side*.056*sway*settle;
  p.pitch-=.067*settle+.056*pitch-.044*tap;
  squeeze(p,.039*tap-.039*breath-.022*voice);
  const eyes=rise(age,-.16,.244,tune.duration-.214,tune.duration+.118);
  smile(p,eyes,.095);
  p.mouth=mix(p.mouth,.041+.042*voice+.014*sin(age*34),settle);
  p.glint+=.33*breath;p.blush+=.126*settle;
  hand(p,i,.694+.085*sway,-.145-.091*clamp(tap),.914,settle,.92);
  hand(p,1-i,.279,-.315+.028*sway,.929,settle);
  p.feet[1-i][3]+=side*.227*sway*settle;
  p.toes={i:1-i,amount:settle,phase:age*tune.tempo*TAU};
}
