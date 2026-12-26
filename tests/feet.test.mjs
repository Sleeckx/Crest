import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,Matrix4,Vector3} from 'three';
import {neutral,blend} from '../src/pose.js';
import {Game} from '../src/game.js';
import {Stage} from '../src/layout.js';
import {normalize} from '../src/memory.js';
import {playlists} from '../src/jam.js';
import {games} from '../src/play.js';
import {footRadii,bellyX,bellyZ,radiusAt} from '../src/feet.js';
import {solveRig,footClearance} from '../src/rig.js';

// Sample the actual foot in the render mesh's coordinates, independently of
// the contact calculation. A thin joining seam is allowed inside the fleece.
const samples=[];
for(let j=0;j<=16;j++){
  const elevation=(j/16-.5)*Math.PI;
  for(let i=0;i<24;i++){
    const a=2*Math.PI*i/24;
    samples.push(new Vector3(Math.cos(a)*Math.cos(elevation),Math.sin(elevation),
      Math.sin(a)*Math.cos(elevation)));
  }
}
const point=new Vector3(),rot=new Euler(),body=new Matrix4(),foot=new Matrix4();
function check(p,where){
  solveRig(p);
  body.makeRotationFromEuler(rot.set(p.pitch,p.turn,p.tilt,'YXZ'))
    .scale(point.set(p.width,p.height,1+(p.width-1)*.52))
    .setPosition(p.bend,p.bodyY,0).invert();
  for(let i=0;i<2;i++){
    const [x,y,z]=p.feet[i],{matrix:m,height,heel}=p.footShape[i];
    foot.set(m[0],m[1],m[2],x,m[3],m[4],m[5],y,m[6],m[7],m[8],z,0,0,0,1)
      .scale(point.fromArray(footRadii)).premultiply(body);
    let closest=Infinity;
    for(const vertex of samples){
      const q=point.copy(vertex).applyMatrix4(foot);
      // Compare squared radii so that a sample beside the tip of the pear
      // does not acquire an artificial gap. Extend the test below the tip.
      const distance=(q.x/bellyX)**2+(q.z/bellyZ)**2-radiusAt(q.y)**2+Math.max(0,-1-q.y)*2;
      if(distance<closest)closest=distance;
    }
    // The soft heel extends only on the inside. Its rounded cap needs room
    // inside the body even when the visible part of the foot just touches.
    assert.ok(Math.abs(Math.hypot(...heel)-1)<1e-6);
    const q=point.fromArray(heel).multiplyScalar(1.56).applyMatrix4(foot);
    assert.ok((q.x/bellyX)**2+(q.z/bellyZ)**2<radiusAt(q.y)**2-.108,where+' loose heel '+i);
    assert.ok(closest<0,where+' detached foot '+i+' '+closest);
    assert.ok(closest>-.083,where+' buried foot '+i+' '+closest);
    assert.ok(y+p.air-height>=-.00201,where+' below floor');
    assert.ok(footClearance(p,p.arms[i],i,32)<.007,where+' wrist through toes');
  }
}

function game(){
  const audio=new Proxy({songTime:()=>null},{get:(target,k)=>target[k]||(()=>{})});
  return new Game(new Stage(360,748,97,54),normalize({coat:'apricot',print:'moon',padColor:'cloud'}),
    audio,{step(){},spawn(){}},{});
}
test('weight shifts between feet, spreads toes on landing and releases them in mid-air',()=>{
  const solved=values=>solveRig(Object.assign(neutral(),values));
  const resting=solved({}),lean=solved({tilt:.35,bend:.14}),air=solved({air:.65});
  const landed=solved({height:.78,width:1.142,bodyY:.793});
  assert.ok(lean.footShape[1].squash>lean.footShape[0].squash+.05);
  for(let i=0;i<2;i++){
    assert.ok(landed.footShape[i].height<resting.footShape[i].height-.04);
    assert.ok(landed.footShape[i].xRadius>resting.footShape[i].xRadius);
    assert.ok(air.footShape[i].height>resting.footShape[i].height);
    assert.ok(Math.abs(landed.feet[i][1]-landed.footShape[i].height)<.003);
  }
  for(const p of [resting,lean,air,landed])check(p,'weight');
});
test('contact is solved once after blends, without moving the next animation target',()=>{
  const a=neutral(),b=Object.assign(neutral(),{turn:.52,pitch:-.16,tilt:.35,bend:.18,stance:1,
    bodyY:1.234,height:1.065,width:.912,feet:[[-.66,.224,.057,.12,1.22],[.56,.36,.32,-.15,.94]]});
  const before=structuredClone([a,b]);
  for(let j=0;j<=90;j++){
    const p=blend(a,structuredClone(b),j/90),original=p.feet,snapshot=structuredClone(original);
    p.spin=j*Math.PI/45;
    check(p,'blend '+j);
    assert.deepEqual(original,snapshot);
    const solved=p.feet;
    assert.equal(solveRig(p).feet,solved);
  }
  assert.deepEqual([a,b],before);
});
test('standing moves both feet under the hips and sitting rolls the pads forward again',()=>{
  const g=game();
  g.begin('stretch');
  let raised=0,seated=0;
  for(let i=0;i<190;i++){
    g.tiltX=Math.sin(i/17);g.tiltY=.97*Math.cos(i/25);
    g.step(1/60);
    const p=solveRig(g.pose);
    for(const [j,[x,y,z,,roll]] of p.feet.entries()){
      const {height,squash}=p.footShape[j];
      if(p.stance>.98){
        assert.ok(Math.abs(x-p.bend)<.57&&Math.abs(z)<.29);
        assert.ok(roll>1.17&&squash>.23);
        assert.ok(Math.abs(y-height)<.004,'raised heel during a stationary stretch');
        raised++;
      }else if(p.stance<.01&&i>172){
        assert.ok(Math.abs(x-p.bend)>.71&&z>.6&&roll<.02);
        seated++;
      }
    }
  }
  assert.ok(raised>100&&seated>=16);
});
test('Crest alternates a planted and a raised foot during a dance step',()=>{
  const g=game(),lifted=[0,0];
  g.begin('dance',{song:'dance'});
  for(let j=0;j<90;j++){
    g.step(1/60);
    if(j<10)continue;
    const p=solveRig(g.pose);
    const gaps=p.feet.map((f,i)=>f[1]-p.footShape[i].height);
    for(let i=0;i<2;i++){
      if(gaps[i]>.05&&gaps[1-i]<.005)lifted[i]++;
      assert.ok(Math.abs(p.feet[i][0]-p.bend)<.679);
      assert.ok(Math.abs(p.feet[i][2])<.411);
    }
  }
  assert.ok(lifted.every(n=>n>9),JSON.stringify(lifted));
});
test('Milu Pop keeps both feet underneath even on a deep sway',()=>{
  const g=game();
  g.begin('sing',{song:'sing'});
  for(let j=0;j<1100;j++){
    g.tiltX=Math.sin(.078*j);g.tiltY=Math.cos(.083*j);
    g.step(1/60);if(j<40)continue;
    const p=solveRig(g.pose);
    for(const [x,,z] of p.feet){
      assert.ok(Math.abs(x-p.bend)<.68&&Math.abs(z)<.41);
    }
  }
});
function run(g,seconds,label){
  for(let i=0;i<60*seconds;i++){
    g.tiltX=Math.sin(i/29+.5);g.tiltY=.95*Math.cos(i/73);
    g.step(1/60);
    if(i%5===0)check(g.pose,label+' frame '+i);
  }
}
test('both feet keep contact through every song, including sways, kicks and spins',()=>{
  const g=game();
  for(const [action,songs] of Object.entries(playlists)){
    for(const song of songs){
      g.begin(action,{song});run(g,17,song);
    }
  }
});
test('feet stay attached in each game, idle gestures, fetching, tickles, jumps and naps',()=>{
  for(const mode of games){
    const g=game();g.startGame(mode);run(g,7,mode);
  }
  const g=game();
  for(const name of ['hi','stretch','cheer','sneeze','jump','spin','nap','tickle','toes','peekaboo','dizzy','yawn','fetch','solo']){
    g.begin(name,{side:-1,from:0,home:name==='hi',power:1,prop:'ball',wish:'ball',pad:true});
    run(g,name==='solo'?5:3.75,name);
  }
});
test('both feet stay attached on either side while cuddling, dreaming and waking',()=>{
  for(const side of [-1,1])for(const calm of [false,true]){
    const g=game();g.memory.calm=calm;
    g.begin('nap',{side});
    for(let i=0;i<520;i++){
      g.step(1/60);
      const p=solveRig(g.pose);
      check(p,'nap '+side+' '+i);
      if(i<122)continue;
      for(let j=0;j<2;j++)assert.ok(p.feet[j][1]-p.footShape[j].height<.003);
    }
    g.act('nap');run(g,1.8,'wake');
  }
});
test('both soles stay joined to the belly through a back roll, tickle and recovery',()=>{
  for(const calm of [false,true])for(const side of [-1,1]){
    const g=game();
    g.memory.motion=true;g.memory.calm=calm;
    g.begin('idle');g.orient(.94*side,0,false);
    for(let i=0;i<206;i++){
      if(i===28)g.orient(.17*side,-.51,true);
      if(i===78){
        const [x,y]=g.pose.feet[0];
        g.down(g.shownX+x,y,4);
        g.drag(g.shownX+x+.19,y,4);
        assert.equal(g.name,'roll');assert.ok(g.response.ticklish);
      }
      if(i===92)g.up(0,.841,false,4);
      if(i===137)g.orient(0,0,false);
      g.step(1/60);
      check(g.pose,'roll '+i+' '+calm+' '+side);
    }
    assert.equal(g.name,'idle');
  }
});
test('the raised pad stays ticklish before and after the pet lands',()=>{
  const g=game();
  for(const side of [-1,1]){
    g.begin('idle');run(g,.3,'settle');
    g.down(g.x,1.14);g.drag(g.x+.18,2.38);run(g,.32,'lift');g.up(g.x,2.85);
    for(const stage of ['toss','settled']){
      const p=solveRig(g.pose);
      const [x,y]=p.feet[side<0?0:1];
      assert.equal(g.foot(g.shownX+x*g.petScale,g.pathY+p.air+y*g.petScale),side,stage);
      if(stage==='toss')run(g,1.15,'landing');
    }
    assert.equal(g.air,0);
  }
});
