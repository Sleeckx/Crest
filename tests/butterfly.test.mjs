import test from 'node:test';
import assert from 'node:assert/strict';
import {garden,checkPose} from './garden-fixture.mjs';
import {charms,charmAt} from '../src/charms.js';
import {butterflyPoint,butterflyLength} from '../src/butterfly.js';
import {projectPoint} from '../src/rig.js';

function star(g){
  const pt=charms(g).star;
  assert.equal(charmAt(g,pt.x,pt.y),'butterfly');
  g.down(pt.x,pt.y,14);
  g.up(pt.x,pt.y,false,14);
  assert.equal(g.name,'butterfly');
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(const hz of [18,30,60,120])for(const side of [-1,1]){
  test('a visitor lands on the live nose then leaves with one sneeze at '+hz+' Hz, side '+side,()=>{
    const {g,s,frame,events,said}=garden({hz,width:320,height:568,settings:{hat:side<0?'glasses':'plain'}});
    g.x=side*s.limit;
    const a=g.begin('butterfly',{auto:true}),x=g.x;
    const before=g.memory.stars;
    let last,close=0,landed=0;
    for(let i=0;i<Math.ceil((butterflyLength+.2)*hz);i++){
      frame();
      if(g.name!=='butterfly')break;
      const p=g.pose,b=butterflyPoint(g);
      checkPose(p);
      assert.equal(g.x,x);assert.equal(p.near,0);
      if(b.opacity>.04){
        assert.ok(Math.abs(b.x)+b.size*.5<s.half,'wing past edge at '+a.time);
        assert.ok(b.y+b.size*.46<s.ceiling,'clipped at top');
        if(last)assert.ok(hz*distance(b,last)<10.3,'jump at '+a.time);
      }
      if(a.time>1.72&&a.time<4.7){
        const nose=projectPoint(p,0,.154,.936);
        assert.ok(distance(b,{x:g.shownX+nose.x,y:nose.y+p.air})<.00001);
        assert.ok(p.converge>.99);
        assert.ok(p.mouth>.038);
        landed++;
      }
      if(a.time>5.4&&p.open<.1)close++;
      last=b;
    }
    assert.ok(landed>2*hz&&close>0);
    assert.equal(said('achoo'),1);assert.equal(g.name,'idle');
    assert.equal(butterflyPoint(g),undefined);assert.equal(g.treats.length,0);
    assert.equal(g.memory.stars,before);
    assert.ok(!events.some(([k,v])=>k==='fx'&&v==='star'));
  });
}
for(const calm of [false,true])for(const [width,height] of [[320,568],[390,844],[844,390]]){
  test('a finger can carry and release the butterfly on '+width+'×'+height+', calm='+calm,()=>{
    const {g,step,s,until,said}=garden({width,height,settings:{calm}});
    star(g);step(2.38);
    const b=butterflyPoint(g);
    assert.equal(g.down(b.x,b.y,117),true);
    assert.equal(g.touch,null);
    g.drag(-1.16,1.51,118);g.up(-1.16,1.51,false,118);
    step(.62);
    assert.equal(g.action.finger.id,117);
    for(const dir of [-1,1]){
      g.drag(dir*1.17,1.59,117);
      step(.47);
      const now=butterflyPoint(g);
      assert.ok(Math.abs(now.x-dir*1.17)<.016);
      assert.ok(now.y>1.75&&now.y<2.1);
      assert.ok(dir*g.pose.gazeX>.5);
      assert.ok(g.pose.converge<.02);
      assert.equal(g.petScale,1);
    }
    g.drag(3*s.half,s.ceiling+1,117);step(.36);
    const far=butterflyPoint(g);
    assert.ok(far.x+far.size*.47<s.half&&far.y+far.size*.41<=s.ceiling);
    g.up(far.x,far.y,true,117);
    assert.equal(g.action.finger.id,null);
    until(()=>g.name!=='butterfly');
    assert.equal(g.name,'idle');assert.equal(g.treats.length,0);
    assert.equal(said('coo'),1);assert.equal(said('achoo'),1);
    assert.equal(g.pose.converge,0);
  });
}
test('tap and release still leaves time to see the butterfly on a fingertip',()=>{
  const {g,step,until,said,events}=garden();
  star(g);step(2.22);const b=butterflyPoint(g);
  g.down(b.x,b.y,1);g.up(b.x,b.y,false,1);
  step(.61);
  const c=butterflyPoint(g);
  assert.ok(c.y-b.y>.261&&Math.abs(c.x-b.x)<.022);
  assert.ok(events.some(e=>e[0]==='fx'&&e[1]==='heart'));
  assert.equal(said('achoo'),0);
  step(.98);assert.equal(g.name,'butterfly');
  until(()=>g.name==='idle',2.4);
  assert.equal(said('achoo'),1);
});
test('offering an open finger beside the cheek does not drop a sweet',()=>{
  const {g,step}=garden();star(g);step(2.074);
  g.down(1.34,1.03,5);step(.7);
  assert.equal(g.action.finger.id,5);
  assert.equal(g.treats.length,0);
  assert.ok(g.pose.gazeX>.79);
  g.up(1.34,1.03,false,5);
});
test('a miss on the tummy still pets Crest and cancels all remaining cues',()=>{
  const {g,step,said}=garden();star(g);step(2.25);
  g.down(0,.521,5);
  assert.equal(g.name,'press');
  g.drag(.28,.5,5);g.up(.28,.5,false,5);
  assert.equal(g.touch,null);
  assert.equal(butterflyPoint(g),undefined);
  g.nextChat=Infinity;g.feelings.pick=()=>null;
  step(4.05);assert.equal(said('achoo'),0);
  assert.equal(g.pose.converge,0);
});
test('leaving the garden with a captured visitor releases it without affecting later presses',()=>{
  for(const stop of [g=>g.startGame('pairs'),g=>g.act('nap'),g=>g.resume(5),g=>g.act('phone')]){
    const {g,step,said}=garden();star(g);step(2.12);
    g.down(-1.37,1.199,5);
    assert.equal(g.action.finger.id,5);
    stop(g);g.drag(.33,.9,5);g.up(.33,.9,true,5);
    assert.equal(g.action.finger,undefined);
    assert.equal(butterflyPoint(g),undefined);
    assert.equal(g.touch,null);
    step(.57);assert.equal(said('achoo'),0);
  }
});
test('a missing touchend cannot hold Crest in the butterfly scene forever',()=>{
  const {g,step,until,said}=garden();star(g);step(2);g.down(1.3,1.36,5);
  step(3.92);assert.equal(g.action.finger.id,5);
  until(()=>g.name!=='butterfly',5);
  g.up(.2,.2,true,5);
  assert.equal(g.name,'idle');assert.equal(said('achoo'),1);assert.equal(g.touch,null);
});
test('a covered, hidden or busy ornament cannot steal another interaction',()=>{
  const {g}=garden();const {x,y}=charms(g).star;
  assert.equal(charmAt(g,x+.5,y+.2),undefined);
  for(const block of [{night:.88},{air:.04},{touch:{}},{pawTime:1},{mode:'bath'}]){
    const k=Object.keys(block)[0],old=g[k];
    Object.assign(g,block);assert.equal(charmAt(g,x,y),undefined);
    g[k]=old;
  }
  g.events.panel=()=>true;assert.equal(charmAt(g,x,y),undefined);
  g.events.panel=()=>false;
  for(const name of ['nap','wave','dance','chat','butterfly']){
    g.begin(name);assert.equal(charmAt(g,x,y),undefined);
  }
});
test('the butterfly can arrive spontaneously during a quiet moment without a tap',()=>{
  const {g,frame,step}=garden();
  g.feelings.choose=weights=>weights.butterfly>0?'butterfly':undefined;
  g.nextEmote=0;frame();
  assert.equal(g.name,'butterfly');assert.ok(g.action.personal);
  step(2.1);assert.ok(g.pose.converge>.98);
  assert.equal(g.treats.length,0);
});
