import {sin,cos,sqrt,abs,max,clamp,mix,ramp} from './math.js';

// Shared by the render mesh and its contact surface. Coordinates are in the
// unspun rig so a full turn cannot change the pressure on either foot.
export const footRadii=[.308,.262,.275];
export const bellyX=1.032,bellyZ=.884;
const roundness=2.23,curve=.48,taper=.182,power=1/(2*curve);
export const radiusAt=y=>max(0,1-abs(y)**roundness)**curve*(1-taper*y);
const [rx,ry,rz]=footRadii;

function belly(p){
  const a=cos(p.tilt),b=sin(p.tilt),c=cos(p.pitch),d=sin(p.pitch),e=cos(p.turn),f=sin(p.turn);
  const x=1/(bellyX*p.width),y=1/p.height,z=1/(bellyZ*(1+(p.width-1)*.52));
  // Inverse of the scaled YXZ rotation. Its transpose takes surface normals
  // back to the same space as the feet, including on a very squashed body.
  return [(a*e+b*d*f)*x,b*c*x,(b*d*e-a*f)*x,
    (a*d*f-b*e)*y,a*c*y,(a*d*e+b*f)*y,
    c*f*z,-d*z,c*e*z];
}

// Signed clearance and outward normal of the curved underside. The implicit
// form of radiusAt avoids a singular slope at the very bottom of the belly.
function surface(m,x,y,z,n){
  const X=m[0]*x+m[1]*y+m[2]*z,Y=m[3]*x+m[4]*y+m[5]*z,Z=m[6]*x+m[7]*y+m[8]*z;
  const r2=X*X+Z*Z,t=1-taper*Y;
  const h=(r2/(t*t))**power,v=abs(Y)**(roundness-1);
  const dr=2*power*h/max(1e-12,r2),u=X*dr,w=Z*dr;
  const dy=roundness*v*Math.sign(Y)+taper*2*power*h/t;
  const a=m[0]*u+m[3]*dy+m[6]*w,b=m[1]*u+m[4]*dy+m[7]*w,c=m[2]*u+m[5]*dy+m[8]*w;
  const inv=1/sqrt(max(1e-12,a*a+b*b+c*c));
  n[0]=a*inv;n[1]=b*inv;n[2]=c*inv;
  const level=sqrt(h+abs(Y)*v);
  return 2*level*(level-1)*inv;
}

// Parent-space compression stays vertical as the toes roll underneath.
// The same transform is applied to the cushion, all toes and the chosen print.
function cushion(f,side,squash,spin){
  const a=cos(f[3]),b=sin(f[3]),c=cos(f[4]),d=sin(f[4]),e=cos(.185),h=side*sin(.185);
  const x=1+.32*squash,y=1-squash,z=1+.16*squash;
  const matrix=[(a*e-b*d*h)*x,-b*c*x,(a*h+b*d*e)*x,
    (b*e+a*d*h)*y,a*c*y,(b*h-a*d*e)*y,-c*h*z,d*z,c*e*z];
  const height=sqrt((matrix[3]*rx)**2+(matrix[4]*ry)**2+(matrix[5]*rz)**2);
  const cs=cos(spin),sn=sin(spin);
  const xRadius=sqrt(((cs*matrix[0]+sn*matrix[6])*rx)**2+((cs*matrix[1]+sn*matrix[7])*ry)**2+
    ((cs*matrix[2]+sn*matrix[8])*rz)**2);
  return {matrix,height,xRadius,squash};
}

function seat(p,m,f,side){
  const n=[0,0,0],stand=p.stance;
  const step=max(0,f[1]-mix(.258,.224,stand));
  const grounded=1-ramp(.003,.149,p.air);
  const planted=grounded*(1-ramp(.002,.126,step));
  // Keep the planted foot steady, let a lifted one travel with the hips.
  let x=f[0]-p.bend*(.35+.3*planted),z=f[2];
  const gap=surface(m,x,f[1]-p.bodyY,z,n);
  const load=ramp(.34,-.03,gap),impact=ramp(.015,.237,1+.019*stand-p.height);
  const squash=clamp(.015+.038*planted+.055*load+
    planted*(.16*load+.081*impact+.044*stand),0,.365);
  const shape=cushion(f,side,squash,p.spin),m3=shape.matrix;
  const floor=shape.height-.002-p.bodyY-p.air;
  const base=shape.height+step-.002;
  let y=mix(max(base-p.air,f[1]),base,grounded)-p.bodyY;
  // Find the point on the *rotated ellipsoid* nearest to the belly. Correct
  // the gait target there, with a tiny contact patch for the plush seam.
  surface(m,x,y,z,n);
  for(let j=0;j<5;j++){
    const [a,b,c]=n;
    const u=(m3[0]*a+m3[3]*b+m3[6]*c)*rx;
    const v=(m3[1]*a+m3[4]*b+m3[7]*c)*ry;
    const w=(m3[2]*a+m3[5]*b+m3[8]*c)*rz;
    const inv=1/sqrt(u*u+v*v+w*w);
    const hx=(m3[0]*u*rx+m3[1]*v*ry+m3[2]*w*rz)*inv;
    const hy=(m3[3]*u*rx+m3[4]*v*ry+m3[5]*w*rz)*inv;
    const hz=(m3[6]*u*rx+m3[7]*v*ry+m3[8]*w*rz)*inv;
    const delta=surface(m,x-hx,y-hy,z-hz,n)+.018;
    if(abs(delta)<.00025&&j>1)break;
    // A weight-bearing foot splays forward and out, never down through the
    // floor. On the high side of a lean it tucks in to follow the belly.
    const dx=n[0]*(delta>0?1:.52),dz=n[2]+(delta<0?.29:0);
    const dy=n[1]*(delta>0?1-.7*planted:1-.93*grounded);
    const horizontal=n[0]*dx+n[2]*dz;
    const changeY=max(floor-y,-dy*delta/max(.105,horizontal+n[1]*dy));
    const offset=clamp((-delta-n[1]*changeY)/max(.084,horizontal),-.34,.48);
    x+=dx*offset;z+=dz*offset;y+=changeY;
  }
  f[0]=x+p.bend;f[1]=y+p.bodyY;f[2]=z;
  return shape;
}

export function settleFeet(p){
  const m=belly(p);
  p.feet=p.feet.map(f=>f.slice());
  p.footShape=[seat(p,m,p.feet[0],-1),seat(p,m,p.feet[1],1)];
}
