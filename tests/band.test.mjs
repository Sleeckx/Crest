import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Game} from '../src/game.js';
import {Stage} from '../src/layout.js';
import {normalize} from '../src/memory.js';
import {bellyPoint,solveRig,footClearance} from '../src/rig.js';
import {instruments} from '../src/instruments.js';
import {bellyX,bellyZ,radiusAt} from '../src/feet.js';
import {materials} from '../src/materials.js';
import {Limb,meshDetail} from '../src/geometry.js';
import {kit,pedal,Drummer,cymbal,tipRadius,stickLength,gripRadius,padAt} from '../src/drums.js';

function setup(song,calm=false){
  const clips=[],fx=[];
  const audio=new Proxy({songTime:()=>null,mouth:()=>null,clip:(...args)=>clips.push(args)},
    {get:(t,k)=>t[k]??(()=>{})});
  const g=new Game(new Stage(360,750,72,95),normalize({hat:'glasses',calm}),audio,
    {step(){},spawn:(...args)=>fx.push(args)});
  g.act('dance',{song});
  meshDetail(false);
  const root=new T.Group(),band=instruments(root,materials().toy,new T.Group());
  function draw(dt,compact=false){
    g.step(dt);
    const p=solveRig(g.pose);
    const prop=band(p,compact);root.updateMatrixWorld(true);
    return {p,prop};
  }
  return {g,clips,fx,draw};
}
const close=(v,t=0,error=1e-6)=>assert.ok(Math.abs(v-t)<error,v+' vs '+t);
const position=(obj,x=0,y=0,z=0)=>obj.localToWorld(new T.Vector3(x,y,z));

function verifyStick(p,prop,i){
  const stick=prop.sticks[i],arm=p.arms[i],hand=p.hits[i];
  const grip=position(stick),tip=position(stick,0,stickLength);
  const wrist=new T.Vector3(...bellyPoint(p,...arm.b));
  close(grip.distanceTo(wrist));
  // Grip and thumb turn with the shaft. Check this in the wrist's own
  // coordinates as well as from the player's view.
  const fist=prop.fists[i];
  assert.equal(fist.parent,stick);
  close(position(fist).distanceTo(grip));
  const relative=fist.worldToLocal(tip.clone());
  close(relative.x);close(relative.z);close(relative.y,stickLength);
  close(tip.distanceTo(grip),stickLength*p.instrumentScale);
  if(p.instrumentScale<1)return;
  close(tip.distanceTo(new T.Vector3(hand.x,hand.y,hand.z)));
  assert.ok(Math.hypot(grip.x-tip.x,grip.y-tip.y)>gripRadius+.083);
  assert.ok(Math.abs(grip.x)>.8&&Math.abs(grip.x)<.88);
  if(hand.lift>.954){
    close(tip.x,grip.x,.052);
    assert.ok(tip.y-grip.y>.419);
  }
  assert.ok(footClearance(p,arm,i,32)<.007);
  // Use the rendered hierarchy to undo tilt, bank and animation.
  for(const slot of i?[3,4]:[0,1]){
    const v=prop.pieces[slot].worldToLocal(tip.clone()),r=kit[slot].r;
    const d=Math.hypot(v.x/r,v.z/(r*(cymbal(slot)?.846:1)));
    const surface=cymbal(slot)?.02+.051*Math.sqrt(Math.max(0,1-d*d)):.0365;
    if(hand.lift<1e-6&&hand.slot===slot){
      close(v.y,surface+tipRadius,.0015);
      assert.ok(d<.8);
      if(cymbal(slot))assert.ok(d>.39);
    }
    if(d<(cymbal(slot)?1.05:.878))assert.ok(v.y>=surface+tipRadius-.003);
  }
}

test('the 3D sticks stay in the fists, stand upright between beats and clear the rim through a full loop',()=>{
  const {draw,g}=setup('drumset');
  const struck=new Set();
  for(let n=0;n<49*60;n++){
    g.tiltX=Math.sin(n*.031);g.tiltY=.88*Math.cos(n*.023);
    if(n===90)g.down(0,1.3,1,true);
    if(n>90&&n<137)g.drag(n%2?-.36:.36,1.25,1);
    if(n===137){assert.ok(g.response.ticklish);g.up(0,1.25,false,1)}
    const {p,prop}=draw(1/60,n%121<60);
    for(const i of [0,1]){
      verifyStick(p,prop,i);
      if(p.hits[i].lift<1e-6)struck.add(p.hits[i].slot);
    }
    if(p.kitPulse[2]>.99999&&p.instrumentScale===1){
      const contact=position(prop.beater,0,pedal.length);
      const local=prop.pieces[2].worldToLocal(contact);
      close(local.z+pedal.radius,-.122,.0001);
      struck.add(2);
    }
  }
  assert.deepEqual([...struck].sort(),[0,1,2,3,4]);
});

test('each tapped surface sounds and flashes at contact, including simultaneous thumbs',()=>{
  const {g,clips,fx,draw}=setup('drumset',true);
  draw(.68);
  for(const pads of [[0,3],[1,4],[2],[0,4],[1,3]]){
    clips.length=0;fx.length=0;
    for(const slot of pads){
      const {x,y}=kit[slot];
      assert.equal(padAt(x,y,true),slot);
      g.down(x,y,slot);
    }
    assert.equal(g.responding,false);
    assert.deepEqual(clips.map(c=>c[0]),pads.map(i=>kit[i].sound));
    assert.equal(fx.some(([k])=>k==='twinkle'),false);
    const {p,prop}=draw(clips[0][4]+.00001,true);
    for(const slot of pads){
      assert.ok(p.kitPulse[slot]>.999);
      if(slot!==2){
        const i=slot<2?0:1;
        assert.equal(p.hits[i].slot,slot);verifyStick(p,prop,i);
      }
      g.up(0,0,false,slot);
    }
    assert.equal(fx.filter(([k])=>k==='twinkle').length,pads.length);
    assert.equal(g.jam.pointers.size,0);
    draw(.163);
  }
});

test('rapid tap changes respect the previous downstroke even across the loop seam',()=>{
  const d=new Drummer();
  for(const start of [7.825,15.92,47.87,96]){
    const times=[];
    for(const [j,slot] of [1,0,1].entries()){
      const at=start+j*.109;
      const delay=d.tap(slot,at);
      assert.ok(delay&&delay<.2);
      times.push([at+delay,slot]);
    }
    for(const [t,i] of times){
      const h=d.frame(t).hits[0];close(h.lift);assert.equal(h.slot,i);
    }
    const a=d.frame(start+.8),b=new Drummer().frame(start+.8);
    assert.deepEqual(a,b);
  }
});

test('open hands keep a steady lateral position on repeated beats and angle inwards for the heads',()=>{
  const solo=new Drummer();
  let prev;
  for(let n=0;n<48*120;n++){
    const {hits}=solo.frame(n/120);
    for(const [i,h] of hits.entries()){
      const [x,y,z]=h.grip;
      if(h.lift<1e-5)assert.equal(Math.abs(h.x)>Math.abs(x),cymbal(h.slot));
      if(!prev)continue;
      const last=prev[i],a=last.grip;
      if(h.metal===last.metal)close(x,a[0]);
      assert.ok(Math.hypot(x-a[0],y-a[1],z-a[2])<.038);
      assert.ok(Math.hypot(h.x-last.x,h.y-last.y,h.z-last.z)<.13);
    }
    prev=hits;
  }
});

test('both paws track the rendered guitar through the solo, every string crossing and the 40 second seam',()=>{
  const {draw,g}=setup('rock');
  let edge=0,crossings=0,previous;
  for(let n=0;n<41*60;n++){
    g.tiltX=Math.sin(n*.031);g.tiltY=.88*Math.cos(n*.023);
    if(n===2067)g.down(0,1.3,1,true);
    if(n>2067&&n<2150)g.drag(n%2?-.36:.36,1.25,1);
    if(n===2150){assert.ok(g.response.ticklish);g.up(0,1.25,false,1)}
    const {p,prop}=draw(1/60,n%121<60);
    if(!prop.g.visible)continue;
    const [strum,hold]=p.arms.map((arm,i)=>{
      assert.ok(footClearance(p,arm,i,32)<.007);
      const hand=new T.Vector3(...bellyPoint(p,...arm.b));
      close(position(prop.hands[i]).distanceTo(hand));
      return prop.g.worldToLocal(hand);
    });
    if(p.instrumentScale<1)continue;
    const pick=prop.g.worldToLocal(position(prop.pick));
    assert.ok(hold.x>.689&&hold.x<1.6);close(hold.y,-.076);
    if(previous)assert.ok(Math.abs(hold.x-previous.x)<.069);
    previous=hold;
    close(hold.z,.356);close(pick.z,.156);
    close(strum.x+.252,pick.x);close(strum.y-.102,pick.y);
    assert.ok(pick.x>.08&&pick.x<.156);
    if(Math.abs(pick.y)>.074&&Math.sign(pick.y)!==edge){
      edge=Math.sign(pick.y);crossings++;
    }
  }
  assert.ok(crossings>190);
});

test('guitar shoulders stay stitched to the belly while the paws and elbows move independently',()=>{
  const {draw,g}=setup('rock');
  const anchors=[],travel=[0,0],elbow=[0,0];
  for(let n=0;n<41*30;n++){
    if(n%121===0)g.memory.calm=!g.memory.calm;
    if(n%14===0)g.jam.input(n%28?1.46:-1.46,1.26);
    g.tiltX=Math.sin(n*.029);g.tiltY=.87*Math.cos(n*.075);
    if(n===1040)g.down(0,1.28,1,true);
    if(n>1040&&n<1090)g.drag(n%2?-.4:.4,1.22,1);
    if(n===1090)g.up(0,1.23,false,1);
    const {p,prop}=draw(1/30,n%60<30);
    if(!prop.g.visible)continue;
    for(const [i,arm] of p.arms.entries()){
      // A wrist-only test misses the entire arm sliding around with the neck.
      const [x,y,z]=arm.a;
      const seam=radiusAt(y)-Math.hypot(x/bellyX,z/bellyZ);
      assert.ok(seam>.03&&seam<arm.r0&&(i?x:-x)>.7);
      const shoulder=new T.Vector3(x,y,z);
      const relative=prop.g.worldToLocal(new T.Vector3(...bellyPoint(p,x,y,z)));
      const curve=new T.Vector3(...arm.c);
      const initial=anchors[i]??={shoulder,relative,curve};
      close(shoulder.distanceTo(initial.shoulder));
      travel[i]=Math.max(travel[i],relative.distanceTo(initial.relative));
      elbow[i]=Math.max(elbow[i],curve.distanceTo(initial.curve));
      close(position(prop.hands[i]).distanceTo(new T.Vector3(...bellyPoint(p,...arm.b))));
    }
  }
  for(const i of [0,1]){
    assert.ok(travel[i]>.14,'shoulder stuck to guitar');
    assert.ok(elbow[i]>.08,'arm stayed rigid');
  }
});

test('each guitar touch plays and sparkles on the strings as the paw sweeps past',()=>{
  const {draw,clips,fx,g}=setup('rock',true);
  draw(2.4);
  for(const x of [-1.4,.05,1.1,-.82,1.43]){
    fx.length=0;clips.length=0;
    g.down(x,1.43);g.up(x,1.43);
    assert.equal(clips.length,1);
    const dt=clips[0][4];
    assert.ok(dt>0&&dt<.08);
    const {p,prop}=draw(dt+.00001,true);
    const pick=prop.g.worldToLocal(position(prop.pick));
    close(pick.y,0,.001);
    const [,u,v]=fx.findLast(([k])=>k==='twinkle');
    const flash=prop.g.worldToLocal(new T.Vector3(u-g.shownX,v-p.air,0));
    close(flash.x,pick.x,.001);close(flash.y,0,.001);
    draw(.131);
  }
});

test('the arms never fold through themselves, the pickups or the neck, even during rapid strums',()=>{
  const {draw,g}=setup('rock');
  const limb=new Limb(new T.Group(),new T.MeshBasicMaterial(),24,15);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),axis=new T.Vector3(),v=new T.Vector3();
  const body=new T.Matrix4(),rot=new T.Euler();
  for(let n=0;n<41*60;n++){
    if(n===1200||n===2020)g.memory.calm=!g.memory.calm;
    if(n>190&&n%11===0){
      const x=n%22?1.4:-1.4;g.down(x,1.3);g.up(x,1.3);
    }
    const compact=n%121<60;
    const {p,prop}=draw(1/60,compact);
    if(!prop.g.visible)continue;
    limb.detail(compact,11,5);
    // Inspect the rendered surface in the guitar's frame. Vertices
    // behind the instrument are fine, vertices inside it are not.
    body.makeRotationFromEuler(rot.set(p.pitch,p.turn,p.tilt,'YXZ'))
      .scale(v.set(p.width,p.height,1+(p.width-1)*.52)).setPosition(p.bend,p.bodyY,0)
      .premultiply(prop.g.matrixWorld.clone().invert());
    for(const [i,arm] of p.arms.entries()){
      close(v.fromArray(arm.b).applyMatrix4(body).distanceTo(prop.hands[i].position));
      a.fromArray(arm.a);b.fromArray(arm.b);c.fromArray(arm.c);
      // The tightest bend occurs where the tangent is shortest.
      // Its radius of curvature must accommodate a tube of plush.
      axis.subVectors(b,a);
      const t=Math.max(0,Math.min(1,.5+.125*axis.dot(c)/c.lengthSq()));
      const cross=v.crossVectors(axis,c).length();
      const radius=axis.addScaledVector(c,4-8*t).length()**3/(8*cross);
      assert.ok(radius>1.13*Math.max(arm.r0,arm.r1),'fold at frame '+n+' arm '+i);
      limb.bend(...arm.a,...arm.b,...arm.c,arm.r0,arm.r1);
      const attr=limb.geometry.attributes.position;
      for(let j=0;j<attr.count;j++){
        const {x,y,z}=v.fromBufferAttribute(attr,j).applyMatrix4(body);
        if(z<-.11||z>.156)continue;
        const h=Math.abs(y);
        const guard=x>-.394&&x<.354&&h<.334&&z<.109;
        const bodyFace=x>-.55&&x<.42&&h<.397&&z<.064;
        const neck=x>.29&&x<1.726&&h<.094&&z>-.015&&z<.104;
        const strings=x>-.271&&x<1.92&&h<.053&&z>.149;
        const pickups=x>-.284&&x<.275&&h<.1&&z>.104&&z<.144;
        if(guard||bodyFace||neck||strings||pickups)
          assert.fail('instrument overlap at frame '+n+' arm '+i+' '+[x,y,z]);
      }
    }
  }
});

test('switching directly to the guitar from a spin, drums or singing keeps each paw with its grip',()=>{
  const {draw,g}=setup('drumset');
  for(const [song,t] of [['drumset',.742],['dance',3.478],['sing',1.939],['techno',.816]]){
    g.begin(song==='sing'?'sing':'dance',{song});draw(t);
    g.begin('dance',{song:'rock'});
    for(let i=0;i<32;i++){
      const {p,prop}=draw(1/60,i<16);
      if(!prop.g.visible)continue;
      for(const [j,arm] of p.arms.entries()){
        close(position(prop.hands[j]).distanceTo(new T.Vector3(...bellyPoint(p,...arm.b))));
      }
    }
  }
});
