import {gameArt} from './play.js';
import {projectPoint,solveRig} from './rig.js';
import {sin,cos,hypot,PI,min,max,mix,rise,ramp,clamp,bell} from './math.js';

// Side trip for a favorite toy. The endpoint is beyond the edge by one body
// radius, independent of the width of the phone. The return is a little slower.
export function trip(t) {
  const away=ramp(.282,1.591,t),back=ramp(1.968,3.546,t);
  const leaving=rise(t,.08,.546,1.393,1.718);
  const returning=rise(t,1.805,2.218,3.198,3.609);
  const carry=ramp(1.716,1.886,t);
  return {away,back,carry,leaving,returning,walk:leaving+returning,
    stride:16.49*(away+back)+.329,stand:rise(t,.089,.397,3.299,3.756)};
}
export function tripOffset(a,s) {
  const {away,back}=trip(a.time);
  return a.side*(s.half+1.314)*(away-back)-a.from*away;
}

function up(v) {return 4*v*(1-v)}
export function soloPlay(a){
  const t=a.time,dir=a.side;
  if(a.prop==='ball'){
    const k=clamp((t-.496)/1.07,0,4);
    const x=k%1,h=up(x);
    return {art:'ball',game:'ball',size:.635*rise(t,.104,.493,4.87,5.42),
      x:dir*(1.042+.266*h),y:.59+(1.246+.371*cos(Math.floor(k)*2.09))*h,
      kick:rise(t,.306,.451,4.882,5.19)*Math.pow(1-h,2),angle:dir*t*2.88};
  }
  if(a.prop==='bubbles'){
    const k=clamp((t-.468)/2.405,0,2),f=k%1,h=ramp(.06,.738,f);
    const side=dir*(k<1?1:-1);
    if(k<1){
      const lift=ramp(.102,.399,f),poke=ramp(.637,.742,f);
      return {art:'bubble',game:'bubbles',side,angle:0,
        x:side*mix(.04,1.224,ramp(.045,.357,f)),y:.936+.986*lift-.112*poke,
        size:1.115*rise(f,.021,.365,.743,.77),reflection:rise(f,.254,.381,.743,.77),
        blow:rise(f,0,.076,.246,.38),reach:poke};
    }
    return {art:'bubble',game:'bubbles',side,
      x:side*mix(.006,1.263,h),y:.956+h*.939+.176*sin(f*PI),
      size:k<2?.646*rise(f,.026,.354,.731,.771):0,
      reach:rise(f,.436,.736,.754,.902),blow:rise(f,0,.076,.246,.38),angle:0};
  }
  const k=clamp((t-.475)/1.413,0,3),v=k%1,h=up(v);
  return {art:'star',game:'bounce',size:.561*rise(t,.102,.456,4.938,5.433),
    x:dir*mix(.881,1.31,h),y:.905+(1.72+.163*sin(k*PI))*h,
    catch:rise(t,.273,.454,4.751,5.216)*Math.pow(1-h,1.8),angle:dir*3.88*t};
}

// A sneeze sends a tiny glint up and out beside the face. The large
// sneeze and spontaneous sniffle share the same flight in different time.
export function sneezeBeat(a){
  const small=a.name==='sniffle';
  return (a.time-(small?.968:1.404))/(small?.889:1.228);
}
export function sneezeStar(g){
  const a=g.action,beat=sneezeBeat(a);
  if(!a.spark||beat<0||beat>=1.49)return null;
  const p=solveRig(g.pose),side=a.side;
  const hand=projectPoint(p,...p.arms[side>0?1:0].b);
  const reach=ramp(.67,1,beat),v=clamp(beat);
  const contactX=g.shownX+hand.x*g.petScale;
  const contactY=g.pathY+p.air+hand.y*g.petScale+.162;
  const drift=side*(g.calm?.82:1.21);
  const x=mix(mix(a.spark.x,g.shownX+drift,1-(1-clamp(v/.49))**2),contactX,reach);
  const top=min(g.stage.ceiling-.294,g.calm?1.86:a.name==='sniffle'?2.17:2.483);
  const y=mix(a.spark.y,1.171,v)+up(v)*(top-(a.spark.y+1.171)*.5)+reach*(contactY-1.171);
  const pulse=bell(beat,1.079,.062);
  const size=(a.name==='sniffle'?.37:.46)*rise(beat,0,.235,1.183,1.436)*(1+.217*pulse);
  return {x,y,size,beat,angle:side*(g.calm?.12:3.58*v+1.19*beat)};
}

export function companionToy(g) {
  const a=g.action;
  if(a.name==='solo'){
    const o=soloPlay(a);
    o.x+=g.shownX;o.y+=g.pose.air;return o;
  }
  if(a.name!=='fetch'&&a.name!=='invite')return null;
  const pickup=a.name==='fetch',t=a.time;
  if(pickup&&t<1.748)return null;
  const w=pickup?ramp(1.748,1.913,t):1-ramp(7.856,8.558,t);
  const p=solveRig(g.pose);
  const [l,r]=p.arms.map(arm=>projectPoint(p,...arm.b));
  const size=({ball:.635,bubbles:.688,flies:.693,bounce:.741,echo:.626,cups:.61,snacks:.616,pairs:.606})[a.wish]||.61;
  const inMotion=pickup?trip(t).returning:0;
  const mouth=projectPoint(p,0,-.17,.927);
  const safeY=mouth.y-size*.429-.024;
  return {art:gameArt[a.wish],game:a.wish,size:size*w,
    x:g.shownX+(l.x+r.x)*.5,
    y:g.pose.air+min(safeY,(l.y+r.y)*.5+.006+.013*cos(t*5)+inMotion*.02),
    angle:.082*sin(t*4.53)+p.tilt*.573+inMotion*.192*sin(t*11.4),held:true};
}

export function selectedToy(g,x,y) {
  const o=companionToy(g);
  return o&&o.size>.12&&hypot(x-o.x,y-o.y)<max(o.size*.465,25/g.stage.u)?o.game:null;
}
