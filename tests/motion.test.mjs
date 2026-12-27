import test from 'node:test';
import assert from 'node:assert/strict';
import {MotionFilter,anglesToGravity,screenGravity} from '../src/senses.js';
import {Game} from '../src/game.js';
import {Stage} from '../src/layout.js';
import {normalize} from '../src/memory.js';

function setup(width=360,height=740,hz=60){
  const events=[];
  const audio=new Proxy({songTime:()=>null,mouth:()=>null},{
    get:(t,k)=>t[k]??((...args)=>{events.push([k,...args])})
  });
  const g=new Game(new Stage(width,height,73,81),normalize({motion:true}),audio,
    {step(){},spawn:(...args)=>events.push(['spawn',...args])});
  const m=new MotionFilter(v=>g.shake(v));
  const move=(seconds,beta=45,gamma=0,angle=0)=>{
    for(let i=0;i<Math.round(seconds*hz);i++){
      const time=g.clock*1000;
      m.reading(time,anglesToGravity(beta,gamma,angle),0,0,angle);
      g.orient(...m.frame(1/hz,time,!g.gameActive));
      g.step(1/hz);
    }
  };
  g.begin('idle');g.nextEmote=g.nextAsk=g.nextChat=100;
  move(.25);
  return {g,m,move,events};
}

test('a roll needs a steady downward top edge, independent of screen rotation',()=>{
  for(const angle of [0,90,180,270]){
    const m=new MotionFilter();
    const read=(x,y,z,t)=>m.reading(t,screenGravity(x,y,z,angle),0,0,angle);
    read(0,8.13,5.64,0);m.frame(.4,400);
    read(0,-8.7,4.59,401);m.frame(.129,530);
    assert.equal(m.inverted,false);
    read(9.81,0,0,533);m.frame(.5,1033);
    assert.equal(m.inverted,false);
    read(0,.1,-9.8,1060);m.frame(.43,1490);
    assert.equal(m.inverted,false,'laying a phone flat is not a turn');
    read(1,-8.34,4.7,1510);m.frame(.32,1830);
    assert.equal(m.inverted,true);
    read(0,-4.18,8.93,1840);m.frame(.35,2190);
    assert.equal(m.inverted,true,'leave room for movement while inverted');
    read(0,9.81,0,2210);m.frame(.18,2390);assert.equal(m.inverted,false);
    read(0,-9.81,0,2420);m.frame(.3,2720);assert.equal(m.inverted,true);
    m.frame(.38,8010);assert.equal(m.inverted,false);
    m.clear();assert.deepEqual(m.frame(.15,8300),[0,0,false]);
  }
});

for(const [w,h,hz] of [[320,568,24],[360,740,60],[412,915,120]]){
  test('a tilt braces with a paw and never moves the garden anchor at '+hz+' fps',()=>{
    const {g,move}=setup(w,h,hz);
    g.x=.06;
    move(.26,45,2);assert.equal(g.x,.06);
    for(const dir of [1,-1,1,-1]){
      move(.17,45,dir*37);
      assert.equal(g.x,.06);
      move(.64,45,dir*37);
      assert.equal(g.x,.06);assert.equal(g.shownX,.06);
      assert.ok(g.pose.paws[dir<0?0:1]>.43);
      assert.ok(dir*g.pose.tilt<-.12);
      move(1.59);assert.ok(Math.abs(g.x-.06)<.002);
    }
    move(.29,-67);move(1.93,-60);
    assert.equal(g.name,'roll');assert.ok(g.pose.pitch<-.53);
    assert.ok(g.pose.feet.every(f=>f[1]>.419));
    const id=g.id;move(1.8,-47);assert.equal(g.id,id);
    move(1.29);assert.equal(g.name,'idle');assert.ok(Math.abs(g.pose.pitch)<.109);
    assert.ok(Math.abs(g.x)<.083);
  });
}

for(const hz of [24,30,60,120]){
  test('a different grip self-centres after a steady hold at '+hz+' fps',()=>{
    const {g,m,move}=setup(360,740,hz);
    g.x=.083;
    for(const dir of [-1,1,-1]){
      move(.56,45,dir*29);
      assert.ok(g.tiltX*dir>.71);
      for(let i=0;i<32;i++)move(.084,46+.19*Math.sin(i),dir*29+.44*Math.cos(i));
      assert.ok(Math.abs(g.tiltX)<.012&&Math.abs(g.tiltY)<.012);
      assert.equal(g.shownX,.083);
      assert.ok(Math.abs(m.neutral[0]-m.last[0])<.018);
    }
  });
  test('steering a toy holds the tilt until released at '+hz+' fps',()=>{
    const {g,move}=setup(360,740,hz);
    g.startGame('ball');move(4.1,45,-29);
    assert.ok(g.tiltX<-.74);move(1);assert.ok(Math.abs(g.tiltX)<.01);
    g.endGame();move(3.55,45,29);
    assert.ok(Math.abs(g.tiltX)<.01);
  });
}
test('a tap during a lean never saves the offset, including on repeated side changes',()=>{
  const {g,m,move}=setup();
  g.feelings.pick=()=>null;g.x=-.171;
  for(let i=0;i<6;i++){
    const dir=i%2?1:-1;
    move(.56,45,dir*34);
    g.down(g.shownX,1.31);move(.082,45,dir*34);g.up(g.shownX,1.31);
    move(1.43,45,dir*34);m.calibrate();move(.1,45,dir*34);
    assert.equal(g.x,-.171);assert.equal(g.shownX,-.171);
    assert.ok(Math.abs(g.tiltX)<.015);
  }
});
test('changing the screen angle or clearing the sensor forgets the old still interval',()=>{
  const {g,m,move}=setup();
  move(1.31);assert.ok(m.still>1);
  m.clear();assert.equal(m.rest,null);assert.equal(m.still,0);
  move(.44,61,24,90);assert.equal(g.tiltX,0);assert.equal(g.tiltY,0);
  move(.49,18,24,90);assert.ok(g.tiltX>.93);
  m.calibrate();move(.22,18,24,90);assert.equal(g.tiltX,0);
});
test('a slow continuous turn is not mistaken for a stationary grip',()=>{
  const {g,move}=setup();
  for(let gamma=1;gamma<=35;gamma++)move(.1,45,gamma);
  assert.ok(g.tiltX>.877);
  move(3.5,45,35);assert.ok(Math.abs(g.tiltX)<.01);
});
test('small hand tremors do not turn into repeated lateral steering',()=>{
  const {g,move}=setup();
  for(let i=0;i<48;i++)move(.1,45+.7*Math.sin(i),1.2*Math.cos(i));
  assert.equal(g.tiltX,0);assert.equal(g.tiltY,0);
});

test('turns do not steal an active finger, a nap, food, a game, a performance or a menu',()=>{
  for(const job of ['pairs','nap','rock','lift','food','menu','off']){
    const {g,move}=setup();
    switch(job){
      case 'pairs':g.startGame(job);break;
      case 'nap':g.act(job);break;
      case 'rock':g.act('dance',{song:job});break;
      case 'lift':g.down(0,1.1);g.drag(.13,2.1);break;
      case 'food':g.drop(.391,3.8);break;
      case 'menu':g.events.panel=()=>true;break;
      case 'off':g.memory.motion=false;break;
    }
    const before=g.name;
    move(.61,-68,12);
    assert.equal(g.name,before,job);
    g.events.panel=()=>false;
    g.act('idle');move(.55,-68,12);assert.equal(g.name,'idle',job);
  }
});

test('two light pulses produce one wobble, turning the phone and sensor noise produce none',()=>{
  const results=[],m=new MotionFilter(kind=>results.push(kind));
  const read=(t,n,gamma=0,spin=0)=>m.reading(t,anglesToGravity(24,gamma),n,spin);
  read(0,0);
  for(let t=10;t<455;t+=15)read(t,1.3+Math.sin(t));
  read(490,3.8);read(577,4.7);read(685,4.4);read(735,0);
  assert.deepEqual(results,[]);
  read(1275,3.41,40,234);read(1321,.16,30,208);read(1466,4.1,0,208);
  assert.deepEqual(results,[]);
  read(1943,3.32);read(2025,1.19);read(2119,4.05);read(2157,.6);read(2243,3.11);
  assert.deepEqual(results,['light']);
  read(4560,0);read(4687,3.96);read(4701,8.34);read(4740,0);read(4831,3.4);
  assert.deepEqual(results,['light','strong']);
  read(7014,0);read(7250,3.94);m.clear();read(7333,0);read(7411,4.22);
  assert.equal(results.length,2);
});

test('the wobble gives way to a little laugh, hop and soft landing at different frame rates',()=>{
  for(const hz of [24,60,120]){
    const {g,m,move,events}=setup(360,740,hz);
    m.reading(264,null,3.31);m.reading(310,null,0);m.reading(427,null,3.81);
    assert.equal(g.name,'dizzy');
    move(.297);const first=g.pose.tilt;move(.276);
    assert.ok(first*g.pose.tilt<0&&Math.abs(first)>.139);
    assert.ok(g.pose.gazeY>.71);
    move(.88);assert.ok(g.pose.air>.09&&g.pose.open<.06);
    assert.equal(events.filter(([k,v])=>k==='say'&&g.laughter.recent.includes(v)).length,1);
    move(1.13);
    assert.equal(g.name,'idle');assert.equal(g.pose.air,0);
    assert.equal(events.filter(([k])=>k==='thump').length,1);
  }
});

test('lifting is quiet after the squeak, repeated finger motions turn giggles into laughter',()=>{
  for(const hz of [24,60,120])for(const axis of ['x','y']){
    const {g,move,events}=setup(360,740,hz);
    g.down(0,1.1,5);g.drag(.05,2.1,5);move(.64);
    assert.equal(g.name,'lift');assert.equal(g.touch.laughs,0);
    for(let i=0;i<32;i++){g.drag(.05+.03*Math.sin(i),2.1+.024*Math.cos(i),5);move(.046)}
    assert.equal(g.touch.laughs,0);
    for(let i=0;i<21;i++){
      const n=(i%2?.32:-.32);
      g.drag(axis==='x'?n:.05,2.1+(axis==='y'?n:0),5);move(.138);
      assert.equal(g.name,'lift');assert.ok(g.air>.3);
      if(i===2)assert.ok(g.pose.open<.2&&g.touch.laughs===1);
    }
    const clips=events.filter(([type])=>type==='say').map(e=>e[1]);
    assert.equal(clips[0],'peep');
    assert.ok(g.touch.laughs>=2&&g.touch.laughs<7&&g.touch.swing.power>.91);
    assert.notEqual(clips[2],clips[1]);
    move(.66);const count=g.touch.laughs;move(1.7);assert.equal(g.touch.laughs,count);
    g.up(0,2.1,axis==='y',5);move(1.7);assert.equal(g.air,0);assert.equal(g.touch,null);
  }
});
test('a real sensor pulse while held gets a laugh, without changing the owner or dropping Crest',()=>{
  for(const force of [3.7,8.2]){
    const {g,move,m}=setup();
    g.down(0,1.03,7);g.drag(0,2.18,7);move(.43);
    const time=g.clock*1000;
    for(const [t,f] of [[0,0],[35,force],[75,0],[160,force]])m.reading(time+t,null,f,0);
    move(.15);
    assert.equal(g.touch.laughs,1);assert.equal(g.touch.id,7);assert.equal(g.name,'lift');
    assert.ok(g.pose.open<.05&&g.pose.mouth>.62);
    g.up(0,2.18,false,7);move(.86);assert.equal(g.air,0);
  }
});
test('motion cannot hang up a manual or spontaneous call, including while ringing and saying goodbye',()=>{
  for(const auto of [false,true]){
    const {g,m,move,events}=setup();
    if(auto){
      move(.45);g.feelings.away(56);move(.13);
      assert.equal(g.action.auto,true);
    }else g.act('phone');
    const call=g.action.call;
    assert.ok(call);
    const pulse=force=>{
      const time=g.clock*1000;
      for(const [t,f] of [[0,0],[35,force],[75,0],[160,force]])m.reading(time+t,null,f,0);
      assert.equal(m.lastShake,time+160);
    };
    pulse(3.8);assert.equal(g.name,'phone');
    move(2.4);assert.ok(call.turn>0);
    const turn=call.turn;
    pulse(8.2);move(.54,-68,12);
    assert.equal(g.inverted,true);
    assert.equal(g.name,'phone');assert.equal(g.action.call,call);
    move(3.5);assert.ok(call.turn>turn);
    assert.ok(!events.some(([k])=>k==='hangUp'));
    g.hangUp();move(.14);pulse(8.2);
    assert.ok(g.action.goodbye);move(2.2);assert.equal(g.name,'idle');
    assert.equal(events.filter(([k])=>k==='hangUp').length,1);
    pulse(3.8);assert.equal(g.name,'dizzy');
  }
});
test('shake still works for games, performances, spins and a ticklish wobble',()=>{
  const {g,move}=setup();
  g.startGame('ball');g.shake('light');assert.ok(g.ball.vy>6);
  g.act('dance',{song:'rock'});move(.3);g.shake('light');
  assert.equal(g.jam.count,1);assert.equal(g.name,'dance');
  g.begin('idle');g.shake('strong');assert.equal(g.name,'spin');
  move(1.82);g.shake('light');move(.23);assert.equal(g.name,'dizzy');
  g.down(g.x,1.02,6);g.drag(g.x-.38,1.02,6);g.drag(g.x+.35,1.02,6);
  assert.equal(g.name,'dizzy');assert.ok(g.response.ticklish);
  g.up(g.x,1.02,false,6);
});
