import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,Matrix4,Vector3} from 'three';
import {dreamFrame,dreamPlan} from '../src/dreams.js';
import {seeded} from '../src/math.js';
import {games,gameArt} from '../src/play.js';
import {treats} from '../src/memory.js';
import {laughs} from '../src/chirp.js';
import {solveRig,projectPoint,pointOn,armRadius} from '../src/rig.js';
import {garden,checkPose} from './garden-fixture.mjs';

const plan=(today,n=6)=>dreamPlan({clock:526,lastGame:'cups',lastPlay:524,
  relationship:{today:()=>today},memory:{snack:'berry'}},seeded(n));

test('both dreams draw from today, beginning with the most recent memory',()=>{
  const seen=new Set();
  for(let i=1;i<200;i++){
    const a=plan(['cookie','sing','bath','dance','sing','bounce','bounce'],i*7919);
    assert.equal(a.event,'bounce');assert.equal(a.dream,'trampoline');
    assert.ok(a.dreamAt>=4.2&&a.dreamAt<5.3);
    seen.add(a.other);
  }
  assert.deepEqual([...seen].sort(),['bath','cookie','dance','sing']);
});
test('each game, taste and musical activity has an image for a dream',()=>{
  for(const id of [...games,...treats,'dance','sing']){
    const a=plan([id]);
    assert.equal(a.event,id);assert.equal(a.other,id);
    assert.equal(a.dream,gameArt[id]||(id==='sing'?'dance':id));
    assert.equal(a.second,a.dream);
  }
});
test('no recorded activity today excludes stale game and invalid entries',()=>{
  for(const today of [[],['unknown'],[null,{},[],3,'constructor','__proto__','toString']]){
    const a=plan(today);
    assert.ok(!a.event&&!a.other);
    assert.ok(['heart','star','berry'].includes(a.dream));
    assert.equal(a.second,'heart');
  }
});
test('an activity learned during a nap only affects the next nap',()=>{
  const today=['ball','bath'];
  const a=plan(today);today.push('donut');
  assert.equal(a.dream,'bath');assert.equal(a.second,'ball');
  assert.equal(plan(today).event,'donut');
});
test('both dream bubbles fit even the shortest auto nap without flickering during the catch',()=>{
  for(const start of [4.2,5.28]){
    const a={...plan(['dance','flies']),dreamAt:start};
    const at=time=>dreamFrame({...a,time:start+time});
    assert.equal(at(-.01),undefined);
    assert.ok(at(.15).weight>0&&at(.15).weight<1);
    assert.equal(at(.55).weight,1);assert.equal(at(1.13).art,'firefly');
    assert.ok(at(3.76).weight<1);
    for(const age of [4.12,5.58,6.14,7.53])assert.equal(at(age),undefined);
    assert.equal(at(8.5).art,'dance');assert.equal(at(8.5).weight,1);
    assert.ok(at(8.5).later);assert.equal(at(17-start),undefined);
  }
});
test('soft laughter varies among short recordings',()=>{
  const chosen=new Set();
  for(let n=1;n<155;n++){
    const clip=plan(['cookie','sing'],n*1234).giggle;
    assert.ok(laughs[clip].seconds<.61);chosen.add(clip);
  }
  assert.equal(chosen.size,4);
});
test('a nap after play remembers the game even after closing the play view',()=>{
  const {g,step}=garden();
  g.startGame('pairs');step(4);g.endGame();g.act('nap');
  assert.equal(g.action.dream,'cards');assert.equal(g.action.event,'pairs');
});

function gap(p,i){
  const wrist=projectPoint(p,...p.arms[i].b);
  const toy=p.friend;
  return Math.hypot(wrist.x-toy.x,wrist.y-toy.y,wrist.z-toy.z);
}

for(const side of [-1,1]){
  const near=side<0?0:1;
  test('the plush slips opposite its hip, gets caught and squeezed, side '+side,()=>{
    const {g,step}=garden();
    const a=g.begin('nap',{side});a.dreamAt=4.5;
    step(8.91);
    const start=solveRig(g.pose);
    step(.799);
    const slip=solveRig(g.pose);
    assert.ok((start.friend.x-slip.friend.x)*side>.102);
    assert.ok((slip.friend.tilt-start.friend.tilt)*side>.263);
    assert.ok(slip.slip>.59&&slip.scoop<.04);
    assert.ok(gap(slip,near)>gap(start,near)+.064);
    step(.535);
    const scoop=solveRig(g.pose);
    assert.ok(scoop.scoop>.889&&scoop.slip>.79);
    assert.ok(gap(scoop,near)+.059<gap(slip,near));
    step(.722);
    const hug=solveRig(g.pose);
    assert.ok(Math.abs(hug.friend.x)<.148&&hug.snug>.89);
    assert.ok(hug.friend.y>scoop.friend.y+.067);
    assert.ok(hug.arch>.74&&hug.open===0);
    step(1.32);assert.equal(g.pose.slip,0);assert.equal(g.pose.scoop,0);
  });
  test('each foot takes a turn kicking in time with a tiny giggle, side '+side,()=>{
    const {g,step,events}=garden();
    const a=g.begin('nap',{side});a.dreamAt=4.5;
    step(13.35);const first=solveRig(g.pose);
    assert.ok(first.open===0&&first.arch>.85&&first.mouth>.21);
    assert.ok(first.feet[near][4]<-.203&&first.feet[1-near][4]>-.032);
    assert.equal(first.toes.i,near);
    assert.ok(events.some(([k,id,volume])=>k==='say'&&laughs[id]&&volume<.14));
    step(.28);const next=solveRig(g.pose);
    assert.ok(next.feet[1-near][4]<-.155&&next.feet[near][4]>-.065);
    assert.equal(next.stance,0);assert.equal(next.air,0);
    step(1.68);
    assert.equal(g.pose.toes,undefined);
    assert.ok(g.pose.feet.every(f=>Math.abs(f[4])<.001));
  });
}
for(const calm of [false,true])for(const side of [-1,1]){
  test('a secure catch keeps the toy on screen, both eyes clear and both soles planted, '+[side,calm],()=>{
    for(const hat of ['plain','glasses']){
      const {g,step,frame}=garden({settings:{calm,hat}});
      g.begin('nap',{side}).dreamAt=4.691;step(8.433);
      let previous;
      for(let j=0;j<430;j++){
        frame();const p=g.pose;checkPose(p);
        assert.equal(p.open,0);assert.ok(Math.abs(p.tilt)<.2);
        assert.ok(p.collect===1&&p.plush===1&&p.air===0);
        const f=p.friend;
        const scale=1.106,ys=scale*(1+.064*p.snug);
        const matrix=new Matrix4().makeRotationFromEuler(new Euler(.061,-.106*side,f.tilt,'YXZ'))
          .scale(new Vector3(scale*(1-.088*p.snug),ys,scale)).setPosition(f.x,f.y,f.z);
        for(let i=0;i<2;i++){
          const sign=i===0?-1:1,arm=p.arms[i];
          const wrist=projectPoint(p,...arm.b);
          const base=projectPoint(p,...arm.a);
          assert.ok(Math.abs(p.feet[i][1]-p.footShape[i].height)<.003,'heel left the ground');
          assert.ok(wrist.y>.177*Math.max(p.width,p.height),'paw went below the ground');
          assert.ok(Math.hypot(wrist.x-base.x,wrist.y-base.y,wrist.z-base.z)<1.132);
          assert.ok(gap(p,i)<.452&&gap(p,i)>.246);
          if(previous){
            const last=projectPoint(previous,...previous.arms[i].b);
            assert.ok(Math.hypot(wrist.x-last.x,wrist.y-last.y,wrist.z-last.z)<.028);
          }
          const foot=new Vector3(sign*.127,-.206,.062).applyMatrix4(matrix);
          assert.ok(foot.y-.086*ys>0,'toy sank through the ground');
          for(const k of [-1,1]){
            const eye=new Vector3(k*.096,.119,.162).applyMatrix4(matrix);
            assert.ok(wrist.z<eye.z-.15||Math.hypot(wrist.x-eye.x,wrist.y-eye.y)>.185);
          }
          if(hat==='glasses')for(let k=0;k<=14;k++){
            // Distance to the actual torus in the local coordinates of each lens.
            const t=k/14,[x,y,z]=pointOn(arm,t),dx=x*sign-.386,dz=z-.917;
            const r=Math.hypot(dx*Math.cos(.18)-dz*Math.sin(.18),y-.145)-.292;
            const depth=dz*Math.cos(.18)+dx*Math.sin(.18);
            assert.ok(Math.hypot(r,depth)>.033+armRadius(p,arm,t)/Math.max(p.height,p.width,1));
          }
        }
        previous=p;
      }
    }
  });
}
for(const hz of [24,30,60,120]){
  test('laughter, handoff and a sleepy hello play once each at '+hz+' fps',()=>{
    const {g,step,events,said}=garden({hz});
    const a=g.begin('nap',{auto:true});a.duration=17;a.dreamAt=5.28;
    step(16.998);step(2.6);
    assert.equal(g.name,'idle');
    assert.equal(said('coo'),1);assert.equal(said(a.giggle),1);
    assert.equal(said('mru'),1);assert.equal(said('hello'),1);
    const voices=events.filter(([type])=>type==='say');
    const words=voices.map(e=>e[1]);
    assert.deepEqual(words.slice(-4),['coo',a.giggle,'mru','hello']);
    assert.ok(voices.at(-1)[2]<.24&&voices.at(-1)[3]<.95);
    assert.ok(voices.at(-2)[2]<voices.at(-1)[2]);
    assert.equal(events.filter(([k,v])=>k==='clip'&&v==='ruffle').length,4);
  });
  test('puzzled gaze becomes eye contact, recognition, then a beam at '+hz+' fps',()=>{
    const {g,step,frame}=garden({hz});
    g.begin('nap',{side:-1});step(4.5);
    const wake=g.begin('wake',{side:-1});
    g.animator.nextBlink=g.clock+1.204;
    const at=t=>{while(wake.time<t)frame();return g.pose};
    const puzzled=at(.848);
    assert.ok(puzzled.open>.91&&puzzled.gazeX<-.64&&puzzled.wide<.58&&puzzled.smile<.25);
    const see=at(1.259);
    assert.ok(see.open>1.07&&Math.abs(see.gazeX)<.18&&see.glint>1.21);
    const beam=at(1.552);
    assert.ok(beam.open<.099&&beam.arch>.937&&beam.blush>.896&&beam.mouth>.8);
    assert.ok(beam.paws.every(v=>v>.778));
    const last=at(2.11);
    assert.ok(last.open>.92&&last.smile>.931);assert.equal(last.plush,0);
  });
}
test('a tickle mid-wake takes priority over a scheduled greeting',()=>{
  const {g,step,foot,said}=garden();
  g.begin('nap');step(4.6);
  const [x,y]=foot(1);g.down(x,y);step(.083);
  for(let i=0;i<16;i++){g.drag(x+(i%2?.13:-.13),y);step(.093)}
  assert.equal(g.name,'wake');assert.ok(g.response?.rubbing);
  assert.equal(said('hello'),0);assert.equal(said('mru'),0);
  g.up(x,y);
});
test('manual sleep is peaceful after the short story, even when resumed later',()=>{
  const {g,step,said}=garden({hz:24});
  const a=g.begin('nap');step(8.7);
  const before=a.time;g.resume(4200);assert.equal(a.time,before);
  step(40);assert.equal(g.name,'nap');assert.equal(said(a.giggle),1);
  assert.equal(g.pose.slip,0);assert.equal(g.pose.scoop,0);
  assert.equal(g.feelings.alone,0);assert.equal(g.feelings.fatigue,0);
  assert.equal(dreamFrame(a),undefined);assert.equal(said('hello'),0);
});
test('waking mid-catch puts the same toy down and cancels the later dream',()=>{
  for(const time of [9.47,10.06,10.23,11.02]){
    const {g,step,said}=garden({settings:{duck:3}});
    const a=g.begin('nap',{side:-1});a.dreamAt=4.5;step(time);
    g.down(.02,1);g.up(.02,1);step(.18);
    assert.equal(g.name,'wake');assert.equal(g.pose.toy,'duck');
    assert.ok(g.pose.collect<1&&g.pose.plush>.95);
    step(.48);assert.equal(g.pose.plush,0);assert.equal(g.pose.slip,0);
    step(2);assert.equal(said(a.giggle),0);assert.equal(said('hello'),1);
  }
});
