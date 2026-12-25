import {clamp,max,min,ramp,mix} from './math.js';

// A 32-beat vocal part. Beat, vowel, semitones from C5, length, then
// optional changes of pitch inside the same vowel. Short rests are tied
// automatically. Leave the longer spaces for a breath at the end of a phrase.
const pop=[
  [.5,'mi',4,1.29],[2,'lu',2,3.54,[[.75,0],[2.12,-3]]],
  [6,'ma',0,1.33],[8,'lu',0,3.72,[[1.19,2],[2.13,4]]],
  [12,'ma',2,1.12],[13.46,'pu',-1,2.1,[[1.22,-5]]],
  [16.5,'mi',4,1.26],[18,'ma',5,3.78,[[.77,7],[1.84,5],[2.85,4]]],
  [22,'lu',0,1.21],[24,'lu',4,2.52,[[1.32,2]]],
  [26.83,'ma',0,1.05],[28,'lu',-1,3.61,[[1.19,2],[1.96,0]]]
];
const funk=[
  [.25,'ma',-3,2.91,[[1.46,0]]],[3.5,'ki',4,.78],
  [4.5,'lu',5,3.04,[[1.71,2]]],[8.25,'pu',-1,1.76],
  [10.33,'ma',2,3.96,[[.96,5],[2.28,4]]],[14.5,'bi',0,.86],
  [16.25,'lu',4,2.55,[[1.48,2]]],[19,'mi',0,1.33],
  [20.5,'ma',2,2.78,[[.79,4],[1.45,5],[2.16,4]]],
  [24,'lu',2,2.91,[[1.5,-1]]],[27,'ki',-5,.76],
  [28,'pu',0,3.58,[[.82,4],[1.88,0]]]
];
const swing=[
  [.33,'lu',0,3.98,[[1.42,5]]],[4.67,'ki',4,1.2],
  [6,'ma',5,4.78,[[1.33,2],[2.56,-2],[3.54,2]]],
  [11,'mi',5,1.32],[12.68,'pu',4,2.57,[[1.64,0]]],
  [16,'ma',-3,3.93,[[1.9,-2]]],[20,'lu',2,3.12,[[1.6,-2]]],
  [24,'mi',0,1.44],[25.67,'ki',4,2.02],
  [28,'lu',5,3.69,[[1.93,2],[2.69,0]]]
];
const parts={sing:pop,groove:funk,skip:swing};
export const vocalSongs=Object.keys(parts);
export const vowels=['mi','lu','ma','ki','pu','bi'];
const scales={sing:[0,2,4,5,7],groove:[-3,-1,0,2,4],skip:[-3,-2,0,2,5]};
const widths={mi:.75,ma:1.04,lu:.61,ki:.88,pu:.56,bi:.97};
export function pitchAt(pitch,glides,t){
  for(const [at,to] of glides){
    if(t<at-.088)return pitch;
    if(t<at+.113)return pitch+(to-pitch)*ramp(at-.088,at+.113,t);
    pitch=to;
  }
  return pitch;
}
export class Singer {
  constructor(jam){
    this.jam=jam;
    this.notes=parts[jam.song];
    this.at=0;this.cycle=0;this.solo=null;this.reply=null;
    this.phrase='';this.open=0;this.width=1;this.pitch=0;this.slot=-1;
    this.breath=0;this.sustain=0;
  }
  play(word,pitch,duration,at,interactive,glides=[],held=false){
    const j=this.jam;
    const delay=(at-j.beat)/j.tempo;
    j.g.sound.sing(word,pitch,duration,delay,interactive,glides,held);
    const previous=this.reply||this.solo;
    const age=previous?(at-previous.at)/j.tempo:0;
    const join=previous&&age>0&&age<previous.duration-.005?{
      pitch:pitchAt(previous.pitch,previous.glides,age),
      width:widths[previous.word],sustain:this.sustain
    }:null;
    const cue={word,pitch,at,duration,glides,join};
    if(interactive){
      this.reply=cue;
      this.solo=this.next=null;
    }else {this.next=cue;this.reply=null}
  }
  hit(i,friend,length,held){
    const j=this.jam;
    const seconds=held?6:length||.42;
    this.play(vowels[i],scales[j.song][i],seconds,j.beat,true,[],held);
  }
  release(seconds){
    if(!this.reply)return;
    this.reply.duration=seconds;
    this.jam.g.sound.releaseNote(seconds);
  }
  step(){
    const j=this.jam,b=j.beat;
    // Schedule just ahead of the speaker clock. Ignore stale syllables after
    // a long frame or a muted interval and never burst through a backlog.
    if(this.next&&b>=this.next.at){this.solo=this.next;this.next=null}
    const cycle=Math.floor(b/32);
    if(cycle>this.cycle){this.cycle=cycle;this.at=0}
    while(this.at<this.notes.length){
      const [beat,word,pitch,length,glides=[]]=this.notes[this.at],at=32*this.cycle+beat;
      if(at>b+.115*j.tempo)break;
      this.at++;
      if(j.held||at<b-.128*j.tempo||b-j.lastInput<1.38||j.answers.length||
         this.reply&&at<this.reply.at+(this.reply.duration+.09)*j.tempo)continue;
      const next=this.notes[this.at];
      const tie=next&&next[0]-beat-length<.53;
      const duration=tie?(next[0]-beat)/j.tempo+.153:length/j.tempo;
      this.play(word,pitch,duration,at,false,glides.map(([t,p])=>[t/j.tempo,p]));
      if(b>=at){this.solo=this.next;this.next=null}
    }
    const n=this.reply&&b<this.reply.at+(this.reply.duration+.045)*j.tempo?this.reply:this.solo;
    this.open=0;this.slot=-1;this.sustain=0;
    if(n){
      const elapsed=(b-n.at)/j.tempo;
      this.pitch=pitchAt(n.pitch,n.glides,elapsed);
      this.open=ramp(0,min(.119,n.duration*.22),elapsed)*(1-ramp(n.duration-min(.18,n.duration*.35),n.duration+.036,elapsed));
      this.sustain=this.open*ramp(.37,1.12,elapsed);
      this.width=widths[n.word];
      if(n.join){
        const blend=ramp(0,.146,elapsed);
        this.pitch=mix(n.join.pitch,this.pitch,blend);
        this.width=mix(n.join.width,this.width,blend);
        this.open=mix(.92,this.open,blend);
        this.sustain=mix(n.join.sustain,this.sustain,blend);
      }
      if(this.open>.02){
        this.slot=clamp(vowels.indexOf(n.word),0,4);
        this.phrase=n.word;
      }
    }
    this.breath=this.next&&!this.next.join?max(0,1-(this.next.at-b)/(.115*j.tempo)):0;
  }
}
