import {clamp,min,max,mix,sin,cos,sqrt,ramp,PI} from './math.js';

// Centres, rotations, playing surfaces and touch targets share the kit's
// local coordinates. The kick drum faces the player and has its own pedal.
export const kit=[
  {x:-1.278,y:.771,z:1.482,r:.267,sound:'splash',pitch:1.21},
  {x:-.639,y:.449,z:1.321,r:.438,sound:'snare',pitch:1.001},
  {x:0,y:.36,z:1.692,r:.416,sound:'kick',pitch:1.106},
  {x:.664,y:.444,z:1.321,r:.432,sound:'tom',pitch:.952},
  {x:1.278,y:.771,z:1.482,r:.267,sound:'splash',pitch:.887}
];
// Measure both lengths from the centre of the paw, two thirds down the shaft.
export const stickLength=.478,stickTail=stickLength/2,tipRadius=.057;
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
  const x=metal?-dir*.174:dir*.539-piece.x,z=metal?-.074:-.083;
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
      // The soft tom pickups lead back out to the accented cymbals.
      // Let the snare sound on its own during the lower two-note fills.
      const pickup=n===0&&bar<8;
      if(bar<8||bar%2)score[1].push({at:at-.248,slot:pickup?3:4});
      if(!pickup||bar%4===0)score[1].push({at,slot:4});
      if(bar<8||bar%3===0)score[1].push({at:at+.251,slot:pickup&&bar%4===1?3:4});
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

// Local +Y is the shaft across the closed paw. Its front (+Z) belongs
// to the same rotating frame. Solve the contact angles once from the
// playing surfaces so only the bead reaches each head or cymbal.
const pitchAtHit=.177,span=stickLength*cos(pitchAtHit),depth=stickLength*sin(pitchAtHit);
const sweep=.384,drop=sqrt(span*span-sweep*sweep),strikeAngle=Math.atan2(sweep,-drop);
const ready=1-(PI/5)/strikeAngle; // 36° inward from vertical
const strikes=contacts.map(([x,y,z],i)=>[x+Math.sign(i-2)*sweep,y+drop,z-depth]);

function stroke(dir,metal,lift){
  const drum=dir<0?1:3,outer=dir<0?0:4;
  const a=strikes[drum],b=strikes[outer];
  // Draw the paw back during transfers to clear the cymbal. The
  // quick repeated notes need a smaller rebound than a full stroke.
  const wave=sin(PI*lift),forearm=lift-.132*wave;
  const travel=sin(PI*metal);
  const reach=ramp(.015,ready,lift);
  const x=mix(a[0],b[0],metal)-dir*.088*metal*reach;
  const y=mix(a[1],b[1],metal)+.083*forearm+.056*travel;
  const z=mix(a[2],b[2],metal)-.077*forearm-.096*travel;
  // Both paws hold the same inward slant as the arms open. Only the
  // position changes with the target. The wrist follows through last.
  const pitch=pitchAtHit-.201*wave*wave,roll=-dir*.567;
  const angle=-dir*strikeAngle*(1-lift);
  // Rz(-angle) Rx(pitch) Ry(roll). The forearm follows the front
  // of the paw, perpendicular to the shaft through the entire stroke.
  const s=sin(angle),c=cos(angle),f=sin(pitch)*cos(roll);
  const front=[c*sin(roll)-s*f,-s*sin(roll)-c*f,cos(pitch)*cos(roll)];
  const span=stickLength*cos(pitch);
  return {grip:[x,y,z],pitch,roll,angle,front,x:x+span*s,y:y+span*c,z:z+stickLength*sin(pitch),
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
    const delay=i===2?.046:.109;
    const at=max(time+delay,(events.at(-1)?.at??-1)+(i===2?.072:.132));
    if(at-time>.19)return null;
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
    const from=+cymbal(prev.slot),to=+cymbal(next.slot);
    let metal=from,lift,after=age;
    if(i!==2&&time<score[i][0].at){
      // Start with both sticks poised over the drums. On subsequent
      // loops we play straight through the seam from the last fill.
      const first=score[i][0].at;
      metal=0;
      lift=ready*cos(PI*.5*clamp((time-first+.095)/.083));
      after=1;
    }else if(from!==to){
      // Lift, take the same grip across the kit, then strike. Lead the
      // fastest changes with the elbow so the stick clears the rim.
      const swing=min(.105,span*.354);
      lift=ready*sin(PI*.5*clamp((age-.014)/swing))*sin(PI*.5*clamp((until-.012)/swing));
      metal=mix(from,to,ramp(.132,.868,age/span));
    }else{
      const up=min(.232,span*.504),down=min(.216,span*.466);
      const strength=metal?ready:mix(i===1?.599:.557,1,ramp(.224,.428,span));
      const loose=.114*ramp(.225,.432,age)*ramp(.196,.327,until);
      const bounce=clamp((age-.014)/(up-.014)),fall=clamp((until-.012)/(down-.012));
      lift=sin(PI*.5*bounce)*sin(PI*.5*fall)*(strength-loose);
    }
    const events=this.accents[i];
    while(events.length&&time-events[0].at>.327)events.shift();
    for(let k=events.length-1;k>=0;k--){
      const n=events[k],elapsed=time-n.at;
      if(time<n.begin)continue;
      if(elapsed<0){
        after=0;
        const t=clamp((time-n.begin)/(n.at-.009-n.begin));
        const w=.5*t+.5*ramp(0,1,t);
        metal=mix(n.from.metal,+cymbal(n.slot),w);
        lift=mix(n.from.lift,0,w)+.43*(1-n.from.lift)*sin(PI*w);
        break;
      }
      const release=ramp(.112,.301,elapsed);
      after=release<1?elapsed:age;
      metal=mix(+cymbal(n.slot),metal,release);
      lift=mix(ramp(.025,.149,elapsed),lift,release);
      break;
    }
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
