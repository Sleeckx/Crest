import test from 'node:test';
import assert from 'node:assert/strict';
import {garden,checkPose} from './garden-fixture.mjs';
import {friends} from '../src/friends.js';
import {friendBubble} from '../src/phone.js';
import {seeded} from '../src/math.js';

const heard=events=>events.filter(([type,line])=>type==='say'&&line.phone).map(row=>row[1]);
const ends=events=>events.filter(([type])=>type==='hangUp').length;

for(const [i,guest] of friends.entries()){
  for(const hz of [18,60]){
    test(guest.name+' returns a short call, two spoken goodbyes and a single hangup at '+hz+' fps',()=>{
      const f=garden({hz,width:320,height:568,settings:{calm:hz===18,hat:i%2?'phones':'plain'}});
      const {g,step,frame,events}=f;
      const side=i%2?1:-1;
      g.x=-side*g.stage.limit;
      const a=g.begin('phone',{side,auto:true});
      const call=a.call;
      call.guest=guest;
      let waved=false;
      for(let j=0;j<hz*27&&g.onCall;j++){
        frame();
        assert.equal(g.petScale,1);
        assert.equal(g.pathY,0);
        if(!g.onCall)break;
        checkPose(g.pose);
        if(!call.farewells)continue;
        assert.equal(g.pose.phone.scale,1);
        assert.ok(friendBubble(g).alpha>.99);
        if(call.speaker==='crest'){
          assert.equal(call.gesture,'wave');
          if(g.pose.paws[side>0?0:1]>.58)waved=true;
        }
      }
      assert.equal(g.name,'idle');
      assert.ok(a.time>16&&a.time<26,a.time+'s');
      assert.ok(waved);
      const lines=heard(events);
      assert.ok(lines.length>6);
      assert.equal(call.conversation.pending,null);
      assert.equal(lines.filter(l=>l.role==='goodbye').length,2);
      assert.ok(lines.filter(l=>l.role==='answer').length>=2);
      for(const [j,l] of lines.entries()){
        assert.equal(l.remote,j%2===0);
        if(l.role==='question'){
          assert.equal(lines[j+1].role,'answer');
          assert.equal(lines[j+1].exchange,l.exchange);
        }
      }
      for(const line of lines.slice(-2)){
        assert.equal(line.role,'goodbye');
        assert.ok(line.parts.every(part=>Number.isFinite(part.wide+part.pause+part.gain+part.pitch)));
        assert.ok(['lu','mru'].includes(line.parts.at(-1).name));
        assert.ok(line.parts.at(-1).pitch<line.parts.at(-2).pitch);
      }
      assert.ok(g.hangup?.call===call&&friendBubble(g));
      assert.equal(ends(events),1);
      assert.equal(g.memory.stars,0);
      assert.ok(g.nextPhone>g.clock+120);
      step(.87);
      assert.ok(!g.hangup&&!g.pose.phone&&!friendBubble(g));
      assert.equal(ends(events),1);
      assert.equal(heard(events).length,lines.length);
    });
  }
}
test('the actual idle scheduler makes one call and goes on to nap without player input',()=>{
  const {g,until,events}=garden({hz:30});
  g.nextPhone=0;g.feelings.away(54);g.feelings.random=seeded(71);
  until(()=>g.name==='phone',14);
  const quiet=g.feelings.alone;
  assert.ok(g.action.call.checkIn);
  until(()=>!g.onCall,27);
  assert.equal(g.feelings.alone,quiet);
  until(()=>g.asleep,77);
  assert.equal(ends(events),1);
  assert.equal(g.feelings.alone,0);
});
for(const farewell of [0,1,2]){
  test('a pet during '+['conversation','the first goodbye','the reply'][farewell]+' still responds immediately',()=>{
    const {g,until,events,step}=garden();
    const call=g.begin('phone',{auto:true}).call;
    until(()=>call.farewells===farewell&&call.turn>=2,27);
    const before=heard(events).length;
    g.down(g.x,1.29);
    assert.equal(g.name,'press');
    step(.37);
    assert.equal(g.name,'cuddle');
    g.up(g.x,1.29);
    step(4);
    assert.equal(ends(events),1);
    assert.equal(heard(events).length,before);
    assert.ok(!g.onCall&&!g.hangup);
  });
}
test('a late answer finishes before goodbyes and a delayed final recording can outlast the target',async()=>{
  const {g,step,frame,until,events}=garden();
  const a=g.begin('phone',{auto:true}),c=a.call;
  const lines=[];
  g.sound.say=line=>{
    lines.push(line);
    if(line.role==='answer'||c.farewells===2)return Promise.resolve({start:17,end:20.52});
  };
  c.next=18.2;c.turn=4;
  c.conversation.pending=1;
  until(()=>c.turn===5,19);
  assert.equal(lines[0].role,'answer');
  await Promise.resolve();
  step(3.41);assert.equal(c.farewells,0);
  until(()=>c.farewells===2,8);
  await Promise.resolve();
  const started=c.started;
  step(3.45);
  assert.equal(g.action,a);assert.equal(ends(events),0);
  until(()=>!g.onCall,1);
  assert.ok(a.time-started>3.52);
  assert.equal(ends(events),1);
  assert.deepEqual(lines.map(l=>l.role),['answer','goodbye','goodbye']);
  frame();assert.equal(ends(events),1);
});
test('a paused check-in uses game time and an abandoned goodbye cannot change a new manual call',async()=>{
  const {g,until,events,step}=garden();
  let resolveLine;
  const saved=g.sound.say;
  g.sound.say=line=>{
    if(line.role==='goodbye')return new Promise(resolve=>{resolveLine=resolve});
  };
  const old=g.begin('phone',{auto:true}).call;
  until(()=>old.farewells===1,27);
  const before=old.next;
  g.resume(780);
  assert.equal(old.next,before);assert.equal(g.action.call,old);
  g.hangUp();
  g.sound.say=saved;
  g.act('phone');const manual=g.action.call;
  assert.ok(!manual.checkIn);
  resolveLine({start:0,end:90});
  await Promise.resolve();
  assert.equal(old.next,before);
  step(48);
  assert.equal(g.action.call,manual);
  assert.ok(manual.turn>15);
  assert.equal(manual.farewells,0);
  assert.equal(ends(events),1);
});
