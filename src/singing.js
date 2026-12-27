import {clamp,max,min,ramp,mix} from './math.js';

// The three original backings are eight four-beat bars. The five pads are
// low-to-high chord inversions in semitones from C5. Keep shared tones in
// place from one bar to the next where possible.
const C=[-8,-5,0,4,7],F=[-7,-3,0,5,9],Am=[-8,-3,0,4,9],G=[-10,-5,-1,2,7];
const Dm=[-7,-3,2,5,9],G7=[-5,-1,2,5,7],Bb=[-7,-2,2,5,10];
const C7=[-5,-2,0,4,7],Gm7=[-5,-2,2,5,7];
const charts={
  sing:[C,F,Am,G,C,F,Am,G],
  groove:[Am,Dm,G7,C,Am,Dm,G7,C],
  skip:[F,F,Bb,C7,Dm,Gm7,C7,F]
};

export function chordAt(song,beat){
  return charts[song][Math.floor(beat/4)%8];
}

// Start beat, vowel, duration in beats, then [relative beat, chord index].
// A change of note inside a vowel keeps the breath and the legato line.
// The accompaniment, voice, player pads and responses share this score.
const pop=[
  [.5,'mi',1.31,[[0,3]]],[2,'lu',3.65,[[0,4],[1,3],[2,3]]],
  [6,'ma',1.28,[[0,2]]],[8,'lu',3.69,[[0,1],[1,2],[2,3]]],
  [12,'ma',1.27,[[0,3]]],[13.5,'pu',2.08,[[0,2],[1.5,1]]],
  [16.5,'mi',1.31,[[0,3]]],[18,'ma',3.73,[[0,4],[1,3],[2,3]]],
  [22,'lu',1.32,[[0,2]]],[24,'lu',2.24,[[0,1],[1,2]]],
  [26.5,'ma',1.21,[[0,3]]],[28,'lu',3.53,[[0,3],[1,2],[2,1]]]
];
const funk=[
  [.5,'ma',2.22,[[0,1],[1,2]]],[3,'ki',.79,[[0,3]]],
  [4,'lu',3.42,[[0,3],[1.5,2]]],[8,'pu',1.7,[[0,1]]],
  [10,'ma',3.97,[[0,2],[1,3],[2,3]]],[14.25,'bi',1.05,[[0,2]]],
  [16.5,'lu',2.21,[[0,3],[1,2]]],[19,'mi',.92,[[0,1]]],
  [20,'ma',3.33,[[0,2],[1,3],[2.5,2]]],[24,'lu',2.83,[[0,1],[1.5,2]]],
  [27,'ki',.81,[[0,3]]],[28,'pu',3.55,[[0,3],[1.5,2]]]
];
const swing=[
  [1/3,'lu',3.95,[[0,2],[5/3,3],[8/3,2]]],[14/3,'ki',1.18,[[0,1]]],
  [6,'ma',4.72,[[0,2],[1,3],[2,2],[11/3,1]]],
  [11,'mi',.8,[[0,2]]],[12,'pu',3.34,[[0,2],[2,3]]],
  [16,'ma',3.79,[[0,3],[5/3,2]]],[20,'lu',3.31,[[0,1],[5/3,2]]],
  [24,'mi',1.42,[[0,3]]],[77/3,'ki',2.04,[[0,2]]],
  [28,'lu',3.62,[[0,3],[5/3,2],[8/3,1]]]
];
const parts={sing:pop,groove:funk,skip:swing};
export const vocalSongs=Object.keys(parts);
export const vowels=['mi','lu','ma','ki','pu','bi'];

// A held pad can cross several bar lines. Slide only when the chord changes
// and preserve any common pitch. Echoes use the chords at their new times.
export function vocalLine(song,beat,tempo,seconds,changes){
  const events=new Map(changes);
  for(let bar=(Math.floor(beat/4)+1)*4;bar<beat+seconds*tempo;bar+=4){
    if(!events.has(bar-beat))events.set(bar-beat,null);
  }
  const glides=[],harmony=[];
  let pitch,current,lower;
  for(const [offset,key] of [...events].sort((a,b)=>a[0]-b[0])){
    const chord=chordAt(song,beat+offset);
    const index=key??chord.reduce((i,x,j)=>Math.abs(x-current)<Math.abs(chord[i]-current)?j:i,0);
    const note=chord[index];
    if(offset===0)pitch=note;
    else if(current!==note)glides.push([offset/tempo,note]);
    current=note;
    const support=chord.findLast(x=>x<=note-3)??chord.findLast(x=>x-12<=note-3)-12;
    if(support!==lower)harmony.push([offset/tempo,support]);
    lower=support;
  }
  return {pitch,glides,harmony};
}

const widths={mi:.75,ma:1.04,lu:.61,ki:.88,pu:.56,bi:.97};
// A remembered two-bar phrase uses the singer's own score and original
// tempo. Keep the notes, slides and rests, leave out words and harmony.
export function humPhrase(song,tempo,verse){
  if(!vocalSongs.includes(song)||!Number.isInteger(verse)||verse<0||verse>3||!Number.isFinite(tempo)||tempo<=0)return;
  const bar=verse*8;
  const phrase=parts[song].filter(([beat])=>beat>=bar&&beat<bar+8);
  const notes=phrase.map(([beat,,beats,changes],i)=>{
    const time=(beat-phrase[0][0])/tempo,duration=beats/tempo;
    const {pitch,glides}=vocalLine(song,beat,tempo,duration,changes);
    const previous=phrase[i-1];
    const tie=previous&&beat-previous[0]-previous[2]<.53;
    return {time,duration,pitch,glides,tie:!!tie};
  });
  return {song,tempo,verse,notes,duration:notes.at(-1).time+notes.at(-1).duration};
}
export function pitchAt(pitch,glides,t){
  for(const [at,to] of glides){
    if(t<at-.061)return pitch;
    if(t<at+.073)return pitch+(to-pitch)*ramp(at-.061,at+.073,t);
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
  play(word,changes,duration,at,interactive,held=false){
    const j=this.jam;
    const delay=(at-j.beat)/j.tempo;
    const {pitch,glides,harmony}=vocalLine(j.song,at,j.tempo,duration,changes);
    j.g.sound.sing(word,pitch,duration,delay,interactive,glides,held,harmony);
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
    this.play(vowels[i],[[0,i]],seconds,j.beat,true,held);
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
      const [beat,word,length,changes]=this.notes[this.at],at=32*this.cycle+beat;
      if(at>b+.115*j.tempo)break;
      this.at++;
      if(j.held||at<b-.128*j.tempo||b-j.lastInput<1.38||j.answers.length||
         this.reply&&at<this.reply.at+(this.reply.duration+.09)*j.tempo)continue;
      const next=this.notes[this.at];
      const tie=next&&next[0]-beat-length<.53;
      const duration=tie?(next[0]-beat)/j.tempo+.153:length/j.tempo;
      this.play(word,changes,duration,at,false);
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
        const blend=ramp(0,.108,elapsed);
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
