import * as T from 'three';
import {seeded} from './math.js';
import {palette,original} from './looks.js';

// Colours are specified in display space, including the two bounce lights.
const palettes = {
  lagoon: ['#054958','#108992','#32bab6','#82efd7'],
  vanilla:['#de8969','#ffcca0','#fff0b9','#fffde0'],
  rose:   ['#c44166','#fa7594','#ff9fb2','#ffdfd3'],
  berry:  ['#951e51','#e6386a','#ff718b','#ffc8c1'],
  lilac:  ['#643775','#9158bc','#c694fc','#f4e3ff'],
  lemon:  ['#d76021','#ffab33','#ffdd50','#fff9ad'],
  white:  ['#b988a6','#ecbed1','#fff1e9','#fffef9'],
  sky:    ['#254d98','#458ad5','#70d7ff','#ddffff'],
  dew:    ['#3089c7','#70c6fb','#b4faff','#ffffff'],
  cranberry:['#780d2b','#bf1536','#f53644','#ff988a'],
  pine:   ['#065251','#0a866a','#11b281','#91f2ba'],
  leaf:   ['#0e5c4c','#38a64e','#7dda66','#defca1'],
  ginger: ['#6c2e34','#ac6046','#d78c59','#ffcf98'],
  snow:   ['#926b96','#d7bfd0','#fffdf0','#ffffff'],
  night:  ['#1a1539','#302858','#504b80','#7873af'],
  ink:    ['#07152b','#102039','#24314b','#3d5267']
};
const rgb = str => new T.Vector3(...[1,3,5].map(i=>parseInt(str.slice(i,i+2),16)/255));

function grainTexture() {
  const size=256, pixels=new Uint8Array(size*size*4), rand=seeded(9128);
  for(let i=0;i<pixels.length;i+=4) {
    pixels[i]=255*rand(); pixels[i+1]=255*rand();pixels[i+2]=255*rand();pixels[i+3]=255;
  }
  const t=new T.DataTexture(pixels,size,size);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;t.minFilter=T.LinearMipMapLinearFilter;t.needsUpdate=true;
  return t;
}

// Round the back of each foot into its attachment with a smooth, one-sided
// stretch. The inverse transpose of that stretch keeps the lighting continuous
// while the foot rolls. Both graphics paths use the same deformation.
const plushHeel = /* glsl */ `
  #ifdef FOOT
    uniform vec3 heel;
    void tuck(inout vec3 p,inout vec3 n){
      float a=dot(p,heel);
      float t=clamp((a-.14)/.86,0.,1.);
      float gradient=(.56*6./.86)*t*(1.-t);
      p+=heel*(.56*t*t*(3.-2.*t));
      n-=heel*(dot(n,heel)*gradient/(1.+gradient));
    }
  #endif
`;
// The belly shades the inner side of a foot, even as the heel rolls away
// from the floor. Use the same contact axis as the squish. In the compact
// shader this costs one dot product per vertex and no extra render pass.
const heelLight = /* glsl */ `
  #ifdef FOOT
    float underBelly(vec3 pos){
      return 1.-.33*smoothstep(-.095,1.04,dot(pos,heel));
    }
  #endif
`;
// Press in the soft part of each cheek and push a little volume upward.
// The roots of the fleece move with the skin. Leave the eyes, lips and
// their glints alone, even at full pressure.
const squish = /* glsl */ `
  #ifdef BODY
    uniform float pinch,puff;
    void dimples(inout vec3 pos,inout vec3 n){
      if(puff>0. && abs(pos.x)>.43 && pos.z>0.){
        float side=sign(pos.x),x=abs(pos.x),y=pos.y+.038;
        float air=puff*smoothstep(.43,.68,x)*smoothstep(.0,.39,pos.z)
          *(1.-smoothstep(.015,.32,abs(y)));
        pos.x+=side*.093*air;
        pos.z+=.084*air;
        n.y+=1.38*y*air;
      }
      if(pinch>0. && abs(pos.x)>.37 && pos.z>-.17){
        float x=abs(pos.x),y=pos.y+.028;
        float mask=pinch*smoothstep(.37,.679,x)*smoothstep(-.21,.38,pos.z);
        float dent=mask*(1.-smoothstep(.0,.388,abs(y)));
        float cheek=mask*(1.-smoothstep(0.,.39,abs(x-.719)));
        pos.x-=sign(pos.x)*.177*dent;
        pos.y+=.057*dent;
        pos.z+=.124*cheek*(1.-smoothstep(.0,.26,abs(y)));
        n.y+=1.36*cheek*y;
        n.x+=1.83*sign(pos.x)*cheek*(x-.671);
      }
    }
  #endif
`;
// Each toe belongs to the same batched print. Curl the individual pads
// along the rounded sole so they stay in contact without extra draw calls.
const beans = /* glsl */ `
  #ifdef TOES
    attribute float toe;
    uniform vec3 wiggle;
    void curl(inout vec3 pos){
      if(toe>0.){
        float shift=toe<1.5?wiggle.x:toe<2.5?wiggle.y:wiggle.z;
        pos.y+=shift;
        pos.z-=shift*.43;
      }
    }
  #endif
`;
const coat = /* glsl */ `
  uniform float pile;
  #ifdef FLAKE
    #ifdef SLEEVE
      attribute float section;
      uniform vec3 startPaw,endPaw,bendPaw,reference;
      uniform vec2 radii;
    #endif
    void comb(inout vec3 pos,inout vec3 n){
      float soft=1.;
      #ifdef SLEEVE
        // The same local frame and quadratic centreline as Limb.bend.
        // Only five short uniforms change, never the fibre buffer.
        float t=section;
        vec3 axis=normalize(endPaw-startPaw+(4.-8.*t)*bendPaw);
        vec3 u=normalize(cross(reference,axis));
        mat3 basis=mat3(u,axis,cross(axis,u));
        vec3 center=mix(startPaw,endPaw,t)+4.*t*(1.-t)*bendPaw;
        float rad=mix(radii.x,radii.y,t)*(1.-.035*sin(3.141593*t));
        n=basis*n;
        pos=center+basis*pos*rad;
        soft=.874-.57*smoothstep(.72,1.,t);
        soft*=1.-.88*smoothstep(.71,.95,n.z)*smoothstep(.75,.98,t);
      #endif
      #ifdef FOOT
        soft=3.38*(1.-.95*smoothstep(.62,.819,pos.z));
      #endif
      #ifdef BODY
        float nearFace=(1.-smoothstep(.48,.78,abs(pos.x)))*
          (1.-smoothstep(.314,.548,abs(pos.y-.048)))*smoothstep(.32,.54,pos.z);
        soft=1.-.946*nearFace;
      #endif
      pos+=n*soft*uv.y*pile*(.009+.017*uv.x*uv.x*uv.x);
    }
  #endif
`;
const vertex = /* glsl */ `
  ${beans}
  ${plushHeel}
  ${squish}
  ${coat}
  varying vec3 vN, vP, vWorld;
  varying vec2 vUV;
  void main() {
    vec3 pos=position,norm=normal;
    #ifdef FLAKE
      comb(pos,norm);
    #endif
    #ifdef TOES
      curl(pos);
    #endif
    #ifdef BODY
      dimples(pos,norm);
    #endif
    #ifdef FOOT
      tuck(pos,norm);
    #endif
    vN=normalize(normalMatrix*norm);
    #ifdef BODY
      vP=position;
    #else
      vP=pos;
    #endif
    vWorld=(modelMatrix*vec4(pos,1.)).xyz;
    vUV=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }
`;
const lighting = /* glsl */ `
  uniform float dusk;
  uniform vec3 tint;
  vec3 finishColor(vec3 lit,vec3 N) {
    vec3 n=lit*vec3(.62,.67,.91)+vec3(.06,.018,.09);
    n+=vec3(.13,.14,.24)*smoothstep(.42,.95,dot(N,vec3(.65,.7,.1)));
    return mix(lit,n,dusk)+tint*.11;
  }
`;

const details = /* glsl */ `
  float spot(vec2 p,vec2 origin,vec2 size){return length((p-origin)/size);}
  vec3 cheeks(vec3 color,vec3 vP,vec3 shine,float blush,float nd,float noise) {
    vec2 p=vec2(abs(vP.x),vP.y);
    if(vP.z>.20){
      // Tiny temple speckles, blush and reflected light on each cheek.
      float spots=min(spot(p,vec2(.842,.355),vec2(.036,.043)),
                      min(spot(p,vec2(.77,.445),vec2(.042,.051)),spot(p,vec2(.746,.335),vec2(.021,.024))));
      color=mix(color,shine,(1.-smoothstep(.82,1.,spots))*.35);
      vec2 cp=p-vec2(.664,-.016);
      cp.y-=cp.x*.084;
      float cheek=length(cp/vec2(.177,.117));
      float hot=exp(-cheek*cheek*.74)*blush;
      vec3 cheekColor=mix(vec3(.98,.395,.57),vec3(1.,.72,.72),smoothstep(-.16,.16,cp.y+nd*.051));
      color=mix(color,vec3(.99,.48,.6),hot*.6);
      color=mix(color,cheekColor,(1.-smoothstep(.69,1.09,cheek+noise*.1))*(.74+.2*blush));
      float glimmer=length((cp-vec2(-.045,.049))/vec2(.051,.025));
      color=mix(color,vec3(1.,.92,.88),.51*(1.-smoothstep(0.,1.,glimmer)));
      float glimmer2=length((cp-vec2(.036,.049))/vec2(.018,.014));
      color=mix(color,vec3(1.,.94,.92),.54*(1.-smoothstep(.2,1.,glimmer2)));
    }
    return color;
  }
`;

// On a small render the mouth fits into a few dozen pixels. Evaluate the
// two symmetric cubic Beziers directly on the moving cheek, avoiding a
// separate canvas upload and draw call per frame of speech or singing.
const smile = /* glsl */ `
  uniform vec4 mouthShape,lipShape;
  uniform float lick;
  float ellipse(vec2 p,vec2 radii,float angle,float aa){
    p=mat2(1.,angle,-angle,1.)*p;
    return 1.-smoothstep(-aa,aa,(length(p/radii)-1.)*min(radii.x,radii.y));
  }
  vec3 expression(vec3 base,vec2 at,float aa){
    float w=mouthShape.x,d=mouthShape.y,stroke=lipShape.x;
    float curve=lipShape.y,crying=lipShape.z;
    vec2 p=vec2(477.612*at.x,15.277-477.193*at.y-lipShape.w);
    // Each arch has x(t)=w*t*(k+(1-k)*t*t), y(t)=height*(1-t*t).
    // Solve for both t's together, then use the slopes to round the edges.
    float x=abs(p.x),f=min(x/w,1.);
    vec2 k=vec2(1.155,1.245+.33*crying),h=mouthShape.zw*.75;
    vec2 t=f*(1.-(k-1.)*(1.-f*f)*.84);
    // Relax along the tangents to find the nearest point on each lip.
    // Clamping to the span makes a round cap at each corner.
    for(int i=0;i<3;i++){
      vec2 b=(1.-k)*t*t;
      vec2 dx=w*(k+3.*b),dy=-2.*h*t;
      vec2 xx=x-w*t*(k+b),yy=p.y-h*(1.-t*t);
      t=clamp(t+(xx*dx+yy*dy)/max(vec2(1.),dx*dx+dy*dy),0.,1.);
    }
    vec2 b=(1.-k)*t*t;
    vec2 dx=w*(k+3.*b),dy=-2.*h*t;
    vec2 xx=x-w*t*(k+b),yy=p.y-h*(1.-t*t);
    vec2 dist=sqrt(xx*xx+yy*yy);
    vec2 signAt=sign(xx*dy-yy*dx);
    float edge=max(dist.x*signAt.x,-dist.y*signAt.y);
    float outline=min(min(dist.x,dist.y),x<w?edge:1000.)-stroke;
    vec3 fill=mix(vec3(.106,.082,.173),vec3(.447,.157,.267),clamp(p.y/max(1.,d+curve),0.,1.));
    if(d>15.04&&crying<.34){
      float pink=ellipse(p-vec2(4.,curve*.56+d*.95),vec2(w*.64,d*.43),.10,aa);
      float gleam=ellipse(p-vec2(-10.,curve*.56+d*.68),vec2(14.,6.),.2,aa);
      fill=mix(fill,vec3(1.,.51,.588),pink);
      fill=mix(fill,vec3(1.,.702,.686),gleam);
    }
    float inside=(1.-smoothstep(-aa,aa,edge))*(1.-smoothstep(w-aa,w+aa,x));
    vec3 ink=mix(vec3(.071,.129,.224),fill,inside);
    vec3 col=mix(base,ink,1.-smoothstep(-aa,aa,outline));
    if(lick>.015){
      vec2 q=p-vec2(0.,curve*.63+d*.47);
      vec2 r=vec2(38.,73.5)*lick;
      float tongue=max((length(q/r)-1.)*r.x,-q.y-9.*(1.-q.x*q.x/(r.x*r.x)));
      float fold=length(vec2(q.x,q.y-clamp(q.y,2.,max(2.,22.*lick))))-2.5;
      vec3 rose=mix(vec3(1.,.553,.635),vec3(.878,.376,.502),1.-smoothstep(-aa,aa,fold));
      if(q.y>=0.)col=mix(col,vec3(.596,.18,.333),1.-smoothstep(2.5-aa,2.5+aa,tongue));
      col=mix(col,rose,1.-smoothstep(-aa,aa,tongue));
    }
    return col;
  }
`;

// For small screens, calculate the broad pools of coloured light once per
// vertex. Keep the face, glints and blush sharp at the final pixel resolution.
const lightVertex = /* glsl */ `
  ${beans}
  ${plushHeel}
  ${squish}
  ${heelLight}
  varying vec3 vPaint;
  #if defined(BODY) || defined(LIMB)
    varying vec3 coatUV;
  #endif
  #ifdef PAINT
    attribute vec4 baseColor, middleColor, topColor, glossColor;
  #else
    uniform vec3 low,mid,high,shine;
    uniform float glaze;
  #endif
  #ifdef BODY
    uniform vec4 joints[8];
    varying vec3 vLocal;
    varying float vLight;
  #endif
  uniform float air;
  uniform vec3 center;
  ${lighting}
  void main(){
    #ifdef PAINT
      vec3 low=baseColor.rgb,mid=middleColor.rgb,high=topColor.rgb,shine=glossColor.rgb;
      float glaze=glossColor.a*1.25;
    #endif
    vec3 pos=position,norm=normal;
    #if defined(BODY) || defined(LIMB)
      coatUV=vec3(uv,1.);
      #ifdef FOOT
        coatUV.z=1.-.59*smoothstep(.53,.916,pos.z);
      #elif defined(LIMB)
        coatUV.z=1.-.54*smoothstep(.673,.92,uv.y);
      #endif
    #endif
    #ifdef TOES
      curl(pos);
    #endif
    #ifdef BODY
      dimples(pos,norm);
    #endif
    #ifdef FOOT
      tuck(pos,norm);
    #endif
    vec3 N=normalize(normalMatrix*norm);
    vec3 world=(modelMatrix*vec4(pos,1.)).xyz;
    vec3 L=normalize(vec3(-.55,.78,.62));
    float nd=dot(N,L);
    vec3 color=mix(low,mid,smoothstep(-.86,.19,nd));
    color=mix(color,high,smoothstep(-.28,.96,nd));
    color=mix(color,shine,smoothstep(.66,1.08,nd)*.45);
    float under=1.-smoothstep(-.06,.31,world.y+air);
    float ao=.63*under;
    #ifdef BODY
      float hand=min(distance(world,joints[0].xyz),distance(world,joints[1].xyz));
      ao+=.381*(1.-smoothstep(.105,.351,hand));
      vLocal=position;vLight=nd;
    #endif
    #ifdef CREST
      ao+=.39*(1.-smoothstep(.05,.52,uv.y));
    #endif
    #ifdef LIMB
      ao+=(1.-smoothstep(.68,1.19,distance(world,center)))*.55;
    #endif
    float rim=max(0.,dot(N,normalize(vec3(.69,.45,-.58))));
    float rimL=max(0.,dot(N,normalize(vec3(-.8,.47,-.35))));
    float edge=1.-clamp(N.z,0.,1.);
    color+=vec3(.24,.09,.126)*smoothstep(.39,1.,-N.y)*(.96-.63*under);
    color+=vec3(.51,.35,.245)*rim*rim+vec3(.086,.128,.16)*rimL*rimL*rimL;
    color+=edge*edge*mix(vec3(.14,.145,.13),vec3(.43,.33,.25),smoothstep(-.47,.69,N.y));
    color=mix(color,color*vec3(.52,.61,.68)+low*.10,clamp(ao,0.,1.));
    float spec=smoothstep(.89,1.,dot(N,normalize(L+vec3(0.,0.,1.))));
    color+=spec*spec*glaze*vec3(.25,.23,.21);
    #ifdef FOOT
      color*=underBelly(pos);
    #endif
    vPaint=finishColor(color,N);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }
`;
const lightSurface = /* glsl */ `
  varying vec3 vPaint;
  #if defined(BODY) || defined(LIMB)
    varying vec3 coatUV;
    uniform sampler2D grain;
    uniform float pile;
  #endif
  #ifdef BODY
    varying vec3 vLocal;
    varying float vLight;
    uniform vec3 shine;
    uniform float blush,dusk;
    ${details}
    ${smile}
  #endif
  void main(){
    vec3 color=vPaint;
    #if defined(BODY) || defined(LIMB)
      #ifdef BODY
        vec2 scale=vec2(1.67,.839);
      #else
        vec2 scale=vec2(.408,.314);
      #endif
      vec2 fur=texture2D(grain,coatUV.xy*scale).rg-.5;
      color+=coatUV.z*(.037+.083*pile)*(fur.x+.527*fur.y);
    #endif
    #ifdef BODY
      float aa=clamp(253.*fwidth(vLocal.y),.7,7.);
      if(abs(vLocal.x)<.31 && abs(vLocal.y+.056)<.29 && vLocal.z>.48){
        color=expression(color,vLocal.xy,aa);
      }
      if(abs(vLocal.x)>.23 && abs(vLocal.y)<.53 && vLocal.z>.2){
        vec3 face=cheeks(color,vLocal,shine,blush,vLight,0.);
        color+=(face-color)*(1.-.24*dusk);
      }
    #endif
    gl_FragColor=vec4(color,1.);
  }
`;

const surface = /* glsl */ `
  varying vec3 vN, vP, vWorld;
  varying vec2 vUV;
  uniform vec3 low,mid,high,shine;
  uniform vec4 joints[8];
  uniform vec3 center;
  uniform sampler2D grain;
  uniform float blush,air,fuzziness,glaze,pile;
  uniform bool simple;
  #ifdef FOOT
    uniform vec3 heel;
  #endif
  ${heelLight}
  ${lighting}
  ${details}
  float shade(int i,float expand) {
    vec4 c=joints[i];
    float d=distance(vWorld,c.xyz)-c.w;
    return 1.-smoothstep(-.081,expand,d);
  }
  void main() {
    vec3 N=normalize(vN);
    float edge=pow(1.-clamp(N.z,0.,1.),2.3);
    vec3 L=normalize(vec3(-.55,.78,.62));
    vec3 R=normalize(vec3(.69,.45,-.58));
    float nd=dot(N,L);
    // Flocked, velvety finish with fine fibres fixed to the surface.
    #ifdef LIMB
      #ifdef FOOT
        float nap=1.-.63*smoothstep(.53,.916,vP.z);
      #else
        float nap=1.-.57*smoothstep(.674,.91,vUV.y);
      #endif
      float noise=(texture2D(grain,vUV*vec2(.76,.53)).b-.5)*nap*(.261+.791*pile);
    #else
      float flock=texture2D(grain, vUV*vec2(4.,2.)).r-.5;
      float weave=simple?0.:texture2D(grain,vUV*vec2(1.7,.85)+.43).g-.5;
      float noise=(flock*.84+weave*.50)*fuzziness;
      #ifdef BODY
        noise*=.261+.791*pile;
      #endif
    #endif
    nd+=noise*.14;
    vec3 color=mix(low,mid,smoothstep(-.86,.19,nd));
    color=mix(color,high,smoothstep(-.28,.96,nd));
    color=mix(color,shine,smoothstep(.66,1.08,nd)*.45);
    float ao=0.;
    #ifdef BODY
      // Keep contact close to the fleece. In a seated pose the arms,
      // cheeks and feet overlap in projection but share the same light.
      float arm=max(shade(0,.173),shade(1,.173));
      if(simple)ao=arm*.428;
      else {
        arm=max(arm,max(shade(2,.192),shade(3,.192)));
        float foot=max(shade(4,.195),shade(5,.195));
        float eye=max(shade(6,.141),shade(7,.141));
        ao=max(.449*arm,max(.388*foot,.201*eye));
      }
      ao+=.22*smoothstep(.885,1.06,vP.y)*(1.-smoothstep(.12,.52,abs(vP.z)));
      color=cheeks(color,vP,shine,blush,nd,noise);
    #endif
    #ifdef CREST
      ao+=.39*(1.-smoothstep(.05,.52,vUV.y));
    #endif
    #ifdef LIMB
      ao+=(1.-smoothstep(.68,1.19,distance(vWorld,center)))*.55;
    #endif
    float under=1.-smoothstep(-.06,.31,vWorld.y+air);
    ao+=.63*under;
    float rim=max(0.,dot(N,R));
    float rimL=pow(max(0.,dot(N,normalize(vec3(-.8,.47,-.35)))),3.);
    vec3 bounce=vec3(.24,.09,.126)*smoothstep(.39,1.,-N.y)*(.96-.63*under);
    color+=bounce;
    color+=vec3(1.0,.69,.49)*pow(rim,2.1)*.52+vec3(.43,.64,.8)*rimL*.2;
    color+=edge*mix(vec3(.28,.29,.26),vec3(.85,.66,.5),smoothstep(-.47,.69,N.y))*.57;
    color=mix(color,color*vec3(.52,.61,.68)+low*.10,clamp(ao,0.,1.));
    color+=pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),27.)*glaze*vec3(.25,.23,.21);
    color+=noise*.09;
    #ifdef FOOT
      color*=underBelly(vP);
    #endif
    #ifdef FLAKE
      color+=(.094*vUV.y-.048+.136*(vUV.x-.5))*min(1.44,.63+.369*pile);
    #endif
    gl_FragColor=vec4(finishColor(color,N),1.);
  }
`;

const eye = /* glsl */ `
  varying vec3 vN,vP;
  uniform vec2 gaze;
  uniform float glint,aperture,curve,dew;
  ${lighting}
  float disc(vec2 p,vec2 center,vec2 scale) {
    float d=length((p-center)/scale);return 1.-smoothstep(.92,1.02,d);
  }
  void main(){
    vec3 n=normalize(vN);
    vec2 p=vP.xy;
    // Each lid slides across the sphere. The pupil and glints keep their shape.
    float extent=sqrt(max(0.,1.-p.x*p.x));
    float fold=curve*(.21-.88*p.x*p.x)*extent;
    float top=mix(fold,extent,min(1.,aperture));
    float bottom=mix(fold,-extent,min(1.,aperture*1.36));
    if(aperture<.999&&(p.y>top||p.y<bottom)) discard;
    vec2 a=p-gaze;
    float rim=length(p);
    vec3 shade=mix(vec3(.037,.045,.112),vec3(.09,.065,.13),smoothstep(.0,.8,p.y));
    vec3 iris=mix(vec3(.07,.17,.29),vec3(.21,.62,.65),smoothstep(.1,.84,-p.y));
    float d=length(a);
    float crescent=(1.-smoothstep(.74,.93,rim))*smoothstep(.53,.73,d)*smoothstep(-.02,.57,-a.y);
    shade=mix(shade,iris,crescent);
    shade+=vec3(.16,.15,.23)*pow(max(0.,dot(n,normalize(vec3(.18,.84,.59)))),6.);
    shade+=vec3(.06,.1,.13)*pow(1.-max(0.,n.z),3.);
    vec2 c=vec2(-.31,.37)+gaze*.3;
    float glow=exp(-13.*dot(p-c,p-c));
    shade+=glow*vec3(.39,.39,.33);
    float mask=disc(p,c,vec2(.264,.243)*glint);
    mask+=disc(p,vec2(.282,.099)+gaze*.36,vec2(.104,.095));
    shade=mix(shade,vec3(1.,.989,.94),min(1.,mask));
    shade+=disc(p,vec2(-.19,-.66)+gaze*.35,vec2(.066,.048))*.6;
    shade=mix(shade,vec3(.045,.048,.118),smoothstep(.915,1.,rim)*.66);
    if(dew>.01){
      float pool=p.y+.74-.221*p.x*p.x+.074*dew;
      shade=mix(shade,vec3(.54,.845,1.),dew*(1.-smoothstep(-.02,.054,pool))*.74);
      float waterline=(1.-smoothstep(.014,.075,abs(pool)))*(1.-smoothstep(.54,.823,abs(p.x)));
      shade+=dew*(waterline*vec3(.49,.695,.702)+.78*disc(p,vec2(.473,-.396),vec2(.149,.111)));
    }
    float lid=min(top-p.y,p.y-bottom);
    shade=mix(vec3(.045,.048,.1),shade,min(smoothstep(.22,.77,aperture),smoothstep(0.,.065,lid)));
    gl_FragColor=vec4(mix(finishColor(shade,n),shade,.68),1.);
  }
`;

export function materials() {
  const global={
    pile:{value:1},
    mouthShape:{value:new T.Vector4()},lipShape:{value:new T.Vector4()},lick:{value:0},
    simple:{value:false},grain:{value:grainTexture()},joints:{value:Array.from({length:8},()=>new T.Vector4())},
    center:{value:new T.Vector3()},glint:{value:1},
    pinch:{value:0},puff:{value:0},dusk:{value:0},tint:{value:new T.Vector3()},blush:{value:.67},air:{value:0},dew:{value:0}
  };
  const shared=new Map(),dyes=new Map();
  // Reuse material programs across the whole wardrobe. Only repaint a
  // swatch on a change, never while animating the pet.
  function tint(key,material){
    if(!dyes.has(key))dyes.set(key,{materials:[]});
    dyes.get(key).materials.push(material);
    return material;
  }
  function dress(look=original){
    for(const [key,dye] of dyes){
      const name=look[key];
      if(dye.name===name)continue;
      dye.name=name;
      const tones=palette[name].map(rgb);
      for(const m of dye.materials){
        const {low,mid,high,shine}=m.uniforms;
        low.value=tones[0];mid.value=tones[1];high.value=tones[2];shine.value=tones[3];
      }
    }
  }
  let fast=false;
  function setLighting(mat){
    const light=mat.defines.PAINT||fast&&!mat.defines.EYE&&!mat.defines.FLAKE;
    mat.vertexShader=light?lightVertex:vertex;
    mat.fragmentShader=light?lightSurface:mat.defines.EYE?eye:surface;
    mat.needsUpdate=true;
  }
  function detail(compact){
    if(compact===fast)return;
    fast=compact;
    for(const mat of shared.values()){
      if(!mat.defines.PAINT&&!mat.defines.EYE&&!mat.defines.FLAKE)setLighting(mat);
    }
  }
  function toy(name='lagoon',kind='',soft=1,gloss=.18,slot=''){
    const key=[name,kind,soft,gloss,slot].join('/');
    if(kind!=='EYE'&&shared.has(key))return shared.get(key);
    const [low,mid,high,shine]=palettes[name].map(rgb);
    const mat=new T.ShaderMaterial({
      defines:Object.fromEntries(kind.split(' ').filter(Boolean).map(k=>[k,1])),
      uniforms:{...global,aperture:{value:1},curve:{value:1},low:{value:low},mid:{value:mid},high:{value:high},shine:{value:shine},fuzziness:{value:soft},glaze:{value:gloss}},
      side:kind.includes('FLAKE')?T.DoubleSide:T.FrontSide
    });
    if(mat.defines.FOOT)mat.uniforms.heel={value:new T.Vector3()};
    if(mat.defines.EYE)mat.uniforms.gaze={value:new T.Vector2()};
    if(mat.defines.TOES)mat.uniforms.wiggle={value:new T.Vector3()};
    if(mat.defines.SLEEVE)Object.assign(mat.uniforms,{
      startPaw:{value:null},endPaw:{value:null},bendPaw:{value:null},reference:{value:null},radii:{value:new T.Vector2()}
    });
    setLighting(mat);
    shared.set(key,mat);
    return mat;
  }
  return {toy,global,detail,dress,tint};
}
