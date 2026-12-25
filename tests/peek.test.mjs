import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {Stage} from '../src/layout.js';
import {normalize} from '../src/memory.js';
import {CoverSensor} from '../src/peek.js';
import {solveRig} from '../src/rig.js';

function setup(width=360,height=744,hz=60){
  const events=[];
  const stage=new Stage(width,height,74,83);
  const a=new Proxy({songTime:()=>null,mouth:()=>null},{
    get:(t,k)=>t[k]??((...args)=>{events.push([k,...args])})
  });
  const g=new Game(stage,normalize({}),a,{step(){},spawn(){}});g.begin('idle');
  g.animator.nextBlink=100;g.nextAsk=100;g.feelings.pick=()=>undefined;
  const step=n=>{for(let i=0;i<Math.round(n*hz);i++)g.step(1/hz)};
  step(.32);
  return {g,step,events,y:stage.point(100,77).y};
}
for(const [w,h,hz] of [[320,568,24],[360,780,60],[412,925,120]]){
  test('a sweep hides both eyes and peeks from the other side on a '+w+'px phone',()=>{
    for(const dir of [-1,1]){
      const {g,step,events}=setup(w,h,hz);
      g.down(dir*.84,1.3,1);
      for(let j=1;j<=6;j++){step(.044);g.drag(dir*(.84-j*.28),1.324,1)}
      g.up(-dir*.84,1.32,false,1);
      assert.equal(g.name,'peekaboo');assert.equal(g.touch,null);
      assert.deepEqual(g.memory.tricks,['peekaboo']);assert.equal(g.memory.cuddles,0);
      step(.705);assert.ok(g.pose.open<.01);
      for(const arm of solveRig(g.pose).arms)assert.ok(arm.b[1]>.165&&arm.b[2]>1.05);
      step(.459);assert.ok(g.pose.open>.91);
      const side=g.pose.coveredEye;
      assert.ok(solveRig(g.pose).arms[side].b[1]>.15&&g.pose.arms[1-side].b[1]<.033);
      step(1.106);assert.ok(g.pose.air>.16);
      step(1.04);assert.equal(g.name,'idle');
      assert.equal(events.filter(([k,v])=>k==='say'&&v==='trill').length,1);
      assert.equal(g.treats.length,0);
    }
  });
  test('cover at the top waits for release, right through a second peek at '+w+'px',()=>{
    const {g,y,step,events}=setup(w,h,hz);
    g.down(.34,y,1);
    step(.37);
    assert.equal(g.name,'peekaboo');assert.ok(g.action.covered);
    step(2.53);assert.equal(g.name,'peekaboo');
    assert.ok(g.pose.open>.9);
    const eye=g.pose.coveredEye;
    step(1.912);assert.notEqual(g.pose.coveredEye,eye);
    assert.equal(events.filter(([k,v])=>k==='say'&&v==='trill').length,0);
    g.up(.34,y,false,1);step(.45);
    assert.ok(g.pose.air>.12);
    step(1.21);assert.equal(g.name,'idle');assert.equal(g.treats.length,0);
    assert.equal(events.filter(([k,v])=>k==='say'&&v==='trill').length,1);
  });
}

test('two fingers or a wide palm cover immediately, while a quick tap still feeds',()=>{
  const {g,y,step}=setup();
  g.down(.52,y,1);g.down(-.37,y,2);
  assert.equal(g.name,'peekaboo');step(.69);
  g.up(.52,y,false,1);step(1.81);assert.equal(g.action.time,1.7);
  g.up(-.37,y,true,2);step(1.6);assert.equal(g.name,'idle');
  g.down(0,y,1,false,36);assert.equal(g.name,'peekaboo');step(.075);g.up(0,y,false,1);
  step(1.1);assert.ok(g.pose.air>.055);step(1);assert.equal(g.name,'idle');
  g.down(0,y,1);step(.058);g.up(0,y,false,1);
  assert.equal(g.name,'approach');assert.equal(g.treats.length,1);
});

test('swiping from just outside or from above works without breaking lift, tickles or a song',()=>{
  for(const [x,y,ex,ey] of [[-1.23,1.23,.86,1.14],[0,2.52,.07,.698]]){
    const {g,step}=setup();
    g.down(x,y);step(.18);g.drag(ex,ey);g.up(ex,ey);
    assert.equal(g.name,'peekaboo');assert.equal(g.treats.length,0);
  }
  const {g,y,step}=setup();
  g.down(-.58,.81);g.drag(.72,.79);g.drag(-.63,.88);g.up(-.63,.88);
  assert.equal(g.name,'tickle');step(1.96);
  g.down(0,1.26);g.drag(.06,2.036);step(.121);assert.equal(g.name,'lift');
  g.up(.06,2.036);step(2);
  g.act('dance',{song:'drumset'});const jam=g.jam;
  g.down(0,y);step(.45);g.up(0,y);
  g.down(-.64,1.39);g.drag(.64,1.39);g.up(.64,1.39);
  assert.equal(g.jam,jam);assert.equal(g.name,'dance');
});

test('a face swipe in Pairs preserves cards and returns to watching the game',()=>{
  const {g,step}=setup();g.startGame('pairs');step(.33);
  const play=g.play,deck=play.extra.cards;g.score=2;
  g.down(-.65,1.24);g.drag(.71,1.24);g.up(.71,1.24);
  assert.equal(g.name,'peekaboo');step(3.21);
  assert.equal(g.play,play);assert.equal(g.score,2);
  assert.equal(g.play.extra.cards,deck);assert.equal(g.name,'watch');
});

test('proximity and light covers debounce, ignore a dim room and release after a sensor reset',()=>{
  const {g,step}=setup(),sensor=new CoverSensor(value=>g.peek.sensor(value));
  sensor.light(7,0);sensor.light(1,80);sensor.frame(300);assert.equal(g.name,'idle');
  sensor.light(106,400);sensor.light(2,450);sensor.frame(520);sensor.light(99,560);
  sensor.frame(740);assert.equal(g.name,'idle');
  sensor.light(1,780);sensor.frame(930);step(2.57);assert.equal(g.name,'peekaboo');
  sensor.light(88,1000);step(1.53);assert.equal(g.name,'idle');
  sensor.proximity(true,1100);sensor.frame(1250);step(.68);assert.equal(g.name,'peekaboo');
  g.peek.reset();step(2);assert.equal(g.name,'idle');
  sensor.proximity(false,1700);sensor.proximity(true,1800);sensor.frame(2000);step(13);
  assert.notEqual(g.name,'peekaboo');assert.equal(g.treats.length,0);
});
