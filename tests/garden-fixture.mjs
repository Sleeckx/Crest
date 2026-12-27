import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {Stage} from '../src/layout.js';
import {normalize} from '../src/memory.js';
import {solveRig,footClearance} from '../src/rig.js';

// Real Game, animation and rig with a silent, inspectable audio device.
// Choose probabilities per system instead of replacing global Math.random.
export function garden({hz=60,settings={},width=360,height=768}={}){
  const events=[];
  const log=(key,...args)=>events.push([key,...args]);
  const s=new Stage(width,height,87,68);
  const a=new Proxy({songTime:()=>null,mouth:()=>null},{
    get:(t,k)=>t[k]??((...args)=>{log(k,...args)})
  });
  const g=new Game(s,normalize(settings),a,{step(){},spawn:(...args)=>log('fx',...args)});
  g.begin('idle');g.nextEmote=g.nextAsk=g.nextChat=g.nextPhone=Infinity;
  g.animator.nextBlink=Infinity;
  const frame=()=>g.step(1/hz);
  const step=n=>{for(let j=0;j<Math.round(n*hz);j++)frame()};
  function until(fn,seconds=8){
    for(let i=0;i<seconds*hz&&!fn();i++)frame();
    assert.ok(fn(),'unexpected '+g.name+' after '+g.clock.toFixed(2)+'s');
  }
  function foot(side){
    const p=solveRig(g.pose),[x,y]=p.feet[side<0?0:1];
    return [g.shownX+x*g.petScale,g.pathY+p.air+y*g.petScale];
  }
  function rub(side=1,cycles=13){
    const [x,y]=foot(side);
    g.down(x,y);
    for(let i=0;i<cycles;i++){g.drag(x+(i%2?.18:-.18),y);step(.087)}
    g.up(x,y);
  }
  const said=word=>events.filter(([k,v])=>k==='say'&&v===word).length;
  step(.32);
  return {g,s,events,frame,step,until,foot,rub,said};
}
export function checkPose(p){
  const q=solveRig(p);
  for(const [key,v] of Object.entries(q))if(typeof v==='number')assert.ok(Number.isFinite(v),key);
  if(q.flower)for(const [key,v] of Object.entries(q.flower))assert.ok(Number.isFinite(v),'flower '+key);
  assert.ok(q.height>.55&&q.width>.55&&q.puff>=0&&q.puff<=1);
  for(const [i,arm] of q.arms.entries()){
    for(const v of [arm.a,arm.b,arm.c,q.feet[i]])assert.ok(v.every(Number.isFinite));
    assert.ok(footClearance(q,arm,i,32)<.009,'paw and foot should be clear');
    assert.ok(q.feet[i][1]+q.air-q.footShape[i].height>-.006,'foot below ground');
  }
}
