import {abs,clamp,hypot,max,min,mix} from './math.js';

// Units are the shorter dimension of the image. No display pixels enter
// the composition, so rotating the phone or saving at full size preserves it.
export function frameSize(width,height){
  const u=min(width,height);
  return {w:width/u,h:height/u};
}
// Raised paws reach a little farther out when Crest wears headphones.
// Use one safe frame for every pose so changing poses never shifts the photo.
const side=.668,top=.578;
const margins=size=>({x:side*size+.008,y:top*size+.01});
export function withinFrame(frame,point){
  const size=clamp(point.size,.16,.728);
  const {x,y}=margins(size);
  return {size,x:clamp(point.x,x,frame.w-x),y:clamp(point.y,y,frame.h-y)};
}
// Preserve where the player put Crest in the usable area. A paw against
// the right edge stays there, even if the new photo is twice as wide.
export function reframeSpot(from,to,point){
  if(from.w===to.w&&from.h===to.h)return point;
  const inset=margins(point.size);
  const map=(axis,extent)=>{
    const pad=inset[axis];
    return pad+(point[axis]-pad)*(to[extent]-2*pad)/(from[extent]-2*pad);
  };
  return withinFrame(to,{x:map('x','w'),y:map('y','h'),size:point.size});
}
export function initialSpot({w,h}){
  return {x:w*.5,y:h-.286,size:.421};
}

// Reserve some room above the forehead and beneath the chin. In a
// close-up, a tiny Crest at the shoulder beats a big one over a smile.
export function clearance(spot,face){
  const dx=abs(spot.x-face.x),dy=spot.y-face.y+.061*face.h;
  const x=dx-.57*face.w-.66*spot.size;
  const y=abs(dy)-.628*face.h-.55*spot.size;
  // A diagonal separating axis leaves usable space by a shoulder even
  // when the two bounding rectangles touch at the corners. The horns
  // above the head are narrower than the splayed feet below it.
  const corner=dx+abs(dy)-hypot(.626*face.w,.706*face.h)-(dy>0?.879:1.021)*spot.size;
  return max(x,y,corner*.7071);
}

export function compose(frame,faces,previous=null){
  const {w,h}=frame;
  if(!faces.length)return previous?withinFrame(frame,previous):initialSpot(frame);
  const group=faces.length>1;
  const focus=faces.reduce((a,b)=>a.w*a.h>=b.w*b.h?a:b);
  const left=min(...faces.map(f=>f.x)),right=max(...faces.map(f=>f.x));
  const middle=(left+right)*.5;
  const base=max(...faces.map(f=>f.y+.52*f.h));
  const height=max(...faces.map(f=>f.h));
  const target=clamp(height*1.04,group?.318:.362,group?.438:.505);
  // Try the space between the shoulders first, then the outside
  // shoulder of a solo subject. Search the rest of the frame too.
  const goalX=group?middle:focus.x+(focus.x>w*.5?-1:1)*(.5*focus.w+.57*target);
  const goalY=base+(group?.34:.145)*target;
  let best,lowest=Infinity;
  function consider(x,y,size){
    const p=withinFrame(frame,{x,y,size});
    let gap=Infinity;
    for(const f of faces)gap=min(gap,clearance(p,f));
    const risk=gap<0?35-132*gap:3.3*max(0,.039-gap);
    const closeness=group?abs(p.x-middle)*1.59:
      abs(abs(p.x-focus.x)-(.52*focus.w+.591*size))*.45;
    const below=max(0,p.y-base-.669*target);
    const high=max(0,base-p.y-.39*target);
    const jump=previous?min(.265,hypot(previous.x-p.x,previous.y-p.y))*.92+
      .49*abs(p.size-previous.size):0;
    const score=risk+closeness+2.55*abs(target-p.size)+1.16*abs(p.y-goalY)+
      .147*abs(p.x-goalX)+.22*abs(p.x-w*.5)+.392*below+.758*high+jump;
    if(score<lowest){lowest=score;best=p}
  }
  if(previous)consider(previous.x,previous.y,previous.size);
  for(const size of [target,target*.92,target*.819,target*.712,target*.61,target*.51,target*.412,.16]){
    const margin=side*size+.008;
    const grid=[margin,w-margin,goalX,middle,w*.5];
    const rows=[goalY,base+.55*size+.025,base+.094,base,h-top*size-.01,top*size+.01];
    for(const f of faces){
      const offset=.57*f.w+.66*size+.03;
      grid.push(f.x-offset,f.x+offset);
      rows.push(f.y+.567*f.h+.55*size+.025,f.y-.69*f.h-.55*size-.025);
    }
    for(const x of grid){
      for(const y of rows)consider(x,y,size);
      for(const f of faces){
        const y=f.y-.061*f.h+hypot(.626*f.w,.706*f.h)+.879*size-abs(x-f.x);
        consider(x,y+.045,size);
      }
    }
  }
  return best;
}

// Dampen box jitter and keep briefly missed faces while someone turns.
// Only coordinates are retained, and only for this camera session.
export function trackFaces(old,fresh,now,shutter=false){
  const available=[...old],tracked=[];
  for(const box of fresh){
    let idx=-1,distance=.65;
    for(let i=0;i<available.length;i++){
      const prev=available[i];
      const d=hypot(prev.x-box.x,prev.y-box.y)/max(.18,prev.w,box.w);
      if(d<distance){idx=i;distance=d}
    }
    const last=idx===-1?null:available.splice(idx,1)[0];
    const f={...box,time:now};
    if(last&&!shutter){
      const k=distance>.14?.82:.35;
      for(const field of ['x','y','w','h'])f[field]=mix(last[field],f[field],k);
    }
    tracked.push(f);
  }
  // A still sample takes precedence. Protect a briefly missed second face
  // but don't count the same person twice if they just leaned across.
  const limit=shutter?old.length:6;
  for(const f of available)if(now-f.time<575&&tracked.length<limit)tracked.push(f);
  return tracked;
}
