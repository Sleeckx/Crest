import * as T from 'three';
import {attach,ball as fullBall,smallBall,softenedStar,batchRigid,paintedPiece} from './geometry.js';
import {bellyPoint} from './rig.js';
import {PI,max,sin} from './math.js';
import {kit,pedal,contactPoint,drumTilt,bank,stickLength,stickTail,tipRadius} from './drums.js';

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
function guitar(root,toy,compact,paint='berry'){
  const {ball}=solids(compact);
  const g=group(root);
  const red=toy(paint,'',.09,.92),yellow=toy('lemon','',.18,.87),white=toy('vanilla','',.1,.68),black=toy('night','',.153,.4);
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
  const guard=mesh(g,body.geometry,white,.019,-.016,.041);guard.scale.set(.729,.814,.48);
  box(g,yellow,1.016,0,.023,1.452,.184,.076);
  box(g,black,1.01,0,.069,1.416,.154,.041);
  for(let i=0;i<13;i++)box(g,white,.435+i*.097,0,.093,.012,.159,.007);
  for(let i=0;i<4;i++)ball(g,white,.582+i*.293,0,.104,.018);
  ball(g,yellow,1.84,.01,.054,.226,.13,.065).rotation.z=.199;
  for(let i=0;i<3;i++)for(const s of [-1,1])ball(g,white,1.731+i*.099,s*.127+.014*i,.063,.034,.051,.035);
  for(const x of [-.249,-.104,.242])box(g,black,x,0,.125,.065,.197,.038);
  for(let i=-1;i<=1;i++){
    box(g,white,.822,i*.046,.153,2.173,.011,.006);
    box(g,black,.012,i*.046-.008,.149,.521,.012,.002);
  }
  mesh(g,softenedStar(.107,.023,.55,compact?'tiny':'small'),yellow,-.253,.183,.118);
  for(let i=0;i<2;i++)ball(g,yellow,-.105+i*.104,-.209,.116,.037);
  paintedPiece(g,toy);
  // A rounded pick with its tip at the origin. On a downstroke that
  // point touches the top of the strings, not the face of the pickguard.
  const shape=new T.Shape();
  shape.moveTo(0,0);
  shape.bezierCurveTo(0,.039,-.092,.15,-.181,.135);
  shape.bezierCurveTo(-.271,.118,-.235,-.014,-.094,-.013);
  shape.quadraticCurveTo(-.023,-.01,0,0);
  const pick=group(g);
  mesh(pick,new T.ExtrudeGeometry(shape,{depth:.021,bevelSize:.005,bevelThickness:.004,
    bevelSegments:1,curveSegments:compact?3:6}),red,0,0,.004);
  ball(pick,yellow,-.053,.028,.027,.019,.02,.008);
  pick.rotation.y=.595;
  paintedPiece(pick,toy);
  return {g,pick};
}
function drumkit(root,toy,compact){
  const {cylinder,stick,ball}=solids(compact);
  const g=group(root),brass=toy('lemon','',.1,1.08),ivory=toy('white','',.15,.84),
    dark=toy('night','',.1,.73),wood=toy('vanilla','',.028,.77),pink=toy('rose','',.153,.97);
  const stand=group(g);
  const pieces=kit.map(({x,y,z,r},i)=>{
    const part=group(g,x,y,z);
    if(i===0||i===4){
      cylinder(stand,dark,x,y*.5,z,.023,y+.103);
      for(const d of [-1,1])stick(stand,dark,[x,.191,z],[x+d*.193,.007,z+.012],.022);
      ball(part,brass,0,.02,0,r,.051,r*.846);
      ball(part,brass,0,.066,0,r*.352,.075,r*.352);
      ball(part,dark,0,.139,.014,.041);
      part.rotation.x=drumTilt(i);part.rotation.z=bank(i);
    }else if(i===2){
      cylinder(part,pink,0,0,0,.39,.244).rotation.x=PI*.5;
      cylinder(part,brass,0,0,.13,.4,.06).rotation.x=PI*.5;
      cylinder(part,ivory,0,0,.164,.349,.029).rotation.x=PI*.5;
      mesh(part,softenedStar(.218,.044,.55,compact?'tiny':'small'),pink,0,0,.181);
    }else{
      part.rotation.x=drumTilt(i);part.rotation.z=bank(i);
      const paint=toy(i===1?'sky':'lilac','',.164,.95);
      cylinder(part,paint,0,-.202,0,r*.842,.419,.889);
      cylinder(part,dark,0,-.384,0,r*.801,.053);
      cylinder(part,brass,0,-.039,0,r*.853,.053);
      cylinder(part,ivory,0,.008,0,r*.838,.057);
      for(let j=-1;j<2;j++)box(part,ivory,j*.227,-.212,.361-.086*j*j,.028,.29,.026);
    }
    return paintedPiece(part,toy);
  });
  // A foot drives the beater on the rear head, facing the drummer.
  const {length:leg,angle,x,y,radius}=pedal;
  const beater=group(g,x,y,contactPoint(2)[2]-leg*sin(angle));
  stick(stand,dark,[.242,.043,.811],[x,y,beater.position.z],.034);
  cylinder(beater,brass,0,.5*leg,0,.023,leg);
  ball(beater,ivory,0,leg,0,radius);
  paintedPiece(beater,toy);batchRigid(stand);
  const sticks=Array.from({length:2},()=>{
    // Both ends tuck into the one continuous rounded paw.
    const piece=group(g),tail=stickTail,hole=.117;
    cylinder(piece,wood,0,(stickLength+hole)*.5,0,.026,stickLength-hole,1.185);
    ball(piece,pink,0,stickLength,0,tipRadius);
    cylinder(piece,brass,0,stickLength-.082,0,.031,.042);
    cylinder(piece,wood,0,-(tail+hole)*.5,0,.031,tail-hole);
    ball(piece,wood,0,-tail,0,.031);
    paintedPiece(piece,toy);
    return piece;
  });
  return {g,pieces,sticks,beater,angle};
}
function microphone(body,toy,compact){
  const {cylinder,ball}=solids(compact);
  const mic=group(body);
  const gold=toy('lemon','',.08,.93),cream=toy('vanilla','',.11,.96);
  const paint=toy('berry','',.21,.78);
  const handle=group(mic);
  // The origin is the centre of the paw. Leave room for it between
  // the two collars, with a short, visible end below the grip.
  const head=.372;
  cylinder(handle,paint,0,.189,0,.062,.174,.905);
  cylinder(handle,paint,0,-.191,0,.055,.178,.864);
  ball(handle,paint,0,-.278,0,.048,.045,.048);
  cylinder(mic,gold,0,-.234,0,.054,.04);
  cylinder(mic,gold,0,.216,0,.068,.046);
  ball(handle,paint,0,head,0,.143,.156,.143);
  const ring=mesh(mic,new T.TorusGeometry(.141,.012,compact?4:6,compact?12:24),cream,0,head,0);
  ring.rotation.x=PI/2;
  mesh(mic,softenedStar(.06,.018,.55,compact?'tiny':'small'),gold,0,head-.015,.136);
  ball(mic,cream,-.051,head+.074,.115,.021,.029,.012);
  const styles={sing:paint,groove:toy('lilac','',.15,.88),skip:toy('sky','',.13,.77)};
  batchRigid(mic);batchRigid(handle);
  return {g:mic,styles,coating:handle.children[0]};
}
export function instruments(root,toy,body){
  // Geometry changes with the graphics tier. Only the active instrument is
  // attached to the rig. Restore cached pieces for photos and song changes.
  const cache=new Map();
  let active,kind,lite,paint;
  return (p,compact)=>{
    const build=p.mic?microphone:p.guitar?guitar:p.hits?drumkit:null;
    if(build!==kind||compact!==lite||paint!==p.guitar?.paint){
      active?.g.removeFromParent();
      kind=build;lite=compact;paint=p.guitar?.paint;
      if(!build){active=null;return}
      const parent=p.mic?body:root;
      const key=paint||build;
      if(!cache.has(key))cache.set(key,[]);
      const parts=cache.get(key),slot=compact?1:0;
      active=parts[slot]??=build(parent,toy,compact,paint);
      if(!active.g.parent)parent.add(active.g);
    }
    if(!active)return;
    const {g}=active;
    if(p.mic){
      g.position.fromArray(p.arms[0].b);
      g.scale.setScalar(max(.001,p.mic.scale));
      g.rotation.set(.168,.082,p.mic.angle);
      active.coating.material=active.styles[p.mic.style];
      return active;
    }
    if(p.guitar){
      const a=p.guitar;
      g.position.set(a.x,a.y,a.z);g.rotation.z=a.angle;
      g.visible=p.instrumentScale>0;
      if(!g.visible)return active;
      const w=p.instrumentScale;
      // Grow the pick from inside the paw. At full size its tip lands
      // exactly on the strings, including during a tap-driven sweep.
      g.scale.setScalar(w);
      const [x,y,z]=a.wrists[0];
      active.pick.position.set(a.pick+x*(1/w-1),a.stroke+y*(1/w-1),.156+z*(1/w-1));
      return active;
    }
    const {pieces,sticks,beater,angle}=active;
    beater.rotation.x=-.448+(angle+.448)*p.kitPulse[2];
    const w=max(.001,p.instrumentScale);
    g.position.y=-p.air;g.scale.setScalar(w);
    for(let i=0;i<5;i++){
      const drum=pieces[i],kick=p.kitPulse[i];
      if(i===0||i===4)drum.rotation.z=bank(i)*(1+1.24*p.ring[i]);
      else if(i===2)drum.scale.set(1+.037*kick,1+.037*kick,1);
      else drum.scale.y=1-p.ring[i]*.05;
    }
    for(const [i,s] of sticks.entries()){
      // Grip the stick inside the actual solved paw. The kit is fixed to
      // the ground, so undo its entrance scale and floor offset here.
      const [x,y,z]=bellyPoint(p,...p.arms[i].b),hit=p.hits[i];
      s.position.set(x/w,(y+p.air)/w,z/w);
      s.rotation.set(hit.pitch,hit.roll,-hit.angle,'ZXY');
    }
    return active;
  };
}
