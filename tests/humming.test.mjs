import test from 'node:test';
import assert from 'node:assert/strict';
import {garden,checkPose} from './garden-fixture.mjs';
import {idleTune} from '../src/humming.js';
import {humPhrase,Singer,vocalSongs} from '../src/singing.js';
import {seeded} from '../src/math.js';
import {bpm} from '../src/jam.js';

function learned(g,song){
  g.relationship??={};
  Object.defineProperty(g.relationship,'favouriteSong',{value:song,configurable:true});
  g.clock=24;
  g.feelings.alone=24;
}
for(const song of vocalSongs){
  const tempo=bpm[song]/60;
  test('the remembered '+song+' tune uses the actual solo notes, slides and timing',()=>{
    const solo=[],jam={song,tempo,lastInput:-10,answers:[],g:{sound:{sing:(word,pitch,duration,delay,interactive,glides)=>{
      solo.push({beat:jam.beat+delay*tempo,pitch,glides});
    }}}};
    const singer=new Singer(jam);
    for(let b=0;b<31.96;b+=.0175){jam.beat=b;singer.step()}
    for(let verse=0;verse<4;verse++){
      const expected=solo.filter(v=>v.beat>=8*verse-.001&&v.beat<8*(verse+1)-.001);
      const {notes,duration}=humPhrase(song,tempo,verse);
      assert.equal(notes.length,expected.length);
      assert.ok(duration>1.6&&duration<4.7);
      notes.forEach((v,i)=>{
        const reference=expected[i];
        assert.equal(v.pitch,reference.pitch);
        // A singer can glide after releasing a note during a two-vowel
        // crossfade. A closed-mouth hum has no second vowel to crossfade.
        assert.deepEqual(v.glides,reference.glides.filter(([time])=>time<v.duration));
        assert.ok(Math.abs((reference.beat-expected[0].beat)/tempo-v.time)<.001);
        assert.ok(!i||v.time>=notes[i-1].time+notes[i-1].duration);
      });
    }
  });
  test('Crest hums '+song+' in quiet solo play, never enters a performance or awards points',()=>{
    for(const hz of [24,60])for(let verse=0;verse<4;verse++){
      const {g,events,frame}=garden({hz,settings:{hat:verse%2?'phones':'glasses'}});
      const tune=humPhrase(song,tempo,verse),side=verse%2?-1:1;
      const a=g.begin('hum',{auto:true,tune,side});let left=false,right=false,eyes=false;
      assert.ok(a.personal);
      for(let j=0;j<Math.ceil((a.finishAt+.15)*hz);j++){
        frame();checkPose(g.pose);
        if(g.pose.tilt<-.051)left=true;
        if(g.pose.tilt>.051)right=true;
        if(g.pose.open<.02&&g.pose.mouth<.12)eyes=true;
        assert.ok(!g.performing&&g.pose.mouth>=0);
      }
      assert.equal(g.name,'idle');assert.equal(g.memory.dances,0);assert.equal(g.memory.stars,0);
      assert.ok(left&&right&&eyes);
      assert.equal(events.filter(([k,v])=>k==='hum'&&v===tune).length,1);
      assert.equal(events.filter(([k,v])=>k==='fx'&&v==='dance').length,tune.notes.length-1);
      assert.ok(!events.some(([k,v])=>k==='setSong'||k==='sing'||k==='setScene'&&v==='performance'));
    }
  });
  test('a learned '+song+' melody changes phrase after a quiet cooldown',()=>{
    const {g}=garden(),random=seeded(962);learned(g,song);
    let last;const phrases=new Set();
    for(let i=0;i<60;i++){
      const tune=idleTune(g,random);
      if(!tune)continue;
      assert.equal(tune.song,song);assert.notEqual(tune.verse,last);
      phrases.add(tune.verse);last=tune.verse;
      assert.ok(g.chatter.nextHum>=g.clock+66&&g.chatter.nextHum<=g.clock+114);
      assert.equal(idleTune(g,()=>0),undefined);
      g.clock=g.chatter.nextHum+.01;
    }
    assert.equal(phrases.size,4);
  });
}
test('only the three original songs can be hummed',()=>{
  const {g}=garden();
  for(const name of ['adios','pretender','dance','home','rock','drumset','toString','__proto__',null]){
    learned(g,name);g.chatter.nextHum=0;
    assert.ok(vocalSongs.includes(idleTune(g,()=>.15).song));
    assert.equal(humPhrase(name,2,0),undefined);
  }
  for(const v of [-1,1.3,4,NaN,null])assert.equal(humPhrase('sing',2,v),undefined);
  assert.equal(humPhrase('sing',0,1),undefined);
});
test('humming only becomes possible after a quiet while, and leaves room around conversations',()=>{
  const {g}=garden();const always=()=>0;
  assert.equal(idleTune(g,always),undefined);learned(g,'groove');
  for(const [obj,key,value] of [
    [g.memory,'calm',true],[g.memory,'music',false],[g.feelings,'fatigue',1],
    [g,'quietAfter',g.clock+12],[g,'tastingUntil',g.clock-.21]
  ]){
    const was=obj[key];obj[key]=value;assert.equal(idleTune(g,always),undefined);obj[key]=was;
  }
  g.nextChat=1;
  const tune=idleTune(g,always);assert.equal(tune.song,'groove');
  assert.ok(g.nextChat>=g.clock+tune.duration+7.999);
});
for(const event of ['tap','rub','menu','music','resume','play','nap','sing']){
  test(event+' takes priority over an idle hum',()=>{
    const {g,step,events}=garden();
    const tune=humPhrase('groove',bpm.groove/60,1);
    g.begin('hum',{tune,side:1,auto:true});step(.66);
    if(event==='tap'||event==='rub'){
      g.down(0,1.08);if(event==='rub')step(.49);
      assert.equal(g.name,event==='tap'?'press':'cuddle');g.up(0,1.08);
    }else if(event==='menu')g.attend();
    else if(event==='music'){g.memory.music=false;step(.04)}
    else if(event==='resume')g.resume(.55);
    else if(event==='play')g.startGame('pairs');
    else g.act(event);
    assert.notEqual(g.name,'hum');
    assert.ok(events.some(([k])=>k==='hush'));
    assert.equal(events.filter(([k])=>k==='hum').length,1);
  });
}
test('a later audio decode cannot extend a cancelled hum',async()=>{
  const {g,step}=garden();let finish;
  g.sound.hum=()=>new Promise(resolve=>{finish=resolve});
  const tune=humPhrase('groove',bpm.groove/60,1);
  const a=g.begin('hum',{tune,side:1,auto:true});step(.71);g.act('wave');
  finish({start:0,end:tune.duration});await Promise.resolve();
  assert.equal(a.start,.49);assert.equal(g.name,'wave');assert.equal(g.action.finishAt,undefined);
});
test('waiting for an idle gesture can start a hum and a higher-priority call still wins',()=>{
  for(const first of ['hum','chat','phone']){
    const {g,step}=garden();learned(g,'groove');
    g.chatter.random=()=>0;g.nextEmote=g.quietAfter=0;
    if(first==='chat'){g.nextChat=0;g.idleSince=g.clock-.752}
    if(first==='phone'){
      g.nextPhone=0;g.feelings.phoneAt=22;
    }
    step(.069);assert.equal(g.name,first);
    if(first==='hum')assert.equal(g.action.tune.song,'groove');
  }
});
