import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mannerisms,mannerLengths} from '../src/mannerisms.js';
import {neutral} from '../src/pose.js';
import {horns,hornRoot} from '../src/looks.js';
import {solveRig} from '../src/rig.js';
import {garden,checkPose} from './garden-fixture.mjs';

for(const hz of [24,30,60,120]){
  test('eyes lead on both axes at '+hz+' fps and the head catches up',()=>{
    const {g,step}=garden({hz}),m=g.animator.manners;
    for(const direction of [1,-1]){
      g.look(1.7*direction,1.09+1.6*direction);step(.08);
      assert.ok(direction*(g.pose.gazeX-m.headX)>.22);
      assert.ok(direction*(g.pose.gazeY-m.headY)>.22);
      step(.61);
      assert.ok(direction*m.headX>.973&&direction*m.headY>.973);
      assert.ok(Math.abs(g.pose.turn-.235*direction)<.01);
    }
  });
  test('exertion changes the rate without restarting a breath at '+hz+' fps',()=>{
    const {g,frame,step}=garden({hz}),m=g.animator.manners;
    const fresh=m.pace;g.begin('dance',{song:'dance'});step(1.8);
    assert.ok(m.pace>fresh+.83);
    const quick=m.pace,phase=m.phase;
    g.begin('idle');frame();
    assert.ok(m.phase>phase&&m.phase-phase<6.2/hz);
    assert.ok(m.pace>quick-.08&&m.effort>.56);
    g.begin('nap');step(2.83);
    assert.ok(m.pace<2&&m.effort<.31);
    g.begin('wake');step(1.83);
    assert.ok(m.pace>2.65);
  });
}
test('a comforting hold slows the breathing rhythm',()=>{
  const {g}=garden(),m=new Mannerisms();
  g.begin('cuddle');
  for(let i=0;i<180;i++)m.step(g,0,0,1/60);
  assert.ok(m.pace<2.32);
});
test('planted shifts redistribute weight without lifting either foot',()=>{
  const {g}=garden(),m=g.animator.manners;
  for(const sign of [-1,1]){
    const p=neutral(),flat=neutral();
    g.action.time=2.14;g.clock=(sign===1?Math.PI/2:Math.PI*1.5)/.651;
    m.shift(p,g);
    assert.ok(sign*p.bend>.055&&sign*p.tilt<-.04);
    assert.equal(p.feet[0][1],flat.feet[0][1]);assert.equal(p.feet[1][1],flat.feet[1][1]);
    assert.ok(sign*(p.feet[1][3]-flat.feet[1][3])>.058);
    for(const block of ['slide','touch','tingle']){
      const q=neutral(),prior=g[block];g[block]={};m.shift(q,g);g[block]=prior;
      assert.deepEqual(q,flat);
    }
  }
});
for(const shape of horns){
  test('a lone visible horn can flick with '+shape,()=>{
    const {g,step}=garden({settings:{horns:shape}}),m=g.animator.manners;
    m.nextFlick=g.clock;step(.117);
    if(shape==='smooth')assert.equal(m.flick,0);
    else{
      assert.ok(hornRoot(shape,m.horn));
      assert.ok(m.flick>.098);
      step(.101);assert.ok(m.flick<0);step(.41);assert.equal(m.flick,0);
    }
    assert.ok(m.nextFlick>g.clock+4);
  });
}
test('horn twitches defer to a horn rub, a nap and calm mode',()=>{
  const {g,step}=garden({settings:{calm:true}}),m=g.animator.manners;
  m.nextFlick=g.clock;step(.12);assert.equal(m.flick,0);
  g.memory.calm=false;g.begin('nap');step(.11);assert.equal(m.flick,0);
  g.begin('idle');m.nextFlick=g.clock;step(.12);assert.ok(m.flick>.096);
  g.tingle={start:g.clock,horn:0};step(.033);assert.equal(m.flick,0);
});
for(const side of [-1,1]){
  test('inspection moves from a paw to the opposite toes, side '+side,()=>{
    const {g,step,said}=garden({settings:{hat:'glasses'}});
    g.begin('inspect',{side,auto:true});step(.89);
    const i=side===1?1:0;
    assert.ok(g.pose.gazeX*side>.52&&g.pose.paws[i]>.8);
    assert.equal(g.pose.toes.amount,0);assert.equal(said('mru'),1);
    step(1.3);
    const p=solveRig(g.pose);
    assert.ok(g.pose.gazeX*side<-.68&&p.gazeY<-.81);
    assert.equal(p.toes.i,1-i);assert.ok(p.toes.amount>.954);
    assert.ok(p.feet[1-i][1]>p.feet[i][1]+.045);
    assert.ok(p.arms[1-i].b[1]<-.189);
    step(.12);
    assert.ok(g.pose.toes.phase>p.toes.phase+1.5);
    step(1.38);assert.equal(g.name,'idle');assert.equal(g.pose.toes,undefined);
  });
}
test('the nod is a false alarm and has a single audible startle',()=>{
  const {g,step,events}=garden({hz:24});
  g.begin('nodOff',{auto:true});step(1.25);
  assert.ok(g.pose.open<.02&&g.pose.pitch>.125&&!g.asleep);
  step(.49);assert.ok(g.pose.open>.91&&g.pose.pitch<-.081);
  step(1.4);assert.equal(g.name,'idle');
  assert.equal(events.filter(([k,v])=>k==='clip'&&v==='peep').length,1);
});
test('a scratch has four quiet strokes, then relief',()=>{
  const {g,step,events}=garden({hz:24});g.begin('scratch',{auto:true});
  step(.796);assert.ok(g.pose.open<.13);
  step(1.4);
  const scrapes=events.filter(([k,v])=>k==='clip'&&v==='ruffle');
  assert.equal(scrapes.length,4);assert.ok(scrapes.every(a=>a[2]<.06));
});
for(const [name,time] of Object.entries(mannerLengths)){
  test(name+' holds up on both sides, including the transitions and a touch interruption',()=>{
    for(const side of [-1,1])for(const hat of ['plain','glasses','phones']){
      const {g,frame,step}=garden({hz:30,settings:{hat}});
      g.begin(name,{side,auto:true});
      for(let j=0;j<Math.ceil(time*30)+3;j++){frame();checkPose(g.pose)}
      assert.equal(g.name,'idle');
      g.begin(name,{side,auto:true});step(.79);g.down(0,1.02);step(.17);
      assert.equal(g.name,'press');g.up(0,1.02);
      assert.notEqual(g.name,name);
    }
  });
}
test('idle-only movements are absent in a normal reaction pool',()=>{
  const {g}=garden();const f=g.feelings;let options;
  f.choose=weights=>{options=weights};f.random=()=>0;
  f.pick(5,false);assert.ok(!('scratch' in options)&&!('inspect' in options)&&!('nodOff' in options));
  f.fatigue=.876;f.pick(9,true);
  for(const name in mannerLengths)assert.ok(options[name]>.1);
});
