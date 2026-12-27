import {clamp} from './math.js';

// A recording includes the space before and after each chirp. Find the
// outer edges of the voice once, leaving the gaps inside trills intact.
const bounds=new WeakMap();
function voiced(buffer){
  if(bounds.has(buffer))return bounds.get(buffer);
  const x=buffer.getChannelData(0),rate=buffer.sampleRate;
  const block=Math.max(1,Math.round(rate*.005));
  const levels=[];
  let peak=0;
  for(let i=0;i<x.length;i+=block){
    let power=0;
    const end=Math.min(x.length,i+block);
    for(let j=i;j<end;j++)power+=x[j]*x[j];
    levels.push(power);
    peak=Math.max(peak,power);
  }
  const threshold=Math.max(block*.004**2,peak*.18**2);
  const audible=power=>power>threshold;
  const start=levels.findIndex(audible)*block/rate;
  const end=Math.min(buffer.duration,(levels.findLastIndex(audible)+1)*block/rate);
  const result={start:Math.max(0,start),end};
  bounds.set(buffer,result);
  return result;
}

// Keep natural pitch and articulation. For two sounds in one word,
// overlap only a little voiced material, measured at their playback speeds.
// The next clip still starts at sample zero and is completely interruptible.
export function speechTiming(parts,buffers,start,spacing=0){
  let at=start;
  const notes=[];
  for(const [i,p] of parts.entries()){
    const last=notes.at(-1),prev=parts[i-1];
    let attack;
    if(last&&!p.laugh&&!prev.laugh&&prev.pause<spacing){
      const a=voiced(buffers[i-1]),b=voiced(buffers[i]);
      const overlap=Math.min(.037-spacing*.16,
        .28*(a.end-a.start)/prev.pitch,.28*(b.end-b.start)/p.pitch);
      if(overlap>.004){
        const to=last.time+a.end/prev.pitch,from=to-overlap;
        const begin=from-b.start/p.pitch;
        // Very short clips can have a longer recording lead-in than the
        // preceding vowel. Never reverse note order or stack three voices.
        if(begin>last.time&&from>(last.attack?.to??last.time)){
          at=begin;
          attack=last.release={from,to};
        }
      }
    }
    const end=at+buffers[i].duration/p.pitch;
    notes.push({time:at,end,attack});
    at=end+Math.max(p.pause,-.5*(end-at));
  }
  return notes;
}

// Quarter-circle fades keep the combined level steady without boosting
// both recordings to full volume at the crossover.
export function blend(note,time){
  const progress=({from,to})=>clamp((time-from)/(to-from));
  if(note.attack&&time<note.attack.to)return Math.sin(progress(note.attack)*Math.PI/2);
  if(note.release&&time>=note.release.from)return Math.cos(progress(note.release)*Math.PI/2);
  return 1;
}
export function shapeVoice(note,volume){
  const gain=note.g.gain;
  if(note.attack)gain.value=0;
  for(const window of [note.attack,note.release]){
    if(!window)continue;
    const {from,to}=window;
    gain.setValueAtTime(window===note.attack?0:volume,from);
    for(let i=1;i<=5;i++){
      const time=from+(to-from)*i/5;
      gain.linearRampToValueAtTime(volume*blend(note,time),time);
    }
  }
}
