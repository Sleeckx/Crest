import {clamp,max,min,ramp} from './math.js';

// Original phrases in Crest's language. Each bar lists beat, syllable,
// pitch relative to the sampler's C5, and length in beats. The last part
// of each phrase leaves room for the player to answer.
const pop=[
  [[.5,'mi',0,.46],[1,'ma',4,.71],[2,'lu',7,1.34]],
  [[0,'ki',5,.45],[.5,'mi',4,.44],[1,'ma',0,.8],[2.5,'pu',-3,.65]],
  [[.25,'ma',-3,.67],[1,'mi',0,.49],[1.5,'ki',4,.37],[2,'lu',7,.64],[2.75,'ma',4,.57]],
  [[0,'lu',2,.82],[1,'pu',-1,.46],[1.5,'pu',2,.44],[2,'lu',-5,1.16]],
  [[0,'mi',4,.57],[.75,'ma',0,.42],[1.5,'ma',4,.45],[2,'ki',7,.53],[2.75,'lu',9,.96]],
  [[0,'lu',5,.85],[1,'mi',4,.46],[1.5,'ma',0,.48],[2,'pu',5,1.04]],
  [[.5,'ma',4,.65],[1.25,'lu',0,.58],[2,'mi',-3,.43],[2.5,'ma',0,.67]],
  [[0,'ki',2,.44],[.5,'pu',7,.49],[1.25,'lu',2,.71],[2,'mi',-1,.45],[2.5,'lu',0,1.09]]
];
const funk=[
  [[.25,'lu',-3,.49],[1,'mi',4,.45],[1.75,'ki',0,.31],[2.25,'pu',-3,.62],[3,'ma',0,.44]],
  [[.5,'ma',2,.65],[1.25,'ma',5,.46],[2,'ki',2,.4],[2.75,'lu',-3,.94]],
  [[.25,'mi',-1,.37],[.75,'mi',2,.38],[1.5,'pu',5,.7],[2.5,'ma',2,.41],[3,'ki',-1,.37]],
  [[0,'lu',0,1.04],[1.5,'bi',4,.28],[2,'ma',7,.62]],
  [[.5,'mi',7,.44],[1,'pu',4,.54],[1.75,'ma',0,.41],[2.5,'lu',-3,.85]],
  [[0,'ki',-3,.5],[.75,'mi',2,.45],[1.5,'ki',5,.39],[2.25,'pu',9,.62],[3,'lu',5,.77]],
  [[.5,'ma',5,.42],[1,'ki',2,.36],[1.75,'pu',-1,.52],[2.5,'mi',2,.45],[3,'ma',-5,.73]],
  [[0,'mi',0,.55],[.75,'ma',4,.35],[1.25,'lu',7,.64],[2,'pu',0,1.12]]
];
const swing=[
  [[.67,'ki',0,.31],[1,'ma',5,.6],[1.67,'bi',4,.32],[2,'lu',5,1.25]],
  [[0,'mi',9,.73],[1,'ma',5,.5],[1.67,'lu',0,.94],[3,'ki',-3,.54]],
  [[0,'lu',-2,.94],[1,'pu',2,.62],[1.67,'mi',5,.32],[2,'ma',2,.68],[3,'pu',5,.6]],
  [[0,'ma',7,.7],[1,'ki',4,.45],[1.67,'pu',0,.63],[2.67,'ma',-5,.72]],
  [[.67,'pu',-3,.31],[1,'lu',2,.64],[1.67,'mi',5,.31],[2,'ma',9,.64],[3,'lu',5,.8]],
  [[0,'mi',2,.51],[.67,'ki',-2,.31],[1,'ma',-5,.57],[2,'lu',-2,1.14]],
  [[0,'ki',0,.55],[.67,'pu',4,.31],[1,'mi',7,.52],[2,'pu',4,.56],[2.67,'mi',0,.9]],
  [[0,'ma',-3,.56],[.67,'mi',0,.32],[1,'lu',5,1.34],[3,'bi',5,.4]]
];
export const vocalSongs=['sing','groove','skip'];
export const vowels=['mi','lu','ma','ki','pu','bi'];
const books={sing:pop,groove:funk,skip:swing};
const scales={sing:[-5,-3,0,4,7],groove:[-3,0,2,4,7],skip:[-3,0,2,5,9]};
const widths={mi:.75,ma:1.04,lu:.61,ki:.88,pu:.56,bi:.97};
const parts={};
for(const [song,bars] of Object.entries(books)){
  parts[song]=bars.flatMap((bar,i)=>bar.map(([b,word,pitch,length])=>({b:b+i*4,word,pitch,length})));
}

export class Singer {
  constructor(jam){
    this.jam=jam;
    this.notes=parts[jam.song];
    this.at=0;this.cycle=0;this.solo=null;this.reply=null;
    this.phrase='';this.open=0;this.width=1;this.pitch=0;this.slot=-1;
    this.breath=0;
  }
  play(note,at,interactive){
    const j=this.jam;
    const duration=min(.76,note.length/j.tempo);
    const delay=(at-j.beat)/j.tempo;
    j.g.sound.sing(note.word,note.pitch,duration,delay,interactive);
    const cue={...note,at,duration:duration*j.tempo};
    if(interactive)this.reply=cue;
    else this.next=cue;
  }
  hit(i,friend){
    const j=this.jam;
    this.play({pitch:scales[j.song][i],word:vowels[i],length:friend?.59:.72},j.beat,true);
  }
  step(){
    const j=this.jam,b=j.beat;
    // Schedule just ahead of the speaker clock. Ignore stale syllables after
    // a long frame or a muted interval and never burst through a backlog.
    if(this.next&&b>=this.next.at){this.solo=this.next;this.next=null}
    const cycle=Math.floor(b/32);
    if(cycle>this.cycle){this.cycle=cycle;this.at=0}
    while(this.at<this.notes.length){
      const note=this.notes[this.at],at=32*this.cycle+note.b;
      if(at>b+.115*j.tempo)break;
      this.at++;
      if(at<b-.079*j.tempo||b-j.lastInput<1.46||j.answers.length||b-j.lastHit<.72)continue;
      this.play(note,at,false);
      if(b>=at){this.solo=this.next;this.next=null}
    }
    const n=this.reply&&b<this.reply.at+this.reply.duration+.094?this.reply:this.solo;
    this.open=0;this.slot=-1;
    if(n){
      const phase=(b-n.at)/n.duration;
      this.pitch=n.pitch;
      this.open=ramp(.003,.22,phase)*(1-ramp(.7,1.064,phase));
      this.width=widths[n.word];
      if(this.open>.02){
        this.slot=clamp(vowels.indexOf(n.word),0,4);
        this.phrase=n.word;
      }
    }
    this.breath=this.next?max(0,1-(this.next.at-b)/(.115*j.tempo)):0;
  }
}
