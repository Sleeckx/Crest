import {clamp, mix, ramp, sin, PI, bell} from './math.js';

// A Crest MP3 carries its timing as the first ID3v2.3 PRIV frame. A short
// prefix is enough to read the chart without decoding the music at startup.
export const guitarKey='crest.guitar.v1';
export const maxGuitarBytes=2_000_000;
const owner='crest.guitar\0';
const decoder=new TextDecoder();
export function guitarChart(bytes){
  if(bytes.length<32||decoder.decode(bytes.subarray(0,6))!=='ID3\x03\0\0'||
    decoder.decode(bytes.subarray(10,14))!=='PRIV'||
    decoder.decode(bytes.subarray(20,20+owner.length))!==owner)return null;
  const length=new DataView(bytes.buffer,bytes.byteOffset).getUint32(14);
  let size=0;
  for(const n of bytes.subarray(6,10)){
    if(n>127)return null;
    size=size*128+n;
  }
  if(length>4096||length+10>size||length+20>bytes.length)return null;
  let chart;
  try{chart=JSON.parse(decoder.decode(bytes.subarray(20+owner.length,20+length)))}
  catch{return null}
  const {v,title,bpm,beats,lead,hits,picks}=chart||{};
  if(v!==1||typeof title!=='string'||!title.trim()||!/^[\p{L}\p{N} .’'-]{1,14}$/u.test(title)||
    !Number.isFinite(bpm)||bpm<60||bpm>200||!Number.isInteger(beats)||beats<8||beats>160||
    beats*60/bpm>60||!Number.isInteger(lead)||lead<0||lead>=beats||
    !Array.isArray(hits)||!hits.length||hits[0]?.[0]!==0)return null;

  if(picks!==undefined&&(!Array.isArray(picks)||picks.length!==hits.length||
    picks.some(i=>!Number.isInteger(i)||i<0||i>63)))return null;

  // One lookup per sixteenth, independent of how fast the phone draws.
  const slot=new Uint16Array(beats*4);
  let prev=-1;
  for(const [i,hit] of hits.entries()){
    if(!Array.isArray(hit)||hit.length!==2)return null;
    const [at,fret]=hit;
    if(!Number.isInteger(at)||at<=prev||at>=slot.length||
       !Number.isInteger(fret)||fret<0||fret>24)return null;
    if(i)slot.fill(i-1,prev,at);
    prev=at;
  }
  slot.fill(hits.length-1,prev);
  return {title,bpm,beats,lead,hits,slot,picks};
}

export function readGuitar(sample){
  const pos=sample.indexOf(',')+1;
  const chart=guitarChart(Uint8Array.fromBase64(sample.slice(pos,pos+6144)));
  return {sample,chart};
}

// The two built-in tabs include isolated attacks from the same guitar takes.
// Use the note sounding at contact, including a pick just across a loop seam.
export const pickSeconds=.384;
export function guitarPick(chart,beat){
  const tick=Math.floor((beat%chart.beats)*4);
  return chart.picks[chart.slot[tick]];
}

// High frets sit closer to the body of the instrument. Compress long
// position changes to fit the short neck and keep the plush paw on it.
function position(fret){
  const step=fret<6?7.5+.3*(6-fret):7.5-.75*(fret-6);
  return .484+.097*clamp(step,3,9);
}
export function guitarPhrase(beat,chart){
  const {beats,lead,hits,slot}=chart;
  const local=beat%beats,tick=local*4,loop=Math.floor(beat/beats);
  const i=slot[Math.floor(tick)],now=hits[i],next=hits[i+1];
  const span=(next?.[0]??slot.length)-now[0],phase=(tick-now[0])/span;
  const move=ramp(1-Math.min(1,1.42/span),1,phase);
  const fret=mix(position(now[1]),position((next||hits[0])[1]),move);
  // Cross the strings at each attack. Preserve direction across odd-length
  // phrases so the pick rebounds instead of snapping at the loop point.
  const direction=(loop*hits.length+i)%2?1:-1;
  const stroke=direction*sin(PI*phase)*(span>1?.127:.093);
  const solo=Math.max(bell(local,lead+1.6,2.44),bell(local,beats-6.25,2.93))*
    ramp(0,1.3,local)*ramp(beats,beats-1.3,local);
  return {fret,stroke,solo};
}
