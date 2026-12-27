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
      g.step(1/hz);
    }
  };
  g.begin('idle');g.nextEmote=g.nextAsk=g.nextChat=100;
  move(.25);
  return {g,m,move,events};
}

for(const hz of [18,24,30,60,120]){
  test('turning, tilting or flipping the phone leaves the entire pose alone at '+hz+' fps',()=>{
    const a=setup(360,740,hz),b=setup(360,740,hz);
    for(const {g} of [a,b]){
      g.x=.083;
      g.animator.nextBlink=Infinity;
      g.animator.manners.nextFlick=Infinity;
      g.feelings.energySpan=400;
    }
    for(const [beta,gamma,angle] of [[45,-37,0],[22,76,90],[-75,-41,180],[-61,0,180],[59,18,270],[41,0,0]]){
      a.move(.91,beta,gamma,angle);b.move(.91);
      assert.equal(a.g.shownX,.083);assert.equal(a.g.name,'idle');
      for(const field of ['feet','hands','turn','tilt','pitch','gazeX','gazeY','bend','air','plumes'])
        assert.deepEqual(a.g.pose[field],b.g.pose[field],field);
    }
  });
  test('a phone rotation never steers the trampoline at '+hz+' fps',()=>{
    const {g,move}=setup(360,740,hz);
    g.startGame('bounce');const toy=g.play.extra;
    toy.drag(.613);toy.up();move(.63,15,56);
    assert.equal(toy.target,.613);
    move(.84,36,-57);assert.equal(toy.target,.613);
  });
}
test('the selfie sensor retains the correct screen vector regardless of the phone angle',()=>{
  const m=new MotionFilter();
  for(const angle of [0,90,180,270]){
    const v=screenGravity(0,8.13,5.64,angle),time=230+angle;
    m.reading(time,v,0,0);
    assert.equal(m.lastSample,time);
    m.last.forEach((value,i)=>assert.ok(Math.abs(value-v[i]/Math.hypot(...v))<.0001));
    m.clear();assert.equal(m.last,null);
  }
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

test('two light pulses produce one shake signal, turning the phone and sensor noise produce none',()=>{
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

for(const name of ['idle','nap','cheer','hi','press','peekaboo']){
  test('no dizzy spell, hop or interruption on a light or firm shake during '+name,()=>{
    const {g,m,events}=setup();
    if(name==='press')g.down(g.shownX,1.14);
    else g.begin(name,{auto:true});
    const action=g.action;
    events.length=0;
    for(const [t,f] of [[350,3.8],[2330,8.7]]){
      m.reading(t-20,null,0);m.reading(t,null,f);m.reading(t+61,null,0);m.reading(t+165,null,f);
      assert.equal(m.lastShake,t+165);
      assert.equal(g.action,action);
      assert.deepEqual(events,[]);
    }
  });
}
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
    assert.equal(g.name,'phone');assert.equal(g.action.call,call);
    move(3.5);assert.ok(call.turn>turn);
    assert.ok(!events.some(([k])=>k==='hangUp'));
    g.hangUp();move(.14);pulse(8.2);
    assert.ok(g.action.goodbye);move(2.2);assert.equal(g.name,'idle');
    assert.equal(events.filter(([k])=>k==='hangUp').length,1);
    pulse(3.8);assert.equal(g.name,'idle');
  }
});
test('shaking still works for games and performances, spinning is a deliberate trick',()=>{
  const {g,move}=setup();
  g.startGame('ball');g.shake('light');assert.ok(g.ball.vy>6);
  g.act('dance',{song:'rock'});move(.3);g.shake('light');
  assert.equal(g.jam.count,1);assert.equal(g.name,'dance');
  g.begin('idle');g.shake('strong');assert.equal(g.name,'idle');
  g.act('spin');assert.equal(g.name,'spin');
});
