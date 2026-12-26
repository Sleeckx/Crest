import {sin,cos,sqrt,abs,min,max,clamp,mix,ramp} from './math.js';

// Shared by the render mesh and its contact surface. Coordinates are in the
// unspun rig so a full turn cannot change the pressure on either foot.
export const footRadii=[.308,.262,.275];
export const bellyX=1.032,bellyZ=.884;
const roundness=2.23,curve=.48,taper=.182,power=1/(2*curve);
export const radiusAt=y=>max(0,1-abs(y)**roundness)**curve*(1-taper*y);
const [rx,ry,rz]=footRadii;
const spreadX=.28,spreadZ=.16;

// Support height of the actual pear while it rolls. At each ring the
// lowest point is opposite the vertical projected into that ring.
const rings=Array.from({length:41},(_,i)=>{
  const y=cos(i*Math.PI/40);return [y,radiusAt(y)];
});
export function restingHeight(p){
  const vertical=cos(p.pitch)*cos(p.tilt)*p.height;
  const span=Math.hypot(sin(p.tilt)*cos(p.pitch)*bellyX*p.width,
    sin(p.pitch)*bellyZ*(1+(p.width-1)*.52));
  let height=0;
  for(const [y,r] of rings)height=max(height,span*r-vertical*y);
  return height-.016;
}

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
  const x=1+spreadX*squash,y=1-squash,z=1+spreadZ*squash;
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
  // Sitting exposes the pads. As Crest rises, roll each foot under the hips
  // and transfer the load to the planted side, preserving the stride.
  const under=ramp(.19,.89,stand);
  const follow=under*.222;
  let x=f[0]*(.952+.048*under)-p.bend*mix(.27+.29*planted,.12+.46*planted,under)+follow*p.tilt;
  let z=f[2]+.051*(1-under)-follow*p.pitch;
  const gap=surface(m,x,f[1]-p.bodyY,z,n);
  const load=ramp(.34,-.03,gap),impact=ramp(.015,.237,1+.019*stand-p.height);
  const weight=clamp(.5+side*(p.bend*1.1+p.tilt*.53));
  const squash=clamp(.013+.022*planted+.054*load+
    planted*(.151*load+.109*impact+.145*under+(.033+.079*under)*(weight-.5)),0,.39);
  let shape=cushion(f,side,squash,p.spin),m3=shape.matrix;
  const fullHeight=shape.height/(1-squash);
  let floor=shape.height-.002-p.bodyY-p.air;
  const base=shape.height+step-.002;
  let y=mix(max(base-p.air,f[1]),base,grounded)-p.bodyY;
  // Find the point on the *rotated ellipsoid* nearest to the belly. Correct
  // the gait target there, with a tiny contact patch for the plush seam.
  surface(m,x,y,z,n);
  let heel;
  for(let j=0;j<5;j++){
    const [a,b,c]=n;
    const u=(m3[0]*a+m3[3]*b+m3[6]*c)*rx;
    const v=(m3[1]*a+m3[4]*b+m3[7]*c)*ry;
    const w=(m3[2]*a+m3[5]*b+m3[8]*c)*rz;
    const inv=1/sqrt(u*u+v*v+w*w);
    const hx=(m3[0]*u*rx+m3[1]*v*ry+m3[2]*w*rz)*inv;
    const hy=(m3[3]*u*rx+m3[4]*v*ry+m3[5]*w*rz)*inv;
    const hz=(m3[6]*u*rx+m3[7]*v*ry+m3[8]*w*rz)*inv;
    let delta=surface(m,x-hx,y-hy,z-hz,n)+.019;
    if((abs(delta)<.00025&&j>1)||j===4){
      // In unit sphere space this is the heel pole. Only its inward cap
      // extends into the fleece. The outward face and toes keep their shape.
      heel=[-u*inv,-v*inv,-w*inv];
      break;
    }
    // Prefer compression to sliding under load. A change in compression
    // lowers the foot centre and the top of the cushion, while spreading the
    // sides. Project those changes onto the normal to find the available travel.
    if(under>0){
      const s=shape.squash;
      const travel=n[1]*(hy/(1-s)-fullHeight)
        -n[0]*hx*spreadX/(1+spreadX*s)-n[2]*hz*spreadZ/(1+spreadZ*s);
      const pressure=under*max(grounded,1-ramp(0,.09,y-floor))*ramp(.065,.25,travel);
      const lifted=ramp(.002,.106,step)*ramp(0,.042,y-floor);
      const fresh=clamp(s-delta*pressure/max(.135,travel),min(s,.046),max(s,.472-.167*lifted));
      if(abs(fresh-s)>.00025){
        shape=cushion(f,side,fresh,p.spin);m3=shape.matrix;
        const h=fullHeight*(fresh-s);
        y-=h;floor-=h;delta+=travel*(fresh-s);
      }
    }
    const slide=1-.91*under*ramp(.455,.393,shape.squash);
    const dx=n[0]*(delta>0?1:.38)*slide,dz=n[2]*slide+(delta<0?.34*(1-under):0);
    const dy=n[1]*(delta>0?1-.7*planted:mix(.28-.23*grounded,1,under))*(1-(p.resting||0));
    const horizontal=n[0]*dx+n[2]*dz;
    const changeY=max(floor-y,-dy*delta/max(.105,horizontal+n[1]*dy));
    const offset=clamp((-delta-n[1]*changeY)/max(.084,horizontal),-.34,.48);
    x+=dx*offset;z+=dz*offset;y+=changeY;
    // Dampen the change in contact direction where two convex surfaces roll.
    const retain=under*.31;
    n[0]=mix(n[0],a,retain);n[1]=mix(n[1],b,retain);n[2]=mix(n[2],c,retain);
  }
  f[0]=x+p.bend;f[1]=y+p.bodyY;f[2]=z;
  shape.heel=heel;
  return shape;
}

export function settleFeet(p){
  const m=belly(p);
  p.feet=p.feet.map(f=>f.slice());
  p.footShape=[seat(p,m,p.feet[0],-1),seat(p,m,p.feet[1],1)];
}
