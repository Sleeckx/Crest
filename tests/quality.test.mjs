import test from 'node:test';
import assert from 'node:assert/strict';
import {modestDevice,profiles,RenderQuality,skyScale} from '../src/quality.js';
test('slow phones reduce the animated sunset before the first nap and can restore it later',()=>{
  const q=new RenderQuality();
  assert.equal(skyScale(3,q.settings),1.5);
  assert.equal(skyScale(1,q.settings),1);
  deliver(q,17,6);
  assert.equal(skyScale(3,q.settings),.65);
  for(const settings of profiles)assert.ok(skyScale(2,settings)>=Math.min(1.5,settings.background));
  deliver(q,60,55);
  assert.equal(skyScale(3,q.settings),1.5);
});
const deliver=(q,fps,seconds)=>{
  let changes=0;
  for(let i=0;i<Math.round(fps*seconds);i++)if(q.sample(1000/fps))changes++;
  return changes;
};
test('real frame times lower cost across tiers, even on a fast initial profile',()=>{
  const q=new RenderQuality(),highest=q.settings;
  assert.equal(deliver(q,60,2),0);
  assert.equal(deliver(q,30,1),1);
  assert.equal(q.level,1);
  assert.ok(q.settings.pet<highest.pet);
  deliver(q,16,3);assert.equal(q.level,profiles.length-1);
  assert.ok(q.fps<17);
  assert.ok(q.settings.background<highest.background&&q.settings.foreground<highest.foreground);
  assert.equal(q.settings.shadow,'simple');assert.equal(q.settings.fibres,0);
  assert.ok(q.settings.particles<highest.particles);
  assert.equal(deliver(q,20,6),0);
});
test('recover gradually after stable frames and back off if an upgrade stutters',()=>{
  const q=new RenderQuality(3);
  assert.equal(deliver(q,60,5),0);
  assert.equal(deliver(q,60,1.23),1);assert.equal(q.level,2);
  assert.equal(deliver(q,26,.73),1);assert.equal(q.level,3);
  assert.equal(deliver(q,60,8),0);
  deliver(q,60,25);assert.equal(q.level,0);
});
test('one-off spikes, backgrounding and resets do not change quality',()=>{
  const q=new RenderQuality();
  for(const ms of [169,385,540,900,4500,NaN]){q.sample(ms);deliver(q,60,2)}
  assert.equal(q.level,0);
  q.reset();
  for(let i=0;i<8;i++){deliver(q,30,.7);q.reset()}
  assert.equal(q.level,0);
  assert.equal(deliver(q,50,5),0);
  assert.equal(deliver(q,120,5),0);
});
test('protect the 30 fps budget quickly and avoid a spiral on a stable 30 Hz display',()=>{
  const q=new RenderQuality();
  assert.ok(deliver(q,19,.4)>0);
  assert.equal(q.settings.shadow,'simple');
  const base=q.level;
  deliver(q,30,10);assert.equal(q.level,base);
  deliver(q,23,4);
  assert.equal(q.level,profiles.length-1);
  assert.equal(q.settings.lights,'low');
  deliver(q,60,40);
  assert.equal(q.level,0);
  assert.equal(q.settings.shadow,'soft');
});
test('an intermittent late frame can be absorbed but repeated misses reduce cost',()=>{
  const q=new RenderQuality(2);
  for(let i=0;i<27;i++)q.sample(i===8?50:1000/30);
  assert.equal(q.level,2);
  for(let i=0;i<27;i++)q.sample(i%6===0?50:1000/30);
  assert.ok(q.level>2);
  deliver(q,19,3);
  assert.ok(q.settings.singleLayer);
  assert.equal(q.settings.fibres,0);
  deliver(q,60,30);
  assert.ok(!q.settings.singleLayer&&q.settings.fibres>0);
});
test('device hints are only the starting point',()=>{
  assert.equal(modestDevice({deviceMemory:4,hardwareConcurrency:8}),true);
  assert.equal(modestDevice({deviceMemory:8,hardwareConcurrency:4}),true);
  assert.equal(modestDevice({deviceMemory:8,hardwareConcurrency:8}),false);
  assert.equal(modestDevice({}),false);
  const low=new RenderQuality(2);
  deliver(low,60,16);assert.equal(low.level,0);
});
