import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {Stage} from '../src/layout.js';
import {games} from '../src/play.js';
import {normalize} from '../src/memory.js';
import {Chatter,laughs,phrases} from '../src/chirp.js';
import {seeded} from '../src/math.js';
import {mouthPoint,firstBite,lastBite} from '../src/mouth.js';
import {hornRoot,hornAngle} from '../src/looks.js';
import {solveRig,footClearance,projectPoint} from '../src/rig.js';

function setup(mode,hz=60,w=360,h=748){
  const events=[];
  const log=(key,...args)=>events.push([key,...args]);
  const s=new Stage(w,h,98,68);
  const a=new Proxy({songTime:()=>null,mouth:()=>null},{
    get:(t,k)=>t[k]??((...args)=>{log(k,...args)})
  });
  const g=new Game(s,normalize({hat:'bow'}),a,{step(){},spawn:(...args)=>log('spawn',...args)},{
    mode:name=>s.fit(w,h,66,60,name),fed:kind=>log('fed',kind)
  });
  const step=n=>{for(let i=0;i<Math.round(n*hz);i++)g.step(1/hz)};
  const tap=({x,y},id=0)=>{g.down(x,y,id);g.up(x,y,false,id)};
  g.begin('idle');if(mode)g.startGame(mode);
  step(.32);
  return {g,s,p:g.play,a:g.play?.extra,events,tap,step};
}

test('two cheek touches squeeze and release once without stealing a toy or causing a swipe',()=>{
  for(const mode of [null,'pairs','dance','sing','wave','eat','air']){
    for(const cancel of [true,false]){
      const {g,step,events}=setup(mode==='pairs'?mode:null);
      if(mode==='dance'||mode==='sing'||mode==='wave')g.act(mode);
      if(mode==='eat'){g.drop(0,2.1);step(1.09)}
      if(mode==='air'){g.down(0,1.15);g.drag(.04,2.44);step(.19);g.up(.04,2.44)}
      step(.126);
      const play=g.play,jam=g.jam,start=g.memory.cuddles,treats=g.treats.length;
      const at=s=>{
        const pt=projectPoint(g.pose,s*.664,-.016,.677);
        return [g.shownX+pt.x*g.petScale,g.pose.air+g.pathY+pt.y*g.petScale];
      };
      const a=at(-1),b=at(1);
      g.down(...a,1);g.down(...b,2);step(.17);
      assert.ok(g.response?.pinch,mode);
      const power=g.pose.pinch;
      g.drag(a[0]+.36,a[1],1);g.drag(b[0]-.36,b[1],2);step(.161);
      assert.ok(g.pose.pinch>.87&&power<.42&&g.pose.blush>1,mode);
      assert.equal(g.play,play);assert.equal(g.jam,jam);assert.notEqual(g.name,'peekaboo');
      g.up(...a,cancel,1);g.drag(...b,2);g.up(...b,false,2);step(.52);
      assert.ok(!g.responding&&g.pose.pinch<.01&&g.driver===null);
      assert.equal(g.memory.cuddles,start+Number(!cancel));
      assert.ok(g.treats.length<=treats);
      assert.ok(events.some(([k,v])=>k==='clip'&&v==='peep'));
      if(mode==='air')assert.equal(g.air,0);
    }
  }
});
test('two fingers on the same cheek do not pinch',()=>{
  const {g,step}=setup();
  g.down(-.64,.991,1);g.down(-.6,.951,2);step(.18);
  assert.equal(g.pose.pinch,0);assert.equal(g.touch.id,1);
});
test('rubbing each kind of horn sends a surprised shiver through the live pose',()=>{
  for(const style of ['classic','twin','spiral','bunny','buds'])for(const mode of [null,'pairs','sing']){
    const {g,step,events}=setup(mode==='pairs'?mode:null);
    g.memory.horns=style;
    if(mode==='sing')g.act('sing');
    step(.38);
    const i=style==='spiral'?1:2;
    const [x,y,h]=hornRoot(style,i),a=hornAngle(style,g.pose,i);
    const tip=projectPoint(g.pose,(i-1)*x-Math.sin(a)*h*.791,y+Math.cos(a)*h*.791,-.146);
    const u=g.shownX+tip.x,v=tip.y+g.pose.air;
    g.down(u,v,10);
    for(const n of [-.08,.054,.091]){g.drag(u+n,v,10);step(.025)}
    assert.ok(g.tingle,style+' '+mode);assert.equal(g.tingle.horn,i);
    step(.115);assert.ok(g.pose.open>.8);
    step(.294);assert.ok(g.pose.open<.1&&g.pose.blush>.888);
    assert.ok(!events.some(([k,v])=>k==='caress'&&v));
    assert.equal(g.treats.length,0);
    g.up(u,v,false,10);step(1.562);
    assert.equal(g.memory.cuddles,1);assert.ok(!g.tingle&&!g.responding&&!g.touch);
    if(mode)assert.equal(g.name,mode==='sing'?'sing':'watch');
  }
});
test('a smooth head, covered horns and a downward Peekaboo swipe skip the shiver',()=>{
  for(const hat of ['santa','elf','reindeer','smooth']){
    const {g,step}=setup();
    if(hat==='smooth')g.memory.horns=hat;else g.memory.festive=hat;
    g.down(.02,1.936,1);g.drag(-.154,1.922,1);g.drag(.159,1.936,1);step(.323);
    assert.ok(!g.tingle);g.up(0,1.9,false,1);
  }
  const {g,step}=setup();
  g.down(0,2.29,1);
  for(const y of [2.192,2.047,1.869,1.672,1.3,1,.697]){g.drag(.02,y,1);step(.046)}
  assert.equal(g.name,'peekaboo');assert.ok(!g.tingle);
});
function tickle(g,step,id=1,x=g.shownX,y=g.pose.air+.756){
  g.down(x,y,id);
  for(const i of [1,-1,1,-1]){
    g.drag(x+i*.267,y,id);step(.059);
  }
  assert.ok(g.responding&&g.response.ticklish&&g.response.laughs>0,g.mode);
  for(const arm of solveRig(g.pose).arms)
    for(const i of [0,1])assert.ok(footClearance(g.pose,arm,i,32)<.007);
}

for(const mode of games){
  test(mode+' lets Crest giggle mid-game without taking over the activity',()=>{
    for(const hz of [24,60,120]){
      const {g,p,events,step}=setup(mode,hz);
      if(mode==='ball')Object.assign(g.ball,{x:-1.6,y:3,vy:1,vx:0});
      if(mode==='bubbles')for(const b of g.bubbles)b.y=3;
      if(mode==='flies')for(const b of p.bugs)b.y=b.base=3;
      const t=p.time,action=g.action,plays=p.userPlays,score=g.score;
      tickle(g,step);
      assert.ok(g.pose.open<.2&&g.pose.blush>.93);
      assert.ok(events.some(([k,v])=>k==='say'&&laughs[v]));
      assert.equal(p.userPlays,plays);assert.ok(p.time>t+.16);
      assert.equal(g.score,score);
      assert.equal(p.extra?.dragged??null,null);assert.ok(!p.extra?.dragging);
      assert.equal(g.ball?.grab??false,false);
      g.up(0,-.8,false,1);
      assert.equal(g.action,action);assert.equal(g.play,p);assert.equal(g.memory.cuddles,1);
      step(1.63);assert.equal(g.response,null);assert.equal(g.name,'watch');
      g.down(g.x,g.pose.air+1.26,4);g.endGame();g.up(0,0,false,4);
      assert.equal(g.mode,'home');assert.equal(g.name,'idle');
      assert.equal(g.driver,null);assert.equal(g.response,null);
    }
  });
}

test('Memory taps, slow head rubs and feet never flip a card, even during comparisons',()=>{
  const {g,a,p,tap,step,events}=setup('pairs');
  const deck=a.cards,one=deck[0],different=deck.find(c=>c.id!==one.id);
  tap(a.pos(one.i));step(.224);
  const before=g.pose.blush;
  tap({x:0,y:.87});step(.145);
  assert.ok(g.pose.blush>before+.24);assert.equal(g.score,0);
  assert.deepEqual(a.chosen,[one]);
  g.down(0,1.64);step(.42);
  assert.ok(g.response.rubbing&&g.response.head&&g.pose.arch<0);
  assert.ok(events.some(([k,on])=>k==='caress'&&on));
  g.drag(0,-1.2);g.up(0,-1.2,true);
  assert.deepEqual(a.chosen,[one]);assert.equal(g.memory.cuddles,0);
  assert.deepEqual(events.filter(([k])=>k==='caress').at(-1),['caress',false]);
  tap(a.pos(different.i));assert.equal(p.phase,'compare');
  step(.1);
  const [x,y]=solveRig(g.pose).feet[0];
  g.down(x,y);g.drag(x+.11,y);step(.31);
  assert.ok(g.response.pad&&g.response.ticklish);
  assert.equal(p.phase,'close');g.up(x,y);step(.78);
  assert.equal(a.cards,deck);assert.equal(a.chosen.length,0);assert.equal(g.score,0);
  tap(a.pos(one.i));tickle(g,step);
  tap(a.pos(deck.find(c=>c!==one&&c.id===one.id).i),3);step(.42);
  assert.equal(a.matches,1);assert.equal(g.score,1);assert.ok(g.responding);
  g.up(0,0,false,1);step(.42);assert.equal(g.memory.pairs,1);
});

test('toy ownership follows the starting finger across a moving pet',()=>{
  const {g,p,step}=setup('ball');
  Object.assign(g.ball,{x:0,y:1});
  g.x=0;g.down(0,1,7);assert.equal(g.ball.grab,true);assert.ok(!g.response);
  g.drag(1.23,1.3,7);tickle(g,step,9);
  g.drag(-.48,.76,7);assert.equal(g.ball.x,-.48);
  g.up(0,.76,false,9);assert.ok(g.ball.grab);assert.equal(g.driver,7);
  g.up(-.48,.76,true,7);assert.ok(!g.ball.grab);assert.equal(p.pointer,null);
  g.startGame('bubbles');
  Object.assign(g.bubbles[0],{x:g.x,y:1.04,age:.5});
  g.down(g.x,1.04);g.up(g.x,1.04);
  assert.equal(g.score,1);assert.equal(g.response,null);
  g.startGame('flies');
  Object.assign(g.play.bugs[0],{x:g.x,y:1.04,age:1});
  g.down(g.x,1.04);assert.equal(g.play.halo.bug,g.play.bugs[0]);g.up(g.x,1.04);
});

test('petting works during lifts, chosen tricks, performance, nap and garden feeding',()=>{
  const {g,step,events}=setup();
  g.down(0,1,4);g.drag(0,1.94,4);step(.3);
  assert.equal(g.name,'lift');tickle(g,step,6);
  g.up(0,1.94,false,4);step(.4);
  assert.equal(g.air,0);assert.ok(g.responding);
  g.up(0,1,false,6);
  for(const name of ['wave','stretch','sneeze','peekaboo','beg','cheer','dance','sing']){
    g.act(name);step(.54);
    const action=g.action;
    tickle(g,step);g.up(0,1,false,1);
    assert.equal(g.action,action);assert.equal(g.jam?.held??null,null);
  }
  step(.32);g.down(0,1.3);step(1.55);
  assert.ok(g.jam.held);assert.ok(!g.response.rubbing);
  g.changeSong(1);assert.equal(g.response,null);assert.equal(g.driver,null);
  g.act('nap');step(1.8);tickle(g,step);assert.equal(g.name,'wake');
  g.up(0,1,false,1);step(2);
  g.drop(0,2.1);step(.4);
  tickle(g,step);step(.69);assert.equal(g.name,'eat');
  g.up(0,1,false,1);step(1.98);
  assert.equal(events.filter(([k])=>k==='fed').length,1);assert.equal(g.memory.candies,1);
});

test('single, double and triple orders follow the moving lips from every plate at phone sizes',()=>{
  for(const [w,h,hz] of [[320,568,24],[360,740,30],[390,844,60],[412,919,120]]){
    const {g,a,p,events,step,tap}=setup('snacks',hz,w,h);
    for(const order of [[0],[1,2],[2,0,1]]){
      a.order=order.map(i=>a.food[i]);
      for(const i of order){
        const {x,y}=a.plate(i);
        const previous=g.score;
        const drag=i===1;
        g.down(x+.12,y-.04,2);
        if(drag)g.drag(-.16,1.136,2);
        const start=a.snack(i);
        g.up(drag?-.16:x,drag?1.136:y,false,2);
        assert.equal(p.phase,'eat');assert.equal(a.flight().x,start.x);assert.equal(a.flight().y,start.y);
        assert.equal(a.flight().size,start.size);assert.equal(a.flight().angle,start.angle);
        g.down(g.x,1.23,5);
        let frames=0,bites=0;
        for(let j=0;j<hz*.953;j++){
          g.tiltX=Math.cos(j*.257);g.tiltY=Math.sin(j*.342);
          if(j%3===0)g.drag((j%2?1:-1)*.321,.736,5);
          const count=events.length;g.step(1/hz);
          const mouth=mouthPoint(g);
          for(const [key,what,mx,my] of events.slice(count))if(key==='spawn'&&what==='crumb'){
            assert.equal(mx,mouth.x);assert.equal(my,mouth.y);bites++;
          }
          if(p.phaseTime>=a.munch.arrival&&p.phaseTime<lastBite){
            const flight=a.flight();
            assert.ok(flight.size>0);
            assert.ok(Math.hypot(flight.x-mouth.x,flight.y-mouth.y)<1e-6);
            if(p.phaseTime<firstBite-.041)assert.ok(g.pose.mouth>.5);
            frames++;
          }
          if(p.phaseTime>=lastBite)assert.equal(a.flight().size,0);
        }
        g.up(0,1,false,5);
        assert.ok(frames>=8);assert.equal(bites,2);assert.equal(g.score,previous+1);
        step(.35);assert.ok(!a.munch);
        if(p.phase==='guess'){tap(a.plate(i));assert.equal(p.phase,'guess')}
      }
      step(1.33);
    }
    assert.equal(g.memory.snacks,6);assert.equal(g.memory.candies,6);
  }
});

test('a tummy tickle leaves the order intact and a separate finger can still drag the correct food',()=>{
  const {g,a,p,tap,step}=setup('snacks');
  step(1.51);assert.equal(p.phase,'guess');
  tickle(g,step);assert.equal(p.phase,'guess');g.up(0,.8,false,1);
  tap({x:g.x,y:1.01});assert.equal(p.phase,'show');
  const plate=a.plate(a.food.indexOf(a.goal));
  g.down(plate.x,plate.y,2);g.drag(-.15,.84,2);step(2);
  assert.ok(a.dragged);tickle(g,step,3);g.up(0,.76,false,3);
  assert.ok(a.dragged);g.up(-.15,.84,false,2);
  assert.equal(p.phase,'eat');step(.9);assert.equal(g.score,1);
});

test('chatter has distinct cadences, no literal translations or consecutive repeats',()=>{
  const random=seeded(9128),c=new Chatter(),lines=new Set();
  const recent=[];
  for(let i=0;i<160;i++){
    const {tone,parts}=c.choose(random);
    assert.ok(!recent.slice(-2).includes(tone));recent.push(tone);
    const line=parts.map(p=>p.name).join(' ');lines.add(line);
    assert.ok(!Object.values(phrases).some(([, ,words])=>words===line));
    assert.ok(parts.some(p=>p.pause>.03));
    assert.ok(parts.every(p=>p.gain>.5&&p.pitch>.81&&p.pitch<1.4&&p.wide>.4));
    if(tone==='curious')assert.equal(parts.at(-1).name,'pu');
    if(tone==='notice')assert.ok(['lu','mru'].includes(parts.at(-1).name));
  }
  assert.equal(lines.size,16);
});

test('a spontaneous remark waits for a pause, yields to a touch and never speaks over play or sleep',()=>{
  const {g,step,events}=setup();
  let panel=true;
  g.events.panel=()=>panel;g.nextChat=0;g.nextEmote=999;
  step(7);assert.equal(g.name,'idle');
  g.animator.nextBlink=100;g.animator.blink=-1;
  panel=false;step(.82);assert.equal(g.name,'chat');
  assert.equal(events.filter(([k,v])=>k==='say'&&v?.tone).length,1);
  step(2.07);assert.ok(Math.abs(g.pose.gazeX)<.11&&g.pose.open>.83);
  g.down(0,1.1);g.up(0,1.1);step(.3);
  assert.equal(g.name,'boop');assert.ok(g.action.answer);
  assert.ok(events.some(([k,v])=>k==='say'&&['chirrup','brrp','lilt'].includes(v)));
  g.startGame('pairs');g.nextChat=0;step(35);
  g.act('sing');step(12);g.act('nap');step(39);
  assert.equal(events.filter(([k,v])=>k==='say'&&v?.tone).length,1);
});
