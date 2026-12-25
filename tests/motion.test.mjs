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
      g.orient(...m.frame(1/hz,time));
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
  test('tilt and slide ease back to the same point without drift at '+hz+' fps',()=>{
    const {g,move}=setup(w,h,hz);
    g.x=.06;
    move(.26,45,2);assert.equal(g.x,.06);
    for(const dir of [1,-1,1,-1]){
      move(.17,45,dir*37);
      const x=g.x;
      assert.ok(dir*(x-.06)>0&&Math.abs(x-.06)<.31);
      move(.64,45,dir*37);
      assert.ok((g.x-.06)*dir>.319&&Math.abs(g.x)<=g.stage.limit);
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
