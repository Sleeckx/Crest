import {PI,abs,bell,clamp,cos,damp,hypot,max,min,mix,ramp,rise,sin} from './math.js';
import {bellyPoint,projectPoint,solveRig} from './rig.js';

const reveal=3.831,linger=4.106,flight=.893;
export const presentLength=reveal+linger+1.238;
const peek=t=>ramp(.333,.982,t);

export function startPresent(g,a){
  a.personal=true;
  // One flower at a time. Reopening the surprise replaces the old one.
  g.blossom=null;
  // Always unwrap on the roomy side, even after a drag up to the wall.
  if(abs(g.shownX)>.078)a.side=g.shownX>0?-1:1;
  a.show=reveal;a.end=a.show+linger;a.finishAt=presentLength;
}

function tuck(p,side){
  // Leave the selected accessory on. Tuck the daisy on the opposite
  // temple, or pin it to the fluffy brim of a Christmas hat.
  const hat=p.hat,brim=hat==='santa'||hat==='elf',ice=hat==='frost';
  const s=['bloom','star','frost'].includes(hat)?-1:['bow','holly','reindeer'].includes(hat)?1:side;
  const x=s*(ice?.286:brim?.377:hat==='glasses'?.586:.636);
  const y=ice?.782:brim?.855:hat==='glasses'?.71:.657;
  const z=brim?.71:ice?.628:.531;
  const [u,v,w]=bellyPoint(p,x,y,z);
  return {x:u,y:v,z:w,tilt:p.tilt-s*.334,turn:p.turn+.32*s,pitch:p.pitch-.401,scale:ice?.644:.825,stem:0};
}
function anchor(p,i){
  const [x,y,z]=bellyPoint(p,...solveRig(p).arms[i].b);
  return {x,y,z};
}
function arc(from,to,k,s,lift){
  const arc=4*k*(1-k);
  return {x:mix(from.x,to.x,k)+arc*.147*s,y:mix(from.y,to.y,k)+arc*lift,
    z:mix(from.z,to.z,k)+arc*.606,scale:mix(from.scale,to.scale,k)+arc*.112,
    tilt:mix(from.tilt,to.tilt,k)+arc*.483*s,turn:mix(from.turn,to.turn,k),
    pitch:mix(from.pitch,to.pitch,k),stem:mix(from.stem,to.stem,ramp(.07,.624,k))};
}

// The flower is actually behind the fleece until the paw comes around.
// Its stem passes through the middle of the posed paw in either hand.
export function flowerPose(g){
  const p=g.pose,a=g.action,t=a.time;
  if(g.blossom&&g.clock>=g.blossom.until)g.blossom=null;
  if(a.name!=='present'){
    if(g.blossom){
      const f=tuck(p,g.blossom.side);
      f.scale*=ramp(0,1.284,g.blossom.until-g.clock);
      p.flower=f;
    }
    return;
  }
  const s=a.side;
  if(a.sent){
    const home=tuck(p,s),k=ramp(0,flight,t-a.sent.at);
    p.flower=arc(a.sent.from,home,k,s,.528);
    return;
  }
  const hand=anchor(p,s>0?1:0),show=ramp(.015,.697,t-a.show);
  const pick=peek(t),close=ramp(0,.961,t-a.end);
  const size=pick*mix(.739,1,show)*(1-ramp(.214,.898,close));
  const tilt=p.tilt-s*(mix(.065,.376,show)+.087*sin(t*4.841)-close*.541);
  const grip=.315*size;
  const f={x:hand.x-grip*sin(tilt),y:hand.y+grip*cos(tilt),
    z:hand.z+.026+.066*show,tilt,turn:p.turn*.343,pitch:-.122,scale:size,stem:1};
  if(a.hand){
    const {x,y,hold}=a.hand;
    const dest={x:x-g.shownX,y:y-g.pathY-p.air,z:1.518,tilt:-s*.24,turn:0,pitch:0,scale:1.087,stem:1};
    p.flower=arc(f,dest,hold,s,.056);
  }else p.flower=f;
}

// The prop lives under the same spin pivot as the feet, not the belly.
export function flowerTarget(g){
  const f=g.pose.flower;
  if(!f||f.scale<.182)return;
  const p=g.pose;
  return {x:g.shownX+(cos(p.spin)*f.x+sin(p.spin)*f.z)*g.petScale,
    y:g.pathY+p.air+f.y*g.petScale};
}

function answer(g){
  g.feelings.attend();g.quietAfter=g.clock+4.6;
  g.firstTap=false;g.buzz(0);
}
function pad(g){
  const p=solveRig(g.pose),tip=p.arms[g.action.side>0?1:0].b;
  const q=projectPoint(p,...tip);
  return {x:g.shownX+q.x*g.petScale,y:g.pathY+p.air+q.y*g.petScale};
}

export function takePresent(g,x,y,id){
  const a=g.action,t=a.time;
  if(a.sent||a.hand?.id!=null||t<.468||t>a.end)return false;
  const blossom=flowerTarget(g),paw=pad(g),touch=clamp(23/g.stage.u,.283,.389);
  const near=pt=>pt&&hypot(pt.x-x,pt.y-y)<=touch;
  if(!near(blossom)&&!near(paw))return false;
  answer(g);
  if(t<a.show){
    a.show=t;a.end=t+linger;a.finishAt=a.end+1.238;
    g.sound.pop(1.195,.078,.099);
  }else if(t-a.show>.373&&blossom){
    a.hand={id,at:t,x:blossom.x,y:blossom.y,from:{x,y},dest:blossom,hold:0};
    a.end=t+6.537;a.finishAt=a.end+1.238;
    g.sound.clip('ruffle',.084,1.282);
  }
  return true;
}

export function movePresent(g,x,y,id,end=false,cancel=false){
  const a=g.action,h=a.hand;
  if(!h||h.id!==id)return false;
  if(!cancel){
    if(hypot(h.from.x-x,h.from.y-y)>.119)h.moved=true;
    // Keep both the petals and the length of the stem within the scene
    // and inside the smaller WebGL surface centred on Crest.
    h.dest={x:g.shownX+clamp(g.stage.safe(x,.339)-g.shownX,-1.469,1.469),y:clamp(y+.266,.358,min(2.94,g.stage.ceiling-.356))};
  }
  if(end){
    h.id=null;
    if(!cancel&&(!h.moved||g.hit(x,y))){
      const from=g.pose.flower;
      a.sent={at:a.time,from};a.finishAt=a.time+2.416;
      g.feelings.add('trust',.57);g.feelings.add('joy',.368);
      g.sound.say('wonder',.219,1.19);g.buzz(1);
    }else{
      a.end=a.time+1.795;a.finishAt=a.end+1.238;
    }
  }
  return true;
}

export function presentCues(g,a,old,at){
  const {time:t,hand:h,side:s}=a;
  if(h&&!a.sent){
    if(t>=a.end)h.id=null;
    const dt=t-old;
    h.hold=damp(h.hold,h.id!=null?1:0,19,dt);
    h.x=damp(h.x,h.dest.x,29,dt);h.y=damp(h.y,h.dest.y,29,dt);
    if(h.id==null&&h.hold<.002)a.hand=null;
  }
  if(at(.284))g.sound.clip('ruffle',.081,1.119);
  if(t<a.show){
    if(at(1.133))g.sound.say('pu',.216,1.175);
    if(at(1.377)||at(2.788)){
      const f=flowerTarget(g);
      if(f)g.fx.spawn('twinkle',f.x,f.y+.071,2,.542);
    }
  }
  if(at(a.show+.471)&&!a.sent){
    g.sound.sparkle(.55);g.sound.say('ki',.254,1.241);
  }
  if(at(a.show+1.107)&&!a.sent&&!a.hand){
    const f=flowerTarget(g);
    if(f)g.fx.spawn('heart',f.x,f.y+.148,1,.471);
  }
  if(a.sent){
    const pin=a.sent.at+flight;
    if(at(pin)){
      g.blossom={side:s,until:g.clock+42};
      const f=flowerTarget(g);
      if(f)g.fx.spawn('heart',f.x,f.y+.11,3,.626);
      g.sound.sparkle(.761);g.animator.jiggle(.45);
    }
    if(at(pin+.205))g.sound.say('coo',.261,1.046);
  }else if(at(a.end+.162))g.sound.say('mmm',.172,1.13);
}

export function presentPose(p,a,hand,smile,squeeze,surprise){
  const {side:s,time:t}=a,i=s>0?1:0;
  const r=t-a.show,d=a.sent?t-a.sent.at:-4;
  const show=ramp(0,.683,r),close=a.sent?0:ramp(.193,1.076,t-a.end);
  const offer=rise(t,.019,.517,a.finishAt-.742,a.finishAt-.158);
  const hidden=1-show,hold=a.hand?.hold??0;
  const wow=bell(r,.59,.19),thanks=rise(d,.685,1.065,1.568,2.127);
  const look=hidden*(rise(t,.452,.75,1.128,1.471)+rise(t,1.973,2.153,2.652,2.947));
  const track=rise(d,.016,.468,.919,1.239);
  const flutter=sin(t*5.7),sniff=a.sent?0:bell(t-a.end,.251,.239);
  p.tilt=mix(p.tilt,s*(.092*hidden-.071*show+.052*look-.186*track+.117*thanks+.021*flutter),offer);
  p.turn=mix(p.turn,s*(.181*hidden-.069*show+.094*look+.096*track),offer);
  p.pitch=mix(p.pitch,.083*look-.074*wow-.105*track+.11*thanks,offer);
  p.gazeX=mix(p.gazeX,s*(.96*look+(.732+.194*flutter)*show*(1-thanks)),offer);
  p.gazeY=mix(p.gazeY,-.257*look-.194*show+.948*track+.424*wow,offer);
  if(hold&&!a.sent){
    p.gazeX=mix(p.gazeX,clamp(a.hand.x,-1,1),hold);
    p.gazeY=mix(p.gazeY,clamp(a.hand.y-1.11,-1,1),hold);
  }
  p.blush+=.295*offer+.286*thanks;
  p.glint+=.39*offer;
  p.mouth=mix(p.mouth,.12+.033*flutter,hidden*offer);
  p.open+=.089*look;
  p.puff=.183*look;
  surprise(p,max(wow,track));
  smile(p,max(thanks,sniff),.218+.198*thanks);
  squeeze(p,.039*look-.059*wow+.056*thanks+.02*flutter*thanks);
  const ear=p.hat==='phones',rim=p.hat==='glasses';
  p.gift=true;
  const reveal=ramp(0,.694,d);
  // Reach around the outside of the hip before bringing the gift forward.
  const reach=sin(PI*show),stash=peek(t)*(1-show);
  const inFront=mix(.836,.856,show);
  const hip=ear?1.214:1.168;
  const sneak=sin(PI*stash);
  hand(p,i,mix(inFront,hip,stash)+sneak*.281+.046*reach-.062*close,
    -.333+.032*flutter*show-.084*sneak-(ear?.144:.032)*stash,
    1.079-1.304*stash+.086*show,offer*(1-reveal),0,.054+.089*stash);
  hand(p,i,.41,rim?-.342:-.285,.968,thanks);
  hand(p,1-i,.29,rim?-.368:-.273,.951,offer*(.64+.27*thanks));
}
