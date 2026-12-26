import test from 'node:test';
import assert from 'node:assert/strict';
import {TreatReactions,treatVoices} from '../src/chirp.js';
import {Game} from '../src/game.js';
import {Stage} from '../src/layout.js';
import {normalize,treats} from '../src/memory.js';
import {seeded} from '../src/math.js';

function fresh(names){
  for(const [index,name] of names.entries()){
    assert.ok(treatVoices[name]);
    assert.ok(!names.slice(Math.max(0,index-5),index).includes(name),'repeated '+name);
    assert.notEqual(treatVoices[name].style,treatVoices[names[index-1]]?.style);
  }
}
test('even a long run of the same treat gets different calls, moods and gestures',()=>{
  const random=seeded(2811);
  for(const kind of treats){
    const tasting=new TreatReactions(),names=[];
    let greeting;
    for(let i=0;i<180;i++){
      const call=tasting.spot(random);
      assert.notEqual(call,greeting);greeting=call;
      const mood={joy:random(),trust:random(),sleepy:random()};
      const {name,style,pitch,gain}=tasting.choose(kind,mood,random);
      assert.equal(treatVoices[name].style,style);
      assert.ok(gain>0&&gain<.4&&pitch>.94&&pitch<1.13);
      names.push(name);
    }
    fresh(names);
    assert.deepEqual(new Set(names),new Set(Object.keys(treatVoices)));
  }
});
test('treat texture changes the chew sounds and even identical bites vary in pitch',()=>{
  const tasting=new TreatReactions(),random=seeded(27);
  const patterns=treats.map(kind=>[0,1,2].map(n=>{
    const a=tasting.bite(kind,n,random),b=tasting.bite(kind,n,random);
    assert.notEqual(a.pitch,b.pitch);assert.ok(a.pitch>.85&&a.pitch<1.36);
    return a.name;
  }).join(' '));
  assert.equal(new Set(patterns).size,treats.length);
});

function garden(hz){
  const voice=[],chew=[],fed=[];
  const sound=new Proxy({songTime:()=>null,say:name=>voice.push({name,time:g.clock,mode:g.name}),
    clip:name=>chew.push(name)},{get:(target,k)=>target[k]||(()=>{})});
  const g=new Game(new Stage(360,748,97,54),normalize({music:false}),sound,
    {step(){},spawn(){}},{fed:k=>fed.push(k)});
  const until=pred=>{
    for(let i=0;i<18*hz&&!pred();i++)g.step(1/hz);
    assert.ok(pred(),'timed out in '+g.name);
  };
  return {g,voice,chew,fed,until};
}
test('a fast queue keeps every bite, reward and call, even at low frame rates',()=>{
  for(const hz of [18,30,60,120]){
    const {g,voice,chew,fed,until}=garden(hz);
    g.feelings.pick=()=>'hiccup';
    for(let j=0;j<4;j++)g.drop(.62,2.52,'sweet');
    until(()=>!g.treats.length);
    assert.equal(g.memory.candies,4);
    assert.deepEqual(fed,Array(4).fill('sweet'));
    assert.equal(chew.filter(k=>['bite','nibble','crunch'].includes(k)).length,12);
    const calls=voice.filter(v=>v.mode==='eat');
    assert.equal(calls.length,4);fresh(calls.map(v=>v.name));
    assert.equal(voice.filter(v=>v.mode==='approach').length,1);
    assert.equal(g.action.pending,'hiccup');
    until(()=>g.name!=='idle');
    assert.ok(g.clock>=calls.at(-1).time+1.177,'idle emote cut off the last snack');
  }
});
test('Cravings shares voice history with normal feeding and rewards only successes',()=>{
  const {g,until,voice,fed}=garden(30);
  g.drop(0,2.5,'cookie');until(()=>!g.treats.length);
  g.startGame('snacks');
  const {play}=g,{extra}=play;
  const choose=index=>{const {x,y}=extra.plate(index);g.down(x,y);g.up(x,y)};
  until(()=>play.phase==='guess');
  choose((extra.food.indexOf(extra.goal)+1)%3);
  assert.equal(play.phase,'retry');assert.equal(fed.length,1);assert.equal(voice.at(-1).name,'mew');
  for(let i=0;i<14;i++){
    until(()=>play.phase==='guess');
    const kind=extra.goal;
    choose(extra.food.indexOf(kind));
    until(()=>fed.length===i+2);
    assert.equal(fed.at(-1),kind);
    assert.equal(g.memory.snacks,i+1);
    assert.equal(g.memory.candies,i+2);
    assert.equal(play.reaction,treatVoices[voice.at(-1).name].style);
  }
  const names=voice.filter(v=>v.mode==='eat'||v.mode==='watch'&&v.name!=='mew').map(v=>v.name);
  assert.equal(names.length,15);fresh(names);
});

test('three quick treats get a double hiccup after the last bite, with a pause between fits',()=>{
  for(const hz of [18,30,60,120]){
    const {g,chew,until}=garden(hz);
    for(const kind of treats)g.drop(0,2.4,kind);
    until(()=>g.name==='hiccup');
    assert.equal(g.action.rushed,true);
    assert.ok(g.clock>=g.tastingUntil);
    assert.equal(g.memory.candies,4);
    until(()=>g.name==='idle');
    assert.equal(chew.filter(k=>k==='peep').length,2);
    const pace=new TreatReactions();
    for(const t of [0,4,8])pace.swallow(t);
    assert.equal(pace.rushed(8.7),false);
    for(const t of [12,14,16])pace.swallow(t);
    assert.equal(pace.rushed(17),true);
    for(const t of [19,21,23])pace.swallow(t);
    assert.equal(pace.rushed(24),false);
    pace.resetPace();pace.swallow(30);
    assert.equal(pace.rushed(30.8),false);
  }
});
test('a fast Cravings order gets two little hics without delaying the next guess',()=>{
  const {g,chew,until}=garden(30);
  g.startGame('snacks');
  const p=g.play,a=p.extra;
  a.order=a.food.slice();
  for(let i=0;i<3;i++){
    until(()=>p.phase==='guess');
    const {x,y}=a.plate(i);g.down(x,y);g.up(x,y);
  }
  until(()=>p.phase==='cheer');assert.ok(a.rushed);
  until(()=>p.phase==='show');
  assert.equal(chew.filter(k=>k==='peep').length,2);
  assert.equal(g.memory.snacks,3);assert.equal(g.score,3);
});
