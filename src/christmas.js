import * as T from 'three';
import {attach,paintedPiece,softenedStar} from './geometry.js';
import {PI,TAU,sin,cos} from './math.js';

// All decorations are made on first use, then baked into one moving mesh.
// Nothing here is allocated for an everyday look.
export function christmasHat(name,body,toy,compact=false){
  const g=attach(body,new T.Group());
  const red=toy('cranberry','',.58,.44),snow=toy('snow','',.88,.17),gold=toy('lemon','',.2,1.02);
  const pine=toy('pine','',.5,.28),mint=toy('leaf','',.62,.31),ice=toy('dew','',.42,.97);
  const caramel=toy('ginger','',.65,.18),pink=toy('rose'),ink=toy('night');
  const puff=compact?new T.SphereGeometry(1,8,5):new T.SphereGeometry(1,12,8);
  const pearl=compact?new T.SphereGeometry(1,5,4):new T.SphereGeometry(1,8,6);
  const point=(...args)=>new T.Vector3(...args);
  function shape(geo,mat,x=0,y=0,z=0){return attach(g,new T.Mesh(geo,mat),x,y,z)}
  function oval(mat,x,y,z,w,h=w,d=w,rotation=0){
    const piece=shape(Math.max(w,h,d)>.105?puff:pearl,mat,x,y,z);
    piece.scale.set(w,h,d);piece.rotation.z=rotation;
    return piece;
  }
  function star(mat,x,y,z,r,angle){
    shape(softenedStar(r,.018,.55,compact?'tiny':'small'),mat,x,y,z).rotation.z=angle;
  }
  function sprig(x,y,z,scale=1,angle=0){
    for(const dir of [-1,1]){
      const a=angle+dir*1.04;
      const leaf=oval(dir===1?pine:mint,x+sin(a)*.183*scale,y+cos(a)*.183*scale,z,.092*scale,.226*scale,.06*scale,-a);
      const positions=leaf.geometry=puff.clone(),v=positions.attributes.position;
      for(let j=0;j<v.count;j++){
        const f=v.getY(j);
        v.setX(j,v.getX(j)*(1+.24*cos(f*PI*3.1)));
      }
      positions.computeVertexNormals();
      oval(mint,x+sin(a)*.147*scale,y+cos(a)*.147*scale,z+.051*scale,.015*scale,.146*scale,.013*scale,-a);
    }
    for(const [a,b] of [[-.075,0],[.071,.029],[.017,-.082]])oval(red,x+a*scale,y+b*scale,z+.083*scale,.089*scale);
  }
  if(name==='santa'||name==='elf'){
    const elf=name==='elf',s=elf?-1:1;
    // The change in radius follows the fold in the hat. Cross sections turn
    // with the spine, including the small curl down towards the pompom.
    const rows=[
      [0,.738,.666],[0,.864,.655],[.012,1.027,.567],[.052,1.192,.442],
      [.153,1.343,.293],[.341,1.401,.166],[.524,1.365,.106],[.66,1.265,.082],[.72,1.154,.025]
    ];
    const spine=new T.CatmullRomCurve3(rows.map(([x,y])=>point(s*x,y,0)));
    const widths=new T.CatmullRomCurve3(rows.map(([,y,r],i)=>point(r,i,0)));
    const rowsAlong=compact?16:32,sides=compact?14:24;
    const cap=new T.TubeGeometry(spine,rowsAlong,1,sides,false),v=cap.attributes.position;
    for(let i=0;i<=rowsAlong;i++){
      const t=i/rowsAlong,p=spine.getPoint(t),d=spine.getTangent(t),r=widths.getPoint(t).x;
      for(let j=0;j<=sides;j++){
        const a=j*TAU/sides,f=r*(1+.018*cos(7*a+.8*t));
        v.setXYZ(i*(sides+1)+j,p.x+f*cos(a)*d.y,p.y-f*cos(a)*d.x,f*sin(a)*.834);
      }
    }
    cap.computeVertexNormals();
    shape(cap,elf?pine:red);
    // Snowy puff trim or a zigzag of red velvet with little gold bells.
    const brim=shape(new T.TorusGeometry(.627,.115,compact?6:12,compact?22:36),elf?red:snow,0,.837,0);
    brim.rotation.x=PI/2;brim.scale.y=.847;
    for(let i=0;i<(elf?12:21);i++){
      const a=TAU*i/(elf?12:21),x=.63*sin(a),z=.539*cos(a);
      if(elf){
        const trim=shape(new T.ConeGeometry(.153,.216,compact?6:10),red,x*.986,.956,z*.988);
        trim.scale.z=.75;trim.rotation.y=a;
        oval(gold,x*.973,1.058,z*.968,.042);
      }else oval(snow,x,.827+.01*cos(5*a),z,.145,.131,.118).rotation.y=a;
    }
    if(elf){
      oval(gold,-.713,1.114,.011,.147,.147,.147);
      oval(ink,-.713,1.054,.151,.032);
      oval(gold,-.713,1.11,.011,.164,.032,.159);
      star(gold,.076,1.196,.419,.101,.196);
      g.children.at(-1).rotation.x=-.48;
    }else{
      oval(snow,.737,1.102,.019,.178,.187,.178);
      for(let j=0;j<10;j++){
        const a=j*TAU/10;
        oval(snow,.737+.131*sin(a),1.102+.139*cos(a),.045,.062);
      }
      sprig(-.395,.904,.546,.673,.37);
    }
    g.rotation.z=elf?.114:-.074;
  }else if(name==='reindeer'){
    for(const s of [-1,1]){
      // Rounded branches and two fuzzy ears behind a little holly clip.
      for(const path of [
        [[.371,.836,0],[.55,1.097,0],[.59,1.271,0],[.551,1.431,-.018]],
        [[.544,1.109,0],[.748,1.231,-.028],[.796,1.342,-.026]],
        [[.532,1.103,.004],[.39,1.182,.016],[.356,1.302,.02]]
      ]){
        const points=path.map(([x,y,z])=>point(s*x,y,z));
        const radius=path[0][0]<.4?.073:.059;
        shape(new T.TubeGeometry(new T.CatmullRomCurve3(points),compact?5:9,radius,compact?6:9),caramel);
        oval(caramel,...points.at(-1).toArray(),radius);
      }
      oval(caramel,s*.744,.799,.019,.14,.259,.108,-s*1.067);
      oval(pink,s*.757,.795,.098,.083,.167,.051,-s*1.067);
    }
    sprig(-.497,.777,.413,.682,.296);
    oval(gold,.723,.638,.126,.068);
  }else if(name==='holly'){
    sprig(-.552,.721,.558,1.135,.609);
    star(gold,-.35,.648,.641,.089,.2);
    star(gold,-.257,.744,.612,.048,.3);
  }else if(name==='frost'){
    for(const [x,y,z,r] of [[.592,.712,.549,.243],[.286,.773,.556,.112],[-.608,.733,.52,.139]]){
      for(let i=0;i<6;i++){
        const a=i*PI/3+.199;
        const spoke=(b,f,w,h)=>oval(i%2?ice:snow,x+sin(a)*r*f,y+cos(a)*r*f,z,r*w,r*h,r*w,-a+b);
        spoke(0,.448,.102,.557);
        for(const s of [-1,1]){
          const leaf=spoke(s*.771,.654,.078,.219);
          leaf.position.x-=s*.107*cos(a)*r;leaf.position.y+=s*.107*sin(a)*r;
        }
        spoke(0,.98,.121,.121);
      }
      oval(ice,x,y,z+.035,r*.295);
    }
    star(snow,.822,.539,.448,.078,-.27);
  }
  return paintedPiece(g,toy);
}
