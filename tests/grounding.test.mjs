import test from 'node:test';
import assert from 'node:assert/strict';
import {garden,checkPose} from './garden-fixture.mjs';
import {lengths} from '../src/pose.js';
import {games} from '../src/play.js';
import {playlists} from '../src/jam.js';

function planted(g){
  checkPose(g.pose);
  assert.equal(g.pose.near,0,g.name);
  assert.equal(g.petScale,1,g.name);
  assert.equal(g.pathY,0,g.name);
}
function exercise(g,frame,frames){
  for(let i=0;i<frames;i++){frame();planted(g)}
}
for(const calm of [false,true]){
  test('only the paw lesson changes the projected floor and scale, calm='+calm,()=>{
    const {g,frame,step}=garden({hz:30,settings:{calm}});
    g.inviting=true;g.showPaw=true;g.pawWait=29;
    exercise(g,frame,26);
    step(1.46);assert.ok(g.pathY<0&&g.petScale>1);
    assert.ok(g.memory.pawKnown);
    for(const name of ['cuddle','phone','chat','hi','idle']){
      g.begin(name);g.animator.current.near=1;
      exercise(g,frame,85);
    }
    assert.equal(g.pawTime,-1);
  });
  test('no step toward the camera during the garden animations, calm='+calm,()=>{
    for(const [name,duration] of Object.entries(lengths)){
      if(!Number.isFinite(duration)||['eat','watch'].includes(name))continue;
      const {g,frame}=garden({hz:24,settings:{calm}});
      g.begin(name,{side:-1,from:0,wish:'ball',prop:'ball',auto:true,beats:[{side:1,time:.58}]});
      exercise(g,frame,Math.ceil(duration*24));
    }
  });
  test('no forward slide while feeding, petting, napping and waking, calm='+calm,()=>{
    const {g,frame}=garden({hz:30,settings:{calm}});
    g.drop(.13,2.1,'berry');
    exercise(g,frame,95);
    g.down(.02,1);g.drag(.31,1);
    exercise(g,frame,78);g.up(.31,1);
    exercise(g,frame,113);g.act('nap');
    exercise(g,frame,362);g.act('nap');exercise(g,frame,89);
  });
}
for(const mode of games)test('fixed depth in '+mode,()=>{
  const {g,frame}=garden({hz:24});
  g.stage.fit(360,768,67,48,mode);g.startGame(mode);
  exercise(g,frame,84);
});
for(const [mode,songs] of Object.entries(playlists)){
  for(const song of songs)test('fixed stage in '+song,()=>{
    const {g,frame}=garden({hz:24});
    g.begin(mode,{song});
    exercise(g,frame,112);
  });
}
for(const hz of [18,30,60,120])test('an interrupted menu lesson cannot bleed into a purr at '+hz+' fps',()=>{
  const {g,step,frame}=garden({hz});
  g.pawWait=30;g.showPaw=true;step(1.322);
  assert.ok(g.petScale>1.1&&g.pathY<-.4);
  const x=g.shownX,y=g.pathY+g.petScale;
  g.down(x,y);frame();planted(g);
  g.drag(x+.29,y+.13);assert.equal(g.name,'cuddle');
  exercise(g,frame,hz);g.up(x+.29,y+.13);
  exercise(g,frame,3*hz);
});
