import test from 'node:test';
import assert from 'node:assert/strict';
import {garden,checkPose} from './garden-fixture.mjs';
import {companionToy,selectedToy,bubblePops} from '../src/companion.js';
import {mouthPoint} from '../src/mouth.js';
import {projectPoint} from '../src/rig.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const cue=(events,key)=>events.filter(e=>e[0]===key);

for(const hz of [18,30,60,120])for(const side of [-1,1]){
  test('both idle bubbles have continuous gaze, paw contact and release at '+hz+' Hz, side '+side,()=>{
    const {g,s,frame,events}=garden({hz,width:320,height:568,settings:{hat:side<0?'phones':'plain'}});
    g.begin('solo',{prop:'bubbles',side});
    let last=null,pops=0,sawMirror=false;
    for(let i=0;i<6*hz;i++){
      frame();
      if(g.name!=='solo')break;
      const p=g.pose,o=companionToy(g),t=g.action.time;
      checkPose(p);
      const hands=p.arms.map(a=>projectPoint(p,...a.b));
      if(o.opacity>.01&&o.size>.01){
        assert.ok(Math.abs(o.x)+o.size*.5<s.half);
        if(o.attach===1)assert.ok(gap(o,mouthPoint(g))<o.size*.5);
      }
      if(o.reflection>.95){
        assert.ok(o.side===side&&p.gazeX*side>.59);
        sawMirror=true;
      }
      if(last&&t>.6){
        const speed=(v,limit)=>assert.ok(v*hz<limit,'jump '+v.toFixed(3)+' at '+t.toFixed(3)+'s exceeds '+limit+'/s');
        // Compare the same physical paw on adjacent frames, even when
        // the next bubble has switched sides.
        hands.forEach((value,i)=>speed(gap(value,last.hands[i]),8.7));
        speed(Math.abs(p.gazeX-last.gaze),5.5);
        speed(Math.abs(p.bodyY-last.height),2.3);
        if(o.opacity>0&&last.o.opacity>0&&o.size>.02&&last.o.size>.02)speed(gap(o,last.o),5.3);
      }
      if(pops<2&&t>=bubblePops[pops]){
        const paw=hands[o.side>0?1:0];
        const clearance=gap(o,paw)-o.size*.5-.19;
        assert.ok(clearance<.05&&clearance>-.29,'paw should meet rim at '+t+' gap='+clearance);
        assert.equal(cue(events,'bubble').length,++pops);
        const ring=events.filter(e=>e[0]==='fx'&&e[1]==='film').at(-1);
        assert.ok(ring&&Math.abs(ring[2]-o.x)<.02&&Math.abs(ring[3]-o.y)<.02);
        assert.equal(ring[4],1);
        assert.equal(ring[5],o.size*.5);
      }
      if(o.opacity===0)assert.equal(selectedToy(g,o.x,o.y),null);
      if(t>2.86&&t<2.96)assert.ok(o.reach===0&&o.watch===0&&!o.admire);
      last={hands,o,gaze:p.gazeX,height:p.bodyY};
    }
    assert.ok(sawMirror);
    assert.equal(pops,2);
    assert.equal(cue(events,'bubble').length,2);
    assert.equal(events.filter(e=>e[0]==='fx'&&e[1]==='film').length,2);
    assert.notEqual(g.name,'solo');
  });
}

for(const [time,pops] of [[1.63,0],[4.32,1]]){
  test('joining bubble play at '+time+'s cancels remaining idle pops',()=>{
    const {g,step,events}=garden();
    g.begin('solo',{prop:'bubbles',side:-1});
    step(time);
    const o=companionToy(g);
    assert.equal(selectedToy(g,o.x,o.y),'bubbles');
    g.down(o.x,o.y);g.up(o.x,o.y);
    assert.equal(g.mode,'bubbles');
    assert.equal(companionToy(g),null);
    g.endGame();g.nextEmote=g.nextAsk=g.nextPhone=g.nextChat=Infinity;
    step(5);
    assert.equal(events.filter(e=>e[0]==='fx'&&e[1]==='film').length,pops);
  });
}

test('the pop wave starts at the old rim, stays centred and expires even at low quality',async()=>{
  globalThis.__ART__={};
  const {Effects}=await import('../src/effects.js').finally(()=>{delete globalThis.__ART__});
  const effect=new Effects({},{});effect.density=.19;effect.calm=true;
  effect.spawn('film',-.7,1.8,1,.54);
  assert.equal(effect.list.length,1);
  effect.step(.173);
  const [p]=effect.list;
  assert.equal(p.size,.54);assert.equal(p.x,-.7);assert.equal(p.y,1.8);assert.equal(p.drift,0);
  effect.step(.11);
  assert.equal(effect.list.length,0);
});
