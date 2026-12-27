import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,Matrix4,Vector3} from 'three';
import {garden,checkPose} from './garden-fixture.mjs';
import {forehead} from '../src/goodnight.js';
import {dreamFrame} from '../src/dreams.js';
import {mouthPoint} from '../src/mouth.js';
import {armRadius,bellyPoint,pointOn,solveRig} from '../src/rig.js';

function plush(g){
  const p=solveRig(g.pose),f=p.friend;
  const s=1.106*p.plush;
  const m=new Matrix4().makeRotationFromEuler(new Euler(.061,-.106*p.toySide,f.tilt,'YXZ'))
    .scale(new Vector3(s*(1-.088*p.snug),s*(1+.064*p.snug),s))
    .setPosition(f.x,f.y,f.z);
  const point=(x,y,z)=>new Vector3(x,y,z).applyMatrix4(m);
  return {
    head:point(0,.225,.136),top:point(0,.289,0),
    eyes:[-1,1].map(side=>point(side*.096,.119,.162))
  };
}
const kisses=events=>events.filter(([k,v])=>k==='fx'&&v==='kiss');
const sounds=events=>events.filter(([k])=>k==='pop');
const tap=(g,{x,y},id=1)=>{g.down(x,y,id);g.up(x,y,false,id)};

test('the first chosen nap in each visit offers the toy independently of dozing off',()=>{
  const {g,step,until}=garden();
  g.continuity.random=()=>.001;
  g.begin('yawn',{auto:true,side:-1});
  until(()=>g.asleep);
  assert.ok(g.action.auto&&g.action.goodnight);
  g.act('nap');step(2.6);
  g.continuity.random=()=>.999;
  g.act('nap');assert.ok(g.action.goodnight);
  g.act('nap');step(2.6);
  g.act('nap');assert.equal(g.action.goodnight,undefined);
  g.act('nap');step(2.6);g.resume(13);
  g.act('nap');assert.ok(g.action.goodnight);
  g.act('nap');step(2.6);
  g.begin('yawn',{auto:true});until(()=>g.asleep);
  assert.equal(g.action.goodnight,undefined);
  step(10);g.act('nap');step(2.6);
  g.continuity.random=()=>.001;
  g.act('nap');assert.ok(g.action.goodnight);
});

for(const calm of [false,true])for(const side of [-1,1]){
  test('the kiss follows the plush across rotation and a held finger, calm '+calm+', side '+side,()=>{
    for(const toy of ['duck','bear','bunny']){
      const {g,s,step,events}=garden({hz:60,width:320,height:568,settings:{calm,[toy]:7}});
      g.act('nap',{side});
      const stars=g.memory.stars;
      const a=g.action;
      step(4.31);
      assert.equal(a.toy,toy);
      assert.ok(g.pose.open>.91&&g.pose.glint>1.17);
      assert.equal(a.duration,Infinity);
      assert.ok(a.goodnight.answer-a.time>2.8);
      s.fit(796,360,40,59);
      const {head}=plush(g),tip=forehead(g);
      const target=s.point(s.px(g.shownX+head.x),s.py(head.y));
      assert.ok(Math.hypot(tip.x-target.x,tip.y-target.y)<1e-8);
      const time=a.time,before=a.dreamAt;
      g.down(target.x,target.y,23);
      assert.equal(g.action,a);assert.equal(g.touch,null);
      assert.equal(g.driver,null);assert.equal(g.responding,false);
      assert.ok(a.goodnight.accepted&&a.dreamAt<before-2.5);
      assert.equal(sounds(events).length,2);
      g.drag(target.x+.43,target.y+.25,23);
      step(.206);
      assert.ok(g.pose.open>1.05&&g.pose.blush>.99);
      tap(g,forehead(g),37);
      assert.equal(g.action,a);assert.equal(sounds(events).length,2);
      step(.739);
      assert.equal(kisses(events).length,1);assert.equal(sounds(events).length,4);
      assert.ok(g.pose.open<.01&&g.pose.arch>.91&&g.pose.wide<.43);
      const lip=mouthPoint(g),top=plush(g).top;
      assert.ok(Math.hypot(lip.x-g.shownX-top.x,lip.y-top.y)<.037);
      const [,,x,y]=kisses(events)[0];
      assert.ok(Math.hypot(x-forehead(g).x,y-forehead(g).y)<.024);
      g.up(target.x,target.y,false,23);
      step(1.37);
      assert.equal(g.action,a);assert.equal(g.pose.open,0);assert.equal(g.pose.offer,undefined);
      assert.ok(g.pose.collect===1&&g.pose.plush===1&&a.time>time+2);
      assert.equal(g.memory.stars,stars);assert.equal(g.memory.cuddles,0);
      tap(g,forehead(g));assert.equal(g.name,'wake');
    }
  });
  test('the invitation keeps the toes down, arms attached and both sets of eyes clear, '+[calm,side],()=>{
    for(const hat of ['plain','glasses']){
      const {g,frame,step}=garden({hz:120,settings:{hat,calm}});
      g.act('nap',{side});step(3.54);
      let prev,previousHands;
      while(g.action.time<9.21){
        frame();
        const p=g.pose;checkPose(p);
        const {head,eyes}=plush(g);
        assert.ok(!p.near&&!p.air&&!g.pathY&&g.petScale===1);
        assert.equal(p.collect,1);assert.equal(p.plush,1);
        if(prev)assert.ok(head.distanceTo(prev)<.029,'plush jump at '+g.action.time);
        prev=head;
        const hands=[];
        for(const [i,arm] of p.arms.entries()){
          assert.ok(Math.abs(p.feet[i][1]-p.footShape[i].height)<.003);
          const a=new Vector3(...bellyPoint(p,...arm.a));
          const b=new Vector3(...bellyPoint(p,...arm.b));
          assert.ok(b.distanceTo(a)<1.132);
          if(previousHands)assert.ok(b.distanceTo(previousHands[i])<.032);
          hands.push(b);
          for(const eye of eyes)assert.ok(b.z<eye.z-.15||Math.hypot(b.x-eye.x,b.y-eye.y)>.184);
          if(hat==='glasses')for(let k=0;k<=16;k++){
            const t=k/16,[x,y,z]=pointOn(arm,t),dx=x*(i?1:-1)-.386,dz=z-.917;
            const r=Math.hypot(dx*Math.cos(.18)-dz*Math.sin(.18),y-.145)-.292;
            const depth=dz*Math.cos(.18)+dx*Math.sin(.18);
            assert.ok(Math.hypot(r,depth)>.033+armRadius(p,arm,t)/Math.max(p.height,p.width,1));
          }
        }
        previousHands=hands;
      }
    }
  });
}

for(const hz of [24,30,60,120]){
  test('unanswered goodnight leads into both dreams and waking on its own at '+hz+' fps',()=>{
    const {g,step,frame,events,until,said}=garden({hz});
    g.continuity.random=()=>0;
    g.begin('yawn',{auto:true,side:1});until(()=>g.asleep);
    const a=g.action;
    assert.ok(a.goodnight&&a.duration<=24&&a.duration>a.dreamAt+11.68);
    step(4.43);const time=a.time;
    g.resume(3900);assert.equal(a.time,time);
    step(1.1);assert.ok(g.pose.gazeY<-.69);
    const pictured=new Set();
    while(g.asleep&&a.time<25){
      frame();
      const frameData=dreamFrame(a);
      if(frameData)pictured.add(frameData.later);
      assert.equal(g.feelings.alone,0);
      assert.equal(g.feelings.fatigue,0);
      if(a.time>9.2&&g.asleep)assert.equal(g.pose.open,0);
    }
    assert.equal(g.name,'wake');assert.equal(a.goodnight.accepted,false);
    assert.equal(kisses(events).length,1);assert.equal(sounds(events).length,2);
    assert.equal(events.filter(([k,v])=>k==='fx'&&v==='ring').length,2);
    assert.equal(said('coo'),1);assert.equal(said(a.giggle),1);
    assert.deepEqual([...pictured],[false,true]);
    step(2.49);assert.equal(g.name,'idle');
    assert.equal(said('hello'),1);assert.equal(g.memory.stars,0);
  });
}

test('tapping elsewhere, choosing another activity or waking early cancels every pending kiss',()=>{
  for(const how of ['before','head','foot','menu','song','game','after tap','ignored']){
    const {g,step,foot,events}=garden();
    g.act('nap');step(how==='before'?3.1:how==='ignored'?7.376:4.617);
    const a=g.action;
    if(how==='after tap')tap(g,forehead(g));
    if(how==='song')g.act('dance');
    else if(how==='game')g.startGame('pairs');
    else if(how==='menu')g.act('nap');
    else if(how==='foot'){const [x,y]=foot(1);tap(g,{x,y})}
    else if(how==='before'||how==='ignored')tap(g,forehead(g));
    else tap(g,{x:.18,y:1.75});
    assert.notEqual(g.action,a);
    assert.equal(g.name,how==='song'?'dance':how==='game'?'watch':'wake');
    // Let any queued reply run past its deadline, without inviting a
    // new and unrelated idle kiss once he has already woken up.
    g.feelings.pick=()=>null;
    step(.7);assert.equal(g.pose.plush,0);
    step(Math.max(.4,8.6-a.time));assert.equal(kisses(events).length,0,how);
  }
});
