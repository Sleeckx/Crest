import {test} from 'node:test';
import assert from 'node:assert/strict';
import {solveRig,bellyPoint,pointOn,armRadius} from '../src/rig.js';
import {propLengths,heldProp} from '../src/prank-props.js';
import {garden,checkPose} from './garden-fixture.mjs';

const prop=g=>heldProp(solveRig(g.pose));
const near=(x,y,e=.002)=>assert.ok(Math.abs(x-y)<e,x+' != '+y);
const cell=(p,side)=>bellyPoint(p,...p.arms[side<0?0:1].b);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

for(const side of [-1,1]){
  test('the peppermint peeks out, hides behind the hip and reappears on side '+side,()=>{
    const {g,step,events}=garden({settings:{hat:'glasses'}});
    g.begin('hideSweet',{side,auto:true});
    step(.94);let q=prop(g);
    assert.ok(q.x*side>.916&&q.z>.31&&!q.hidden&&g.pose.gazeX*side>.794);
    const [x,y,z]=cell(g.pose,side);
    near(q.x,x+.178*side);near(q.y,y+.179);near(q.z,z+.128);
    step(1.38);q=prop(g);
    assert.ok(q.hidden&&q.z<-.83&&Math.abs(q.x)<.723);
    assert.ok(g.pose.gazeX*side<-.572&&g.pose.gazeY>.412&&g.pose.puff>.25);
    step(1.91);q=prop(g);
    assert.ok(q.x*side>.914&&q.z>.439&&!q.hidden&&g.pose.open<.09);
    step(1.44);assert.equal(g.name,'idle');assert.equal(g.pose.prop,undefined);
    assert.equal(g.memory.stars,0);assert.equal(g.memory.candies,0);
    assert.equal(g.treats.length,0);
    assert.equal(events.filter(([k,v])=>k==='clip'&&v==='ruffle').length,4);
  });
  test('a tap on the visible wrapper catches the prank on side '+side,()=>{
    const {g,step}=garden();g.begin('hideSweet',{side,auto:true});step(.733);
    const q=prop(g),x=g.shownX+q.x+side*.126;
    assert.ok(g.hit(x,q.y));
    g.down(x,q.y);step(.074);g.up(x,q.y);step(.283);
    assert.ok(g.name==='boop'&&g.action.caught&&g.pose.paws[0]>.854);
    assert.equal(g.treats.length,0);assert.equal(g.memory.candies,0);
    assert.equal(g.pose.prop,undefined);
  });
}

for(const who of ['bear','bunny','duck']){
  test('tosses the favourite '+who+', balances it, and catches it on the opposite paw',()=>{
    for(const side of [-1,1]){
      const {g,step,events}=garden({settings:{[who]:11}});
      g.begin('perchToy',{side,auto:true});step(1.245);
      const hand=cell(solveRig(g.pose),side);
      let q=prop(g);assert.equal(q.who,who);
      near(q.y,hand[1]+.372);
      step(.497);q=prop(g);assert.ok(q.y>2.417&&g.pose.gazeY>.89);
      step(.69);q=prop(g);
      assert.ok(Math.abs(q.x)<.3&&q.y>2.04&&q.y<2.28&&g.pose.gazeY>.87);
      const tilt=q.tilt;
      step(.384);q=prop(g);
      assert.ok(Math.abs(tilt-q.tilt)>.134&&q.who===who);
      step(1.621);q=prop(g);
      const catchPaw=cell(g.pose,-side);
      near(q.y,catchPaw[1]+.372);near(q.x,catchPaw[0]-.054*side);
      assert.equal(events.filter(([k])=>k==='thump').length,2);
      step(1.621);assert.equal(g.name,'idle');assert.equal(g.pose.prop,undefined);
      assert.ok(g.memory[who]===11&&g.memory.stars===0);
    }
  });
}
test('the airborne toy is a touch target, never a request to drop real food',()=>{
  const {g,step}=garden();g.begin('perchToy',{auto:true});step(1.732);
  const {x,y}=prop(g);assert.ok(y>2.423&&g.hit(x,y));
  g.down(x,y);step(.03);g.up(x,y);step(.44);
  assert.equal(g.name,'boop');assert.equal(g.treats.length,0);
});
for(const name of Object.keys(propLengths)){
  test(name+' waits for room rather than shifting a seated pet in from the edge',()=>{
    for(const side of [-1,1]){
      const {g,s,frame}=garden({width:320,height:568,hz:30});
      const x=g.x=side*s.limit;
      g.begin(name,{auto:true,side});
      assert.equal(g.name,'inspect');assert.equal(g.action.side,-side);
      for(let i=0;i<60;i++){
        frame();assert.equal(g.shownX,x);assert.equal(g.pathY,0);assert.equal(prop(g),undefined);
      }
    }
  });
  test(name+' interrupts instantly for a cuddle, a meal or a nap, without a ghost prop',()=>{
    for(const next of ['cuddle','approach','nap']){
      const {g,step}=garden();g.begin(name,{auto:true});step(1.613);assert.ok(prop(g));
      if(next==='cuddle'){g.down(.12,.994);g.drag(.344,1.012)}
      if(next==='approach')g.drop(.153,2.1,'berry');
      if(next==='nap')g.act('nap');
      step(.23);assert.equal(g.name,next);assert.equal(prop(g),undefined);
    }
  });
  for(const hat of ['plain','glasses','phones','santa','elf','reindeer']){
    test(name+' stays in frame and clears the '+hat+' accessory on either side',()=>{
      for(const side of [-1,1]){
        const {g,s,frame}=garden({width:320,height:568,hz:30,settings:{hat,bunny:5}});
        if(['santa','elf','reindeer'].includes(hat))Object.assign(g.memory,{festive:hat,season:2026});
        const seat=g.x=s.safe(side*s.limit,1.8);
        g.begin(name,{auto:true,side});
        assert.equal(g.name,name);
        let previous;
        for(let i=0;i<30*propLengths[name];i++){
          frame();const p=solveRig(g.pose),q=heldProp(p);
          checkPose(p);assert.equal(g.shownX,seat);
          if(!q||q.scale<.041)continue;
          const radius=q.scale*.319;
          assert.ok(Math.abs(g.shownX+q.x)+radius<s.half);
          assert.ok(q.y+q.scale*.405<3.457);
          assert.ok(s.py(q.y+q.scale*.405)>0);
          assert.ok(q.y-radius>0);
          if(previous&&q.scale>.584&&previous.scale>.584)assert.ok(distance(q,previous)<.335);
          previous=q;
          for(let j=0;j<2;j++){
            const arm=p.arms[j],sign=j===0?-1:1;
            assert.ok(Math.hypot(...arm.b.map((x,k)=>x-arm.a[k]))<1.035);
            if(hat==='phones'){
              // Distances are relative to the ear cup plus the radius of a
              // curved arm or toy. Allow for the fleece's small contact patch.
              for(let k=0;k<=8;k++){
                const [u,v,w]=pointOn(arm,k/8),r=armRadius(p,arm,k/8);
                const d=Math.hypot((u-sign*1.034)/(.204+r),(v-.078)/(.298+r),(w-.164)/(.271+r));
                assert.ok(d>.943);
              }
              const [x,y,z]=bellyPoint(p,sign*1.034,.078,.164),r=name==='perchToy'?.209:.166;
              assert.ok(Math.hypot((q.x-x)/(.212+r),(q.y-y)/(.298+r),(q.z-z)/(.271+r))>.946);
            }
          }
        }
      }
    });
  }
}
for(const pending of ['chat','solo','perchToy']){
  test('leaves time for a real nap instead of starting one last '+pending,()=>{
    const {g,step,until}=garden();
    g.feelings.napAfter=108.992;g.feelings.alone=104.664;
    g.feelings.playtime=pending==='solo'?101:Infinity;
    if(pending==='chat')g.nextChat=0;
    if(pending==='perchToy'){g.feelings.pick=()=>'perchToy';g.nextEmote=0}
    step(3.92);assert.equal(g.name,'idle');
    until(()=>g.name==='yawn',.79);
    until(()=>g.asleep,4.163);
  });
}
