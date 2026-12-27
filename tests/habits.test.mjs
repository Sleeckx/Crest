import test from 'node:test';
import assert from 'node:assert/strict';
import {garden,checkPose} from './garden-fixture.mjs';
import {Personality} from '../src/personality.js';
import {seeded} from '../src/math.js';
import {lengths} from '../src/pose.js';
import {armRadius,pointOn,projectPoint} from '../src/rig.js';

const habits=['inspect','scratch','fidget','wink','sway'];
function choices(relationship,alone=0){
  const feelings=new Personality(seeded(9751)),counts={};
  feelings.alone=alone;
  for(let i=0;i<2400;i++){
    const recent=feelings.recent.slice(0,2);
    const name=feelings.pick(i*5,true,relationship);
    assert.ok(name&&!recent.includes(name));
    counts[name]=(counts[name]||0)+1;
  }
  return counts;
}
const old={stars:900,cuddles:90};
for(const [i,name] of habits.entries()){
  test(name+' becomes a recognisable quirk without crowding out other things to do',()=>{
    const known=garden({settings:{...old,relationship:{character:i+1}}}).g.relationship;
    const newFriend=garden({settings:{relationship:{character:i+1}}}).g.relationship;
    for(const alone of [0,56]){
      const normal=choices(null,alone),early=choices(newFriend,alone),late=choices(known,alone);
      assert.ok(early[name]>(normal[name]||0)+30);
      assert.ok(late[name]>early[name]+25);
      assert.ok(late[name]<600&&Object.keys(late).length>=14);
      assert.ok(late.snuggle+late.kiss>early.snuggle+early.kiss+30);
    }
  });
  for(const side of [-1,1])test(name+' favours the same side in the garden after reopening, side '+side,()=>{
    const character=i+1+(side===1?5:0);
    let settings={relationship:{character},music:false};
    for(const hz of [24,60]){
      const {g,frame,step,events}=garden({hz,settings});
      g.feelings.pick=(_t,idle,relationship)=>{
        assert.ok(idle);assert.equal(relationship,g.relationship);return relationship.habit;
      };
      g.nextEmote=g.clock;
      frame();
      assert.equal(g.name,name);
      assert.equal(g.action.habit,true);assert.equal(g.action.side,side);
      step(.4);
      checkPose(g.pose);
      assert.equal(g.pose.near,0);assert.equal(g.pathY,0);
      if(name==='wink'){
        assert.equal(g.pose.wink,-side);
        const spark=events.find(([k,v])=>k==='fx'&&v==='twinkle');
        assert.equal(Math.sign(spark[2]),side);
      }else if(name==='scratch')assert.ok(g.pose.gazeX*side>.8);
      else if(name==='sway')assert.ok(g.pose.tilt*side>.04);
      else if(name==='fidget')assert.equal(g.pose.toes.i,side===1?1:0);
      else{
        step(.49);assert.ok(g.pose.paws[side===1?1:0]>.96);
      }
      const area=g.memory.relationship;
      g.down(0,1.05);step(.2);
      assert.ok(g.touch);checkPose(g.pose);assert.equal(g.pose.wink,0);
      assert.equal(area.character,character);
      settings=JSON.parse(JSON.stringify(g.memory));
    }
  });
}
for(const hz of [24,60,120]){
  test('a familiar hug has an extra squeeze and a softer voice at '+hz+' fps',()=>{
    const hug=settings=>{
      const {g,step,events}=garden({hz,settings});
      g.begin('snuggle',{side:1,auto:true});
      const comfort=g.action.comfort;
      const before=g.memory.stars;
      step(1.59);
      const p=g.pose;checkPose(p);step(.68);
      assert.equal(p.near,0);assert.equal(g.pathY,0);assert.equal(g.shownX,0);
      assert.equal(g.memory.stars,before);
      const love=events.filter(([k,v])=>k==='say'&&v==='love');
      assert.equal(love.length,1);
      const hearts=events.filter(([k,v])=>k==='fx'&&v==='heart');
      return {p,comfort,rate:love[0][3],hearts};
    };
    const newFriend=hug({}),known=hug(old);
    assert.ok(known.comfort>newFriend.comfort);
    assert.ok(known.p.blush>newFriend.p.blush+.26&&known.p.cheek>newFriend.p.cheek+.015);
    assert.ok(known.rate<newFriend.rate-.05);
    assert.equal(newFriend.hearts.length,1);assert.equal(known.hearts.length,2);
    assert.ok(known.hearts[0][2]*known.hearts[1][2]<0);
  });
}
for(const name of ['hi','kiss']){
  test('the '+name+' gesture warms up with friendship and settles back naturally',()=>{
    function pose(settings){
      const {g,step}=garden({settings});
      g.begin(name,{side:-1});
      step(name==='hi'?.86:.943);
      const p=g.pose;
      checkPose(p);assert.equal(p.near,0);
      return p;
    }
    const before=pose({}),after=pose(old);
    assert.ok(after.blush>before.blush+.1);
    assert.ok(after.glint>before.glint+.1);
  });
}
test('familiarity can prompt a nudge but respects cooldowns and short touches',()=>{
  function stroke(settings,duration=.95){
    const {g}=garden({settings});
    g.continuity.random=()=>.35;g.feelings.trust=0;
    const stroke=g.continuity.remember(2,{pad:false,side:1,time:2-duration},false);
    g.clock=2.44;
    return ()=>g.continuity.follow(g,{name:'proud',stroke});
  }
  const known=stroke(old);
  assert.equal(stroke({})(),undefined);
  assert.equal(stroke(old,.2)(),undefined);
  assert.equal(known(),'leanIn');
  assert.equal(known(),undefined);
});
for(const name of ['idle','hi','kiss','snuggle',...habits,'cuddle']){
  test('forearms and paw tips stay clear of both spectacle rims during '+name,()=>{
    for(const side of [-1,1])for(const offset of [0,6,13]){
      const {g,step,frame}=garden({hz:30,settings:{hat:'glasses',...old}});
      g.clock+=offset;
      g.continuity.random=()=>.99;
      if(name==='cuddle'){g.down(.07,1.67);step(.32);g.touch.favourite=true}
      else g.begin(name,{side,auto:true,habit:true});
      let frames=0;
      for(let j=0;j<Math.min(3.6,lengths[name]??2)*30;j++){
        frame();if(g.name!==name)break;
        const p=g.pose;checkPose(p);frames++;
        for(const [index,arm] of p.arms.entries()){
          const sign=index?1:-1;
          let previous,extent=0;
          for(let k=0;k<=18;k++){
            const t=k/18,[x,y,z]=pointOn(arm,t),dx=x*sign-.386,dz=z-.917;
            const point=projectPoint(p,x,y,z);
            if(previous)extent+=Math.hypot(point.x-previous.x,point.y-previous.y);
            previous=point;
            const r=Math.hypot(dx*Math.cos(.18)-dz*Math.sin(.18),y-.145)-.292;
            const depth=dz*Math.cos(.18)+dx*Math.sin(.18);
            const reach=armRadius(p,arm,t)/Math.max(p.height,p.width,1);
            assert.ok(Math.hypot(r,depth)>.033+reach,'rim at '+[index,side,offset,g.action.time,k]);
          }
          assert.ok(extent<.82,'arm stretched to '+extent);
        }
      }
      assert.ok(frames>30);
    }
  });
}
