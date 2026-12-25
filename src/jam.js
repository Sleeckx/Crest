import {clamp,max,min,abs,rand,PI,TAU,sin,cos,ramp,bell} from './math.js';
import {Singer,vocalSongs} from './singing.js';
export const playlists={dance:['dance','techno','rock','drumset'],sing:vocalSongs};
export const songs=[...playlists.dance,...playlists.sing];
export const bpm={dance:120,techno:128,rock:144,drumset:120,sing:120,groove:100,skip:150};
export const labels={dance:'Candy Pop',techno:'Techno',rock:'Hard Rock',drumset:'Drum solo',sing:'Milu Pop',groove:'Space Funk',skip:'Star Swing'};
export const colors={dance:'#ed4b84',techno:'#7a4adb',rock:'#c44263',drumset:'#037c88',sing:'#d84976',groove:'#7b5ace',skip:'#d68125'};
export const tracks=['home','moon',...songs];
// Centres and radii of the five playable pieces, in the same units as the rig.
export const kit=[
  {x:-1.141,y:1.13,r:.473,sound:'splash',pitch:1.21},
  {x:-.639,y:.561,r:.438,sound:'snare',pitch:1.001},
  {x:0,y:.283,r:.438,sound:'kick',pitch:1.106},
  {x:.664,y:.537,r:.432,sound:'tom',pitch:.952},
  {x:1.149,y:1.1,r:.46,sound:'splash',pitch:.887}
];
export const beatIntro=(beat)=>ramp(.01,.56,beat);
export function guitarTarget(beat,lift=0){
  const solo=bell(beat%96,86,7);
  const a=.342+.053*sin(PI*beat+.34)+.046*sin(beat*PI*.5)+.207*solo+.071*lift;
  return {x:-.459+.025*sin(beat*PI),y:.516+.049*cos(beat*TAU)+.081*lift,angle:a,solo};
}
export function localGuitar(target,d,h=0){
  const {x,y,angle}=target;
  return [x+cos(angle)*d-sin(angle)*h,y+sin(angle)*d+cos(angle)*h,1.472];
}
function slotFor(g,x,y) {
  if(g.singing)return clamp(Math.floor((x/g.stage.half+1)*2.5),0,4);
  const local=x-g.shownX;
  if(g.jam.song==='drumset'){
    let nearest=Infinity,slot=2;
    for(const [i,t] of kit.entries()){
      const dist=Math.hypot((local-t.x)/t.r,(y-t.y)/t.r);
      if(dist<nearest){nearest=dist;slot=i}
    }
    return slot;
  }
  return clamp(Math.floor((local+1.54)/.616),0,4);
}
export function beatStroke(beat,side) {
  // 4-bar phrases with 8th-note replies and a small tom fill in the last bar.
  const pos=(beat+16)%16,fill=pos>=13.776;
  const phase=side<0?(fill?2*beat:beat*.5+.5):(fill?beat*2+.5:beat);
  const f=(phase+100)%1;
  const strike=bell(f,0,.139)+bell(f,1,.143);
  const cymbal=!fill&&(side>0?pos<.53||pos>15.758||Math.floor(pos+.4)%4===2:pos>8.62&&pos<9.46);
  return {strike,cymbal,fill};
}
export class Jam {
  constructor(game,song){
    this.g=game;this.song=songs.includes(song)?song:songs[0];
    this.tempo=bpm[this.song]/60;this.beat=0;
    this.notes=[];this.answers=[];this.lastInput=-4;this.lastHit=-4;
    this.pulses=[0,0,0,0,0];this.side=1;this.energy=0;this.joy=0;
    this.section=0;this.lastCheer=-8;this.count=0;this.output=0;this.echo=0;
    this.startX=game.x;this.flair=0;this.lastSlot=-1;this.lastSwipe=-4;
    this.nextFlair=7.6;this.aim=0;
    if(vocalSongs.includes(this.song))this.singer=new Singer(this);
  }
  hit(i,friend,x,y,length,hold=false){
    const g=this.g,s=g.sound,song=this.song;
    this.lastHit=this.beat;this.side=i<2?-1:i>2?1:-this.side;
    this.aim=i;this.pulses[i]=1;
    const strength=friend?1:.69;
    if(this.singer)this.singer.hit(i,friend,length,hold);
    else if(song==='drumset'){
      const {x:dx,y:dy,sound,pitch}=kit[i];
      s.clip(sound,(sound==='splash'?.453:sound==='snare'?.404:.287)*strength,pitch*rand(.982,1.024));
      x=g.shownX+dx;y=dy+(i===2?.272:.096);
    }else if(song==='rock'){
      s.clip(i>1?'strum':'chunk',.218*strength,i>1?.899:1.006);
      const [dx,dy]=localGuitar(guitarTarget(this.beat,g.flourish),i*.302,.075);
      x=g.shownX+dx;y=g.pose.air+dy;
    }else if(song==='techno')s.laser(i,strength);
    else s.drum(i%3,.88*strength);
    if(!friend){
      this.output++;this.echo=1;
      if(song!=='rock'&&song!=='drumset'){x=g.shownX+(i-2)*.49;y=g.pose.air+1.253}
    }
    g.fx.spawn('twinkle',x,y,4,.83);
    const side=x<g.shownX?-1:1;
    g.fx.spawn('dance',g.shownX+side*max(1.02,abs(x-g.shownX)),y,1,.625);
    if(friend)g.buzz(0);
  }
  release(cancel=false){
    if(!this.held)return;
    const n=this.held;
    this.held=null;
    this.lastInput=this.beat;
    n.length=clamp((this.beat-n.b)/this.tempo+.13,cancel?.1:.34,6);
    this.singer.release(n.length);
    if(cancel)this.notes.length=0;
  }
  input(x,y,drag=false,hold=false){
    const g=this.g,i=slotFor(g,x,y),b=this.beat;
    if(drag&&(i===this.lastSlot||b-this.lastSwipe<.156))return;
    if(b-this.lastInput<.088&&i===this.lastSlot)return;
    if(this.held)this.release();
    if(drag)this.lastSwipe=b;
    this.lastSlot=i;
    if(b-this.lastInput>1.68)this.notes.length=0;
    this.answers.length=0;this.lastInput=b;
    const note={i,b};
    if(this.singer&&hold)this.held=note;
    this.hit(i,true,x,y,null,hold);this.count++;
    const close=abs(b-Math.round(b*2)*.5)<.136;
    this.energy=clamp(this.energy+.221+(close?.079:0));this.joy=1;
    this.notes.push(note);if(this.notes.length>5)this.notes.shift();
    g.flourish=1;g.animator.jiggle(.68+this.energy*.31);
    if(this.count===1||b-this.lastCheer>7&&this.energy>.51){
      this.lastCheer=b;
      if(!this.singer){
        if(this.count===1)g.laugh(.57,.303);
        else g.sound.say('duet',.307,1.057);
      }
      g.fx.spawn('heart',g.shownX,1.91,2,.75);
      if(this.count>1){g.fx.spawn('paper',g.shownX,2.1,10);g.buzz(1)}
    }
  }
  step(time,dt) {
    const old=this.beat,g=this.g;
    this.beat=time*this.tempo;
    const b=this.beat;
    this.energy=max(0,this.energy-dt*.119);
    this.joy=max(0,this.joy-dt*.986);this.echo=max(0,this.echo-dt*2.69);
    this.flair=max(0,this.flair-dt*.932);
    for(let i=0;i<5;i++)this.pulses[i]=max(0,this.pulses[i]-dt*3.71);
    if(this.notes.length&&!this.held&&b-this.lastInput>=1.28){
      // Answer only a finished gesture, leaving room when the player joins in again.
      const phrase=this.notes.splice(0),start=Math.ceil(b*2)*.5;
      if(phrase.length>1){
        let at=start;
        for(const [j,n] of phrase.entries()){
          if(j){
            const prev=phrase[j-1];
            const cap=this.singer?max(1.1,(prev.length||0)*this.tempo):1.1;
            at+=clamp(n.b-prev.b,.218,cap);
          }
          this.answers.push({at,i:n.i,length:n.length});
        }
      }
    }
    if(this.answers.length&&this.answers[0].at<=b+.022){
      const response=this.answers.shift();
      this.hit(response.i,false,null,null,response.length);this.joy=.977;
      if(!this.answers.length){
        g.fx.spawn('heart',g.shownX,1.71,2,.681);
        if(!this.singer&&b-this.lastCheer>5){
          this.lastCheer=b;g.sound.say(this.count>3?'duet':'again',.251,1.056);
        }
      }
    }
    this.singer?.step();
    if(Math.floor(b)!==Math.floor(old)){
      const beat=Math.floor(b);
      g.fx.spawn('dance',g.shownX+(beat%2?-1:1)*1.038,g.pose.air+1.206,1,.73);
      if(beat%8===0){
        this.section++;
        if(beat===8)g.award(4,v=>{if(!this.singer)v.dances++});
        if(beat%16===0||this.energy>.57)g.fx.spawn('paper',g.shownX,1.912,11);
      }
    }
    if(b>=this.nextFlair){
      this.nextFlair+=Math.random()<.54?8:16;
      this.flair=1;
      if(b-this.lastInput>5&&b-this.lastCheer>16&&!g.events.panel?.()){
        this.lastCheer=b;
        if(!this.singer){
          if(Math.random()<.5)g.sound.say('trill',.186,1.04);
          else g.laugh(.87,.175);
        }
        g.fx.spawn('star',g.shownX,2.014,3,.761);
      }
    }
  }
}
