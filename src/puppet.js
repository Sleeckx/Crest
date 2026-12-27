import * as T from 'three';
import {instruments} from './instruments.js';
import {apparentSize} from './pose.js';
import {solveRig,padScale,padDepth} from './rig.js';
import {heldProp} from './prank-props.js';
import {mouthShape} from './mouth.js';
import {footRadii} from './feet.js';
import {materials} from './materials.js';
import {coatBudget} from './fur.js';
import {christmasHat} from './christmas.js';
import {emblem,original,hornRoot,hornAngle,hornsOf,festive} from './looks.js';
import {meshDetail,attach,ball,smallBall,paintedPiece,batchRigid,pear,plume,footEmblem,down,Limb,depthAt,facePatch,softenedStar} from './geometry.js';
import {PI,TAU,sin,cos,min,max,clamp,mix,ramp} from './math.js';

const sides=[-1,1];
const group=(parent,...coords)=>attach(parent,new T.Group(),...coords);
const tmp=new T.Vector3();

// The handset curves towards the cheek. The grip sits inside the paw
// while both cushioned ends and the little star remain visible.
export function phoneReceiver(parent,toy){
  const g=group(parent),pink=toy('berry','',.14,.99),rose=toy('rose','',.23,.99);
  const gold=toy('lemon','',.28,1),cream=toy('vanilla','',.14,.96);
  const arc=new T.QuadraticBezierCurve3(new T.Vector3(-.087,-.353,0),
    new T.Vector3(.112,0,0),new T.Vector3(-.087,.353,0));
  attach(g,new T.Mesh(new T.TubeGeometry(arc,14,.075,10,false),pink));
  for(const s of [-1,1]){
    ball(g,pink,-.094,s*.357,0,.146,.119,.135).rotation.z=-s*.293;
    ball(g,gold,-.167,s*.34,0,.072,.134,.138).rotation.z=s*.308;
    ball(g,rose,-.198,s*.333,0,.082,.14,.146).rotation.z=s*.308;
    ball(g,cream,-.242,s*.317,0,.046,.106,.114).rotation.z=s*.308;
    smallBall(g,rose,-.033,s*.349,.11,.053,.04,.021);
  }
  attach(g,new T.Mesh(softenedStar(.078,.012,.51,'small'),gold),-.072,.352,.128);
  return paintedPiece(g,toy);
}

// The same little flower travels from the hidden paw to the player's
// finger and the temple. Fold the stem away as the flower is tucked in.
function daisy(parent,toy){
  const petals=group(parent);
  const white=toy('white','',.24,.86),gold=toy('lemon','',.25,1.08),green=toy('leaf','',.376,.56);
  for(let i=0;i<7;i++){
    const a=TAU*i/7;
    const petal=ball(petals,white,.138*sin(a),.138*cos(a),0,.072,.126,.055);
    petal.rotation.set(.138,0,-a,'ZXY');
  }
  ball(petals,gold,0,0,.052,.113,.113,.085);
  for(const s of [-1,1])smallBall(petals,green,s*.141,-.169,-.027,.049,.112,.037).rotation.z=-s*.85;
  paintedPiece(petals,toy);
  const stem=group(petals);
  const curve=new T.QuadraticBezierCurve3(new T.Vector3(0,0,-.013),
    new T.Vector3(-.041,-.242,0),new T.Vector3(.025,-.534,.016));
  attach(stem,new T.Mesh(new T.TubeGeometry(curve,10,.024,7,false),green));
  return {petals,stem};
}

// Twist the stripes from the centre of a spherical sweet. Each crimped
// wrapper flares out from a small knot, like the treat in the food tray.
function peppermint(parent,toy){
  const g=group(parent),pink=toy('berry','',.167,.947),cream=toy('snow','',.31,.91);
  const rose=toy('rose','',.257,.826);
  const segment=TAU/14;
  for(let i=0;i<14;i++){
    const stripe=new T.SphereGeometry(.159,3,14,i*segment,segment);
    const v=stripe.attributes.position;
    for(let k=0;k<v.count;k++){
      const a=1.589*(1-v.getY(k)/.159),x=v.getX(k),z=v.getZ(k);
      v.setXYZ(k,x*cos(a)-z*sin(a),v.getY(k),x*sin(a)+z*cos(a));
      // Sphere normals remain radial across the seams between colours.
      stripe.attributes.normal.setXYZ(k,v.getX(k)/.159,v.getY(k)/.159,v.getZ(k)/.159);
    }
    attach(g,new T.Mesh(stripe,i%2?pink:cream)).rotation.x=PI*.5;
  }
  for(const s of sides){
    const paper=new T.CylinderGeometry(.104,.033,.128,15,4);
    const v=paper.attributes.position;
    for(let k=0;k<v.count;k++){
      const x=v.getX(k),z=v.getZ(k),y=v.getY(k);
      const fold=sin(5*Math.atan2(x,z)+9*y);
      v.setXYZ(k,x*(1+.14*fold),y+.009*fold,z*(.47+.21*fold));
    }
    paper.computeVertexNormals();
    attach(g,new T.Mesh(paper,rose),.233*s,0,0).rotation.z=-s*PI*.5;
    smallBall(g,pink,.158*s,0,0,.029,.054,.053);
  }
  return paintedPiece(g,toy);
}

// Tiny velvet friends, each baked into a single mesh once per garden.
function plushToy(parent,toy,who){
  const g=group(parent),duck=who==='duck',bear=who==='bear';
  const fur=toy(duck?'lemon':bear?'ginger':'snow'),cream=toy(bear?'vanilla':'white');
  const pink=toy('rose'),ink=toy('ink'),sky=toy('sky');
  ball(g,fur,0,-.099,0,.165,.19,.139);
  ball(g,cream,0,-.134,.058,.127,.129,.102);
  ball(g,fur,0,.095,0,.242,.195,.181);
  for(const s of sides){
    if(bear){
      ball(g,fur,s*.164,.235,-.044,.092,.096,.078);
      ball(g,cream,s*.164,.235,-.006,.061,.064,.046);
    }else if(!duck){
      for(const inset of [false,true]){
        ball(g,inset?pink:fur,s*.156,.268,inset?.029:-.012,
          inset?.035:.065,inset?.092:.119,inset?.018:.049).rotation.z=-s*.85;
      }
    }
    smallBall(g,ink,s*.096,.119,.162,.024,.03,.021);
    smallBall(g,toy('snow'),s*.096-.004,.127,.182,.008);
    smallBall(g,pink,s*.136,.071,.149,.032,.019,.012);
    ball(g,duck?toy('vanilla'):fur,s*.127,-.206,.062,.083,.086,.084);
    smallBall(g,cream,s*.127,-.207,.128,.045,.045,.024);
    smallBall(g,sky,s*.043,-.063,.138,.059,.046,.026).rotation.z=s*.29;
  }
  smallBall(g,toy('lemon'),0,-.063,.162,.029);
  if(duck){
    ball(g,fur,.018,.27,-.015,.043,.081,.05).rotation.z=-.49;
    ball(g,toy('vanilla'),0,.067,.171,.089,.045,.049);
    smallBall(g,ink,0,.061,.208,.056,.006,.009);
  }else{
    ball(g,cream,0,.061,.158,.092,.07,.041);
    smallBall(g,bear?ink:pink,0,.078,.199,.032,.021,.015);
    smallBall(g,ink,0,.046,.197,.005,.018,.005);
  }
  return paintedPiece(g,toy);
}

function createMouth(parent,uniforms) {
  const c=document.createElement('canvas');
  const ctx=c.getContext('2d');
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;
  texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
  const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,alphaTest:.02});
  const mouth=attach(parent,new T.Mesh(facePatch(.67,.57,-.056),mat));
  let prev='',scale=0;
  function draw(p,level) {
    const {howOpen,sweet,width,pout,crying,w,d,curve,arc,chin,line}=mouthShape(p);
    mouth.visible=level<3;
    if(!mouth.visible){
      uniforms.mouthShape.value.set(w,d,arc,chin);
      uniforms.lipShape.value.set(line*.5,curve,crying,pout*41+crying*41);
      uniforms.lick.value=p.tongue;
      return;
    }
    const target=level>=2?.625:1;
    if(target!==scale){
      if(scale)texture.dispose();
      scale=target;c.width=320*scale;c.height=272*scale;prev='';
    }
    const key=[Math.round(howOpen*70),Math.round(sweet*30),Math.round(width*50),Math.round(p.tongue*40),Math.round(pout*24),Math.round(crying*24)].join('/');
    if(prev===key)return;
    prev=key;
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,320,272);ctx.translate(160,94);
    ctx.translate(0,pout*41+crying*41);
    ctx.lineJoin='round';ctx.lineCap='round';
    ctx.save();
    ctx.beginPath();ctx.moveTo(-w,0);
    ctx.bezierCurveTo(-w*.54,arc,w*.54,arc,w,0);
    ctx.bezierCurveTo(w*(.66+.44*crying),chin,-w*(.66+.44*crying),chin,-w,0);ctx.closePath();
    ctx.lineWidth=line;
    ctx.strokeStyle='#122139';ctx.stroke();
    ctx.save();
    ctx.clip();
    const inside=ctx.createLinearGradient(0,0,0,d+curve);
    inside.addColorStop(0,'#1b152c');inside.addColorStop(1,'#722844');
    ctx.fillStyle=inside;ctx.fillRect(-120,-63,240,230);
    if(howOpen>.16&&crying<.34) {
      ctx.fillStyle='#ff8296';
      ctx.beginPath();ctx.ellipse(4,curve*.56+d*.95,w*.64,d*.43,-.1,0,TAU);ctx.fill();
      ctx.fillStyle='#ffb3af';ctx.beginPath();ctx.ellipse(-10,curve*.56+d*.68,14,6,-.2,0,TAU);ctx.fill();
    }
    ctx.restore();ctx.restore();
    if(p.tongue>.015) {
      ctx.fillStyle='#ff8da2';ctx.strokeStyle='#982e55';ctx.lineWidth=5;
      const t=p.tongue,y=curve*.63+d*.47;
      ctx.beginPath();ctx.moveTo(-38*t,y);ctx.bezierCurveTo(-36*t,y+98*t,40*t,y+98*t,38*t,y);
      ctx.stroke();ctx.quadraticCurveTo(0,y-18,-38*t,y);ctx.fill();
      ctx.beginPath();ctx.moveTo(0,y+3);ctx.lineTo(0,y+22*t);ctx.strokeStyle='#e26080';ctx.stroke();
    }
    texture.needsUpdate=true;
  }
  return draw;
}

export {neutral} from './pose.js';

// Build just the selected accessory. On small renders, bake each rigid
// ornament into one coloured mesh and keep the original for close-ups.
function accessory(name,body,toy,compact) {
  if(festive.includes(name))return christmasHat(name,body,toy,compact);
  const piece=compact?smallBall:ball;
  const star=(r,h)=>softenedStar(r,h,.55,compact?'tiny':'fine');
  const finish=g=>compact?paintedPiece(g,toy):g;
  if(name==='bow'){
    const bow=group(body,-.608,.738,.49);
    bow.rotation.set(-.34,-.32,.56);
    for(const s of sides) {
      const loop=piece(bow,toy('berry','',.4,1),s*.179,0,0,.195,.195,.092);
      loop.rotation.z=s*.28;
      const crease=piece(bow,toy('rose','',.4,.4),s*.142,.008,.072,.077,.034,.023);crease.rotation.z=s*.27;
      const end=piece(bow,toy('berry'),s*.105,-.145,-.028,.076,.148,.037);end.rotation.z=s*.4;
    }
    piece(bow,toy('rose','',.4,1),0,0,.066,.102,.107,.079);
    return finish(bow);
  }
  if(name==='star'){
    const clip=group(body,.641,.676,.48);
    clip.rotation.set(-.38,.34,-.25);
    attach(clip,new T.Mesh(star(.236,.03),toy('lemon','',.5,.9)));
    attach(clip,new T.Mesh(star(.111,.022),toy('rose','',.5,.8)),-.27,.065,.028).rotation.z=.62;
    return finish(clip);
  }
  if(name==='bloom'){
    const flower=group(body,.69,.66,.48);
    flower.rotation.set(-.4,.48,-.4);
    for(let i=0;i<6;i++) {
      const a=TAU*i/6;
      piece(flower,toy('white'),.154*sin(a),.154*cos(a),0,.1,.132,.068).rotation.z=-a;
    }
    piece(flower,toy('lemon','',.4,.7),0,0,.047,.124,.124,.083);
    return finish(flower);
  }
  if(name==='phones'){
    const phones=group(body);
    const band=new T.Mesh(new T.TorusGeometry(1.075,.067,compact?6:14,compact?26:64,PI),toy('lilac','',.3,1));
    attach(phones,band,0,.076,-.155);band.scale.y=.98;
    for(const s of sides){
      const cup=group(phones,s*1.014,.078,.164);cup.rotation.y=s*.47;
      piece(cup,toy('night'),0,0,0,.161,.298,.271);
      piece(cup,toy('lilac','',.2,1.1),s*.11,.018,0,.148,.261,.253);
      const emblem=attach(cup,new T.Mesh(star(.13,.01),toy('vanilla')),s*.232,.018,.02);
      emblem.rotation.y=s*PI*.5;
      if(compact){
        cup.updateMatrix();
        for(const child of [...cup.children]){
          child.applyMatrix4(cup.matrix);
          phones.add(child);
        }
        cup.removeFromParent();
      }
    }
    return finish(phones);
  }
  const specs=group(body,0,.145,.93);
  for (const s of sides) {
    const ring=attach(specs,new T.Mesh(new T.TorusGeometry(.292,.033,compact?6:14,compact?26:55),toy('night','',.18,1.1)),s*.386,0,-.013);
    ring.rotation.y=.18*s;
    piece(specs,toy('lemon'),s*.683,.043,-.092,.047,.052,.044);
    new Limb(specs,toy('night'),10,5).bend(s*.689,.038,-.086,s*.959,.119,-.66,0,.03,0,.027);
  }
  new Limb(specs,toy('night'),12,8).bend(-.102,0,.03,.102,0,.03,0,.042,.026,.023);
  return finish(specs);
}

// The model pivot is in the belly, so hands, face and crown move as a unit.
// Feet use their own root to allow planted steps and full-body spins.
export class Puppet {
  constructor(canvas,{lite,modest=false}={}){
    const antialias=!lite&&!modest;
    const context=canvas.getContext('webgl2',{alpha:true,antialias,premultipliedAlpha:true,powerPreference:'low-power',preserveDrawingBuffer:false});
    if(!context)throw new Error('WebGL2 unavailable');
    if(lite===undefined){
      const ext=context.getExtension('WEBGL_debug_renderer_info');
      lite=!!ext&&/swiftshader|llvmpipe|softpipe|software|basic render/i.test(context.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    }
    this.lite=lite;meshDetail(lite||modest);
    this.renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias});
    this.scene=new T.Scene();
    // Leave room for hats during the two steps toward the player. Keep
    // the same world extent so the model and touch targets retain their size.
    this.camera=new T.OrthographicCamera(-1.92,1.92,3.46,-.38,.1,18);
    this.camera.position.z=7;
    this.canvas=canvas;
    this.materials=materials();
    const {toy,tint}=this.materials;
    this.root=group(this.scene);
    this.body=group(this.root);
    this.skin=attach(this.body,new T.Mesh(pear(),tint('coat',toy('lagoon','BODY'))));
    const capacity=coatBudget('fluffy');
    this.fleece=attach(this.body,new T.Mesh(down(capacity.body),tint('coat',toy('lagoon','BODY FLAKE'))));
    this.fleece.renderOrder=1;
    const socks=down(capacity.limb,'foot'),sleeves=down(capacity.limb,'arm');
    this.socks=[];this.sleeves=[];
    const spike=plume();
    this.hornShapes=new Map([['classic',spike]]);
    const horn=tint('hornColor',toy('vanilla','CREST',.82,.38));
    const arm=tint('coat',toy('lagoon','LIMB'));
    this.padMaterial=tint('padColor',toy('rose','PAD',.51,.61));
    this.toes=sides.map(s=>tint('padColor',toy('rose','PAD TOES',.51,.61,s)));
    this.prints=new Map();
    this.crest=[-1,0,1].map(s=>{
      const g=group(this.body,s*.358,s?.638:.756,-.092);
      const m=attach(g,new T.Mesh(spike,horn));
      m.scale.set(s?.97:1.04,s?.718:.741,1);
      return g;
    });
    this.arms=[];this.eyes=[];this.foot=[];this.lids=[];this.mitts=[];this.soles=[];
    this.brows=[];this.tears=[];
    for(const s of sides) {
      const foot=tint('coat',toy('lagoon','LIMB FOOT',1,.18,s));
      const ft=group(this.root);
      ft.matrixAutoUpdate=false;
      const heel=ball(ft,foot,0,0,0,...footRadii);
      const sock=tint('coat',toy('lagoon','LIMB FOOT FLAKE',1,.18,s));
      sock.uniforms.heel=foot.uniforms.heel;
      const fuzz=attach(heel,new T.Mesh(socks,sock));
      fuzz.renderOrder=1;this.socks.push(fuzz);
      const sole=group(ft);this.soles.push(sole);
      this.foot.push(ft);
      const hand=new Limb(this.body,arm,lite||modest?13:24,lite||modest?6:15);
      this.arms.push(hand);
      const sleeve=tint('coat',toy('lagoon','LIMB SLEEVE FLAKE',1,.18,s));
      const u=sleeve.uniforms;
      u.startPaw.value=hand.a;u.endPaw.value=hand.b;
      u.bendPaw.value=hand.curve;u.reference.value=hand.ref;
      const hair=attach(hand,new T.Mesh(sleeves,sleeve));
      hair.frustumCulled=false;hair.renderOrder=1;
      this.sleeves.push(hair);
      const pad=group(this.body);
      this.mitts.push(pad);
      const eye=ball(this.body,toy('ink','EYE'),0,.164,0,.169,.19,.106);
      eye.rotation.y=s*.225;
      this.eyes.push(eye);
      this.lids.push(new Limb(this.body,toy('ink','',.13,0),16,16));
      const brow=new Limb(this.body,toy('ink','',0,.015),14,9);
      this.brows.push(brow);
      const tear=group(this.body);
      ball(tear,toy('dew','',0,1.06),0,0,0,.052,.061,.041);
      ball(tear,toy('white','',0,1),-.013,.013,.041,.016,.018,.006);
      this.tears.push(tear);
    }
    this.drawMouth=createMouth(this.body,this.materials.global);
    this.fullHats={};this.compactHats={};this.hats=this.fullHats;
    this.band=instruments(this.root,toy,this.body);
    this.friends=new Map();
    this.lastHat='';
    this.full={body:this.skin.geometry,foot:this.foot[0].children[0].geometry,eye:this.eyes[0].geometry};
    this.compact=false;
  }
  detail(compact){
    if(compact===this.compact)return;
    this.compact=compact;
    this.materials.detail(compact);
    if(compact&&!this.reduced)this.reduced={
      body:pear(28,18),
      foot:new T.SphereGeometry(1,14,9),eye:new T.SphereGeometry(1,15,12)
    };
    const shape=compact?this.reduced:this.full;
    this.skin.geometry=shape.body;
    this.hornStyle=null;this.mark=null;
    for(let i=0;i<2;i++){
      this.foot[i].children[0].geometry=shape.foot;
      this.eyes[i].geometry=shape.eye;
      this.arms[i].detail(compact,11,5);
      this.lids[i].detail(compact,8,7);
      this.brows[i].detail(compact,7,5);
    }
  }
  resize(unit,dpr,fibres=Infinity,level=0) {
    this.detail(level>=3);
    this.level=level;
    this.fibres=this.lite?min(fibres,1850):fibres;
    this.furStyle=null;
    this.materials.global.simple.value=level>=2;
    const size=max(128,min(1120,Math.round(3.84*unit*dpr)));
    if(this.canvas.width!==size)this.renderer.setSize(size,size,false);
  }
  place(x,y,unit) {
    if(this.lastUnit===unit&&this.lastX===x&&this.lastY===y)return;
    if(this.lastUnit!==unit)this.canvas.style.width=this.canvas.style.height=3.84*unit+'px';
    this.lastUnit=unit;this.lastX=x;this.lastY=y;
    this.canvas.style.transform='translate3d('+(x+this.camera.left*unit)+'px,'+(y-this.camera.top*unit)+'px,0)';
  }
  dress(look=original){
    this.materials.dress(look);
    const fur=look.fur||original.fur;
    if(this.furStyle!==fur){
      this.furStyle=fur;
      const {pile,body,limb}=coatBudget(fur,this.fibres);
      this.materials.global.pile.value=pile;
      this.fleece.visible=body>0;
      this.fleece.geometry.setDrawRange(0,body*3);
      for(const m of [...this.sleeves,...this.socks]){
        m.visible=limb>0;m.geometry.setDrawRange(0,limb*3);
      }
    }
    const horns=hornsOf(look),print=look.print;
    if(this.hornStyle!==horns){
      this.hornStyle=horns;
      const id=horns+(this.compact?'-small':'');
      if(horns!=='smooth'&&!this.hornShapes.has(id)){
        const rows=horns==='spiral'?28:horns==='buds'?20:12;
        this.hornShapes.set(id,plume(this.compact?rows:Math.max(rows,35),this.compact?10:24,horns));
      }
      this.crest.forEach((g,i)=>{
        const root=hornRoot(horns,i);
        g.visible=!!root;
        if(!root)return;
        const [x,y,length,width]=root;
        g.position.set((i-1)*x,y,-.092);
        const spike=g.children[0];
        spike.geometry=this.hornShapes.get(id);
        spike.scale.set(width,length,1);
      });
    }
    if(this.mark===print)return;
    this.mark=print;
    // The tiny toe beans can otherwise cost more triangles than the body
    // on a slow phone. Cache one shared mesh per print at each detail level.
    const key=print+(this.compact?'-small':'');
    if(!this.prints.has(key)){
      const pad=new T.Group(),mat=this.padMaterial;
      if(print==='beans'){
        const center=ball(pad,mat,0,-.034,.246,.143,.111,.047);
        if(this.compact)center.geometry=new T.SphereGeometry(1,10,6);
      }else{
        const points=emblem(print);
        const outline=this.compact?points.filter((_,i)=>!(i%2)):points;
        attach(pad,new T.Mesh(footEmblem(outline,this.compact),mat));
      }
      const small=this.compact?new T.SphereGeometry(1,7,4):null;
      for(let j=-1;j<=1;j++){
        const toe=ball(pad,mat,j*.102,.119-.027*Math.abs(j),.235-.006*Math.abs(j),.034,.036,.027);
        if(small)toe.geometry=small;
      }
      // Tag the four pieces in merge order. The three beans follow the
      // central emblem, even when Three expands an indexed mesh.
      const indexed=pad.children.every(m=>m.geometry.index);
      const tags=[];
      for(const [id,m] of pad.children.entries()){
        const geo=m.geometry,n=indexed?geo.attributes.position.count:(geo.index||geo.attributes.position).count;
        for(let i=0;i<n;i++)tags.push(id);
      }
      const printGeometry=batchRigid(pad).children[0].geometry;
      printGeometry.setAttribute('toe',new T.Uint8BufferAttribute(tags,1));
      this.prints.set(key,printGeometry);
    }
    const shape=this.prints.get(key);
    for(const group of [...this.soles,...this.mitts]){
      if(!group.children.length)attach(group,new T.Mesh(shape,this.toes[this.soles.indexOf(group)]??this.padMaterial));
      const mesh=group.children[0];
      mesh.geometry=shape;
      if(this.mitts.includes(group)){
        mesh.scale.setScalar(.52);mesh.position.z=-.131;
      }
    }
  }
  plush(who){
    if(!this.friends.has(who)){
      const friend=plushToy(this.root,this.materials.toy,who);
      friend.visible=false;
      this.friends.set(who,friend);
    }
    return this.friends.get(who);
  }
  preparePlush(who){
    if(this.friends.has(who)||this.renderer.getContext().isContextLost())return;
    // Compile just this one painted mesh, leaving the current pose alone.
    this.renderer.compile(this.plush(who),this.camera,this.scene);
  }
  pose(p) {
    this.dress(p.look);
    if(!p.arms)solveRig(p);
    const body=this.body,{global:U}=this.materials;
    U.blush.value=p.blush;U.dusk.value=p.night;U.air.value=p.air;U.glint.value=p.glint;
    U.tint.value.set(...p.tint);
    U.dew.value=p.tear;U.pinch.value=p.pinch;U.puff.value=p.puff;
    this.root.rotation.y=p.spin;
    this.root.scale.setScalar(apparentSize(p));
    body.position.set(p.bend,p.bodyY,0);
    body.scale.set(p.width,p.height,1+(p.width-1)*.52);
    body.rotation.set(p.pitch,p.turn,p.tilt,'YXZ');
    body.updateWorldMatrix(true,false);
    const matrix=body.matrixWorld;
    U.center.value.setFromMatrixPosition(matrix);
    const contacts=!U.simple.value;
    this.crest.forEach((g,i)=>{
      if(g.visible)g.rotation.set(.046+p.beat*.11,0,hornAngle(this.hornStyle,p,i));
    });
    const joint=(idx,v,r)=>{
      U.joints.value[idx].set(v.x,v.y,v.z,r);
    };
    for(let i=0;i<2;i++){
      const s=sides[i];
      const f=p.feet[i],ft=this.foot[i];
      // The solid basin occludes the feet and their prints. Leave the rig
      // live so a tickle or the first frame back outside still lines up.
      ft.visible=!p.submerged;
      const {matrix:m,height,heel}=p.footShape[i];
      ft.children[0].material.uniforms.heel.value.fromArray(heel);
      ft.position.set(f[0],f[1],f[2]);
      ft.matrix.set(m[0],m[1],m[2],f[0],m[3],m[4],m[5],f[1],m[6],m[7],m[8],f[2],0,0,0,1);
      ft.matrixWorldNeedsUpdate=true;
      // The soft pads roll underneath as the feet take the body's weight.
      const sole=this.soles[i];
      const wiggle=this.toes[i].uniforms.wiggle.value;
      if(p.toes?.i===i){
        const {phase,amount}=p.toes,f=.018*amount;
        wiggle.set(f*sin(phase-.95),f*sin(phase),f*sin(phase+.95));
      }else wiggle.set(0,0,0);
      sole.visible=p.stance<.644;
      sole.position.z=-.109*clamp((p.stance-.15)/.48);
      if(contacts)joint(4+i,tmp.copy(ft.position).applyMatrix4(this.root.matrixWorld),height+.031);
      const arm=this.arms[i],{a,b:end,c,r0,r1}=p.arms[i];
      arm.bend(...a,...end,...c,r0,r1);
      if(this.sleeves[i].visible)this.sleeves[i].material.uniforms.radii.value.set(r0,r1);
      joint(i,tmp.copy(arm.b).applyMatrix4(matrix),.18);
      if(contacts)joint(2+i,tmp.copy(arm.mid).applyMatrix4(matrix),.164);
      const pad=this.mitts[i];
      const padSize=padScale(p,i);
      pad.position.set(end[0],end[1],padDepth(p.arms[i]));
      pad.scale.setScalar(padSize);pad.visible=padSize>.008;pad.rotation.z=-s*.18;
      const eye=this.eyes[i],lid=this.lids[i];
      // A signed wink blends back to zero on the same eye when interrupted.
      const opening=p.coveredEye===i?0:clamp(p.open*(1-max(0,i===0?p.wink:-p.wink)),0,1.24);
      const inward=p.converge||0;
      eye.material.uniforms.gaze.value.set(p.gazeX*.24-s*inward*.303,p.gazeY*.25);
      const x=s*(.388-inward*.039)+p.gazeX*.039,y=.184+p.gazeY*.036+p.cheek;
      const z=depthAt(x,y);
      eye.visible=opening>(Math.abs(p.arch)>.55?.632:.42);
      eye.material.uniforms.aperture.value=opening;
      eye.material.uniforms.curve.value=p.arch;
      eye.position.set(x,y,z+.016);eye.scale.set(.169,.192*(1+max(0,opening-1)*.52),.104);
      if(contacts)joint(6+i,tmp.copy(eye.position).applyMatrix4(matrix),opening*.158);
      const brow=this.brows[i],sad=p.sad;
      brow.visible=sad>.048;
      if(brow.visible){
        const specs=p.hat==='glasses'?.075:0;
        const inset=(s<0&&p.hat==='bow'||s>0&&['bloom','star'].includes(p.hat))?.081:0;
        const inner=s*(.24-inset*.489),outer=s*(.503-inset);
        const gy=.453+.016*p.gazeY+specs;
        const y1=gy+.089*sad,y2=gy-.039*sad;
        brow.bend(inner,y1,depthAt(inner,y1)+.023,outer,y2,depthAt(outer,y2)+.021,
          s*.011,-.022*sad,.016,.028*sad,.021*sad);
      }
      const tear=this.tears[i],drip=p.drips?.[i]||0;
      tear.visible=drip>.01;
      if(tear.visible){
        const x1=x+s*(.075+.031*drip),y1=y-.19-.236*drip;
        const scale=p.tear*clamp((1-drip)*2.1)*(.286+.814*clamp(drip*4));
        tear.position.set(x1,y1,depthAt(x1,y1)+.043);
        tear.scale.set(scale,scale*(1+.377*drip),scale);
      }
      lid.visible=!eye.visible;
      if(lid.visible) {
        const h=p.arch*.082,yy=y-h*.46;
        lid.bend(x-.113,yy,depthAt(x-.113,yy)+.02,x+.113,yy,depthAt(x+.113,yy)+.02,0,h,.009,.035,.035);
      }
    }
    const hats=this.compact?this.compactHats:this.fullHats;
    if(this.lastHat!==p.hat||this.hats!==hats){
      this.hats[this.lastHat]?.removeFromParent();
      this.hats=hats;this.lastHat=p.hat;
      if(p.hat!=='plain'){
        if(!hats[p.hat])hats[p.hat]=accessory(p.hat,body,this.materials.toy,this.compact);
        else body.add(hats[p.hat]);
      }
    }
    // A soft hat follows Crest's head a fraction of a beat late.
    if(p.hat==='santa'||p.hat==='elf'){
      this.hats[p.hat].rotation.z=(p.hat==='elf'?.114:-.074)+p.plumes[1]*.135;
    }
    if(this.receiver)this.receiver.visible=false;
    if(p.phone?.scale>.003){
      const handset=this.receiver??=phoneReceiver(body,this.materials.toy);
      const {i,side,scale,angle}=p.phone;
      const [x,y,z]=p.arms[i].b;
      handset.position.set(x+side*.073*scale,y+.027*scale,z-.128*scale);
      handset.rotation.set(.044,-side*.177,-side*angle,'YXZ');
      handset.scale.set(side*scale,scale,scale);
      handset.visible=true;
    }
    if(this.friend)this.friend.visible=false;
    if(this.sweet)this.sweet.visible=false;
    if(this.daisy)this.daisy.petals.visible=false;
    if(p.flower?.scale>.002){
      const {petals,stem}=this.daisy??=daisy(this.root,this.materials.toy);
      const f=p.flower;
      petals.visible=true;
      petals.position.set(f.x,f.y,f.z);
      petals.rotation.set(f.pitch,f.turn,f.tilt,'YXZ');
      petals.scale.setScalar(f.scale);
      stem.visible=f.stem>.006;
      stem.scale.y=f.stem;
    }
    if(p.prop||p.plush>.005&&p.toy){
      const {x,y,z,scale,tilt,who}=p.prop?heldProp(p):{...p.friend,scale:1.106*p.plush,who:p.toy};
      if(scale>.003){
        const prop=who?(this.friend=this.plush(who)):(this.sweet??=peppermint(this.root,this.materials.toy));
        prop.visible=true;prop.position.set(x,y,z);
        prop.rotation.set(.061,-.106*(p.prop?.side??p.toySide),tilt,'YXZ');
        prop.scale.set(scale*(1-.088*p.snug),scale*(1+.064*p.snug),scale);
      }
    }
    this.band(p,this.compact);this.drawMouth(p,this.level);
  }
  draw(p) {
    this.pose(p);
    this.renderer.render(this.scene,this.camera);
  }
  // Project paw tips into the local coordinates used by the game.
  project(where) {
    if(where==='catch')this.body.localToWorld(tmp.copy(this.arms[0].b).lerp(this.arms[1].b,.5));
    else this.body.localToWorld(tmp.copy(this.arms[where].b));
    return {x:tmp.x,y:tmp.y};
  }
}
