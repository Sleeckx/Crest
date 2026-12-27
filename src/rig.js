import {settleFeet} from './feet.js';
import {sin,cos,sqrt,mix,clamp,max,abs,ramp,min} from './math.js';

// Local belly space to the feet's coordinate system (both share the spin pivot).
export function bellyPoint(p,x,y,z) {
  const cz=cos(p.tilt),sz=sin(p.tilt),cx=cos(p.pitch),sx=sin(p.pitch),cy=cos(p.turn),sy=sin(p.turn);
  const a=x*p.width*cz-y*p.height*sz,b=x*p.width*sz+y*p.height*cz,c=z*(1+(p.width-1)*.52);
  const front=sx*b+cx*c;
  return [a*cy+front*sy+p.bend,b*cx-c*sx+p.bodyY,front*cy-a*sy];
}
function raise(p,v,d) {
  v[0]+=d*cos(p.pitch)*sin(p.tilt)/p.width;
  v[1]+=d*cos(p.pitch)*cos(p.tilt)/p.height;
  v[2]-=d*sin(p.pitch)/(1+(p.width-1)*.52);
}

export const pointOn=(arm,t)=>arm.a.map((v,k)=>mix(v,arm.b[k],t)+arm.c[k]*4*t*(1-t));
// The mitt print sits on the front of the round paw, past the arm tip.
export const padDepth=arm=>arm.b[2]+arm.r1-.006;
export const padScale=(p,i)=>clamp((p.paws[i]-.45)*2.1)*clamp((p.arms[i].b[1]+.307)*8.55);
export function forearm(p,i) {
  const s=i===0?-1:1, b=p.hands[i].slice();
  const reach=ramp(.71,1.255,abs(b[0]));
  // A soft shoulder rolls with the reach. On a high wave the shoulder
  // rises on the flank instead of stretching the forearm like elastic.
  const roll=ramp(-.205,.346,b[1])*ramp(.68,1.08,abs(b[0]));
  const a=[s*(.793+.081*reach+.03*roll),-.249+.142*reach+.173*roll,.386-.028*reach+.021*roll];
  // Paws travel outside the line of headwear on overhead reaches.
  const clearance=p.hat==='phones'?1.457:p.hat==='plain'?1.21:1.346;
  const raised=ramp(.015,.429,b[1])*ramp(.718,1.032,abs(b[0]));
  b[0]=s*mix(abs(b[0]),max(clearance,abs(b[0])),raised);
  // Ease in the extra depth just before the paw passes the frame.
  // The plush reach crosses both edges of this clearance zone.
  if(p.hat==='glasses'&&b[2]>.778&&abs(b[0])<.83)
    b[2]+=.142*ramp(-.397,-.081,b[1])*(1-ramp(1.11,1.284,b[2]))*
      ramp(.778,.838,b[2])*(1-ramp(.77,.83,abs(b[0])));
  // Keep the paws clear of headwear and limit vertical extension. When
  // reaching in front of the belly the elbow follows the paw inwards.
  const across=b[0]-a[0];
  if(b[1]>.165&&abs(b[0])>.71){
    const high=sqrt(max(.104,.659**2-across*across))/max(1,p.height);
    b[1]=min(b[1],a[1]+high);
  }
  const inward=clamp((abs(across)-.49)*1.12);
  a[0]-=s*inward*.286;
  a[2]+=inward*.228;
  const lift=max(0,(b[1]-a[1])*.436),cover=clamp((b[2]-.51)/.51);
  const c=[s*(.087+p.elbows[i]+.01*reach-.034*roll),-.021-lift*.186,.067*cover];
  return {a,b,c,r0:.155,r1:.177+p.paws[i]*.022};
}
export function armRadius(p,arm,t){
  const reach=4*t*(1-t);
  return mix(arm.r0,arm.r1,t)*(1-.029*reach)*max(p.height,p.width,1);
}

// Solve a conservative swept capsule against each round foot. The check is applied
// after blending so crossing between two individually safe poses is also safe.
export function footClearance(p,arm,i,samples=16) {
  // Transform the quadratic once. Its curvature is a direction, so the
  // belly's translation only applies to the two endpoints.
  const a=bellyPoint(p,...arm.a),b=bellyPoint(p,...arm.b),c=bellyPoint(p,...arm.c);
  c[0]-=p.bend;c[1]-=p.bodyY;
  const f=p.feet[i];
  const radius=.327+.098*p.footShape[i].squash;
  let lift=0;
  for(let k=0;k<=samples;k++){
    const t=k/samples,h=4*t*(1-t);
    const dx=mix(a[0],b[0],t)+c[0]*h-f[0];
    const y=mix(a[1],b[1],t)+c[1]*h;
    const dz=mix(a[2],b[2],t)+c[2]*h-f[2],r=armRadius(p,arm,t)+radius;
    const required=r*r-dx*dx-dz*dz;
    if(required>0)lift=max(lift,f[1]+sqrt(required)-y);
  }
  return lift;
}
function bellyLocal(p,x,y,z){
  const u=x-p.bend,v=y-p.bodyY;
  const ax=u*cos(p.turn)-z*sin(p.turn),az=u*sin(p.turn)+z*cos(p.turn);
  const ay=v*cos(p.pitch)+az*sin(p.pitch),depth=az*cos(p.pitch)-v*sin(p.pitch);
  return [(ax*cos(p.tilt)+ay*sin(p.tilt))/p.width,
    (ay*cos(p.tilt)-ax*sin(p.tilt))/p.height,depth/(1+(p.width-1)*.52)];
}
function guitarArm(p,arm,i){
  const g=p.guitar,w=g.reach;
  // Keep the shoulder seam fixed on each side of the belly. Only the
  // wrists follow the strings. The elbows clear the rim and neck.
  const shoulder=i?[.848,-.087,.41]:[-.804,-.195,.465];
  const c=cos(g.angle),s=sin(g.angle);
  const x=i?.52*g.fret+.836:-.245,y=i?-.32:.554+.076*g.stroke;
  const mid=bellyLocal(p,g.x+x*c-y*s,g.y+x*s+y*c,g.z+(i?-.048:.123));
  for(let k=0;k<3;k++){
    arm.a[k]=mix(arm.a[k],shoulder[k],w);
    arm.c[k]=mix(arm.c[k],mid[k]-.5*(arm.a[k]+arm.b[k]),w);
  }
  arm.r0=mix(arm.r0,.137,w);
  arm.r1=mix(arm.r1,.157,w);
}
// The toy follows a curved path around the hip at its full size.
export function plushPoint(p){
  const u=p.collect,s=p.toySide,arc=ramp(.306,.992,u);
  const reach=ramp(0,.387,u),lift=ramp(.04,.565,u);
  const offer=p.offer||0;
  const place=bellyPoint(p,s*(.068-.079*offer),-.544+.016*p.snug+(p.offerY||0),1.096-.02*p.snug+.034*offer);
  const slip=p.slip||0;
  place[0]-=s*.235*slip;
  place[1]-=.053*slip;
  place[2]+=.062*slip;
  // Lift it over the toes and ease it into the crook of the other paw.
  const x=mix(.485,1.311,reach)*s,y=.404+.392*lift;
  const carry=ramp(.26,.65,u);
  return {x:mix(x,place[0],arc),y:mix(y,place[1],arc)+.083*sin(arc*Math.PI)+.106*carry,
    z:mix(mix(-.51,1.013,ramp(.144,.558,u)),place[2],arc),
    tilt:mix(-s*(.19+.327*lift),p.tilt*.68-s*.083+s*.418*slip,arc)};
}
export function solveRig(p) {
  if(p.arms)return p;
  settleFeet(p);
  p.arms=[];
  if(p.plush>.005){
    p.hands=p.hands.slice();
    const toy=plushPoint(p);
    p.friend=toy;
    const hand=p.toySide>0?1:0;
    const lift=ramp(.142,.489,p.collect)*(1-ramp(.568,.889,p.collect));
    const grip=bellyLocal(p,toy.x+p.toySide*.174,toy.y-.161,toy.z+.124);
    p.hands[hand]=p.hands[hand].map((v,j)=>mix(v,grip[j],lift));
    // Keep both paws on the sides of the plush with the lower paw
    // cupping its feet. The toy's button eyes stay visible in the crook.
    for(let i=0;i<2;i++){
      const side=i?1:-1,near=side===p.toySide;
      const weight=ramp(near?.541:.668,1,p.collect);
      const {slip=0,scoop=0}=p,loose=slip*(1-scoop);
      const x=side*(.282-.042*p.snug+(near?.147*loose:.055*slip-.096*scoop));
      const y=near?-.068+.021*loose:-.128+.056*slip-.021*scoop;
      const paw=bellyLocal(p,toy.x+x*cos(toy.tilt)-y*sin(toy.tilt),
        toy.y+x*sin(toy.tilt)+y*cos(toy.tilt),toy.z+(near?.111:.252));
      p.hands[i]=p.hands[i].map((v,j)=>mix(v,paw[j],weight));
    }
  }
  if(p.paddle){
    const {i,x,y,z,reach}=p.paddle;
    const target=bellyLocal(p,x,y-p.air,z);
    p.hands=p.hands.slice();
    p.hands[i]=p.hands[i].map((v,k)=>mix(v,target[k],reach));
  }
  if(p.targets){
    // Invert the belly transform and keep the pick or stick at the paw tip.
    for(const [i,[x,y,z]] of p.targets.entries()){
      const target=bellyLocal(p,x,y,z);
      p.hands[i]=p.hands[i].map((k,j)=>mix(k,target[j],p.guitar?.reach??p.instrumentScale));
    }
  }
  const wrap=p.plush?(p.hat==='glasses'?ramp(.718,.984,p.collect):ramp(.6,.941,p.collect)):0;
  for(let i=0;i<2;i++){
    const arm=forearm(p,i);
    if(p.belowFrames&&p.hat==='glasses'&&!p.phone&&!p.targets&&!p.prop&&!p.paddle&&!p.mic){
      // Round the outside of the frame with the elbow before bringing
      // the paw across the front of the cheek. Keep high waves free.
      const {a,b,c}=arm,side=i?1:-1;
      // The reaching paw rounds the lens, goes back for the plush,
      // then sweeps forward again before both elbows curl to hug it.
      const fetch=p.plush&&p.toySide===side;
      const front=fetch?1-ramp(.195,1,p.plush)*(1-ramp(.327,.52,p.collect)):1-ramp(.912,1.169,abs(b[0]));
      const tuck=p.belowFrames*(1-wrap)*front*(p.gift?ramp(.46,.817,b[2]):1);
      a[0]=mix(a[0],side*.897,tuck);
      a[1]=mix(a[1],-.147,tuck);
      a[2]=mix(a[2],.443,tuck);
      // Foreshorten the far arm through a turn, keeping the paw print
      // visible when Crest holds it up for a look.
      b[0]=mix(b[0],side*max(.352-.162*side*p.turn,abs(b[0])),tuck);
      b[1]=mix(b[1],min(b[1],-.296+.132*p.paws[i]),tuck*(fetch?1-ramp(.014,.4,p.plush):1));
      b[2]=mix(b[2],max(b[2],1.193),tuck);
      c[0]=mix(c[0],side*(.314-.234*abs(b[0])),tuck);
      c[1]=mix(c[1],-.027,tuck);
      c[2]=mix(c[2],.307-.19*ramp(.439,.808,abs(b[0])),tuck);
    }
    if((p.prop||p.gift)&&p.hat==='phones'){
      // Duck beneath the ear cup when reaching around the hip, then
      // roll the shoulder forward on the underhand throw.
      const under=ramp(.741,1.093,abs(arm.b[0])),front=ramp(.26,.677,arm.b[2]);
      arm.a[1]=mix(arm.a[1],-.398+.069*front-(p.gift?.038:0),under);
      arm.a[2]+=.176*front*under;
      arm.c[1]-=.092*(1-front)*under;
      arm.c[2]+=.044*under*front;
    }
    // The instrument pose already sits clear of the face. The free wave
    // constraints here would move the grip off the neck or stick.
    if(p.targets||p.paddle?.i===i)arm.b=p.hands[i].slice();
    if(p.guitar)guitarArm(p,arm,i);
    if(p.plush){
      // Curve the elbows in front of the belly and cup the toy from below.
      const side=i?1:-1;
      arm.a[0]-=side*.09*wrap;
      arm.a[2]+=.085*wrap;
      arm.c[0]=mix(arm.c[0],-.032*side,wrap);
      arm.c[1]=mix(arm.c[1],-.113,wrap);
      arm.c[2]+=.153*wrap;
      if(p.hat==='glasses'){
        // Bring the tucked elbow inwards sooner, so the sleeping forearm
        // fits below the frames and over the toes even on the low cheek.
        arm.a[0]-=side*.118*wrap;
        arm.c[0]-=side*.099*wrap;
        arm.c[1]-=.071*wrap;
        arm.c[2]-=.097*wrap;
      }
    }
    if(p.hits){
      const w=p.instrumentScale,side=i?1:-1;
      const [x,y,z]=p.hits[i].front;
      const tangent=bellyLocal(p,p.bend+x,p.bodyY+y,z);
      const reach=p.hits[i].metal;
      const shoulder=[side*(.739+.167*reach),-.202+.128*reach,.47-.158*reach];
      for(let k=0;k<3;k++)arm.a[k]=mix(arm.a[k],shoulder[k],w);
      const a=bellyPoint(p,...arm.a),b=bellyPoint(p,...arm.b);
      const len=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      // End derivative of the curved arm is b-a-4c. Constrain it to
      // the knuckles, including when tilt or squash moves the shoulder.
      for(let k=0;k<3;k++)arm.c[k]=(arm.b[k]-arm.a[k]-len*tangent[k])*.25;
    }
    if(p.striking){
      arm.b[2]=mix(arm.b[2],1.22,p.striking);
      arm.a[1]-=.158*p.striking;
      arm.a[2]+=.12*p.striking;
      arm.c[2]+=.254*p.striking;
    }
    let needed=footClearance(p,arm,i);
    if((p.plush||p.paddle?.i===i)&&needed>.003){
      // Bend the elbow around the near foot so contact with the plush
      // or the duck stays at the tip of the paw.
      const bend=needed*(p.paddle?.reach??ramp(.421,.79,p.collect));
      raise(p,arm.a,bend*.793);
      raise(p,arm.c,bend*(p.paddle?.88:.645));
      needed=footClearance(p,arm,i);
    }
    const padding=clamp(needed*.47,0,.009);
    const shift=needed+padding;
    if(shift>0){
      // When the elbow needs room, bend at the wrist. Translating the whole
      // forearm would lift the paw over the eye on the low side of a lean.
      const desired=arm.b[1],limit=max(desired,-.221),inner=1-ramp(.64,.89,abs(arm.b[0]));
      raise(p,arm.a,shift);raise(p,arm.b,shift);
      if(inner>0&&desired<.06&&arm.b[1]>limit){
        const height=arm.b[1];
        arm.b[1]=mix(height,limit,inner);
        arm.c[1]+=(height-arm.b[1])*.467;
        const remain=footClearance(p,arm,i,20);
        if(remain>0){
          const low=arm.b[1];
          let a=low,b=height;
          for(let j=0;j<5;j++){
            arm.b[1]=(a+b)*.5;
            if(footClearance(p,arm,i,20)>.0001)a=arm.b[1];
            else b=arm.b[1];
          }
          arm.b[1]=b;
        }
      }
    }
    p.arms.push(arm);
  }
  return p;
}

export function projectPoint(p,x,y,z) {
  const [a,b,c]=bellyPoint(p,x,y,z);
  return {x:a*cos(p.spin)+c*sin(p.spin),y:b,z:c*cos(p.spin)-a*sin(p.spin)};
}
