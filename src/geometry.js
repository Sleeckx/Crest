import * as T from 'three';
import {radiusAt,bellyX,bellyZ,footRadii} from './feet.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PI,TAU,sin,cos,sqrt,max,min,abs,seeded,mix,clamp} from './math.js';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
let sphere,smallSphere,lite;
export function meshDetail(simplify) {
  if(lite===simplify)return;
  lite=simplify;
  sphere=new T.SphereGeometry(1,lite?18:30,lite?12:20);
  smallSphere=new T.SphereGeometry(1,lite?9:16,lite?7:12);
}
export function attach(parent,object,x=0,y=0,z=0){
  parent.add(object);object.position.set(x,y,z);return object;
}
export function ball(parent,mat,x,y,z,w,h=w,d=w){
  const mesh=attach(parent,new T.Mesh(max(w,h,d)<.13?smallSphere:sphere,mat),x,y,z);
  mesh.scale.set(w,h,d);
  return mesh;
}
// Small beads and studs are only a few pixels wide on a struggling phone.
// Keep their shape and per-vertex shading, sharing two meshes across props.
let bead,round;
export function smallBall(parent,mat,x,y,z,w,h=w,d=w){
  const sphere=max(w,h,d)<.113?(bead??=new T.SphereGeometry(1,6,4)):(round??=new T.SphereGeometry(1,11,7));
  const mesh=attach(parent,new T.Mesh(sphere,mat),x,y,z);
  mesh.scale.set(w,h,d);
  return mesh;
}
// Bake only rigid children. Parent transforms still animate on the beat.
export function batchRigid(group){
  const sets=new Map();
  for(const child of group.children){
    if(!child.isMesh)continue;
    const material=child.material;
    if(!sets.has(material))sets.set(material,[]);
    sets.get(material).push(child);
  }
  for(const [material,objects] of sets){
    if(objects.length<2)continue;
    const indexed=objects.every(mesh=>mesh.geometry.index);
    const parts=objects.map(mesh=>{
      mesh.updateMatrix();
      const part=!indexed&&mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
      return part.applyMatrix4(mesh.matrix);
    });
    const combined=mergeGeometries(parts);
    group.remove(...objects);
    attach(group,new T.Mesh(combined,material));
  }
  return group;
}
// Keep one draw call per moving instrument piece even when it uses several
// colours. Store the four palette colours as normalized bytes at each vertex.
export function paintedPiece(group,toy){
  const parts=group.children.map(mesh=>{
    mesh.updateMatrix();
    const shape=mesh.geometry.clone().applyMatrix4(mesh.matrix);
    const count=shape.attributes.position.count;
    const u=mesh.material.uniforms;
    if(!shape.index)shape.setIndex(new T.Uint16BufferAttribute(Uint16Array.from({length:count},(_,i)=>i),1));
    shape.deleteAttribute('uv');
    for(const [name,swatch] of [['baseColor',u.low],['middleColor',u.mid],['topColor',u.high],['glossColor',u.shine]]){
      const palette=new Uint8Array(4*count);
      const data=swatch.value.toArray().map(c=>Math.round(c*255));
      data.push(Math.round(u.glaze.value*204));
      for(let i=0;i<count;i++)palette.set(data,4*i);
      shape.setAttribute(name,new T.Uint8BufferAttribute(palette,4,true));
    }
    return shape;
  });
  const piece=mergeGeometries(parts);
  group.clear();
  attach(group,new T.Mesh(piece,toy('vanilla','PAINT')));
  return group;
}

function sheet(m,n){
  const g=new T.BufferGeometry(),length=(m+1)*(n+1),indices=[];
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(3*length),3));
  g.setAttribute('normal',new T.BufferAttribute(new Float32Array(3*length),3));
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*length),2));
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
    const k=j*(m+1)+i;
    g.attributes.uv.setXY(k,i/m,j/n);
    if(i<m&&j<n)indices.push(k,k+1,k+m+1, k+m+1,k+1,k+m+2);
  }
  g.setIndex(indices);return g;
}

export const depthAt = (x,y) => bellyZ*sqrt(max(0,radiusAt(y)**2-(x/bellyX)**2));
export function bodyPoint(a,y,out=vec()) {
  const r=radiusAt(y);
  return out.set(bellyX*r*sin(a),y,bellyZ*r*cos(a));
}
function bodyNormal(a,y,out=vec()) {
  const v=(radiusAt(min(1,y+.0001))-radiusAt(max(-1,y-.0001)))/.0002;
  return out.set(sin(a)/bellyX,-v,cos(a)/bellyZ).normalize();
}
export function pear(m=lite?36:78,n=lite?24:56) {
  const g=sheet(m,n);
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
    const k=j*(m+1)+i,a=(i/m-.5)*TAU,y=sin((j/n-.5)*PI);
    bodyPoint(a,y).toArray(g.attributes.position.array,k*3);
    bodyNormal(a,y).toArray(g.attributes.normal.array,k*3);
  }
  return g;
}

// The roots always live on the skin. Feet follow their unit sphere and
// the elbow bend turns each arm's unit cross section into a curved tube.
export function down(strands=26000,part='body') {
  const arm=part==='arm',foot=part==='foot';
  const g=new T.BufferGeometry(),r=seeded(arm?875:foot?824:885);
  const section=arm?new Float32Array(strands*3):null;
  const position=new Float32Array(strands*9),normal=new Float32Array(strands*9),uv=new Float32Array(strands*6);
  const N=vec(),P=vec(),tangent=vec(),B=vec(),side=vec(),tip=vec(),left=vec();
  for(let k=0;k<strands;k++){
    const a=TAU*(r()-.5),u=r();
    if(arm||foot){
      const t=u*1.52-.26;
      const y=foot?u*2-1:(t-clamp(t))/.26,rad=sqrt(max(0,1-y*y));
      P.set(rad*sin(a),y,rad*cos(a));N.copy(P);
      if(arm)section.fill(clamp(t),k*3,k*3+3);
    }else{
      bodyNormal(a,u*2-1,N);bodyPoint(a,u*2-1,P);
    }
    if(arm||foot)tangent.set(cos(a),0,-sin(a));
    else tangent.set(bellyX*cos(a),0,-bellyZ*sin(a)).normalize();
    B.crossVectors(N,tangent).normalize();
    const scale=arm?5.7:foot?3.53:1;
    side.copy(tangent).multiplyScalar((.0028+r()*.0051)*scale).applyAxisAngle(N,r()*PI);
    tip.copy(P).addScaledVector(tangent,(r()-.5)*.024*scale).addScaledVector(B,(r()-.75)*.025*scale);
    P.addScaledVector(N,-.002*scale);
    left.copy(P).sub(side).toArray(position,k*9);P.add(side).toArray(position,k*9+3);tip.toArray(position,k*9+6);
    const f=r();
    for(let i=0;i<3;i++){
      N.toArray(normal,k*9+i*3);uv[k*6+i*2]=f;uv[k*6+i*2+1]=i===2?.99:0;
    }
  }
  g.setAttribute('position',new T.BufferAttribute(position,3));
  g.setAttribute('normal',new T.BufferAttribute(normal,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  if(arm)g.setAttribute('section',new T.BufferAttribute(section,1));
  return g;
}

export function plume(rows=lite?15:38,sides=lite?16:32,style='classic'){
  const profile=style==='buds'?[
    [0,0],[.11,.102],[.4,.052],[.565,.046],[.594,.066],[.643,.118],
    [.72,.15],[.793,.163],[.891,.141],[.952,.107],[.988,.06],[1,0]
  ]:style==='bunny'?[
    [0,0],[.12,.097],[.33,.153],[.62,.177],[.81,.16],[.944,.095],[.99,.042],[1,0]
  ]:style==='twin'?[
    [0,0],[.16,.19],[.32,.224],[.55,.191],[.77,.124],[.905,.086],[.985,.044],[1,0]
  ]:style==='spiral'?[
    [0,0],[.139,.166],[.318,.186],[.42,.171],[.69,.105],[.857,.073],[.98,.039],[1,0]
  ]:[
    [0,0],[.062,.137],[.19,.225],[.34,.216],[.65,.161],[.81,.131],
    [.908,.101],[.965,.065],[.992,.033],[1,0]
  ];
  const path=new T.CatmullRomCurve3(profile.map(([y,r])=>vec(r,y,0)));
  const points=path.getPoints(rows).map(p=>new T.Vector2(p.x,p.y));
  const g=new T.LatheGeometry(points,sides);
  // A soft backward curl with a slightly flatter profile front to back.
  const q=g.attributes.position;
  for(let i=0;i<q.count;i++){
    const y=q.getY(i),x=q.getX(i),z=q.getZ(i);
    const twist=style==='spiral'?1+.11*sin(y*TAU*4.15+Math.atan2(z,x)):1;
    q.setXYZ(i,x*twist,y,z*(style==='bunny'?.534:.78)*twist-.089*y**2);
  }
  g.computeVertexNormals();
  return g;
}

// Cache both resolutions so a switch or a photo never reallocates the mesh.
function capsule(segments,rings,caps){
  const geometry=sheet(segments,rings+2*caps);
  const cosines=Float32Array.from({length:segments+1},(_,i)=>cos(TAU*i/segments));
  const sines=Float32Array.from({length:segments+1},(_,i)=>sin(TAU*i/segments));
  const {position,normal}=geometry.attributes;
  position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
  return {segments,rings,caps,cosines,sines,geometry};
}

// A curved capsule with hemispherical knuckles, updated in place for each pose.
export class Limb extends T.Mesh{
  constructor(parent,material,segments=22,rings=12) {
    const full=capsule(segments,rings,6);
    super(full.geometry,material);
    this.full=full;
    Object.assign(this,full);
    this.a=vec();this.b=vec();this.mid=vec();this.curve=vec();
    this.frustumCulled=false;parent.add(this);
    this.ref=vec();this.axis=vec();this.tan=vec();this.u=vec();this.v=vec();this.at=vec();
  }
  detail(compact,segments=10,rings=5) {
    if(compact&&!this.compact)this.compact=capsule(segments,rings,3);
    Object.assign(this,compact?this.compact:this.full);
  }
  bend(x1,y1,z1,x2,y2,z2,dx,dy,dz,radius,tip=radius) {
    const {a,b,curve,ref,axis,tan,u,v,at,cosines,sines,geometry:g,rings:n,segments:m,caps}=this;
    a.set(x1,y1,z1);b.set(x2,y2,z2);curve.set(dx,dy,dz);
    axis.subVectors(b,a);
    ref.set(0,0,1);
    if(abs(axis.z)>.9*axis.length())ref.set(0,1,0);
    ref.crossVectors(axis,ref).normalize();
    this.mid.copy(a).lerp(b,.5).add(curve);
    const {position,normal}=g.attributes;
    for(let j=-caps;j<=n+caps;j++) {
      const t=max(0,min(1,j/n));
      at.copy(a).lerp(b,t).addScaledVector(curve,4*t*(1-t));
      tan.copy(axis).addScaledVector(curve,4-8*t).normalize();
      u.crossVectors(ref,tan).normalize();
      v.crossVectors(tan,u);
      const angle=(j<0?j:j>n?j-n:0)*PI/(2*caps);
      const r=mix(radius,tip,t)*(1-.035*sin(t*PI)),ca=cos(angle),sa=sin(angle);
      for(let i=0;i<=m;i++){
        const k=(j+caps)*(m+1)+i,c=cosines[i]*ca,s=sines[i]*ca;
        const x=u.x*c+v.x*s+tan.x*sa,y=u.y*c+v.y*s+tan.y*sa,z=u.z*c+v.z*s+tan.z*sa;
        normal.setXYZ(k,x,y,z);
        position.setXYZ(k,at.x+x*r,at.y+y*r,at.z+z*r);
      }
    }
    position.needsUpdate=normal.needsUpdate=true;
    return this;
  }
}

// Conform flat details to the same curved front as the body.
export function facePatch(w,h,y=0) {
  const m=lite?10:26,n=lite?8:18,g=sheet(m,n);
  for(let j=0;j<=n;j++) for(let i=0;i<=m;i++){
    const x=(i/m-.5)*w,yy=(j/n-.5)*h+y;
    g.attributes.position.setXYZ(j*(m+1)+i,x,yy,depthAt(x,yy)+.021);
  }
  g.computeVertexNormals();
  return g;
}

export function softenedStar(radius,thickness=.065,inner=.55,detail='fine') {
  const pts=Array.from({length:10},(_,i)=>{
    const a=PI*.5+PI*.2*i,r=radius*(i%2?inner:1);return new T.Vector2(r*cos(a),r*sin(a));
  });
  const s=new T.Shape();
  for(let i=0;i<10;i++){
    const p=pts[i],a=p.clone().lerp(pts[(i+9)%10],i%2?.16:.26),b=p.clone().lerp(pts[(i+1)%10],i%2?.16:.26);
    if(i===0)s.moveTo(a.x,a.y);else s.lineTo(a.x,a.y);
    s.quadraticCurveTo(p.x,p.y,b.x,b.y);
  }
  s.closePath();
  const bevelSegments=detail==='tiny'?1:detail==='small'?2:5;
  const curveSegments=detail==='tiny'?1:detail==='small'?3:5;
  const g=new T.ExtrudeGeometry(s,{depth:thickness,bevelSegments,bevelSize:radius*.104,bevelThickness:radius*.11,curveSegments});
  g.center();return g;
}

// Short bevels make the marks feel like soft raised pads. Deform the bevel
// to the sole curvature so the edges don't float when a foot turns.
export function footEmblem(points,compact=false){
  const [rx,ry,rz]=footRadii;
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(.143*x,.122*y)));
  shape.closePath();
  const g=new T.ExtrudeGeometry(shape,{depth:.059,bevelSegments:compact?1:2,bevelSize:.0078,bevelThickness:.012,curveSegments:2});
  const {position:p,normal:n}=g.attributes,unit=vec();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)-.038,z=p.getZ(i);
    const depth=rz*sqrt(max(.02,1-(x/rx)**2-(y/ry)**2));
    p.setXYZ(i,x,y,.228+.82*(depth-rz)+z);
    // Bend the normals of the bevel with the surface. The face of a heart
    // stays smooth across triangulation seams, even in a close-up portrait.
    const slope=.82*rz**2/depth*n.getZ(i);
    unit.set(n.getX(i)+slope*x/rx**2,n.getY(i)+slope*y/ry**2,n.getZ(i)).normalize();
    n.setXYZ(i,unit.x,unit.y,unit.z);
  }
  return g;
}
