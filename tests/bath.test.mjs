import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {Stage} from '../src/layout.js';
import {favourite,milestones,normalize} from '../src/memory.js';
import {hairstyles} from '../src/bath.js';
import {solveRig} from '../src/rig.js';

function bath(hz=60,calm=false){
  const events=[];
  const log=(key,...args)=>events.push([key,...args]);
  const s=new Stage(320,568);
  const a=new Proxy({songTime:()=>null,mouth:()=>null},{get:(t,k)=>t[k]??((...args)=>{log(k,...args)})});
  const g=new Game(s,normalize({hat:'bow',calm}),a,{step(){},spawn:(...args)=>log('spawn',...args)},{
    mode:name=>s.fit(320,568,66,133,name),bathTool:key=>log('tool',key),hint:(...args)=>log('hint',...args)
  });
  const step=n=>{for(let i=0;i<Math.round(n*hz);i++)g.step(1/hz)};
  g.startGame('bath');step(.39);
  const b=g.play.extra;
  const tap=(x,y)=>{g.down(x,y);g.up(x,y)};
  const tool=(name,id=1)=>assert.equal(g.bathTool(name,0,-1.23,id),true);
  const stroke=()=>{
    tool('wash');
    for(const x of [-.57,.14,.56,-.39]){g.drag(x,1.56,1);step(.061)}
    g.up(-.39,1.56,false,1);
  };
  return {g,s,b,events,step,tool,tap,stroke};
}

test('a scrub and rinse earns one bath, restores the outfit and remembers the duck',()=>{
  for(const hz of [20,30,60,120])for(const calm of [true,false]){
    const {g,b,step,stroke,events}=bath(hz,calm);
    assert.equal(g.hat,'plain');assert.equal(g.pose.hat,'plain');assert.equal(g.memory.hat,'bow');
    const unlocked=milestones.find(row=>row[0]==='bath')[2];
    assert.ok(!unlocked(g.memory));assert.equal(favourite(g.memory),'duck');
    for(let i=1;i<=2;i++){
      stroke();assert.ok(b.ready&&b.suds.length>0);
      assert.equal(g.score,i-1);assert.equal(g.driver,null);
      b.choose('rinse');step(.5);
      assert.ok(b.foam>0&&b.foam<.84&&b.wet>0&&b.shower>.92);
      step(2.51);
      assert.equal(g.score,i);assert.equal(g.memory.bath,i);
      assert.equal(b.suds.length,0);assert.equal(b.foam,0);
      assert.equal(b.tool,'wash');assert.ok(!b.held&&!b.auto);
      assert.ok(unlocked(g.memory));
      b.choose('rinse');step(2);
      assert.equal(g.score,i);assert.equal(b.tool,'wash');
    }
    assert.equal(events.filter(([k,v,icon])=>k==='hint'&&icon==='bath').length,1);
    g.endGame();step(.31);
    assert.equal(g.hat,'bow');assert.equal(g.pose.hat,'bow');
    assert.equal(normalize(g.memory).bath,2);
    assert.equal(g.play,null);assert.equal(g.action.name,'idle');
  }
});

test('lighter graphics keep the duck, suds and score with fewer spray particles',()=>{
  const {g,b,step,stroke}=bath(24);
  g.fx.density=.21;
  stroke();b.duck();
  for(let i=0;i<5;i++){b.choose('style');step(.14)}
  assert.ok(b.bubbles.length>0&&b.bubbles.length<=8);
  assert.ok(g.pose.submerged);
  b.choose('rinse');
  for(let i=0;i<68;i++){
    step(1/24);
    assert.ok(b.drops.length<=10);
  }
  assert.equal(g.score,1);assert.equal(b.foam,0);
  g.endGame();step(1/24);
  assert.ok(!g.pose.submerged);
});

test('foam can be tapped, swiped either way, stretched and squished, but styling alone never scores',()=>{
  const {g,b,step,tap,stroke}=bath();
  b.choose('style');assert.equal(b.hair,'buns');assert.ok(b.ready);
  b.choose('rinse');step(2.7);assert.equal(g.score,0);
  stroke();
  const seen=new Set();
  for(let i=0;i<hairstyles.length;i++){
    tap(0,2.067);step(.27);seen.add(b.hair);
  }
  assert.deepEqual(seen,new Set(hairstyles));
  const style=b.hair;
  g.down(.39,2.11);g.drag(-.23,2.12);step(.31);
  assert.notEqual(b.hair,style);
  g.drag(.46,2.76);step(.34);assert.equal(b.hair,style);
  assert.ok(b.bend>.11&&b.height>.14);
  g.drag(.44,1.656);step(.12);assert.ok(b.height<-.1);
  g.up(.44,1.656);step(1.7);assert.ok(Math.abs(b.bend)<.01);
  g.down(0,2.24);g.up(0,2.24,true);assert.equal(b.hair,style);
  b.choose('rinse');step(3);
  assert.equal(g.score,1);assert.equal(b.height,0);
});

test('the shower follows a captured finger, pauses off the fur, and never gets stuck on cancel or exit',()=>{
  const {g,b,step,tool,stroke}=bath();
  stroke();tool('rinse',7);
  assert.equal(g.bathTool('style',0,-1,8),false);
  g.drag(1.23,2.17,7);step(.49);
  const start=b.foam;assert.ok(b.waterX>1.07&&start>.6&&!b.auto);
  step(.63);assert.equal(b.foam,start);
  g.drag(.53,1.81,7);step(.54);
  assert.ok(b.foam<start-.14);
  g.up(0,0,true,7);
  const left=b.foam;step(1);
  assert.ok(b.shower<.001&&!b.auto&&b.held===null);
  assert.equal(b.foam,left);assert.equal(g.score,0);
  tool('rinse',8);g.drag(0,1.72,8);step(3);
  assert.equal(g.score,1);assert.equal(b.tool,'wash');
  g.up(0,1.72,false,8);tool('wash',9);g.endGame();g.up(0,.8,false,9);step(.34);
  assert.equal(g.driver,null);assert.equal(g.response,null);assert.equal(g.name,'idle');
  assert.equal(g.bathTool('style',0,.8,1),false);
});

test('the duck bobs, coasts and draws a look, a splash and shake stay bounded on a busy phone',()=>{
  for(const calm of [true,false]){
    const {g,b,step,stroke,tap,events}=bath(30,calm);
    g.down(b.duckX,b.duckY);
    assert.equal(b.held,'duck');g.drag(.68,.42);step(.163);
    assert.ok(b.duckY>.63&&b.duckX>.43&&g.focus.x>0);
    g.up(.68,.42);const x=b.duckX;step(.124);
    assert.ok(b.duckX>x&&b.drops.length>0);
    assert.ok(events.some(([k,v])=>k==='clip'&&v==='peep'));
    step(.9);tap(0,-.12);assert.ok(b.splash>0);
    stroke();const style=b.hair;
    g.shake('light');assert.notEqual(b.hair,style);
    for(let i=0;i<118;i++){
      if(i%11===0)g.shake('light');
      else b.wash(.4,1.6,.02);
      step(.036);
      assert.ok(Math.abs(b.duckX)<=1.256);
      assert.ok(b.suds.length<=28&&b.bubbles.length<=(calm?6:15)&&b.drops.length<=(calm?10:43));
      const p=solveRig(g.pose);
      assert.ok(p.arms.every(arm=>arm.b.every(Number.isFinite)));
    }
    assert.equal(g.score,0);
    step(8);
    assert.equal(b.suds.length,0);assert.equal(b.drops.length,0);
    assert.ok(b.bubbles.length<=7);
  }
});
