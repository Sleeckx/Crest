import test from 'node:test';
import assert from 'node:assert/strict';
import {garden,checkPose} from './garden-fixture.mjs';
import {solveRig,projectPoint,armRadius,pointOn,padScale} from '../src/rig.js';
import {laughs,phrases} from '../src/chirp.js';
import {games} from '../src/play.js';

function setup({mode='pairs',roll=.9,side=0,score=true,...opts}={}){
  const f=garden(opts),{g,s,events}=f;
  g.continuity.random=()=>roll;
  g.events.mode=mode=>{
    if(mode===s.mode)return;
    const home=mode==='home';
    s.fit(s.w,s.h,home?87:65,home?68:47,mode);
    g.x=s.safe(g.x);
  };
  g.events.buzz=n=>events.push(['buzz',n]);
  g.startGame(mode);
  if(score)g.play.celebrate(g.x,.631,true);
  g.x=side*s.limit;
  events.length=0;
  return f;
}

function end(options){
  const f=setup(options),{g}=f;
  g.endGame();
  assert.equal(g.name,'highFive');assert.equal(g.mode,'home');
  assert.equal(g.play,null);
  return f;
}

// Aim at the mark on the front of the rendered paw, including a turn,
// without using the game's tap detection or the planned hand position.
function pad(g){
  const p=solveRig(g.pose),i=g.action.side>0?1:0;
  const {b:[x,y,z],r1}=p.arms[i],q=projectPoint(p,x,y,z+r1-.006);
  return [g.shownX+q.x*g.petScale,p.air+g.pathY+q.y*g.petScale];
}
function tap(g,x,y,id=5){
  g.down(x,y,id);g.up(x,y,false,id);
}

for(const mode of games.filter(m=>m!=='bath')){
  test(mode+' offers the first earned high five once, without replay or extra points',()=>{
    const {g,step,events}=end({mode,roll:.9999});
    const before=structuredClone(g.memory);
    step(1.379);
    const question=events.filter(([k,v])=>k==='say'&&phrases[v]?.[0].endsWith('?'));
    assert.equal(question.length,1);assert.equal(question[0][1],'ask');
    assert.ok(question[0][2]<.27&&question[0][3]>1);
    if(mode==='snacks'){
      const delayed=end({mode});delayed.step(.914);assert.equal(delayed.said('ask'),0);
      delayed.step(.5);assert.equal(delayed.said('ask'),1);
    }
    const [x,y]=pad(g);
    tap(g,x,y);
    assert.equal(g.name,'fiveHit');
    assert.equal(g.touch,null);assert.equal(g.driver,null);assert.equal(g.response,null);
    assert.equal(g.treats.length,0);assert.equal(g.peek.waiting.size,0);
    assert.deepEqual(events.filter(([k])=>k==='buzz'),[['buzz',1]]);
    assert.ok(events.some(([k,,,time])=>k==='puff'&&time<=.1));
    const ring=events.find(([k,v])=>k==='fx'&&v==='ring');
    assert.ok(Math.hypot(x-ring[2],y-ring[3])<.001);
    step(.37);
    assert.ok(g.pose.air>.131&&g.pose.arch>0&&g.pose.open<.01);
    assert.equal(g.air,0);assert.equal(g.pathY,0);assert.equal(g.petScale,1);
    assert.equal(events.filter(([k,v])=>k==='say'&&laughs[v]).length,1);
    assert.ok(events.some(([k,v])=>k==='fx'&&v==='heart'));
    step(1.112);
    assert.equal(g.name,'idle');assert.equal(g.action.pending,undefined);
    assert.equal(g.score,1);assert.deepEqual(g.memory,before);
  });
}

test('no high five in the bath, before scoring, after exiting twice or when already occupied',()=>{
  for(const block of ['bath','score','air','tired','controls','panel','toy','peek','rub','treat','tingle','voice']){
    const {g,step,said}=setup({mode:block==='bath'?'bath':'pairs',score:block!=='score',roll:0});
    if(block==='air')g.air=.15;
    if(block==='tired')g.feelings.exert(1);
    if(block==='controls')g.events.controlsVisible=()=>true;
    if(block==='panel')g.events.panel=()=>true;
    if(block==='toy')g.driver=0;
    if(block==='peek')g.peek.waiting.set(0,{});
    if(block==='rub')g.down(g.shownX,1.08,1);
    if(block==='treat')g.treats.push({time:0});
    if(block==='tingle')g.tingle={start:g.clock,horn:0};
    if(block==='voice')g.begin('chat');
    g.endGame();
    assert.equal(g.name,'idle',block);
    assert.equal(g.continuity.cooldown.highFive,undefined);
    g.endGame();step(1.32);
    assert.equal(said('ask'),0,block);
  }
});

test('declining gets a smile and a relaxed paw, with no punishment or nagging',()=>{
  const {g,step,frame,events,said}=end({roll:0});
  const stars=g.memory.stars,x=g.x,side=g.action.side;
  step(.596);
  assert.ok(g.pose.gazeX*side>.841);
  step(.582);
  assert.ok(Math.abs(g.pose.gazeX)<.09);
  step(1.006);
  assert.ok(g.pose.gazeX*side>.846);
  step(1.466);
  assert.ok(g.pose.open<.17&&g.pose.arch>0);
  for(let i=0;i<76;i++){
    frame();
    assert.equal(g.x,x);assert.equal(g.pose.near,0);assert.equal(g.pose.air,0);
    assert.equal(g.pose.sad,0);assert.equal(g.pose.tear,0);
  }
  assert.equal(g.name,'idle');assert.equal(g.pose.paws[side>0?1:0],0);
  assert.equal(g.memory.stars,stars);assert.equal(g.mode,'home');
  assert.equal(said('ask'),1);assert.equal(said('again'),0);
  assert.ok(!events.some(([k,v])=>k==='say'&&laughs[v]||k==='buzz'));
});

test('a delighted second paw is the opposite one and stops at two',()=>{
  for(const roll of [0,.063]){
    const {g,step,events,said}=end({roll});
    const x=g.x,stars=g.memory.stars,side=g.action.side;
    step(.83);tap(g,...pad(g));step(2.06);
    assert.equal(g.name,'highFive');assert.equal(g.action.second,true);assert.equal(g.action.side,-side);
    assert.equal(said('again'),1);
    tap(g,...pad(g));assert.equal(g.name,'fiveHit');
    step(1.88);
    assert.equal(g.name,'idle');assert.equal(g.memory.stars,stars);assert.equal(g.x,x);
    const calls=events.filter(([k,v])=>k==='say'&&laughs[v]);
    assert.equal(calls.length,2);assert.notEqual(calls[0][1],calls[1][1]);
    assert.equal(events.filter(([k])=>k==='buzz').length,2);
  }
});

test('a visit begins with one guaranteed opportunity, then gets a cooldown and variation',()=>{
  const {g,step}=end({roll:.999});
  function round(){
    g.startGame('pairs');g.play.celebrate(0,.1,true);g.endGame();return g.name;
  }
  g.continuity.random=()=>0;
  assert.equal(round(),'idle');
  g.resume(3.2);
  assert.equal(round(),'idle');
  g.continuity.random=()=>.999;
  g.resume(22);
  assert.equal(round(),'highFive');
  g.attend();g.nextAsk=g.nextChat=g.nextEmote=g.nextPhone=Infinity;
  step(23);
  assert.equal(round(),'idle');
  g.continuity.random=()=>.14;
  assert.equal(round(),'highFive');
});

test('a belly rub, lift, foot tickle or new activity always takes precedence',()=>{
  for(const event of ['belly','lift','foot','menu','song','feed','game','nap','resume','cover']){
    for(const struck of [false,true]){
      const {g,step,rub,said}=end({roll:0});
      step(.838);
      if(struck){tap(g,...pad(g));step(.141)}
      if(event==='belly'){
        g.down(g.x,.929);g.drag(g.x+.247,.919);step(.37);
        assert.equal(g.name,'cuddle');g.up(g.x,.9);
        assert.equal(g.memory.cuddles,1);
      }
      if(event==='foot'){rub();assert.equal(g.name,'tickle')}
      if(event==='lift'){
        g.down(g.x,.929);g.drag(g.x,1.822);step(.22);assert.equal(g.name,'lift');
        g.up(g.x,1.822);assert.equal(g.name,'fall');
      }
      if(event==='menu'){g.attend();g.events.panel=()=>true;assert.equal(g.name,'idle')}
      if(event==='resume'){g.resume(44);assert.equal(g.name,'hi')}
      if(event==='song'){g.act('sing');assert.equal(g.name,'sing')}
      if(event==='feed'){g.drop(0,2,'berry');assert.equal(g.name,'approach')}
      if(event==='game'){g.startGame('pairs');assert.equal(g.name,'watch')}
      if(event==='nap'){g.act('nap');assert.equal(g.name,'nap')}
      if(event==='cover'){g.peek.sensor(true);assert.equal(g.name,'peekaboo')}
      step(2.116);
      assert.notEqual(g.name,'highFive',event);
      assert.equal(said('again'),0,event);
      assert.equal(g.pose.near,0);
    }
  }
});

test('a shortcut leaving play for a snack or trick cannot consume the first offer',()=>{
  for(const next of ['treat','sing','nap']){
    const {g}=setup();
    if(next==='treat')g.drop(.71,2,'cookie');
    else g.act(next);
    assert.equal(g.continuity.cooldown.highFive,undefined);
    assert.equal(g.name,next==='treat'?'approach':next);
  }
});

test('the other paw, the cheek, and taps before or after the window stay ordinary pets',()=>{
  for(const when of [.324,1.62,3.737]){
    const {g,step,events}=end();
    step(when);
    let [x,y]=pad(g);
    if(when===1.62){
      const p=solveRig(g.pose),q=projectPoint(p,...p.arms[g.action.side>0?0:1].b);
      x=g.shownX+q.x;y=q.y;
    }
    tap(g,x,y);
    assert.equal(g.name,'boop');
    assert.ok(!events.some(([k,v])=>k==='fx'&&v==='ring'));
  }
  const {g,step}=end({roll:0});
  step(.697);
  const [x,y]=pad(g);
  tap(g,x-.51*g.action.side,y);
  assert.equal(g.name,'boop');
});

for(const hz of [18,30,60,120]){
  for(const calm of [false,true]){
    test('actual pads stay tappable across the animation on the narrow phone, '+hz+' Hz, calm='+calm,()=>{
      for(const side of [-1,1])for(const hat of ['plain','glasses','phones']){
        const {g,s,frame,events,said}=end({height:568,width:320,hz,settings:{calm,hat},side,roll:0});
        assert.equal(g.action.side,-side);
        const x=g.x;
        const check=()=>{
          frame();
          checkPose(g.pose);
          const p=solveRig(g.pose);
          assert.equal(p.near,0);assert.equal(g.shownX,x);
          for(const arm of p.arms){
            for(let j=0;j<=8;j++){
              const v=projectPoint(p,...pointOn(arm,j/8));
              assert.ok(Math.abs(g.shownX+v.x)+armRadius(p,arm,j/8)<s.half);
            }
          }
        };
        const moment=hat==='phones'?.537:hat==='glasses'?3.376:2.069;
        while(g.action.time<moment)check();
        const [px,py]=pad(g);
        assert.ok(padScale(g.pose,side<0?1:0)>.55);
        tap(g,px,py+.204);
        assert.equal(g.name,'fiveHit');
        let height=0;
        while(g.name==='fiveHit'){
          check();
          height=Math.max(height,g.pose.air);
        }
        assert.equal(g.name,'idle'); // no second offer into a wall
        assert.ok(calm?height<.06:height>.145);
        assert.equal(said('ask'),Number(moment>.677));
        assert.equal(events.filter(([k,v])=>k==='say'&&laughs[v]).length,1);
        assert.equal(events.filter(([k])=>k==='buzz').length,1);
      }
    });
  }
}
