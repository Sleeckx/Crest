import test from 'node:test';
import assert from 'node:assert/strict';
import {seeded} from '../src/math.js';
import {garden,checkPose} from './garden-fixture.mjs';
import {inflect,laughs} from '../src/chirp.js';
import {planRemark,replyTo} from '../src/remarks.js';
import {armRadius,projectPoint,solveRig} from '../src/rig.js';

const lines={
  whisper:['lu rri pi mru','secret'],question:['ki lu pi pu','curious'],
  story:['ma bi ki lu','notice'],giggles:['ki mi ki bi','delight'],stumble:['ma pi ki bi','delight']
};
function turn(g,thought,side=1){
  if(thought==='giggles'||thought==='stumble')g.chatter.joke=thought==='stumble';
  const line=inflect(...lines[thought],seeded(885));
  const a=g.begin('chat',{line,side,auto:true});
  assert.equal(a.thought,thought);
  return a;
}
const calls=events=>events.filter(([k,v])=>k==='say'&&v?.parts);
test('spontaneous turns visit all five contours with varied endings and laughs',()=>{
  const {g}=garden(),random=seeded(346),seen=new Set(),jokes=new Set(),endings=new Set();
  let joke='',story='';
  for(let n=0;n<162;n++){
    const a={};planRemark(g,a,random);seen.add(a.thought);
    const parts=a.line.parts;
    assert.ok(parts.every(v=>Number.isFinite(v.pitch)&&v.pitch>.8&&v.pitch<1.38&&v.gain>.5));
    assert.ok(Number.isFinite(a.finishAt)&&a.finishAt>3&&a.finishAt<6);
    if(a.thought==='giggles'||a.thought==='stumble'){
      assert.notEqual(joke,a.thought);joke=a.thought;
      if(joke==='giggles'){
        assert.ok(laughs[parts.at(-1).name]);
        jokes.add(parts.at(-1).name);
      }
    }
    if(a.thought==='story'){
      const ending=a.ending.parts.slice(1).map(p=>p.name).join(' ');
      assert.notEqual(story,ending);story=ending;endings.add(ending);
      assert.equal(a.ending.parts[0].name,parts[0].name);
    }
  }
  assert.equal(seen.size,5);assert.ok(jokes.size>=4);assert.equal(endings.size,10);
});
for(const thought of Object.keys(lines)){
  test(thought+' has safe face, arm and toe poses throughout, both sides and frame rates',()=>{
    for(const hz of [24,60])for(const side of [-1,1])for(const hat of ['plain','glasses','phones']){
      const {g,frame,events}=garden({settings:{hat},hz,width:320,height:568});
      const a=turn(g,thought,side);
      for(let i=0;i<Math.ceil((a.finishAt+.15)*hz);i++){
        frame();checkPose(g.pose);
        assert.ok(Number.isFinite(g.pose.mouth)&&g.pose.open>=0&&g.pose.sad===0);
        assert.equal(g.petScale,1);assert.equal(g.pathY,0);
      }
      assert.equal(g.name,'idle');assert.equal(g.memory.stars,0);
      assert.equal(calls(events).length,thought==='story'?2:1);
    }
  });
  test('a touch interrupts '+thought+' immediately without a queued ending',()=>{
    const {g,step,events}=garden();turn(g,thought);step(.816);
    assert.equal(calls(events).length,1);
    g.down(0,1.08);assert.equal(g.name,'press');
    assert.ok(events.some(([k])=>k==='hush'));
    g.up(0,1.08);assert.equal(g.name,'boop');assert.equal(g.action.answer,true);
    step(2.94);assert.equal(calls(events).length,1);
  });
}
test('whispering leans close, cups one side of the mouth and stays soft',()=>{
  const {g,events,step}=garden();turn(g,'whisper');step(1.34);
  assert.ok(g.pose.pitch>.11&&g.pose.bend>.04);
  assert.ok(g.pose.hands[1][1]>g.pose.hands[0][1]+.09);
  assert.ok(calls(events)[0][1].whisper&&calls(events)[0][2]<.2);
  assert.ok(events.some(([k,v])=>k==='puff'&&v<.05));
  step(2.43);assert.equal(g.pose.near,0);
});
test('reduced motion softens the head dip without moving the feet',()=>{
  const {g,step}=garden({settings:{calm:true}});turn(g,'whisper');step(1.409);
  assert.equal(g.pose.near,0);assert.ok(Math.abs(g.pose.bend)<.04);
});
for(const hz of [18,30,60,120])test('no camera slide through a whole call, including secrets and hangup at '+hz+' fps',()=>{
  for(const side of [-1,1])for(const calm of [false,true]){
    const {g,s,frame}=garden({hz,settings:{calm},width:320,height:640});
    const x=g.x=-side*s.limit;
    const a=g.begin('phone',{auto:calm});
    const c=a.call;
    assert.equal(a.side,side);
    c.next=Infinity;
    const still=()=>{
      frame();assert.equal(g.petScale,1);assert.equal(g.pathY,0);
      assert.equal(g.shownX,x);assert.equal(g.pose.air,0);
    };
    for(let i=0;i<2*hz;i++)still();
    for(const gesture of ['wave','tell','whisper','nod','giggle','wonder']){
      Object.assign(c,{turn:2,speaker:'crest',gesture,started:a.time,length:.57});
      for(let i=0;i<hz;i++){
        still();
        if(i===Math.floor(hz*.36))assert.ok(g.pose.phone.scale>.95);
      }
    }
    g.begin('idle');
    for(let i=0;i<hz;i++)still();
    assert.ok(!g.hangup);
  }
});
test('a story grows from one gesture to two wide raised paws at its climax',()=>{
  const {g,events,step}=garden();turn(g,'story');step(1.34);
  const reach=()=>g.pose.hands[1][0]-g.pose.hands[0][0];
  const small=reach();assert.ok(g.pose.paws[1]>.62&&g.pose.paws[0]<.16);
  step(1.4);assert.ok(reach()<small&&g.pose.glint>1.13);
  step(.647);assert.ok(reach()>small+.143);assert.ok(g.pose.paws.every(v=>v>.59));
  step(1.09);assert.ok(reach()>2&&g.pose.hands.every(v=>v[1]>.238));
  const [intro,end]=calls(events);
  assert.ok(end[2]>intro[2]);assert.equal(end[1].parts[0].name,intro[1].parts[0].name);
});
test('a story beside either edge keeps both paws in frame without sliding Crest',()=>{
  for(const edge of [-1,1])for(const offset of [1,.75,.5,.25])for(const hat of ['plain','glasses','phones']){
    const {g,s,frame}=garden({hz:30,settings:{hat},width:360,height:740});
    const x=g.x=edge*offset*s.limit;
    const a=turn(g,'story',-edge);
    for(let i=0;i<Math.floor(a.finishAt*30);i++){
      frame();
      assert.equal(g.shownX,x);assert.equal(g.petScale,1);assert.equal(g.pathY,0);
      const p=solveRig(g.pose);
      for(const arm of p.arms){
        const paw=projectPoint(p,...arm.b);
        assert.ok(Math.abs(x+paw.x)+armRadius(p,arm,1)<s.half-.02,
          hat+' paw cut off at '+a.time+'s with x='+x);
      }
    }
  }
});
test('a laugh cuts off the phrase, shakes the cheeks and leaves one heart',()=>{
  const {g,step,events}=garden();const a=turn(g,'giggles');step(a.laughAt+.13);
  assert.equal(calls(events).length,1);
  assert.equal(a.line.parts.length,4);assert.equal(a.line.parts.at(-1).laugh,true);
  assert.ok(a.line.parts[2].pause<0&&a.laughLength>.28);
  assert.ok(g.pose.open<.09&&g.pose.mouth>.5);
  assert.equal(events.filter(([k,t])=>k==='fx'&&t==='heart').length,1);
});
test('a tongue-tied sentence hesitates on one word, then restarts that word',()=>{
  const {g,step}=garden();const a=turn(g,'stumble');const [,first,again,last]=a.line.parts;
  assert.equal(first.name,again.name);assert.equal(first.name,last.name);
  assert.ok(again.gain<first.gain&&again.pause>.2&&last.pitch>again.pitch);
  step(a.retryAt-.32);assert.ok(g.pose.gazeY>.61&&g.pose.gazeX>.72);
  step(.42);assert.ok(Math.abs(g.pose.gazeX)<.12);
});
for(const spot of ['head','belly','foot']){
  test('a '+spot+' tap has its own voiced response while listening',()=>{
    const {g,step,foot,events}=garden();const a=turn(g,'question');
    step(a.listenAt+.535);
    assert.equal(a.line.parts.at(-1).name,'pu');
    assert.ok(g.pose.open>1&&g.pose.glint>1.3&&Math.abs(g.pose.gazeX)<.08);
    const point=spot==='foot'?foot(-1):[0,g.pathY+(spot==='head'?1.68:1.04)*g.petScale];
    g.down(...point);g.up(...point);step(.35);
    assert.equal(g.name,'boop');assert.equal(g.action.reply,spot);assert.equal(g.action.answer,true);
    const name=events.filter(([k])=>k==='say').at(-1)[1];
    if(spot==='head'){assert.equal(name,'love');assert.equal(g.pose.arch,-1)}
    if(spot==='foot'){assert.ok(laughs[name]);assert.ok(g.pose.paws[0]>.712)}
    if(spot==='belly'){assert.ok(['chirrup','lilt'].includes(name));assert.ok(g.pose.paws.every(v=>v>.4))}
    assert.equal(g.memory.stars,1);
  });
}
test('a question patiently waits for a response and eases back into a smile without one',()=>{
  const {g,step,events}=garden();const a=turn(g,'question');step(a.listenAt-.12);
  assert.equal(replyTo(a,{}),undefined);
  step(.6);assert.equal(replyTo(a,{}),'belly');
  step(1.58);assert.ok(g.pose.open<.492);step(.34);assert.equal(replyTo(a,{}),undefined);
  step(.34);assert.equal(g.name,'idle');assert.equal(calls(events).length,1);
  assert.equal(g.memory.stars,0);
});
test('rubbing an answering foot can still become a genuine tickle',()=>{
  const {g,step,rub}=garden();turn(g,'question');step(2.29);rub(1);
  assert.equal(g.name,'tickle');assert.ok(g.action.stroke.laughs>0);
});
test('late voice timing follows the actual last note and ignores abandoned turns',async()=>{
  const {g,step}=garden();let finish;
  g.sound.say=()=>new Promise(resolve=>{finish=resolve});
  const a=turn(g,'question');step(.72);
  finish({notes:[{time:5}],start:5,end:6.68});await Promise.resolve();
  assert.ok(Math.abs(a.listenAt-(a.time+1.741))<.001);
  assert.ok(a.finishAt-a.listenAt>2.6);
  const old=turn(g,'story'),climax=old.climax;step(1);const next=g.begin('idle');
  finish({notes:[{time:1}],start:1,end:5});await Promise.resolve();
  assert.equal(old.climax,climax);assert.equal(next.finishAt,undefined);
});
test('resume, the menu, starting a game and an incoming nap leave no outstanding line',()=>{
  for(const stop of [g=>g.resume(6),g=>g.attend(),g=>g.startGame('pairs'),g=>g.act('nap')]){
    const {g,step,events}=garden();
    turn(g,'story');step(1.136);stop(g);step(3);
    assert.notEqual(g.name,'chat');assert.equal(calls(events).length,1);
    assert.ok(events.some(([k])=>k==='hush'));
  }
});
