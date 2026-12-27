import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TapRhythm,prankLengths} from '../src/mischief.js';
import {solveRig,bellyPoint} from '../src/rig.js';
import {garden,checkPose} from './garden-fixture.mjs';

const near=(x,y,e=.002)=>assert.ok(Math.abs(x-y)<e,x+' != '+y);
function tap({g,step},x=.34,duration=.05){
  g.down(x,1.008);step(duration);g.up(x,1.008);
}

for(const hz of [18,30,60,120]){
  test('an uneven tap pattern is copied once, with its timing and handedness at '+hz+' fps',()=>{
    const game=garden({hz}),{g,frame,step,events,until}=game;
    const starts=[];
    for(const [x,held,gap] of [[-.35,.05,.22],[.42,.09,.35],[.37,.11,.44],[-.27,.05,0]]){
      starts.push(g.clock);tap(game,x,held);step(gap);
      if(starts.length===2)assert.equal(g.name,'jump');
    }
    const before=g.memory.stars;
    until(()=>g.name==='copyTaps');
    assert.equal(g.taps.notes.length,0);
    const a=g.action;assert.deepEqual(a.beats.map(q=>q.side),[-1,1,1,-1]);
    const hits=[];
    events.length=0;
    while(g.name==='copyTaps'){
      const i=events.length;frame();checkPose(g.pose);
      for(const [name,pitch] of events.slice(i))if(name==='pop'){
        const beat=a.beats[hits.length];
        assert.equal(pitch,beat.side<0?1.04:1.32);
        near(a.time,beat.time,1/hz+.001);
        assert.ok(Math.abs(g.pose.hands[beat.side<0?0:1][0])<.531);
        hits.push(a.time);
      }
    }
    assert.equal(hits.length,4);
    for(let i=1;i<hits.length;i++){
      near(a.beats[i].time-a.beats[0].time,starts[i]-starts[0]);
      near(hits[i]-hits[0],starts[i]-starts[0],1/hz+.001);
    }
    assert.equal(g.memory.stars,before);assert.equal(g.name,'idle');
  });
}
test('middle taps alternate paws and the rhythm retains only the six latest valid hits',()=>{
  const taps=new TapRhythm();
  const add=(time,x=0)=>taps.add({time,x,distance:0,groundStart:true,side:-1},0,time+.02);
  for(let i=0;i<8;i++)add(i*.264);
  assert.deepEqual(taps.notes.map(q=>q.side),[-1,1,-1,1,-1,1]);
  near(taps.notes[0].time,.528);
  add(1.892);assert.equal(taps.notes.length,1);
  add(2.93);assert.equal(taps.notes.length,1);
});
test('a pair of taps keeps its little jump, without starting an echo',()=>{
  const game=garden(),{g,step}=game;
  g.feelings.pick=()=>null;tap(game);step(.17);tap(game);
  assert.equal(g.name,'jump');
  step(1.14);assert.equal(g.name,'idle');
});
test('a very rapid double tap still jumps when faster than a playable rhythm',()=>{
  const game=garden();
  tap(game);game.step(.032);tap(game);
  assert.equal(game.g.name,'jump');
});
for(const interrupt of ['resume','nap','tickle','game','treat','music','panel','controls','hold','cancel','lift','calm']){
  test('a tap sequence yields to '+interrupt,()=>{
    const game=garden(),{g,step}=game;
    for(let i=0;i<3;i++){tap(game);step(.157)}
    if(interrupt==='resume')g.resume(13.71);
    if(interrupt==='nap')g.act('nap');
    if(interrupt==='tickle')game.rub(1,6);
    if(interrupt==='game')g.startGame('ball');
    if(interrupt==='treat')g.drop(.39,2.1,'sweet');
    if(interrupt==='music')g.act('sing');
    if(interrupt==='panel')g.events.panel=()=>true;
    if(interrupt==='controls')g.events.controlsVisible=()=>true;
    if(interrupt==='hold')tap(game,0,.4);
    if(interrupt==='cancel'){g.down(.2,1.04);g.up(.2,1.04,true)}
    if(interrupt==='lift'){g.down(.2,1.04);g.drag(.2,2.1)}
    if(interrupt==='calm')g.memory.calm=true;
    step(.799);assert.notEqual(g.name,'copyTaps');assert.equal(g.taps.notes.length,0);
  });
}
test('a caress immediately takes priority over an echo already in progress',()=>{
  const game=garden(),{g,step,until,events}=game;
  for(let i=0;i<4;i++){tap(game);step(.185)}
  until(()=>g.name==='copyTaps');
  step(.402);g.down(0,1.04);g.drag(.236,1.04);events.length=0;step(1.02);
  assert.equal(g.name,'cuddle');assert.equal(events.filter(([k])=>k==='pop').length,0);
});

for(const side of [-1,1]){
  test('pretend sleep peeks twice before opening both eyes, side '+side,()=>{
    const {g,step,events}=garden();
    g.begin('playAsleep',{side,auto:true});
    step(.854);assert.ok(g.pose.open<.01&&g.pose.arch<-.93&&!g.asleep);
    assert.ok(!g.pose.plush&&g.night===0);
    step(.722);assert.ok(g.pose.open>.91&&g.pose.coveredEye===(side>0?0:1));
    step(.481);assert.ok(g.pose.open<.01);
    step(.746);assert.ok(g.pose.open>.91&&g.pose.coveredEye===(side>0?0:1));
    step(.78);assert.ok(g.pose.arch>.73&&g.pose.mouth>.54);
    assert.equal(g.pose.coveredEye,undefined);
    assert.equal(events.filter(([key])=>key==='puff').length,2);
    step(1.02);assert.equal(g.name,'idle');
  });
  test('a self tickle reaches the moving toes and triggers a short giggle, side '+side,()=>{
    const {g,step,events,frame}=garden({settings:{hat:'glasses'}});
    g.begin('selfTickle',{side,auto:true});
    step(.867);
    const x=[],i=side>0?1:0;
    for(let j=0;j<48;j++){
      frame();const p=solveRig(g.pose);
      const hand=bellyPoint(p,...p.arms[i].b),foot=p.feet[i];
      assert.ok(Math.abs(hand[0]-foot[0])<.163);
      assert.ok(hand[1]-foot[1]<.485&&hand[1]>foot[1]);
      assert.ok(p.gazeY<-.414&&p.gazeX*side>.431);
      assert.ok(p.toes.i===i&&p.toes.amount>.8);
      x.push(hand[0]-foot[0]);
    }
    assert.ok(Math.max(...x)-Math.min(...x)>.102);
    assert.equal(events.filter(([k,v])=>k==='clip'&&v==='ruffle').length,3);
    step(.462);assert.ok(g.pose.open<.18&&g.pose.mouth>.52);
    assert.ok(events.some(([k,v])=>k==='say'&&v!=='mru'));
    step(1.82);assert.equal(g.name,'idle');
  });
}
test('catching the faker earns a laugh, and petting still works',()=>{
  const game=garden(),{g,step,events}=game;
  g.begin('playAsleep',{auto:true});step(1.51);tap(game);step(.327);
  assert.ok(g.action.caught&&g.name==='boop'&&g.pose.paws[1]>.8);
  assert.equal(events.filter(([k])=>k==='say').length,1);
  g.begin('playAsleep',{auto:true});step(.781);g.down(0,1.044);g.drag(.279,1.065);
  assert.equal(g.name,'cuddle');
});
test('the first hic surprises him, then he looks down, covers his mouth and recovers',()=>{
  for(const rushed of [true,false]){
    const {g,step,events}=garden();g.begin('hiccup',{rushed,auto:true});
    step(rushed?.31:.46);assert.ok(g.pose.air>.059&&g.pose.open>1.077&&g.pose.glint>1.19);
    step(rushed?.29:.328);assert.ok(g.pose.gazeY<-.847);
    assert.ok(Math.abs(g.pose.hands[1][0])<.229);
    step(rushed?.51:.32);assert.ok(g.pose.open<.09&&g.pose.arch>.83);
    assert.equal(events.filter(([,v])=>v==='peep').length,rushed?2:1);
  }
});
for(const name of ['playAsleep','selfTickle','hiccup']){
  test(name+' has clean arm and foot transitions on both sides',()=>{
    for(const side of [-1,1])for(const hat of ['plain','glasses','phones']){
      const {g,frame}=garden({hz:30,settings:{hat}});
      g.begin(name,{side,auto:true,rushed:name==='hiccup'&&side>0});
      for(let j=0;j<Math.ceil((prankLengths[name]||1.45)*30)+1;j++){frame();checkPose(g.pose)}
    }
  });
}
test('natural pranks are idle only and defer to a waiting swipe, offer, menu or tutorial',()=>{
  for(const block of ['peek','callout','controls','paw','panel','calm','none']){
    const {g,step}=garden();g.nextEmote=0;g.feelings.pick=()=>'playAsleep';
    if(block==='peek')g.peek.waiting.set(1,{top:false});
    if(block==='callout')g.inviting=true;
    if(block==='controls')g.events.controlsVisible=()=>true;
    if(block==='paw'){g.showPaw=true;g.pawTime=.21}
    if(block==='panel')g.events.panel=()=>true;
    if(block==='calm')g.memory.calm=true;
    step(.19);
    assert.equal(g.name,block==='none'?'playAsleep':'idle');
  }
});
