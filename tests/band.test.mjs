import test from 'node:test';
import {readFileSync} from 'node:fs';
import {guitarChart} from '../src/guitar.js';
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
import {kit,pedal,Drummer,cymbal,tipRadius,stickLength,stickTail,padAt} from '../src/drums.js';

const guitars={};
for(const name of ['adios','pretender']){
  const chart=guitarChart(readFileSync('public/sounds/'+name+'.mp3'));
  assert.ok(chart,'timing cues for '+name);
  guitars[name]={chart};
}
function setup(song,calm=false){
  const clips=[],fx=[];
  const audio=new Proxy({guitars,songTime:()=>null,mouth:()=>null,clip:(...args)=>clips.push(args)},
    {get:(t,k)=>t[k]??(()=>{})});
  const g=new Game(new Stage(360,750,72,95),normalize({hat:'glasses',calm}),audio,
    {step(){},spawn:(...args)=>fx.push(args)});
  g.act(['sing','groove','skip'].includes(song)?'sing':'dance',{song});
  meshDetail(false);
  const root=new T.Group(),body=new T.Group(),band=instruments(root,materials().toy,body);
  root.add(body);
  function draw(dt,compact=false){
    g.step(dt);
    const p=solveRig(g.pose);
    body.position.set(p.bend,p.bodyY,0);
    body.scale.set(p.width,p.height,1+(p.width-1)*.52);
    body.rotation.set(p.pitch,p.turn,p.tilt,'YXZ');
    const prop=band(p,compact);root.updateMatrixWorld(true);
    return {p,prop};
  }
  return {g,clips,fx,draw};
}
const close=(v,t=0,error=1e-6)=>assert.ok(Math.abs(v-t)<error,v+' vs '+t);
const position=(obj,x=0,y=0,z=0)=>obj.localToWorld(new T.Vector3(x,y,z));

// Measure the geometry itself. A rigid object can share a wrist origin
// and still have a visible gap between its handle and the plush.
const checked=new WeakSet();
function checkHandle(mesh,arm){
  const vertices=mesh.geometry.attributes.position;
  const inner=[Infinity,Infinity],outer=[0,0];
  for(let i=0;i<vertices.count;i++){
    const vertex=new T.Vector3().fromBufferAttribute(vertices,i);
    const side=Number(vertex.y>0);
    inner[side]=Math.min(inner[side],vertex.length());
    outer[side]=Math.max(outer[side],Math.abs(vertex.y));
  }
  for(const side of [0,1]){
    assert.ok(inner[side]<arm.r1*.8,'gap at the grip');
    assert.ok(outer[side]>arm.r1+.06,'handle hidden inside the paw');
  }
}

function verifyStick(p,prop,i){
  const stick=prop.sticks[i],arm=p.arms[i],hand=p.hits[i];
  const grip=position(stick),tip=position(stick,0,stickLength);
  const wrist=new T.Vector3(...bellyPoint(p,...arm.b));
  close(grip.distanceTo(wrist));
  // The actual end tangent is b-a-4c. In the stick's frame it must
  // point out of the knuckles (+Z), never through either end (+/-Y).
  const back=arm.a.map((v,k)=>v+4*arm.c[k]);
  const behind=new T.Vector3(...bellyPoint(p,...back));
  const front=wrist.clone().sub(behind).normalize();
  const along=tip.clone().sub(grip).normalize();
  const knuckles=position(stick,0,0,1).sub(grip).normalize();
  close(along.dot(front));
  close(front.dot(knuckles),1);
  // No extra hand on the stick. Both the shaft and its tail should
  // disappear inside the real arm tip, even in the compact mesh.
  assert.equal(stick.children.length,1);
  assert.ok(stick.children[0].isMesh);
  if(!checked.has(stick)){
    checkHandle(stick.children[0],arm);
    checked.add(stick);
  }
  close(tip.distanceTo(grip),stickLength*p.instrumentScale);
  if(p.instrumentScale<1)return;
  close(tip.distanceTo(new T.Vector3(hand.x,hand.y,hand.z)));
  // Both ends must emerge at the sides of the paw, including on the
  // fastest rebound. Looking along the shaft makes it read as a spike.
  assert.ok(Math.hypot(along.x,along.y)>.9);
  const side=i?1:-1;
  const [x,y,z]=arm.a;
  const seam=radiusAt(y)-Math.hypot(x/bellyX,z/bellyZ);
  assert.ok(seam>.03&&seam<arm.r0&&x*side>.7,'shoulder lost contact with the body');
  // The hand is in front of Crest but behind the cymbal. The lowest
  // quality mesh and a song switch must preserve the same grip.
  const outer=kit[i?4:0];
  assert.ok(grip.x*side>.8&&grip.x*side<outer.x*side+.21);
  assert.ok(grip.z<outer.z-.12);
  assert.ok(side*hand.roll<0,'wrist inverted during the reach');
  const alignment=(front.x*along.x+front.y*along.y)/
    (Math.hypot(front.x,front.y)*Math.hypot(along.x,along.y));
  assert.ok(Math.abs(alignment)<.32,'shaft runs along the visible forearm');
  assert.ok((grip.x-tip.x)*side>=-1e-6,'tip flipped outside the paw');
  if(hand.lift<1e-6){
    assert.ok((grip.x-tip.x)*side>.25);
    if(cymbal(hand.slot))assert.ok(side*grip.x>Math.abs(kit[hand.slot].x));
    else {
      assert.ok(side*grip.x<outer.x*side-outer.r-.08);
      assert.ok(grip.z+arm.r1<outer.z,'paw in front of the cymbal');
    }
  }
  if(hand.lift>.954){
    close(tip.x,grip.x,.053);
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

test('drumsticks turn with both paws, stay upright between beats and clear the rims through a full loop',()=>{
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

test('the invisible grip survives rapid changes of aim, graphics quality and song',()=>{
  const {draw,g}=setup('drumset',true);
  for(const [song,t] of [['dance',3.531],['rock',2.049],['skip',1.731]]){
    g.begin(song==='skip'?'sing':'dance',{song});draw(t);
    g.begin('dance',{song:'drumset'});
    for(let n=0;n<240;n++){
      if(n>24&&n%9===0){
        const {x,y}=kit[[0,1,4,3][(n/9)%4]];
        g.down(x,y);g.up(x,y);
      }
      const {p,prop}=draw(1/60,n%31<15);
      for(const i of [0,1])verifyStick(p,prop,i);
    }
  }
});

test('each tapped surface sounds and flashes at contact, including two simultaneous touches',()=>{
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

test('both paws carry the same inward slant from the drums to the cymbals',()=>{
  const solo=new Drummer();
  close(stickLength/(stickLength+stickTail),2/3);
  const poised=solo.frame(.125).hits;
  // Measure from the viewer's upright axis, including the sign. The pink
  // end is above the grip and the short wooden tail is down and out.
  for(const [i,h] of poised.entries()){
    const side=i?1:-1;
    close(Math.atan2(side*(h.grip[0]-h.x),h.y-h.grip[1]),Math.PI/5);
    assert.ok(side*h.front[0]<0&&h.front[1]<0);
    close(Math.atan2(-h.front[1],-side*h.front[0]),Math.PI/4,.11);
  }
  for(const [i,t] of [[1,.356],[0,7.854]]){
    const arm=solo.frame(t).hits[i];
    assert.ok(arm.metal>.46&&arm.metal<.54);
    close(arm.angle,poised[i].angle);
    close(arm.roll,poised[i].roll);
    assert.ok(Math.abs(arm.grip[0])>Math.abs(poised[i].grip[0])+.19);
  }
  const both=solo.frame(.48).hits;
  close(both[0].angle,-both[1].angle);
  close(both[0].roll,-both[1].roll);
  close(both[0].pitch,both[1].pitch);
  assert.deepEqual(both.map(h=>h.slot),[1,4]);
  close(solo.frame(.61).hits[1].angle,poised[1].angle,.02);
});

test('the arms reach out to change targets while the tips stay on the inside',()=>{
  const solo=new Drummer();
  let prev;
  for(let n=0;n<48*120;n++){
    const {hits}=solo.frame(n/120);
    for(const [i,h] of hits.entries()){
      const [x,y,z]=h.grip;
      assert.ok(Math.abs(h.x)<=Math.abs(x)+1e-6);
      if(h.lift<1e-5)assert.equal(Math.abs(x)>1.3,cymbal(h.slot));
      if(!prev)continue;
      const last=prev[i],a=last.grip;
      const transfer=h.metal!==last.metal;
      if(transfer)assert.ok((Math.abs(x)-Math.abs(a[0]))*(h.metal-last.metal)>0);
      else if(!h.metal)close(x,a[0]);
      else assert.ok((Math.abs(x)-Math.abs(a[0]))*(h.lift-last.lift)<=0);
      // The wrist draws back a little after every crash. It travels
      // farther only when moving between instruments.
      const limit=transfer?.049:.038;
      assert.ok(Math.hypot(x-a[0],y-a[1],z-a[2])<limit);
      assert.ok(Math.hypot(h.x-last.x,h.y-last.y,h.z-last.z)<.13);
    }
    prev=hits;
  }
});

for(const song of ['sing','groove','skip']){
  test('the microphone stays inside the actual paw throughout '+song,()=>{
    const {draw,g}=setup(song);
    for(let n=0;n<21*60;n++){
      g.tiltX=Math.sin(n*.031);g.tiltY=.88*Math.cos(n*.023);
      if(n===315)g.down(0,1.3,1,true);
      if(n>315&&n<374)g.drag(n%2?-.36:.36,1.25,1);
      if(n===374)g.up(0,1.25,false,1);
      const {p,prop}=draw(1/60,n%121<60);
      const arm=p.arms[0],grip=position(prop.g);
      close(grip.distanceTo(new T.Vector3(...bellyPoint(p,...arm.b))));
      if(p.mic.scale<1)continue;
      if(!checked.has(prop.g)){
        checkHandle(prop.coating,arm);
        checked.add(prop.g);
      }
      // The blue, pink or purple handle must emerge on both sides.
      const head=position(prop.g,0,.372),tail=position(prop.g,0,-.278);
      assert.ok(head.y>grip.y&&tail.y<grip.y);
      for(const end of [head,tail]){
        assert.ok(Math.hypot(end.x-grip.x,end.y-grip.y)>arm.r1+.025);
      }
    }
  });
}

function guitarPaw(p,prop,i){
  const hand=new T.Vector3(...bellyPoint(p,...p.arms[i].b));
  const target=new T.Vector3(...p.guitar.wrists[i]).divideScalar(p.instrumentScale);
  const local=prop.g.worldToLocal(hand);
  close(local.distanceTo(target));
  return local;
}

test('Crest concentrates on the frets, leans into the lead, then grins when a friend joins',()=>{
  const {draw,g,fx}=setup('rock');
  g.animator.nextBlink=Infinity;
  // A new player's first dance badge has its own one-off confetti.
  g.memory.dances=1;
  let frames=0;
  const to=beat=>{
    while(frames<Math.round(beat*60/g.jam.tempo)){draw(1/60);frames++}
    return g.pose;
  };
  const focus=to(2.12);
  assert.ok(focus.open>.8&&focus.gazeX>.55&&focus.gazeY<-.55);
  assert.ok(focus.mouth<.12&&focus.pitch>.12);
  assert.ok(to(5.32).gazeX<-.3);
  const lead=to(66.5);
  assert.ok(lead.open<.1&&lead.arch<-.6&&lead.pitch<-.15);
  assert.ok(lead.mouth<.2);
  assert.equal(g.jam.lastCheer,-8);
  assert.ok(!fx.some(([name])=>name==='star'||name==='paper'));
  g.jam.input(1.11,1.25);
  const joy=to(66.75);
  assert.ok(joy.mouth>.55&&joy.arch>.6);
  assert.ok(fx.some(([name])=>name==='heart'));
  const settled=to(70.3);
  assert.ok(settled.open>.78&&settled.mouth<.15&&settled.gazeY<-.4);
});

test('the picked intro builds to the riff and resets softly at the loop',()=>{
  const {draw,g}=setup('pretender');
  g.animator.nextBlink=Infinity;
  let frames=0;
  const to=beat=>{
    while(frames<Math.round(beat*60/g.jam.tempo)){draw(1/60);frames++}
    return g.pose;
  };
  const still=to(10.27);
  assert.equal(still.guitar.paint,'sky');assert.equal(g.jam.intensity,0);
  const pickup=to(46.3);
  assert.ok(pickup.pitch>.14&&pickup.open<.1);
  const lead=to(49.5);
  assert.equal(g.jam.intensity,1);
  assert.ok(lead.pitch<-.15&&lead.open<.1&&lead.arch<0);
  to(83.99);assert.ok(g.jam.intensity<.001);
  to(85);assert.equal(g.jam.intensity,0);
  g.begin('dance',{song:'adios'});draw(1);
  assert.equal(g.pose.guitar.paint,'lilac');
  assert.equal(g.jam.tempo,114/60);
});

for(const song of ['rock','adios','pretender'])
test('both paws track the guitar through the full performance and loop seam in '+song,()=>{
  const {draw,g}=setup(song);
  let edge=0,crossings=0,previous;
  const duration=(g.jam.chart?.beats||96)/g.jam.tempo;
  for(let n=0;n<(duration+1)*60;n++){
    g.tiltX=Math.sin(n*.031);g.tiltY=.88*Math.cos(n*.023);
    if(n===2067)g.down(0,1.3,1,true);
    if(n>2067&&n<2150)g.drag(n%2?-.36:.36,1.25,1);
    if(n===2150){assert.ok(g.response.ticklish);g.up(0,1.25,false,1)}
    const {p,prop}=draw(1/60,n%121<60);
    if(!prop.g.visible)continue;
    const [strum,hold]=p.arms.map((arm,i)=>{
      assert.ok(footClearance(p,arm,i,32)<.007);
      return guitarPaw(p,prop,i);
    });
    if(p.instrumentScale<1)continue;
    assert.equal(prop.g.children.length,2); // instrument and pick
    const pick=prop.g.worldToLocal(position(prop.pick));
    if(!checked.has(prop.pick)){
      const mesh=prop.pick.children[0],attr=mesh.geometry.attributes.position;
      let gap=Infinity;
      const v=new T.Vector3();
      for(let k=0;k<attr.count;k++){
        mesh.localToWorld(v.fromBufferAttribute(attr,k));
        gap=Math.min(gap,prop.g.worldToLocal(v).distanceTo(strum));
      }
      assert.ok(gap<p.arms[0].r1-.01,'pick lost contact with the strumming paw');
      checked.add(prop.pick);
    }
    assert.ok(hold.x>.689&&hold.x<1.6);close(hold.y,-.06);
    if(previous)assert.ok(Math.abs(hold.x-previous.x)<.069);
    previous=hold;
    close(hold.z,.339);close(pick.z,.156);
    close(strum.x+.252,pick.x);close(strum.y-.102,pick.y);
    assert.ok(pick.x>.08&&pick.x<.156);
    if(Math.abs(pick.y)>.074&&Math.sign(pick.y)!==edge){
      edge=Math.sign(pick.y);crossings++;
    }
  }
  assert.ok(crossings>=(g.jam.chart?.hits.length||192)-2);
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
      guitarPaw(p,prop,i);
    }
  }
  for(const i of [0,1]){
    assert.ok(travel[i]>.14,'shoulder stuck to guitar');
    assert.ok(elbow[i]>.08,'arm stayed rigid');
  }
});

for(const song of ['rock','adios','pretender'])
test('each guitar touch plays and sparkles on the strings as the paw sweeps past in '+song,()=>{
  const {draw,clips,fx,g}=setup(song,true);
  draw(2.4);
  for(const x of [-1.4,.05,1.1,-.82,1.43]){
    fx.length=0;clips.length=0;
    g.down(x,1.43);g.up(x,1.43);
    assert.equal(clips.length,1);
    const dt=clips[0][4];
    assert.ok(dt>0&&dt<.08);
    const {p,prop}=draw(dt+.00001,true);
    const pick=prop.g.worldToLocal(position(prop.pick));
    if(song!=='rock'){
      const {slot,picks,beats}=g.jam.chart;
      assert.equal(clips[0][0],song+'-picks');
      assert.equal(clips[0][2],1);
      const note=picks[slot[Math.floor(g.jam.beat%beats*4)]];
      assert.ok(Number.isInteger(note));
      assert.equal(clips[0][5],note);
    }
    close(pick.y,0,.001);
    const [,u,v]=fx.findLast(([k])=>k==='twinkle');
    const flash=prop.g.worldToLocal(new T.Vector3(u-g.shownX,v-p.air,0));
    close(flash.x,pick.x,.001);close(flash.y,0,.001);
    draw(.131);
  }
});

for(const song of ['rock','adios','pretender'])
test('the arms clear the pickups and neck even during rapid strums in '+song,()=>{
  const {draw,g}=setup(song);
  const duration=(g.jam.chart?.beats||96)/g.jam.tempo;
  const limb=new Limb(new T.Group(),new T.MeshBasicMaterial(),24,15);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),axis=new T.Vector3(),v=new T.Vector3();
  const body=new T.Matrix4(),rot=new T.Euler();
  for(let n=0;n<(duration+1)*60;n++){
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
      close(v.fromArray(arm.b).applyMatrix4(body).distanceTo(guitarPaw(p,prop,i)));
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
      for(const j of [0,1])guitarPaw(p,prop,j);
    }
  }
});
