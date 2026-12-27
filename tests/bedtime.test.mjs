import test from 'node:test';
import assert from 'node:assert/strict';
import {garden} from './garden-fixture.mjs';
import {armRadius,bellyPoint,footClearance,pointOn,solveRig} from '../src/rig.js';

// Inspect the rendered head in floor coordinates, not just individual
// angles. A sudden turn is most apparent on the face and both paws.
const markers=p=>[
  bellyPoint(p,0,.24,.89),bellyPoint(p,.41,1.31,-.142),
  ...p.arms.map(a=>bellyPoint(p,...a.b))
];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function checkLenses(g){
  const p=solveRig(g.pose);
  for(const [i,arm] of p.arms.entries()){
    assert.ok(footClearance(p,arm,i,32)<.009);
    let prev,extent=0;
    for(let k=0;k<=20;k++){
      const t=k/20,[x,y,z]=pointOn(arm,t),dx=x*(i?1:-1)-.386,dz=z-.917;
      const r=Math.hypot(dx*Math.cos(.18)-dz*Math.sin(.18),y-.145)-.292;
      const depth=dz*Math.cos(.18)+dx*Math.sin(.18);
      const radius=armRadius(p,arm,t)/Math.max(p.height,p.width,1);
      assert.ok(Math.hypot(r,depth)>.033+radius,'rim hit in '+g.name+' at '+g.action.time);
      const point=bellyPoint(p,x,y,z);
      if(prev)extent+=Math.hypot(point[0]-prev[0],point[1]-prev[1]);
      prev=point;
    }
    assert.ok(extent<.85,'arm stretched to '+extent+' in '+g.name+' at '+g.action.time);
  }
}
for(const calm of [false,true]){
  test('paws clear the frames through sleepy nods, the reach, the hug and early wake, calm '+calm,()=>{
    for(const side of [-1,1])for(const offset of [0,1.81]){
      for(const [name,time] of [['nodOff',2.93],['yawn',3.85],['nap',1.8],['nap',2.43],['nap',3.1],['nap',4.3]]){
        const {g,frame}=garden({hz:60,settings:{calm,hat:'glasses'}});
        g.clock+=offset;
        g.begin(name,{side,auto:offset>0});
        for(let i=0;i<Math.round(time*60);i++){frame();checkLenses(g)}
        if(name==='nap'){
          g.begin('wake',{side});
          for(let i=0;i<48;i++){frame();checkLenses(g)}
        }
      }
    }
  });
}
for(const calm of [false,true])for(const side of [-1,1]){
  test('the sleepy head turns smoothly into the reach and hug, side '+side+', calm '+calm,()=>{
    for(const auto of [false,true]){
      const {g,step,frame}=garden({hz:240,settings:{calm}});
      g.begin('nap',{side,auto});
      step(1.43);
      let prev,previousToy,turned=false;
      while(g.action.time<4.2){
        frame();
        const p=solveRig(g.pose),points=markers(p);
        if(prev){
          const delta=points.map((a,i)=>distance(a,prev[i]));
          assert.ok(Math.max(delta[0],delta[1])<.009,'head jumped at '+g.action.time);
          assert.ok(Math.max(delta[2],delta[3])<.049,'paw jumped at '+g.action.time);
        }
        if(p.friend){
          const {x,y,z}=p.friend;
          if(previousToy)assert.ok(distance([x,y,z],previousToy)<.026);
          previousToy=[x,y,z];
        }
        if(side*p.turn>(calm?.17:.32))turned=true;
        assert.ok(!p.air&&Math.abs(p.tilt)<.27);
        prev=points;
      }
      assert.ok(turned&&g.pose.plush===1&&g.pose.collect===1);
      assert.ok(Math.abs(g.pose.friend.x)<.25);
    }
  });
}

for(const hat of ['plain','glasses']){
  test('the wrists pass the feet and cheeks continuously before picking up the plush, '+hat,()=>{
    for(const side of [-1,1]){
      const {g,step,frame}=garden({hz:600,settings:{hat}});
      g.begin('nap',{side});
      step(1.09);
      let prev=markers(solveRig(g.pose));
      while(g.action.time<1.88){
        frame();
        const p=solveRig(g.pose),points=markers(p);
        // The slow settling motion at the toes becomes a faster reach
        // past the frames. Check depth as well as screen position.
        const limit=g.action.time<1.43?.005:.018;
        for(const [i,arm] of p.arms.entries()){
          assert.ok(distance(points[2+i],prev[2+i])<limit,'paw '+i+' jumped at '+g.action.time);
          assert.ok(footClearance(p,arm,i,32)<.009);
        }
        prev=points;
      }
    }
  });
}

for(const calm of [false,true]){
  test('nodding off, the last yawn and falling asleep preserve the previous pose, calm '+calm,()=>{
    const {g,frame}=garden({hz:120,settings:{calm}});
    g.begin('nodOff',{auto:true,side:-1});
    g.feelings.alone=g.feelings.napAfter+1;
    const names=[g.name];
    for(let i=0;i<120*9&&!g.asleep;i++){
      const old=g.pose,name=g.name;
      frame();
      if(g.name===name)continue;
      names.push(g.name);
      for(const field of ['turn','tilt','pitch','bodyY','height','width','bend','mouth','open']){
        assert.ok(Math.abs(g.pose[field]-old[field])<.001,name+' to '+g.name+' moved '+field);
      }
    }
    assert.deepEqual(names,['nodOff','idle','yawn','nap']);
    assert.equal(g.pose.open,0);
  });
}
