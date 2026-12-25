import {clamp,min,max,mix,sin,cos,sqrt,ramp,PI} from './math.js';

// Centres, rotations, playing surfaces and touch targets share the kit's
// local coordinates. The kick drum faces the player and has its own pedal.
export const kit=[
  {x:-1.251,y:1.074,z:1.369,r:.454,sound:'splash',pitch:1.21},
  {x:-.639,y:.561,z:1.448,r:.438,sound:'snare',pitch:1.001},
  {x:0,y:.36,z:1.692,r:.416,sound:'kick',pitch:1.106},
  {x:.664,y:.537,z:1.448,r:.432,sound:'tom',pitch:.952},
  {x:1.251,y:1.054,z:1.369,r:.454,sound:'splash',pitch:.887}
];
export const stickLength=.604,gripDepth=.059,tipRadius=.057;
export const pedal={x:.085,y:.023,length:.354,angle:.676,radius:.064};
export const cymbal=i=>i===0||i===4;
export const drumTilt=i=>cymbal(i)?.25:.298;
export const bank=i=>Math.sign(i-2)*(cymbal(i)?.066:.091);

// A ball touches the head one radius above it. For the cymbals choose
// the inner bow, clear of the bell and stand. Use the same XZ tilts as
// the painted instruments in Three. The cymbal rocks *after* impact.
export function contactPoint(i){
  if(i===2)return [pedal.x,pedal.y+pedal.length*cos(pedal.angle),kit[2].z-.122-pedal.radius];
  const piece=kit[i],dir=Math.sign(i-2),metal=cymbal(i);
  const x=metal?-dir*.214:-dir*.018,z=metal?.156:-.029;
  const surface=metal?.02+.051*sqrt(1-(x/piece.r)**2-(z/(piece.r*.846))**2):.0365;
  const y=surface+tipRadius;
  const a=bank(i),b=drumTilt(i),h=x*sin(a)+y*cos(a);
  return [piece.x+x*cos(a)-y*sin(a),piece.y+h*cos(b)-z*sin(b),piece.z+h*sin(b)+z*cos(b)];
}
const contacts=kit.map((_,i)=>contactPoint(i));
export function padAt(x,y,strict=false){
  let nearest=Infinity,slot=-1;
  for(let i=0;i<kit.length;i++){
    const t=kit[i],dy=y-t.y,dx=x-t.x;
    const rx=t.r,ry=i===2?t.r:cymbal(i)?.211:dy>0?.177:.461;
    const dist=(dx/rx)**2+(dy/ry)**2;
    if(dist<nearest){nearest=dist;slot=i}
  }
  return strict&&nearest>1?-1:slot;
}

// The 48 s backing has its downbeats just before the second mark.
// A sparse cymbal pattern gives each hand time to travel for the tom fills.
const period=48;
const score=[[],[],[]];
for(let bar=0;bar<24;bar++){
  const t=bar*2,fill=bar%4===3;
  for(let n=0;n<2;n++){
    const at=t+n+.48;
    score[0].push({at,slot:1});
    score[2].push({at:at-.5,slot:2});
    if(fill&&n===1){
      score[1].push({at:at-.372,slot:3},{at:at-.125,slot:3},{at:at+.122,slot:3},{at:at+.366,slot:3});
    }else{
      // The left crash takes the downbeat after the right tom fill.
      if(bar%4||n)score[1].push({at:at-.498,slot:4});
      if(bar<8||bar%2)score[1].push({at:at-.248,slot:4});
      score[1].push({at,slot:4});
      if(bar<8||bar%3===0)score[1].push({at:at+.251,slot:4});
    }
  }
  if(bar%4===0)score[0].push({at:t-.02,slot:0});
  if(fill)score[0].push({at:t+1.231,slot:1},{at:t+1.728,slot:1});
}
for(const notes of score){
  for(const n of notes)if(n.at<0)n.at+=period;
  notes.sort((a,b)=>a.at-b.at);
}

function neighbours(index,time){
  const notes=score[index],t=time%period,cycle=time-t;
  let lo=0,hi=notes.length;
  while(lo<hi){
    const j=(lo+hi)>>1;
    if(notes[j].at<=t)lo=j+1;else hi=j;
  }
  const prev=notes[lo-1]||notes.at(-1),next=notes[lo]||notes[0];
  return [{slot:prev.slot,at:prev.at+cycle-(lo?0:period)},
    {slot:next.slot,at:next.at+cycle+(lo===notes.length?period:0)}];
}

// Swing a rigid shaft about the grip. The paw moves through a smaller
// arc than the tip. Interpolate between pieces only after the rebound.
function stroke(dir,metal,lift){
  const drum=dir<0?1:3,outer=dir<0?0:4;
  const a=contacts[drum],b=contacts[outer];
  // A matched grip, thumb and knuckles around the lower third. Hold the
  // handle upright in the picture plane and tip it *forward*, about the
  // wrist, to strike. A small outward roll keeps the bead in view.
  const across=ramp(.17,.968,metal);
  const x=mix(a[0],b[0],across),y=mix(a[1],b[1],metal),z=mix(a[2],b[2],metal);
  const rest=mix(-.607,-.47,metal),spread=.119+.029*metal;
  const angle=mix(rest,1.108,lift),reach=(spread+.049*sin(PI*lift))*(1-ramp(.37,.95,lift));
  const radius=sqrt(stickLength**2-reach**2);
  const dx=dir*reach,dy=radius*sin(angle),dz=radius*cos(angle);
  const length=sqrt(stickLength**2-spread**2);
  const grip=[x-dir*spread+dir*lift*mix(.225,.044,metal),
    y-length*sin(rest)+.088*lift,z-length*cos(rest)-gripDepth+.03*lift];
  return {grip,x:grip[0]+dx,y:grip[1]+dy,z:grip[2]+gripDepth+dz,
    slot:metal>.5?outer:drum,hit:1-ramp(0,.657,lift),metal,lift};
}

export class Drummer {
  constructor(){
    this.accents=[[],[],[]];
  }
  // Give an unanticipated touch a small downstroke. The matching sound
  // is scheduled at contact, even when the other hand is still busy.
  tap(slot,time){
    const i=slot===2?2:slot<2?0:1,events=this.accents[i];
    const delay=i===2?.046:.097;
    const at=max(time+delay,(events.at(-1)?.at??-1)+(i===2?.072:.132));
    if(at-time>.187)return null;
    const previous=events.at(-1),begin=max(time,(previous?.at??-1)+.019);
    const from=begin>time?{metal:+cymbal(previous.slot),lift:0}:this.sample(i,time);
    events.push({slot,at,begin,from});
    return at-time;
  }
  impacts(time,flash){
    for(const events of this.accents)for(const e of events){
      if(!e.played&&time>=e.at){
        e.played=true;
        const [x,y]=contacts[e.slot];
        if(time-e.at<.15)flash(x,y);
      }
    }
  }
  sample(i,time){
    const [prev,next]=neighbours(i,time),age=time-prev.at,until=next.at-time;
    const span=next.at-prev.at;
    const cross=ramp(.083,.923,age/span);
    let metal=mix(+cymbal(prev.slot),+cymbal(next.slot),cross);
    const up=min(.168,span*.47),down=min(.134,span*.39);
    const loose=.033*ramp(.179,.422,age)*ramp(.118,.263,until);
    let lift=ramp(.018,up,age)*ramp(.016,down,until)*(1-loose),after=age;
    const events=this.accents[i];
    while(events.length&&time-events[0].at>.327)events.shift();
    for(let k=events.length-1;k>=0;k--){
      const n=events[k],elapsed=time-n.at;
      if(time<n.begin)continue;
      if(elapsed<0){
        after=0;
        const w=ramp(n.begin,n.at-.009,time);
        metal=mix(n.from.metal,+cymbal(n.slot),w);
        lift=mix(n.from.lift,0,w)+.43*(1-n.from.lift)*sin(PI*w);
        break;
      }
      const release=ramp(.142,.313,elapsed);
      after=release<1?elapsed:age;
      metal=mix(+cymbal(n.slot),metal,release);
      lift=mix(ramp(.025,.149,elapsed),lift,release);
      break;
    }
    // Clear the cymbal rim on transfers, even on a quick change of pad.
    lift=max(lift,.571*sin(PI*metal));
    return {metal,lift:clamp(lift),after};
  }
  frame(time){
    const hits=[],pulse=[0,0,0,0,0],ring=[0,0,0,0,0];
    for(let i=0;i<2;i++){
      const {metal,lift,after}=this.sample(i,time);
      const hand=stroke(i?1:-1,metal,lift);
      hits.push(hand);pulse[hand.slot]=hand.hit;
      if(after>.026&&after<.158)ring[hand.slot]=sin((after-.026)*48)*(1-ramp(.046,.158,after));
    }
    pulse[2]=1-ramp(0,.675,this.sample(2,time).lift);
    return {hits,pulse,ring};
  }
}
