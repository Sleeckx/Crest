import test from 'node:test';
import assert from 'node:assert/strict';
import {garden,checkPose} from './garden-fixture.mjs';
import {flowerTarget,presentLength} from '../src/present.js';
import {projectPoint,solveRig,bellyPoint,pointOn,armRadius} from '../src/rig.js';
import {charms,charmAt} from '../src/charms.js';
import {festive} from '../src/looks.js';

function heart(g){
  const pt=charms(g).heart;
  assert.equal(charmAt(g,pt.x,pt.y),'present');
  g.down(pt.x,pt.y,7);g.up(pt.x,pt.y,false,7);
  assert.equal(g.name,'present');return g.action;
}
function tap(g,x,y,id=5){
  assert.equal(g.down(x,y,id),true);
  g.up(x,y,false,id);
  assert.equal(g.touch,null);
}
function paw(g){
  const p=solveRig(g.pose);
  const tip=projectPoint(p,...p.arms[g.action.side>0?1:0].b);
  return [g.shownX+tip.x,g.pathY+p.air+tip.y];
}
function accept(g){
  const {x,y}=flowerTarget(g);
  tap(g,x,y);assert.ok(g.action.sent);
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const finite=p=>{for(const [k,v] of Object.entries(p))if(typeof v==='number')assert.ok(Number.isFinite(v),k)};

for(const hz of [18,30,60,120])for(const side of [-1,1]){
  test('on side '+side+' at '+hz+' Hz the hand reveals the gift and the petals reach the temple smoothly',()=>{
    const {g,s,step,frame,said,events}=garden({hz,width:320,height:568});
    g.x=-side*s.limit;const x=g.x;
    const a=heart(g),before=g.memory.stars;
    assert.equal(a.side,side);
    step(1.11);
    assert.ok(g.pose.gazeX*side>.77&&g.pose.flower.z<0);
    tap(g,...paw(g));assert.ok(a.show<1.225&&!a.sent);
    step(.897);
    assert.ok(g.pose.flower.z>1.031&&g.pose.flower.scale>.98);
    const from=g.pose.flower;
    accept(g);
    let last=from;
    for(let i=0;i<3*hz;i++){
      frame();const f=g.pose.flower;
      finite(g.pose);checkPose(g.pose);assert.ok(f);
      assert.ok(gap(last,f)*hz<5.64);
      assert.ok(Math.abs(g.shownX+f.x)+.266*f.scale<s.half);
      if(g.name==='idle')assert.equal(f.stem,0);
      assert.equal(g.pose.near,0);assert.equal(g.shownX,x);
      last=f;
    }
    assert.equal(g.name,'idle');assert.equal(g.blossom.side,side);
    assert.equal(g.memory.stars,before);assert.equal(g.memory.candies,0);
    assert.equal(said('coo'),1);assert.equal(said('wonder'),1);
    assert.ok(events.some(e=>e[0]==='fx'&&e[1]==='heart'));
    assert.equal(g.treats.length,0);
  });
}

for(const calm of [false,true])for(const hat of ['plain','glasses','phones']){
  test('a watched present clears the eyes, feet, and '+hat+' in both hands, calm='+calm,()=>{
    for(const side of [-1,1]){
      const {g,s,frame,said}=garden({hz:30,width:320,height:568,settings:{hat,calm}});
      const a=g.begin('present',{side,auto:true});
      let visible=0,last;
      for(let j=0;j<30*presentLength+3;j++){
        frame();
        if(g.name!=='present')break;
        const p=solveRig(g.pose),f=p.flower;
        finite(p);finite(f);checkPose(p);
        if(last)assert.ok(gap(f,last)*30<8.22,'step at '+a.time);
        assert.ok(Math.abs(f.x)+f.scale*.265<s.half);
        if(a.time>a.show+.573&&f.scale>.76){
          const eye=projectPoint(p,.388*side+.039*p.gazeX,.184+.036*p.gazeY+p.cheek,.808);
          assert.ok(Math.hypot(f.x-eye.x,f.y-eye.y)>.252*f.scale+.168);
          visible++;
        }
        last=f;
        for(const [index,arm] of p.arms.entries()){
          const sign=index?1:-1;
          assert.ok(Math.hypot(...arm.b.map((x,k)=>x-arm.a[k]))<1.033);
          for(let k=0;k<=13;k++){
            const [u,v,w]=pointOn(arm,k/13),r=armRadius(p,arm,k/13);
            const pt=projectPoint(p,u,v,w);
            assert.ok(Math.abs(pt.x)+r<s.half);
            if(hat==='phones'){
              const d=Math.hypot((u-sign*1.034)/(.204+r),(v-.078)/(.298+r),(w-.164)/(.271+r));
              assert.ok(d>.943,'ear cup at '+a.time);
            }
            if(hat==='glasses'){
              const dx=sign*u-.386,dz=w-.917;
              const rim=Math.hypot(dx*Math.cos(.18)-dz*Math.sin(.18),v-.145)-.292;
              assert.ok(Math.hypot(rim,dz*Math.cos(.18)+dx*Math.sin(.18))>.033+r,'lens at '+a.time);
            }
          }
        }
        if(hat==='phones'){
          const [x,y,z]=bellyPoint(p,side*1.034,.078,.164),r=.184*f.scale;
          assert.ok(Math.hypot((f.x-x)/(.212+r),(f.y-y)/(.298+r),(f.z-z)/(.271+r))>.946);
        }
      }
      assert.equal(g.name,'idle');assert.ok(visible>90);assert.equal(said('mmm'),1);
      assert.equal(g.pose.flower,undefined);assert.equal(flowerTarget(g),undefined);assert.ok(!g.blossom);
      assert.equal(g.treats.length,0);
    }
  });
}

for(const hat of ['bow','bloom','star','glasses','phones','santa','elf','frost','reindeer','holly']){
  test('the returned flower follows the head beside '+hat+' and leaves the saved look alone',()=>{
    const {g,step,frame}=garden({settings:{hat:'plain',horns:'smooth'},hz:30});
    if(festive.includes(hat))Object.assign(g.memory,{festive:hat,season:2026});
    else g.memory.hat=hat;
    const before=structuredClone(g.memory);
    heart(g);step(4.88);accept(g);step(2.74);
    const p=g.pose,f=p.flower;
    assert.equal(f.stem,0);assert.ok(f.scale>.5);
    assert.deepEqual(g.memory,before);
    if(['bow','holly','reindeer'].includes(hat))assert.ok(f.x>0);
    if(['bloom','star','frost'].includes(hat))assert.ok(f.x<0);
    g.begin('spin',{auto:true});
    let behind=false;
    for(let i=0;i<46;i++){
      frame();
      const p=g.pose,target=flowerTarget(g),f=p.flower;
      assert.ok(f&&target);
      const x=Math.cos(p.spin)*f.x+Math.sin(p.spin)*f.z;
      assert.ok(Math.abs(g.shownX+x-target.x)<.001);
      if(Math.cos(p.spin)<-.98)behind=true;
    }
    assert.ok(behind);
    const until=g.blossom.until;
    g.clock=until-.617;frame();
    assert.ok(g.pose.flower.scale<f.scale*.59);
    step(.7);assert.equal(g.pose.flower,undefined);assert.equal(g.blossom,null);
    assert.deepEqual(g.memory,before);
  });
}

test('drag a blossom back to Crest, including a stop in the air, without tugging the pet',()=>{
  const {g,step}=garden();heart(g);step(4.87);
  const b=flowerTarget(g);g.down(b.x,b.y,1);
  g.drag(-1.3,1.96,2);g.up(-1.3,1.96,false,2);step(.2);
  assert.equal(g.action.hand.id,1);
  g.drag(-1.32,1.83,1);step(.54);
  assert.ok(Math.abs(flowerTarget(g).x+1.32)<.06);
  assert.ok(g.pose.gazeX<-.85);
  g.drag(-.22,1.69,1);step(.35);
  g.up(-.22,1.69,false,1);step(1.154);
  assert.ok(g.blossom);assert.equal(g.air,0);assert.equal(g.x,0);assert.equal(g.touch,null);
});

for(const mode of ['cancel','outside','never']){
  test('a '+mode+' release leaves no stuck pet, flower or reward',()=>{
    const {g,step,until}=garden();heart(g);step(4.887);
    const b=flowerTarget(g);g.down(b.x,b.y,7);
    g.drag(-1.25,2.38,7);step(.19);
    if(mode!=='never')g.up(-1.25,2.38,mode==='cancel',7);
    until(()=>g.name!=='present',8.4);
    assert.equal(g.name,'idle');assert.equal(g.pose.flower,undefined);assert.ok(!g.blossom);
    assert.equal(g.touch,null);assert.equal(g.memory.stars,0);assert.equal(g.treats.length,0);
  });
}
test('missing the hidden paw leaves the ordinary belly touch intact',()=>{
  const {g,step}=garden();heart(g);step(1.239);
  g.down(0,.728,8);step(.25);
  assert.equal(g.name,'press');assert.equal(g.touch.id,8);
  assert.equal(g.pose.flower,undefined);assert.ok(!g.blossom);
  g.up(0,.72,true,8);assert.equal(g.touch,null);
});
test('a visit, nap or other game can interrupt a pending present at every stage',()=>{
  for(const stop of [g=>g.resume(13),g=>g.startGame('pairs'),g=>g.act('nap')]){
    for(const t of [1.32,4.817,5.81]){
      const {g,step}=garden();heart(g);step(t);
      if(t>5.4)accept(g);
      stop(g);step(1.34);assert.notEqual(g.name,'present');
      assert.ok(!g.blossom);assert.equal(g.pose.flower,undefined);
    }
  }
});
test('a spontaneous surprise can be accepted without starting a game or collecting a prize',()=>{
  const {g,frame,step}=garden();
  g.feelings.choose=weights=>weights.present>0?'present':undefined;
  g.nextEmote=g.quietAfter=0;frame();
  assert.equal(g.name,'present');step(4.9);accept(g);
  step(1.04);assert.ok(g.blossom);assert.equal(g.mode,'home');
});
test('night, bath, panels and games hide the heart shortcut along with the star',()=>{
  const {g}=garden();
  const {x,y}=charms(g).heart;
  for(const blocker of [{night:.8},{mode:'bath'},{mode:'pairs'},{events:{panel:()=>true}}]){
    const [k]=Object.keys(blocker),before=g[k];
    Object.assign(g,blocker);assert.equal(charmAt(g,x,y),undefined);
    g[k]=before;
  }
});
