import test from 'node:test';
import assert from 'node:assert/strict';
import {speechTiming,blend,shapeVoice} from '../src/speech.js';
import {pronounce,inflect} from '../src/chirp.js';
import {friends} from '../src/friends.js';
import {Topics} from '../src/conversation.js';
import {PhoneCall} from '../src/phone.js';
import {planRemark} from '../src/remarks.js';
import {seeded} from '../src/math.js';
import {garden} from './garden-fixture.mjs';

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' ≠ '+y);
function sample(lead,voice,tail,rate=48000){
  const n=ms=>Math.round(ms*rate/1000);
  const x=new Float32Array(n(lead+voice+tail)).fill(.002);
  x.fill(.18,n(lead),n(lead+voice));
  return {sampleRate:rate,duration:x.length/rate,reads:0,
    getChannelData(i){assert.equal(i,0);this.reads++;return x}};
}

test('joins follow voiced edges at both playback rates without shortening the buffers',()=>{
  const a=sample(40,220,85),b=sample(65,195,30);
  const parts=[{pitch:1.25,pause:-.016},{pitch:.92,pause:0}];
  const [first,next]=speechTiming(parts,[a,b],5);
  assert.equal(first.release,next.attack);
  near(first.time,5);
  near(first.end,5+a.duration/1.25);
  near(first.release.to,5+.26/1.25);
  near(next.time+.065/.92,next.attack.from);
  near(next.end,next.time+b.duration/.92);
  for(let i=0;i<32;i++)speechTiming(parts,[a,b],i);
  assert.equal(a.reads,1);assert.equal(b.reads,1);
});

test('equal-power joins fade in and out continuously, retaining attacks and accents',()=>{
  const b=sample(30,170,80);
  const notes=speechTiming(pronounce('duet',.15),[b,b,b],1);
  for(const [i,n] of notes.entries()){
    if(i>0){
      const last=notes[i-1],{from,to}=n.attack;
      near(blend(n,from-.001),0);
      near(blend(last,to+.001),0);
      for(let k=0;k<=64;k++){
        const t=from+(to-from)*k/64;
        near(blend(n,t)**2+blend(last,t)**2,1);
      }
    }
    const events=[];
    const record=(value,time)=>events.push({value,time});
    const gain={value:.28,setValueAtTime:record,linearRampToValueAtTime:record};
    shapeVoice({...n,g:{gain}},.28);
    assert.equal(gain.value,i?0:.28);
    for(const [k,e] of events.entries()){
      assert.ok(e.time>=n.time&&e.time<=n.end);
      if(k)assert.ok(e.time>events[k-1].time);
      near(e.value,.28*blend(n,e.time));
    }
  }
});

test('unchanged solos, deliberate word breaks, a lifted question and the sleepy goodbye',()=>{
  const b=sample(30,170,80);
  const [solo]=speechTiming([{pitch:1,pause:0}],[b],2);
  assert.equal(solo.attack,undefined);assert.equal(solo.release,undefined);
  near(solo.end,2.28);assert.equal(b.reads,0);
  const words=pronounce('wonder',.32);
  const [mi,rri,pu]=speechTiming(words,[b,b,b],0);
  assert.equal(rri.attack,undefined);near(rri.time-mi.end,.047);
  assert.equal(rri.release,pu.attack);assert.ok(pu.time<rri.end);
  const [a,c]=speechTiming(pronounce('sleep',.82),[b,b],0);
  near(c.time-a.end,.064);
  const line=inflect('li mi rri pu','curious',seeded(3));
  const before=structuredClone(line);
  const notes=speechTiming(line.parts,[b,b,b,b],0);
  assert.deepEqual(line,before);assert.ok(notes[1].attack&&notes[2].attack);
  assert.equal(notes[3].attack,undefined);assert.ok(notes[3].time-notes[2].end>.07);
  assert.ok(line.parts[3].pitch>line.parts[2].pitch);
});

test('the stumble stays syncopated and the laugh starts on its original cue',()=>{
  const {g}=garden(),b=sample(15,210,25),random=seeded(6);
  for(const laugh of [true,false]){
    g.chatter.joke=!laugh;
    const a={line:inflect('pi li ma bi','delight',random)};
    planRemark(g,a,random);
    const notes=speechTiming(a.line.parts,a.line.parts.map(()=>b),.4);
    if(laugh){
      assert.equal(a.thought,'giggles');assert.ok(a.line.parts[3].laugh);
      assert.equal(notes[3].attack,undefined);near(notes[3].time-notes[2].end,-.041);
    }else{
      assert.equal(a.thought,'stumble');near(notes[2].time-notes[1].end,.054);
      near(notes[3].time-notes[2].end,.24);assert.ok(notes[4].attack);
    }
  }
});

test('all six callers keep pauses between words and smoothly join the sounds inside them',()=>{
  const b=sample(45,180,60);
  const spacings=[];
  for(const guest of friends){
    const c=new PhoneCall(-1,guest,new Topics());
    c.turn=2;
    c.conversation.next=()=>inflect('ki mi lu pu','curious',seeded(42));
    let heard;
    c.speak({sound:{say:line=>{heard=line}}},2);
    assert.equal(heard.spacing,guest.pause);
    const [a,m,l,q]=speechTiming(heard.parts,[b,b,b,b],.31,heard.spacing);
    assert.ok(a.release&&m.release&&l.attack);
    assert.equal(q.attack,undefined);
    near(q.time-l.end,heard.parts[2].pause);
    spacings.push(m.attack.to-m.attack.from);
  }
  assert.equal(new Set(spacings).size,friends.length);
});

test('short, trilled and silent samples cannot consume their neighbours',()=>{
  const tiny=sample(10,25,10),blank=sample(40,0,45),long=sample(80,125,50);
  const trill=sample(15,150,20);
  trill.getChannelData(0).fill(0,2000,5500);
  for(const buffers of [[long,tiny,long],[trill,blank,long],[tiny,tiny,tiny],[trill,trill,trill]]){
    const parts=buffers.map(()=>({pitch:1.7,pause:-.016}));
    const notes=speechTiming(parts,buffers,0);
    for(let i=0;i<notes.length;i++){
      const n=notes[i];
      if(i)assert.ok(n.time>notes[i-1].time);
      assert.ok(n.time<n.end);
      if(n.release&&n.attack)assert.ok(n.release.from>n.attack.to);
      if(buffers[i]===blank)assert.ok(!n.attack&&!n.release);
      if(buffers[i]===trill&&n.release)near(n.release.to-n.time,.165/1.7);
    }
  }
});
