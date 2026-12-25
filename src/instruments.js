import * as T from 'three';
import {attach,ball as fullBall,smallBall,softenedStar,batchRigid,paintedPiece} from './geometry.js';
import {projectPoint} from './rig.js';
import {PI,cos,sin,max} from './math.js';
import {kit} from './jam.js';

const group=(root,...xyz)=>attach(root,new T.Group(),...xyz);
const mesh=(root,geo,material,...xyz)=>attach(root,new T.Mesh(geo,material),...xyz);
const box=(root,material,x,y,z,w,h,d)=>mesh(root,new T.BoxGeometry(w,h,d),material,x,y,z);
function solids(compact) {
  function cylinder(root,m,x,y,z,r,h,ratio=1){
    const sides=compact?(r<.1?6:15):(r<.05?9:24);
    return mesh(root,new T.CylinderGeometry(r,r*ratio,h,sides),m,x,y,z);
  }
  function stick(parent,m,a,b,r){
    const v=new T.Vector3(...a),d=new T.Vector3(...b).sub(v);
    const c=cylinder(parent,m,...v.addScaledVector(d,.5).toArray(),r,d.length());
    c.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
    return c;
  }
  return {cylinder,stick,ball:compact?smallBall:fullBall};
}
function guitar(root,toy,compact){
  const {ball}=solids(compact);
  const g=group(root);
  const red=toy('berry','',.09,.92),yellow=toy('lemon','',.18,.87),white=toy('vanilla','',.1,.68),black=toy('night','',.153,.4);
  const path=new T.Shape();
  path.moveTo(-.22,.362);
  path.bezierCurveTo(-.56,.337,-.62,-.269,-.29,-.402);
  path.bezierCurveTo(-.065,-.502,.014,-.309,.212,-.306);
  path.bezierCurveTo(.349,-.30,.487,-.399,.608,-.185);
  path.bezierCurveTo(.372,-.223,.299,-.033,.442,.11);
  path.bezierCurveTo(.271,.107,.301,.168,.445,.257);
  path.bezierCurveTo(.131,.432,.121,.254,-.044,.303);
  path.bezierCurveTo(-.109,.321,-.155,.374,-.22,.362);
  const body=mesh(g,new T.ExtrudeGeometry(path,{depth:.107,bevelSize:.034,bevelThickness:.033,bevelSegments:compact?1:3,curveSegments:compact?4:7}),red,0,0,-.076);
  const guard=mesh(g,body.geometry,white,.019,-.016,.031);guard.scale.set(.729,.814,.788);
  box(g,yellow,1.016,0,.023,1.452,.184,.076);
  box(g,black,1.01,0,.069,1.416,.154,.041);
  for(let i=0;i<13;i++)box(g,white,.435+i*.097,0,.093,.012,.159,.007);
  for(let i=0;i<4;i++)ball(g,white,.582+i*.293,0,.104,.018);
  ball(g,yellow,1.84,.01,.054,.226,.13,.065).rotation.z=.199;
  for(let i=0;i<3;i++)for(const s of [-1,1])ball(g,white,1.731+i*.099,s*.127+.014*i,.063,.034,.051,.035);
  for(const x of [-.249,-.081,.181])box(g,black,x,0,.123,.064,.209,.029);
  for(let i=-1;i<=1;i++)box(g,white,.822,i*.046,.153,2.173,.009,.006);
  mesh(g,softenedStar(.107,.023,.55,compact?'tiny':'small'),yellow,-.253,.183,.118);
  for(let i=0;i<2;i++)ball(g,yellow,-.105+i*.104,-.209,.116,.037);
  return {g:paintedPiece(g,toy)};
}
function drumkit(root,toy,compact){
  const {cylinder,stick,ball}=solids(compact);
  const g=group(root),brass=toy('lemon','',.1,1.08),ivory=toy('white','',.15,.84),
    dark=toy('night','',.1,.73),wood=toy('vanilla','',.028,.77),pink=toy('rose','',.153,.97);
  const stand=group(g);
  const pieces=kit.map(({x,y,r},i)=>{
    const part=group(g,x,y,1.302);
    if(i===0||i===4){
      cylinder(stand,dark,x,y*.5,1.238,.023,y+.103);
      for(const d of [-1,1])stick(stand,dark,[x,.191,1.238],[x+d*.193,.007,1.25],.022);
      ball(part,brass,0,.02,0,r,.051,r*.846);
      ball(part,brass,0,.066,0,r*.352,.075,r*.352);
      ball(part,dark,0,.139,.014,.041);
      part.rotation.x=.25;
    }else if(i===2){
      part.position.z=1.692;part.position.y=.36;
      cylinder(part,pink,0,0,0,.39,.244).rotation.x=PI*.5;
      cylinder(part,brass,0,0,.13,.4,.06).rotation.x=PI*.5;
      cylinder(part,ivory,0,0,.164,.349,.029).rotation.x=PI*.5;
      mesh(part,softenedStar(.218,.044,.55,compact?'tiny':'small'),pink,0,0,.181);
    }else{
      part.rotation.x=.298;part.rotation.z=(i-2)*.091;
      const paint=toy(i===1?'sky':'lilac','',.164,.95);
      cylinder(part,paint,0,-.202,0,r*.842,.419,.889);
      cylinder(part,dark,0,-.384,0,r*.801,.053);
      cylinder(part,brass,0,-.039,0,r*.853,.053);
      cylinder(part,ivory,0,.008,0,r*.838,.057);
      for(let j=-1;j<2;j++)box(part,ivory,j*.227,-.212,.361-.086*j*j,.028,.29,.026);
    }
    return paintedPiece(part,toy);
  });
  batchRigid(stand);
  const sticks=[0,1].map(()=>{
    const piece=group(g);
    cylinder(piece,wood,0,.36,0,.025,.933,.859);
    ball(piece,pink,0,.833,0,.063);
    ball(piece,brass,0,-.119,0,.039);
    return paintedPiece(piece,toy);
  });
  return {g,pieces,sticks};
}
function microphone(body,toy,compact){
  const {cylinder,ball}=solids(compact);
  const mic=group(body);
  const gold=toy('lemon','',.08,.93),cream=toy('vanilla','',.11,.96);
  const paint=toy('berry','',.21,.78);
  const handle=group(mic);
  cylinder(handle,paint,0,.003,0,.063,.436,.77);
  ball(handle,paint,0,-.209,0,.048,.045,.048);
  cylinder(mic,gold,0,-.166,0,.056,.043);
  cylinder(mic,gold,0,.159,0,.073,.06);
  ball(handle,paint,0,.293,0,.143,.163,.143);
  const ring=mesh(mic,new T.TorusGeometry(.141,.012,compact?4:6,compact?12:24),cream,0,.294,0);
  ring.rotation.x=PI/2;
  mesh(mic,softenedStar(.06,.018,.55,compact?'tiny':'small'),gold,0,.279,.136);
  ball(mic,cream,-.051,.367,.115,.021,.029,.012);
  const styles={sing:paint,groove:toy('lilac','',.15,.88),skip:toy('sky','',.13,.77)};
  batchRigid(mic);batchRigid(handle);
  return {g:mic,styles,coating:handle.children[0]};
}
export function instruments(root,toy,body){
  // Geometry changes with the graphics tier. Only the active instrument is
  // attached to the rig. Restore cached pieces for photos and song changes.
  const cache=new Map(),up=new T.Vector3(0,1,0),v=new T.Vector3();
  let active,kind,lite;
  return (p,compact)=>{
    const build=p.mic?microphone:p.guitar?guitar:p.hits?drumkit:null;
    if(build!==kind||compact!==lite){
      active?.g.removeFromParent();
      kind=build;lite=compact;
      if(!build){active=null;return}
      const parent=p.mic?body:root;
      if(!cache.has(build))cache.set(build,[]);
      const parts=cache.get(build),slot=compact?1:0;
      active=parts[slot]??=build(parent,toy,compact);
      if(!active.g.parent)parent.add(active.g);
    }
    if(!active)return;
    const {g}=active;
    if(p.mic){
      const [x,y,z]=p.arms[0].b;
      g.position.set(x,y,z+.155);
      g.scale.setScalar(max(.001,p.mic.scale));
      g.rotation.set(.105,.082,p.mic.angle);
      active.coating.material=active.styles[p.mic.style];
      return;
    }
    if(p.guitar){
      const a=p.guitar;
      g.position.set(a.x,a.y,1.158);g.rotation.z=a.angle;
      g.scale.setScalar(max(.001,p.instrumentScale));
      return;
    }
    const {pieces,sticks}=active;
    const w=max(.001,p.instrumentScale);
    g.position.y=-p.air;g.scale.setScalar(w);
    for(let i=0;i<5;i++){
      const drum=pieces[i],[left,right]=p.hits;
      const kick=max(p.kitPulse[i],left.slot===i?left.hit:0,right.slot===i?right.hit:0);
      if(i===0||i===4)drum.rotation.z=(i===0?-1:1)*(.087+.179*kick);
      else if(i===2)drum.scale.setScalar(1+.058*max(p.beat,kick));
      else drum.scale.y=1-kick*.094;
    }
    for(const [i,s] of sticks.entries()){
      const a=projectPoint(p,...p.arms[i].b),hit=p.hits[i];
      s.position.set(a.x,a.y+p.air,a.z+.114);
      v.set(hit.x-a.x,hit.y-a.y,1.622-a.z-.114);
      s.scale.y=v.length()/.833;s.quaternion.setFromUnitVectors(up,v.normalize());
    }
  };
}
