import test from 'node:test';
import assert from 'node:assert/strict';
import {garden,checkPose} from './garden-fixture.mjs';
import {Game} from '../src/game.js';
import {normalize} from '../src/memory.js';
import {projectPoint} from '../src/rig.js';
import {hornRoot,hornAngle} from '../src/looks.js';
import {petSpot} from '../src/touch.js';

const spots=['left','right','belly','cheek','head','horn'];
function position(f,spot){
  const {g,foot}=f;
  if(spot==='left'||spot==='right')return foot(spot==='left'?-1:1);
  if(spot==='horn'){
    const [,base,height]=hornRoot(g.memory.horns,1);
    const angle=hornAngle(g.memory.horns,g.pose,1);
    const point=projectPoint(g.pose,-Math.sin(angle)*height*.79,base+Math.cos(angle)*height*.79,-.146);
    return [g.shownX+point.x,point.y+g.pose.air];
  }
  const [x,y,z]=spot==='cheek'?[.664,-.016,.677]:spot==='head'?[0,.668,.611]:[0,-.309,.962];
  const pt=projectPoint(g.pose,x,y,z);
  return [g.shownX+pt.x,pt.y+g.pose.air];
}
function touch(f,spot,{tap=false,cancel=false,learned=false,id=0}={}){
  const {g,step}=f;
  const [x,y]=position(f,spot);
  g.down(x,y,id);
  const d=g.touch||g.response;
  assert.ok(d,'missed '+spot);
  assert.equal(petSpot(d),spot);
  assert.equal(d.favourite,learned);
  if(!tap){
    if(spot==='horn'){
      for(const delta of [-.08,.054,.091]){g.drag(x+delta,y,id);step(.025)}
      assert.ok(d.shivering);
    }
    step(.64);
    if(learned&&!d.shivering)assert.equal(d.delighted,true);
  }
  g.up(x,y,cancel,id);
  return d;
}
function rest(f){
  f.g.begin('idle');f.step(.61);
}
for(const spot of spots){
  test('learns '+spot+' after two completed pets and recognises it on the next visit',()=>{
    const f=garden(),{g}=f;
    touch(f,spot,{cancel:true});
    assert.equal(g.relationship.favouriteSpot,null);
    assert.deepEqual(g.memory.relationship.greetings.list,[]);
    rest(f);touch(f,spot);rest(f);touch(f,spot);
    assert.deepEqual(g.memory.relationship.greetings.list,[spot]);
    assert.deepEqual(g.memory.relationship.spots.list,[spot,spot]);
    assert.equal(g.relationship.favouriteSpot,spot);
    assert.equal(g.relationship.greeting,null);
    const next=garden({settings:JSON.parse(JSON.stringify(g.memory))});
    touch(next,spot,{learned:true});
    assert.equal(next.g.relationship.greeting,spot);
    assert.equal(next.g.memory.cuddles,3);
    const hello=new Game(f.s,normalize(next.g.memory),g.sound,g.fx);
    assert.equal(hello.name,'hi');
    assert.equal(hello.action.greeting,spot);
    for(let i=0;i<123;i++){
      hello.step(1/60);
      assert.equal(hello.pose.near,0);
      checkPose(hello.pose);
      if(i===74){
        const p=hello.pose;
        assert.ok(p.blush>.99);
        if(spot==='left'||spot==='right'){
          const i=spot==='left'?0:1;
          assert.equal(p.toes.i,i);assert.ok(p.toes.amount>.94);
          assert.ok(p.feet[i][1]>p.feet[1-i][1]+.067);
        }else if(spot==='belly')assert.ok(p.gazeY<-.55);
        else if(spot==='cheek')assert.ok(p.cheek>.04);
        else assert.ok(p.pitch>.129&&p.open<.25);
      }
    }
  });
  test('a '+spot+' tap is a hello but not a favourite stroke',()=>{
    const f=garden();
    touch(f,spot,{tap:true});
    const {g}=f;
    assert.deepEqual(g.memory.relationship.greetings.list,[spot]);
    assert.equal(g.memory.relationship.spots.n,0);
    assert.equal(g.memory.cuddles,0);
  });
}
for(const hz of [18,30,60,120]){
  test('a familiar rub is warmer without moving forward at '+hz+' fps',()=>{
    const settings={relationship:{spots:{list:['head','head']}}};
    const f=garden({settings,hz}),{g,events,frame}=f;
    const [x,y]=position(f,'head');
    g.down(x,y);
    for(let i=0;i<2*hz;i++){
      frame();assert.equal(g.pose.near,0);assert.equal(g.petScale,1);
      assert.equal(g.pathY,0);assert.equal(g.shownX,0);
    }
    assert.equal(g.name,'cuddle');
    assert.ok(g.pose.blush>1.01&&g.pose.cheek>.028);
    assert.ok(events.some(([k,,head,warm])=>k==='pet'&&head&&warm));
    g.up(x,y);
    rest(f);
    const d=touch(f,'left');
    assert.ok(d.laughs>0);
    assert.equal(g.relationship.favouriteSpot,'head');
  });
}
test('a visit teaches a greeting once and a short pause or active game cannot start a second one',()=>{
  const f=garden(),{g}=f;
  touch(f,'belly',{tap:true});
  rest(f);g.resume(4);
  touch(f,'left',{tap:true});
  assert.deepEqual(g.memory.relationship.greetings.list,['belly']);
  g.startGame('pairs');f.step(.42);g.resume(40);
  assert.ok(!g.relationship.awaitingHello);
  g.endGame();rest(f);
  g.resume(44);assert.ok(g.relationship.awaitingHello);
  touch(f,'belly',{tap:true});
  assert.equal(g.relationship.greeting,'belly');
  rest(f);g.resume(24);
  assert.equal(g.action.greeting,'belly');
  assert.equal(g.name,'hi');
  assert.ok(g.relationship.awaitingHello);
});
test('a game pet can teach a favourite without training a welcome',()=>{
  const f=garden(),{g}=f;
  g.startGame('pairs');f.step(.54);
  for(let i=0;i<2;i++){
    touch(f,'head');f.step(.59);
    assert.equal(g.mode,'pairs');
  }
  assert.equal(g.relationship.favouriteSpot,'head');
  assert.equal(g.memory.relationship.greetings.n,0);
});
test('two cheek squeezes teach one spot and never record the second finger as another cuddle',()=>{
  const f=garden(),{g,step}=f;
  for(let i=0;i<2;i++){
    const [x,y]=position(f,'cheek');
    g.down(-x,y,1);g.down(x,y,2);step(.142);
    g.drag(-x+.32,y,1);g.drag(x-.32,y,2);step(.201);
    g.up(x,y,false,2);g.up(-x,y,false,1);step(.79);
  }
  assert.equal(g.memory.cuddles,2);
  assert.deepEqual(g.memory.relationship.greetings.list,['cheek']);
  assert.equal(g.relationship.favouriteSpot,'cheek');
});
test('a lifted, thrown or airborne pet never records a hello',()=>{
  const f=garden(),{g,step}=f;
  g.down(0,1.15);g.drag(0,2.4);step(.25);g.up(0,2.4);
  assert.equal(g.name,'fall');assert.ok(g.air>0);
  g.down(0,g.pose.air+1.23);step(.03);g.up(0,g.pose.air+1.23);
  assert.ok(g.relationship.awaitingHello);
  assert.deepEqual(g.memory.relationship.greetings.list,[]);
});
test('sliding onto a favourite pad updates the response to giggles',()=>{
  const f=garden({settings:{relationship:{spots:{list:['right','right']}}}});
  const {g,step,events}=f;
  g.down(0,.84);step(.36);assert.ok(!g.touch.favourite);
  const pos=f.foot(1),then=events.length;
  g.drag(...pos);step(.47);
  assert.ok(g.touch.pad&&g.touch.favourite&&g.touch.laughs);
  assert.ok(!events.slice(then).some(([k])=>k==='pet'));
  g.up(...pos);
  assert.equal(g.memory.relationship.spots.list.at(-1),'right');
});
test('Crest offers the top of his head when his usual horns are tucked under a hat or hidden',()=>{
  const {g}=garden({settings:{relationship:{greetings:{list:['horn','horn']}}}});
  g.memory.horns='smooth';
  assert.equal(g.begin('hi').greeting,'head');
  g.memory.horns='classic';g.memory.festive='elf';
  assert.equal(g.begin('hi').greeting,'head');
  g.memory.festive='everyday';
  assert.equal(g.begin('hi').greeting,'horn');
  assert.ok(!g.begin('hi',{home:true}).greeting);
  assert.ok(!g.begin('wave').greeting);
});
test('a favourite touch does not change the rate of friendship rewards',()=>{
  const f=garden(),{g}=f;
  for(let i=0;i<5;i++){
    touch(f,'head',{learned:i>=2});rest(f);
  }
  assert.equal(g.memory.cuddles,5);assert.equal(g.memory.stars,15);
  touch(f,'head',{cancel:true,learned:true});
  assert.equal(g.memory.relationship.spots.n,5);
  assert.equal(g.memory.stars,15);
});
