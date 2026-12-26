import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CameraTurn,cameraFrame,cameraPointer} from '../src/camera-turn.js';
import {compose,clearance,reframeSpot,frameSize,initialSpot,trackFaces,withinFrame} from '../src/framing.js';
import {poses,selfiePose} from '../src/selfie-pose.js';
import {faceBoxes} from '../src/face-boxes.js';
import {normalize,wardrobe} from '../src/memory.js';
import {solveRig,bellyPoint} from '../src/rig.js';

test('sideways camera ignores brief tips and flat holds, yields to screen rotation and respects motion off',()=>{
  const hold=new CameraTurn(),motion={last:[1,0,0],lastSample:0};
  const read=(ms,x=1,y=0)=>{
    motion.last=[x,y,0];motion.lastSample=ms;
    return hold.read(ms,false,motion);
  };
  assert.equal(read(0),0);
  assert.equal(read(180,0,1),0);
  assert.equal(read(260),0);
  assert.equal(read(505),1);
  assert.equal(read(975,.01,-.03),1);
  assert.equal(read(1200,-1),1);
  assert.equal(read(1460,-1),-1);
  assert.equal(read(1490,0,.98),-1);
  assert.equal(read(1740,0,.98),0);
  read(1790);assert.equal(read(2075),1);
  assert.equal(hold.read(2100,true,motion),0);
  assert.equal(hold.read(5000,false,motion),0);
  read(5010);assert.equal(read(5270),1);
  assert.equal(hold.read(5290,false,null),0);
});
test('both landscape grips give a wide image once and transform touch in the same direction',()=>{
  for(const turn of [-1,1]){
    assert.deepEqual(cameraFrame(900,1200,true,turn),{width:1200,height:900,mirror:true,quarter:turn});
    assert.deepEqual(cameraFrame(1200,900,true,turn),{width:1200,height:900,mirror:true,quarter:0});
    assert.deepEqual(cameraPointer({clientX:-turn*27,clientY:turn*13},turn),{x:13,y:27});
  }
  assert.deepEqual(cameraFrame(900,1200,false,0),{width:900,height:1200,mirror:false,quarter:0});
});
test('manual framing stays at the same relative spot for a full turn and back',()=>{
  const p=frameSize(900,1200),q=frameSize(1920,1080);
  for(const x of [-1,.5,.75,2])for(const size of [.17,.47,.728]){
    const a=withinFrame(p,{x,y:1.04,size}),b=reframeSpot(p,q,a),c=reframeSpot(q,p,b);
    assert.deepEqual(withinFrame(q,b),b);
    assert.equal(b.size,size);
    assert.ok(Math.hypot(a.x-c.x,a.y-c.y)<1e-8);
    assert.deepEqual(reframeSpot(q,q,b),b);
  }
});

function fit(width,height,...people){
  const d=frameSize(width,height);
  const faces=people.map(([x,y,w,h])=>({x,y,w,h}));
  const spot=compose(d,faces);
  assert.deepEqual(withinFrame(d,spot),spot);
  for(const person of faces)assert.ok(clearance(spot,person)>=0,JSON.stringify({d,spot,person}));
  return spot;
}

test('selfie leaves space on a shoulder and reflects across the frame',()=>{
  const left=fit(900,1200,[.25,.43,.392,.49]);
  const right=fit(3,4,[.75,.43,.392,.49]);
  assert.ok(left.x>.63&&left.y>.53&&left.size>.33);
  assert.ok(Math.abs(left.x+right.x-1)<.001);
  assert.ok(Math.abs(left.y-right.y)<.001);
  const centre=fit(3,4,[.5,.49,.47,.6]);
  const close=fit(3,4,[.5,.74,.68,.85]);
  assert.ok(close.size<centre.size&&close.y>1.1);
  assert.deepEqual(compose(frameSize(3,4),[]),initialSpot(frameSize(3,4)));
});

test('two different face heights, two close faces and a wide group get room',()=>{
  const between=fit(3,4,[.25,.43,.35,.45],[.76,.71,.24,.29]);
  assert.ok(between.x>.4&&between.x<.6&&between.y>.76&&between.size>.32);
  const tall=fit(9,16,[.22,.7,.36,.45],[.8,1,.29,.35]);
  assert.ok(tall.x>.4&&tall.x<.6&&tall.y>1);
  fit(3,4,[.23,.43,.36,.45],[.78,1.05,.28,.35]);
  fit(1,1,[.25,.5,.32,.4],[.75,.54,.32,.4]);
  fit(4,3,[.38,.46,.38,.48],[.94,.5,.38,.48]);
  fit(16,9,[.4,.4,.32,.4],[1.3,.5,.36,.45]);
  fit(16,9,[.4,.31,.3,.38],[.84,.49,.24,.3],[1.27,.68,.29,.35]);
});

test('framing follows a second arrival and tolerates a brief missed face',()=>{
  const d=frameSize(3,4);
  const a={x:.74,y:.44,w:.38,h:.45},b={x:.248,y:.708,w:.239,h:.29};
  const solo=compose(d,[a]),two=compose(d,[a,b],solo);
  assert.ok(clearance(solo,b)<0);
  assert.ok(clearance(two,b)>=0&&clearance(two,a)>=0);
  const tracked=trackFaces([],[a,b],200);
  const missed=trackFaces(tracked,[{...a,x:a.x+.01}],490);
  assert.equal(missed.length,2);
  assert.ok(missed[0].x>a.x&&missed[0].x<a.x+.01);
  const still=trackFaces(missed,[a],550,true);
  assert.equal(still[0].x,a.x);
  assert.equal(still[1].x,b.x);
  assert.equal(trackFaces(missed,[a],830).length,1);
  assert.equal(trackFaces([tracked[0]],[b],332,true).length,1);
  assert.equal(trackFaces(missed,[],1550).length,0);
});

test('pinching at corners keeps the tallest hat and extended paws in frame',()=>{
  for(const d of [frameSize(1080,1920),frameSize(1280,720),frameSize(1024,1024)]){
    for(const size of [0,.16,.45,.72,22])for(const x of [-10,10])for(const y of [-10,10]){
      const p=withinFrame(d,{size,x,y});
      assert.ok(p.x-.66*p.size>0&&p.x+.66*p.size<d.w);
      assert.ok(p.y-.57*p.size>0&&p.y+.57*p.size<d.h);
    }
  }
  for(const hat of wardrobe){
    const m=normalize({hat});
    for(let i=0;i<poses.length;i++)for(const side of [-1,1])for(let t=0;t<6;t+=.085){
      const p=solveRig(selfiePose(m,i,side,t));
      for(const arm of p.arms){
        const [u,v]=bellyPoint(p,...arm.b);
        assert.ok(Math.abs(u)+arm.r1<.668*2.57);
        assert.ok(v-arm.r1>0);
      }
    }
  }
});

test('capture hits the chosen gesture even mid-blink or mid-syllable',()=>{
  const m=normalize({coat:'apricot',print:'moon',hat:'bow',bunny:3});
  const before=JSON.stringify(m);
  for(const side of [-1,1])for(let i=0;i<poses.length;i++){
    const final=selfiePose(m,i,side,3.18,true,0,.131);
    assert.deepEqual(final,selfiePose(m,i,side,0,true));
    assert.deepEqual(final,selfiePose(m,i,side,4.92,true,1,.57));
    assert.equal(final.look.coat,'apricot');
    assert.equal(final.look.print,'moon');
    assert.equal(final.hat,'bow');
    const motion=selfiePose(m,i,side,3.18);
    assert.notEqual(motion.tilt,selfiePose(m,i,side,1).tilt);
    if(i===3)assert.ok(!final.open&&final.arch>0&&final.smile);
    else assert.ok(motion.open<.1&&final.open>1&&selfiePose(m,i,side,3.18,false,1).open>1);
    if(i===0)assert.equal(final.paws[side<0?0:1],1);
    if(i===1)assert.equal(final.toy,'bunny');
    if(i===2)assert.deepEqual(final.paws,[1,1]);
  }
  assert.equal(JSON.stringify(m),before);
});

test('local detector has no imports, handles each phone aspect and clears raw pixels',async()=>{
  const {instance,module}=await WebAssembly.instantiate(await readFile(new URL('../public/yunet.wasm',import.meta.url)));
  assert.deepEqual(WebAssembly.Module.imports(module),[]);
  const net=instance.exports;
  assert.equal(net.run(352,320),0);
  assert.equal(net.run(301,160),0);
  for(const [w,h] of [[128,224],[224,160],[192,320],[320,320]]){
    const pixels=new Uint8ClampedArray(w*h*4).fill(191);
    assert.deepEqual(faceBoxes(net,pixels,w,h,w,h),[]);
    assert.ok(new Uint8Array(net.memory.buffer,net.input(),pixels.length).every(x=>x===0));
  }
});
