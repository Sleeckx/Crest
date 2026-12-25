import test from 'node:test';
import assert from 'node:assert/strict';
import {Singer,vocalSongs,chordAt,pitchAt,vocalLine} from '../src/singing.js';
import {bpm} from '../src/jam.js';

// Independent transcription of the chords in the original backing loops.
// A three-note chord can span two octaves across the five touch pads.
const C=[0,4,7],F=[5,9,0],Am=[9,0,4],G=[7,11,2],G7=[...G,5];
const Dm=[2,5,9],Bb=[10,2,5],C7=[...C,10],Gm7=[7,10,2,5];
const bars={
  sing:[C,F,Am,G,C,F,Am,G],
  groove:[Am,Dm,G7,C,Am,Dm,G7,C],
  skip:[F,F,Bb,C7,Dm,Gm7,C7,F]
};
const pitchClass=n=>((n%12)+12)%12;
function verify(song,start,length,pitch,glides,harmony){
  const tempo=bpm[song]/60;
  const line=[[0,pitch],...glides];
  assert.ok(harmony.length&&harmony[0][0]===0);
  const eventTimes=new Set([...line,...harmony].map(([at])=>at));
  for(let b=4*(Math.floor(start/4)+1);b<start+length*tempo;b+=4)eventTimes.add((b-start)/tempo);
  for(const time of eventTimes){
    const tones=bars[song][Math.floor((start+time*tempo+.00001)/4)%8];
    const main=line.findLast(([at])=>at<=time+.00001)[1];
    const support=harmony.findLast(([at])=>at<=time+.00001)[1];
    assert.ok(tones.includes(pitchClass(main)),[song,start,time,main,tones].join(' '));
    assert.ok(tones.includes(pitchClass(support)));
    assert.ok(main-support>=3&&main-support<=7);
  }
  for(const [at,note] of glides){
    assert.ok(at>0&&at<length);
    assert.ok(Math.abs(pitchAt(pitch,glides,at+.08)-note)<.00001);
  }
}
for(const song of vocalSongs){
  const tempo=bpm[song]/60;
  test(song+' keeps two loops of solo and harmony on the recorded chords even at 15 fps',()=>{
    const notes=[];
    const jam={song,tempo,lastInput:-10,answers:[],g:{sound:{sing:(...args)=>notes.push([jam.beat,...args])}}};
    const singer=new Singer(jam);
    for(let i=0;i<64/tempo*15;i++){jam.beat=i*tempo/15;singer.step()}
    for(const [beat,word,pitch,length,delay,duet,glides,held,harmony] of notes){
      assert.ok(!duet&&!held);
      verify(song,beat+delay*tempo,length,pitch,glides,harmony);
    }
    assert.equal(notes.length,2*singer.notes.length);
    assert.ok(notes.some(n=>n[3]>=1.6));
    const n=singer.notes.length;
    notes.slice(n).forEach(([b,word,pitch,d,wait],i)=>{
      const first=notes[i];
      assert.ok(Math.abs(b+wait*tempo-first[0]-first[4]*tempo-32)<1e-5);
      assert.deepEqual([word,pitch,d],first.slice(1,4));
    });
  });
  test(song+' maps all five pads through every chord change and wraparound',()=>{
    for(let bar=0;bar<8;bar++){
      const chord=chordAt(song,4*bar);
      assert.ok(chord.every((v,i)=>!i||chord[i-1]<v));
      for(let pad=0;pad<5;pad++){
        for(const offset of [0,1.3,3.98]){
          const beat=bar*4+offset;
          const {pitch,glides,harmony}=vocalLine(song,beat,tempo,6,[[0,pad]]);
          assert.equal(pitch,chord[pad]);
          verify(song,beat,6,pitch,glides,harmony);
        }
      }
    }
  });
}
