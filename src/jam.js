import {clamp,max,min,abs,rand,PI,TAU,sin,cos,ramp,bell,mix,damp} from './math.js';
import {guitarPhrase,guitarPick} from './guitar.js';
import {Singer,vocalSongs} from './singing.js';
import {kit,Drummer,padAt} from './drums.js';
export const guitarSongs=['rock','adios','pretender'];
export const playlists={dance:['dance','techno','drumset',...guitarSongs],sing:vocalSongs};
export const songs=[...playlists.dance,...playlists.sing];
export const bpm={dance:120,techno:128,rock:144,adios:114,pretender:89,drumset:120,sing:120,groove:100,skip:150};
export const labels={dance:'Candy Pop',techno:'Techno',rock:'Hard Rock',adios:'Adios',pretender:'The Pretender',drumset:'Drum solo',sing:'Milu Pop',groove:'Space Funk',skip:'Star Swing'};
export const colors={dance:'#ed4b84',techno:'#7a4adb',rock:'#c44263',adios:'#7551c6',pretender:'#287fcd',drumset:'#037c88',sing:'#d84976',groove:'#7b5ace',skip:'#d68125'};
export const tracks=['home','moon',...songs];
export {kit};
// Fully seat the sticks once the outgoing pose settles, before the pickup.
export const beatIntro=(beat)=>ramp(.01,.32,beat);
// All distances on the guitar are measured along and across the strings.
// Change positions between beats and settle just behind the next fret.
const frets=[7,7,9,7,5,5,8,7,7,9,9,7,8,8,5,5];
const fretAt=n=>.435+.097*frets[(n+frets.length)%frets.length]+.049;
export const pickDelay=.053;
export function guitarTarget(beat,pluck,chart){
  const phrase=chart&&guitarPhrase(beat,chart);
  const solo=phrase?.solo??max(bell(beat%96,66,2.77),bell(beat%96,76,3.8));
  const age=pluck?(beat-pluck.beat)/pluck.tempo:Infinity;
  const lift=pluck?mix(pluck.lift,1,ramp(0,.129,age))*(1-ramp(.19,.396,age)):0;
  const angle=.294+.039*sin(PI*beat+.34)+.034*sin(beat*PI*.5)+.154*solo+.036*lift;
  const x=-.459+.025*sin(beat*PI),y=.603+.036*cos(beat*TAU)+.048*lift;
  const pos=Math.floor(beat),w=ramp(.54,.91,beat-pos);
  const home=phrase?.fret??(mix(fretAt(pos),fretAt(pos+1),w)-.186*solo);
  const fret=pluck?mix(mix(pluck.oldFret,pluck.fret,ramp(0,.097,age)),home,ramp(.194,.412,age)):home;
  const pick=.119+.028*cos(PI*beat);
  let stroke=phrase?.stroke??(-.139*sin(TAU*beat)-.012*solo);
  if(age<.268){
    const sweep=age<pickDelay?pluck.start*(1-ramp(0,pickDelay,age)):
      pluck.end*ramp(pickDelay,.131,age);
    stroke=mix(sweep,stroke,ramp(.129,.268,age));
  }
  const wrists=[[pick-.252,stroke+.102,.375],[fret,-.06,.339]];
  return {x,y,z:1.158,angle,solo,pick,stroke,fret,lift,wrists};
}
export function localGuitar(target,d,h=0,depth=.33){
  const {x,y,z,angle}=target;
  return [x+cos(angle)*d-sin(angle)*h,y+sin(angle)*d+cos(angle)*h,z+depth];
}
function slotFor(g,x,y) {
  if(g.singing)return clamp(Math.floor((x/g.stage.half+1)*2.5),0,4);
  const local=x-g.shownX;
  if(g.jam.drummer)return padAt(local,y);
  return clamp(Math.floor((local+1.54)/.616),0,4);
}
export class Jam {
  constructor(game,song){
    this.g=game;this.song=songs.includes(song)?song:songs[0];
    this.guitar=guitarSongs.includes(this.song);
    this.chart=this.guitar?game.sound.guitars?.[this.song]?.chart:null;
    this.tempo=(this.chart?.bpm||bpm[this.song])/60;this.beat=0;
    this.notes=[];this.answers=[];this.lastInput=-4;this.lastHit=-4;this.lastFlash=-4;
    this.pulses=[0,0,0,0,0];this.side=1;this.energy=0;this.joy=0;
    this.section=0;this.lastCheer=-8;this.count=0;this.output=0;this.echo=0;
    this.intensity=1;this.started=game.clock;
    this.startX=game.x;this.flair=0;this.rockBounce=0;this.lastSlot=-1;this.lastSwipe=-4;
    this.nextFlair=7.6;this.aim=0;
    if(vocalSongs.includes(this.song))this.singer=new Singer(this);
    if(this.song==='drumset'){
      this.drummer=new Drummer();this.pointers=new Set();
    }
  }
  onKit(x,y){
    return this.drummer&&padAt(x-this.g.shownX,y,true)>=0;
  }
  flash(x,y){
    this.lastFlash=this.beat;
    const g=this.g;
    g.fx.spawn('twinkle',x,y,4,.83);
    const side=x<g.shownX?-1:1;
    g.fx.spawn('dance',g.shownX+side*max(1.02,abs(x-g.shownX)),y,1,.625);
  }
  hit(i,friend,x,y,length,hold=false){
    const g=this.g,s=g.sound,song=this.song;
    this.lastHit=this.beat;this.side=i<2?-1:i>2?1:-this.side;
    this.aim=i;this.pulses[i]=1;
    const strength=friend?1:.69;
    if(this.singer)this.singer.hit(i,friend,length,hold);
    else if(song==='drumset'){
      const {sound,pitch}=kit[i];
      const delay=this.drummer.tap(i,max(this.beat/this.tempo,s.songTime()??0));
      if(delay===null)return false;
      s.clip(sound,(sound==='splash'?.453:sound==='snare'?.404:.287)*strength,pitch*rand(.982,1.024),'fx',delay);
    }else if(this.guitar){
      const beat=max(this.beat,(s.songTime()??0)*this.tempo);
      if(this.pluck&&(beat-this.pluck.beat)/this.tempo<.077)return false;
      const a=guitarTarget(beat,this.pluck,this.chart);
      const end=a.stroke>0?-.145:.145;
      this.pluck={beat,tempo:this.tempo,start:a.stroke,end,fret:.435+.097*(5+i)+.049,oldFret:a.fret,lift:a.lift};
      if(this.chart?.picks&&song!=='rock'){
        const pick=guitarPick(this.chart,beat+pickDelay*this.tempo);
        s.clip(song+'-picks',(i>1?.201:.172)*strength,1,'fx',pickDelay,pick);
      }else s.clip(i>1?'strum':'chunk',.218*strength,i>1?.899:1.006,'fx',pickDelay);
    }else if(song==='techno')s.laser(i,strength);
    else s.drum(i%3,.88*strength);
    if(!friend){
      this.output++;this.echo=1;
      if(!this.guitar&&song!=='drumset'){x=g.shownX+(i-2)*.49;y=g.pose.air+1.253}
    }
    if(!this.drummer&&!this.guitar)this.flash(x,y);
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
    if(this.hit(i,true,x,y,null,hold)===false)return;
    this.count++;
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
  played(pose){
    if(!pose.guitar||!this.pluck||this.pluck.played||
      this.beat<this.pluck.beat+pickDelay*this.tempo)return;
    this.pluck.played=true;
    const a=pose.guitar,[x,y]=localGuitar(a,a.pick);
    this.flash(this.g.shownX+x,pose.air+y);
  }
  step(time,dt) {
    const old=this.beat,g=this.g;
    // Pickup animation has its own clock even when the audio is preparing.
    if(this.guitar)this.arrival=max(time,g.clock-this.started);
    this.beat=time*this.tempo;
    const b=this.beat;
    this.energy=max(0,this.energy-dt*.119);
    this.joy=max(0,this.joy-dt*.986);this.echo=max(0,this.echo-dt*2.69);
    this.flair=max(0,this.flair-dt*.932);
    if(this.guitar){
      // Wind up on the snare pickup and ease back down as the intro returns.
      if(this.song==='pretender'&&this.chart){
        const {beats,lead}=this.chart,local=b%beats;
        this.intensity=ramp(lead-1.94,lead+.22,local)*ramp(beats,beats-1.86,local);
      }
      const hop=max(g.flourish,this.echo);
      this.rockBounce=damp(this.rockBounce,hop,17,dt);
    }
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
    this.drummer?.impacts(time,(x,y)=>this.flash(g.shownX+x,y));
    this.singer?.step();
    if(Math.floor(b)!==Math.floor(old)){
      const beat=Math.floor(b);
      g.fx.spawn('dance',g.shownX+(beat%2?-1:1)*1.038,g.pose.air+1.206,1,.73);
      if(beat%8===0){
        this.section++;
        if(beat===8){
          if(this.singer)g.relationship.performed(this.song);
          else g.relationship.activity('dance');
          g.award(4,v=>{if(!this.singer)v.dances++});
        }
        if((beat%16===0&&!this.guitar)||this.energy>.57)g.fx.spawn('paper',g.shownX,1.912,11);
      }
    }
    if(!this.guitar&&b>=this.nextFlair){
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
