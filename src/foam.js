import {abs,clamp,cos,hypot,max,min,ramp,sin} from './math.js';
import {projectPoint} from './rig.js';

// The renderer and touch tests use the same positions, including a
// rolling waterline, a tilted head and a stretched foam hairstyle.
export function surface(x,t,b){
  return -.366+.088*x*x+.031*sin(x*5.47+t*2.629)+.017*cos(t*4.61-8.78*x)+b.bob*.063*sin(x*3.12-t*12);
}

// Each shape has a distinct silhouette. A row is [x, height, radius] in
// local crown coordinates, painted from the base to the highest tuft.
export const shapes={
  swirl:[[.03,.333,.52],[-.369,.44,.33],[.404,.379,.31],[.118,.649,.394],[-.109,.813,.271],
    [-.124,1.013,.167],[.027,1.105,.107],[.105,1.194,.047]],
  buns:[[-.603,.533,.392],[.603,.533,.392],[-.471,.746,.271],[.471,.746,.271],
    [-.748,.607,.228],[.748,.607,.228],[0,.252,.38],[-.158,.213,.231],[.158,.213,.231]],
  spikes:[[-.516,.426,.296],[.532,.415,.299],[-.319,.68,.236],[.339,.66,.23],[0,.533,.348],
    [0,.894,.24],[0,1.114,.144],[.05,1.283,.072],[-.531,.736,.106],[.573,.73,.106]],
  bunny:[[-.378,.509,.254],[.378,.509,.254],[-.43,.816,.222],[.43,.816,.222],
    [-.478,1.083,.177],[.478,1.083,.177],[0,.213,.39]],
  heart:[[0,.219,.246],[0,.448,.401],[-.212,.592,.374],[.212,.592,.374],[-.318,.811,.309],[.318,.811,.309]]
};

export const lockAt=x=>x<-.221?0:x>.221?2:1;
export function hairFrame(b){
  const p=b.g.pose,o=projectPoint(p,0,.769,.491),t=b.time;
  const amount=ramp(0,.55,b.crown),full=ramp(.073,.986,b.crown);
  const a=1-ramp(0,.45,t-b.lastStyle);
  const spring=b.g.calm?1:1-.091*a*cos(23*(t-b.lastStyle));
  return {x:o.x,y:o.y+p.air-.061,angle:p.tilt,amount,
    w:(.452+.583*amount)*spring,h:.321+.646*full+.05*amount+b.height*full,
    shear:b.bend+(b.g.calm?.21:1)*.05*sin(t*4.623)*b.wiggle};
}
export function tuftRadius(b,soap){
  const age=b.time-soap.at;
  return soap.r*(.64+.57*ramp(0,.16,age)+.071*sin(age*4.5))*(.789+.436*ramp(0,.19,soap.amount));
}
export function filmSize(v){
  return v.r*ramp(0,.26,v.age)*(1-ramp(v.life-.32,v.life,v.age));
}
export function filmAlpha(v,face){
  const dx=v.x-face.x,dy=v.y-face.y;
  const x=abs(dx*face.a+dy*face.b),h=dy*face.a-dx*face.b;
  const edge=max(x-.804,(h>0?h-.447:-h-.394)+max(x-.484,0)*.463);
  return .098+.886*ramp(v.r-.027,v.r+.077,edge);
}

// Keep the decorative bubbles separate from the soap on the coat.
// Their gaps slowly refill, and never count as washing or rinsing.
export function rimFoam(){
  const rim=[];
  for(let i=0;i<24;i++){
    rim.push({x:(i-11.5)*.11,dy:-.012-.027*cos(i*2.31),r:.064+.029*sin(i*9.91),film:i%4===0});
  }
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      rim.push({x:s*(1.008+(i-3)*.073),phase:i*7.72,r:.156+.043*sin(i*4.54)});
    }
    rim.push({x:s*.917,y:.04,r:.113},{x:s*1.058,y:.026,r:.082},{x:s*.859,y:-.061,r:.064},
      {x:s*.586,y:.264,r:.052,film:true});
  }
  return rim;
}
export function rimY(v,t,b){
  if(v.y!==undefined)return v.y;
  if(v.phase!==undefined)return .223-.077*sin(v.phase+t*.426);
  return -surface(v.x,t,b)+v.dy;
}
export function rimScale(v,t){
  return v.refill>t-.31?ramp(v.refill,v.refill+.31,t):1;
}

// A tap on an exposed bubble should never tickle through it. Conversely,
// fading bubbles passing across an eye must not steal a cheek squeeze.
export function foamAt(b,x,y,face){
  const padding=clamp(10/b.p.stage.u,.069,.128);
  const tool=b.tool&&b.inReach(x,y);
  let hit,best=Infinity;
  if(!tool){
    for(const v of b.bubbles){
      const r=filmSize(v);
      if(r<.03||filmAlpha(v,face)<.29)continue;
      const d=hypot(x-v.x,y-v.y);
      if(d<best&&d<r+padding){
        hit={film:v,x:v.x,y:v.y,r};best=d;
      }
    }
    if(hit)return hit;
  }
  if(y<.56&&y>-.2){
    // Occluded bubbles are beneath the top layer of each bank.
    for(let i=b.rim.length-1;i>=0;i--){
      const v=b.rim[i],r=v.r*rimScale(v,b.time);
      if(r<.023||abs(x-v.x)>r+.043)continue;
      const h=rimY(v,b.time,b);
      if(hypot(x-v.x,y-h)<r+.043)return {rim:v,x:v.x,y:h,r};
    }
  }
  if(tool||!b.hasFoam)return;
  if(b.crown){
    const f=hairFrame(b),a=cos(f.angle),s=sin(f.angle);
    const dx=x-f.x,dy=y-f.y;
    const h=(dy*a-dx*s)/f.h,u=(dx*a+dy*s)/f.w-h*f.shear;
    const near=(cx,cy,r)=>{
      const i=lockAt(cx),amount=b.locks[i];
      if(!amount)return;
      const radius=r*Math.sqrt(amount);
      const d=hypot(u-cx,h-cy*amount)-radius;
      if(d<best&&d<.063){
        best=d;hit={lock:i,x,y,r:radius*min(f.w,f.h)};
      }
    };
    for(const row of shapes[b.hair])near(...row);
    for(let i=0;i<13;i++){
      const cx=(i-6)*.124;
      near(cx,.246-.461*cx*cx+.031*sin(4.57*i+.913*b.time),.171+.052*sin(5.067*i));
    }
    if(hit)return hit;
  }
  for(const v of b.suds){
    const cx=face.x+v.x*face.a-v.y*face.b,cy=face.y+v.x*face.b+v.y*face.a;
    const d=hypot(cx-x,cy-y),r=tuftRadius(b,v);
    if(d<best&&d<r+.055){
      hit={tuft:v,x:cx,y:cy,r};best=d;
    }
  }
  return hit;
}
