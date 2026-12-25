import test from 'node:test';
import assert from 'node:assert/strict';
import {seeded} from '../src/math.js';
import {Personality} from '../src/personality.js';
import {MotionFilter,anglesToGravity,screenGravity} from '../src/senses.js';
import {normalize,tidyName,bond,tricks,milestones} from '../src/memory.js';
const approximate=(x,y)=>assert.ok(Math.abs(x-y)<1e-6);
test('initial tickle is variable and reacts differently from a slow head stroke',()=>{
  const results=[{},{}],rng=seeded(916);
  for(let i=0;i<1500;i++)for(const [k,out] of results.entries()){
    const p=new Personality(rng);
    p.stroke(k===0?{pad:false,head:false,turns:5,held:.9,distance:3.27,speed:5.74}:
      {pad:false,head:true,turns:0,held:3.8,distance:.64,speed:.17});
    p.step(1.65);
    const reaction=p.pick(2)||'pause';
    out[reaction]=(out[reaction]||0)+1;
  }
  const [fast,soft]=results;
  assert.ok(fast.sniffle>4*soft.sniffle);
  assert.ok(soft.snuggle>fast.snuggle);
  assert.ok(soft.kiss>fast.kiss);
  assert.ok(fast.pause>100&&fast.sniffle<850);
  assert.ok(Object.keys(fast).length>=5);
});
test('recent reactions are not replayed back to back',()=>{
  const f=new Personality(seeded(413));
  const recent=[];
  for(let i=0;i<100;i++){
    const name=f.pick(i*7,true);
    assert.ok(name&&!recent.includes(name));recent.unshift(name);recent.length=Math.min(2,recent.length);
    assert.equal(f.pick(i*7+1),undefined);
  }
});
test('quiet time leads to self-play and sleep, and only advances when unoccupied',()=>{
  const f=new Personality();
  f.step(29);assert.equal(f.bored,0);
  f.step(14);assert.ok(f.bored>.4&&f.bored<1);
  assert.equal(f.occupation(),'solo');
  f.step(16);assert.equal(f.bored,1);assert.equal(f.tired,false);
  f.step(300,true);assert.equal(f.alone,59);
  f.step(51);assert.equal(f.tired,true);assert.equal(f.occupation(),undefined);
  assert.ok(f.attend()>.8);
  assert.deepEqual([f.bored,f.tired,f.alone],[0,false,0]);
  assert.ok(f.reunion>.8);f.step(3);assert.equal(f.reunion,0);
});
test('prevents a sustained acceleration or screen rotation from counting as a shake',()=>{
  let shakes=0;const m=new MotionFilter(()=>shakes++);
  m.reading(0,anglesToGravity(30,0),0);
  m.reading(200,anglesToGravity(32,22),8);
  assert.ok(m.tx>.6);
  m.reading(260,anglesToGravity(32,22));
  m.reading(302,null,9);
  assert.equal(shakes,0);
  m.reading(340,null,0);
  m.reading(401,null,8);
  assert.equal(shakes,1);
  for(let i=0;i<4;i++){m.reading(500+200*i,null,0);m.reading(560+200*i,null,9)}
  assert.equal(shakes,1);
  m.calibrate();assert.equal(m.tx,0);
  m.reading(3212,null,8);m.reading(3272,null,0);m.clear();m.reading(3388,null,8);
  assert.equal(shakes,1);
});
test('screen angle and device angle map to normalized gravity. Readings time out gently',()=>{
  const [x,y,z]=screenGravity(1,2,3,90);
  approximate(x,2);approximate(y,-1);approximate(z,3);
  const m=new MotionFilter();
  m.reading(23,[0,0,1]);m.reading(40,anglesToGravity(-8,26));
  const first=m.frame(.016,52);assert.ok(first[0]>0&&first[0]<1);
  const last=m.frame(2,7400);
  approximate(last[0],0);approximate(last[1],0);
  m.clear();m.reading(7600,[NaN,2,7]);assert.equal(m.last,null);
});
test('saved progress is bounded and retains real choices',()=>{
  const previous=normalize({candies:-55,stars:65,hat:'bow',name:'   Peaches  ',motion:false,music:false,tricks:[...tricks,'submarine','nap']});
  assert.equal(previous.name,'Peaches');assert.equal(previous.candies,0);
  assert.deepEqual(previous.tricks,tricks);assert.equal(previous.hat,'bow');
  assert.equal(bond(previous).level,3);assert.equal(milestones[5][2](previous),true);
  assert.equal(tidyName('  '),'Crest');assert.equal(tidyName('a'.repeat(20)).length,12);
  assert.equal(normalize(null,true,true).motion,false);
  assert.equal(normalize(null,false,true).motion,true);
  assert.equal(normalize(previous).music,false);
});
