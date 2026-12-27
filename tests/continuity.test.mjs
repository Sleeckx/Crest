import test from 'node:test';
import assert from 'node:assert/strict';
import {garden,checkPose} from './garden-fixture.mjs';
import {Continuity} from '../src/continuity.js';
import {laughs} from '../src/chirp.js';
import {seeded} from '../src/math.js';

for(const hz of [24,30,60,120])for(const side of [-1,1]){
  test('tickle, breath, invitation and immediate laugh at '+hz+' Hz on side '+side,()=>{
    const {g,rub,until,step,foot,said}=garden({hz});
    g.continuity.random=()=>0;
    rub(side,18);
    assert.ok(g.action.recover);assert.equal(g.name,'tickle');
    until(()=>g.pose.puff>.65);
    until(()=>g.name==='encore');step(1.36);
    assert.equal(g.action.side,side);assert.equal(said('again'),1);
    const [x,y]=foot(side);assert.equal(g.foot(x,y),side);
    assert.ok(y>foot(-side)[1]+.117);
    g.down(x,y);
    assert.equal(g.name,'tickling');
    assert.equal(g.touch.laughs,1);assert.equal(g.touch.recognised,'again');
    g.drag(x+.16,y);step(.094);assert.equal(g.touch.laughs,1);
    g.up(x,y);assert.ok(g.action.stroke.accepted);
    step(4);assert.notEqual(g.name,'encore');assert.equal(said('again'),1);
  });
}
test('ignoring the invitation makes Crest put the foot back with no loss of affection',()=>{
  const {g,step,until,rub,foot,said}=garden();
  g.continuity.random=()=>0;
  rub(-1);until(()=>g.name==='encore');
  const stars=g.memory.stars;
  step(1.7);const lifted=foot(-1)[1];
  step(3.12);assert.equal(g.name,'idle');assert.ok(foot(-1)[1]<lifted-.12);
  assert.equal(g.memory.stars,stars);assert.equal(said('again'),1);
  assert.equal(g.memory.cuddles,1);
});
test('a different foot, a different spot, or waiting too long does not count as a repeat',()=>{
  const {g,until,rub,foot}=garden();
  g.continuity.random=()=>0;rub(1,21);
  until(()=>g.name==='encore'&&g.action.time>1.3);
  const [x,y]=foot(-1);g.down(x,y);
  assert.equal(g.name,'press');assert.equal(g.touch.laughs,0);
  assert.ok(!g.continuity.recognise(g.clock+9,{pad:true,side:1},g.action));
});
test('Crest giggles on the first contact after familiar back-and-forth belly tickles',()=>{
  const {g,step}=garden();
  g.continuity.random=()=>0;
  g.down(.02,.927);
  for(let i=0;i<25;i++){g.drag(i%2?-.191:.214,.947);step(.081)}
  assert.equal(g.name,'tickling');assert.ok(g.touch.laughs>1);
  g.up(.214,.947);step(.61);
  g.down(.19,.984);assert.equal(g.touch.recognised,'expect');assert.equal(g.touch.laughs,1);
  assert.equal(g.name,'press');g.drag(.19,1.71);assert.equal(g.name,'lift');
});
test('slow strokes nudge towards the last finger and a gentle touch is welcomed',()=>{
  for(const side of [-1,1]){
    const {g,step,until,said}=garden();g.continuity.random=()=>0;
    g.down(.36*side,1.47);step(.4);g.drag(.461*side,1.51);step(.73);g.up(.461*side,1.51);
    assert.equal(g.name,'proud');
    until(()=>g.name==='leanIn');step(.82);
    assert.ok(g.pose.bend*side>.04);assert.equal(said('mru'),1);
    assert.equal(g.pathY,0);assert.equal(g.petScale,1);
    g.down(.43*side,1.43);
    assert.equal(g.name,'cuddle');assert.equal(g.touch.recognised,'more');
    assert.equal(g.touch.laughs,0);assert.equal(said('coo'),1);
  }
});
for(const hz of [18,30,60,120]){
  test('a purr, a nuzzle and another purr never slide the pet forward at '+hz+' fps',()=>{
    const {g,frame,until}=garden({hz,width:320,height:680});g.continuity.random=()=>0;
    g.x=.219;
    function still(seconds){
      for(let i=0;i<Math.round(seconds*hz);i++){
        frame();
        assert.equal(g.pose.near,0);assert.equal(g.petScale,1);
        assert.equal(g.pathY,0);assert.equal(g.shownX,.219);
      }
    }
    g.down(.47,1.51);still(.5);assert.equal(g.name,'cuddle');
    g.drag(.55,1.55);still(.4);g.up(.55,1.55);
    until(()=>g.name==='leanIn');still(1.11);
    g.down(.52,1.57);assert.equal(g.name,'cuddle');still(.97);
    g.up(.52,1.57);still(1.01);
  });
}
test('a real tickle sometimes leads to an invitation and sometimes a different reaction',()=>{
  const choices=new Set(),rng=seeded(742);
  for(let i=0;i<48;i++){
    const c=new Continuity(rng);
    const d={pad:true,side:1,px:.85,py:.32,time:1,laughs:3,turns:5};
    const stroke=c.remember(3,d,true);
    choices.add(c.follow({clock:5,events:{},feelings:{joy:.72,tickle:.77}},{stroke}));
  }
  assert.ok(choices.has('encore')&&choices.has('holdLaugh')&&choices.has(undefined));
});
for(const mode of ['cancel','calm','menu','sleep','resume','food','game','song','turn']){
  test('no stale questions after '+mode,()=>{
    const {g,step,foot,rub,said}=garden({settings:{calm:mode==='calm'}});
    g.continuity.random=()=>0;
    if(mode==='cancel'){
      const [x,y]=foot(1);g.down(x,y);g.drag(x+.16,y);g.up(x,y,true);
      assert.equal(g.memory.cuddles,0);assert.equal(g.continuity.last,null);
    }else rub();
    if(mode==='menu')g.events.panel=()=>true;
    if(mode==='sleep')g.act('nap');
    if(mode==='resume')g.resume(78);
    if(mode==='game')g.startGame('pairs');
    if(mode==='food')g.drop(.62,2.4);
    if(mode==='song')g.act('dance');
    if(mode==='turn')g.act('spin');
    step(5);assert.equal(said('again'),0);
    if(mode==='game')assert.equal(g.mode,'pairs');
    if(mode==='sleep')assert.equal(g.name,'nap');
    if(mode==='song')assert.ok(g.dancing);
    if(mode==='food')assert.equal(g.memory.candies,1);
  });
}
test('a hard landing can check in before the laugh while a soft landing stays quiet',()=>{
  for(const speed of [1,6]){
    const {g,events,step}=garden();g.continuity.random=()=>0;
    g.air=.063;g.vy=-speed;g.begin('fall');step(.38);
    assert.equal(!!g.action.check,speed===6);
    const laughing=()=>events.filter(([k,v])=>k==='say'&&laughs[v]).length;
    assert.equal(laughing(),0);
    if(speed===6)assert.ok(g.pose.open>1&&Math.abs(g.pose.gazeX)<.01);
    step(.41);assert.equal(laughing(),Number(speed===6));
  }
});
test('a held laugh has puffed cheeks and one clear burst, followed by a shy peek',()=>{
  const {g,events,step,until}=garden();g.continuity.random=()=>0;
  g.begin('holdLaugh',{personal:true,auto:true});
  step(.7);assert.ok(g.pose.puff>.92&&g.pose.mouth<.1);
  step(.63);assert.ok(g.pose.puff<.1&&g.pose.mouth>.63);
  assert.equal(events.filter(([k,v])=>k==='say'&&laughs[v]).length,1);
  until(()=>g.name==='flustered');step(.68);
  assert.ok(g.pose.open<.01);step(.57);assert.equal(g.pose.coveredEye,0);
});
test('excited thoughts trail off into a question then a laugh',()=>{
  const {g,events,step,until}=garden();
  g.continuity.random=()=>0;g.feelings.joy=1;g.act('cheer');
  until(()=>g.name==='sidetracked');events.length=0;step(2.44);
  const lines=events.filter(e=>e[0]==='say').map(e=>e[1]);
  assert.deepEqual(lines.slice(0,2),['ki','pu']);assert.ok(laughs[lines[2]]);
});
for(const name of ['encore','holdLaugh','flustered','sidetracked','leanIn']){
  test(name+' gestures keep the paws clear with both grips and glasses',()=>{
    for(const side of [-1,1])for(const hat of ['plain','glasses']){
      const {g,frame}=garden({settings:{hat},hz:30});
      g.begin(name,{personal:true,auto:true,side});
      for(let i=0;i<147&&g.name===name;i++){frame();checkPose(g.pose)}
    }
  });
}
