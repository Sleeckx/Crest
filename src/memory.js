import {appearance,styleKeys,holiday} from './looks.js';
import {clamp} from './math.js';
import {callHistory} from './friends.js';
import {treats,normalizeRelationship,mergeRelationship} from './relationship.js';

export {treats};
export const wardrobe=['plain','bow','bloom','star','phones','glasses'];
export const key='crest.memories.v1';
export const milestones=[
  ['sweet','Sweet tooth',s=>s.candies>=5,'Eat five treats'],
  ['heart','Snuggle bug',s=>s.cuddles>=3,'Give three belly rubs'],
  ['dance','Happy feet',s=>s.dances>=1,'Finish a dance phrase'],
  ['ball','Good catch',s=>s.volley>=5,'Play five volleys'],
  ['star','Bubble star',s=>s.bubbles>=10,'Pop ten bubbles'],
  ['tricks','Showtime',s=>s.tricks.length>=8,'Try all eight tricks'],
  ['firefly','Glow buddy',s=>s.flies>=8,'Find eight fireflies'],
  ['drum','Duet',s=>s.echo>=4,'Echo four beats'],
  ['cup','Star scout',s=>s.cups>=3,'Find three stars'],
  ['trampoline','Sky high',s=>s.bounce>=5,'Bounce five times'],
  ['berry','Snack pal',s=>s.snacks>=4,'Guess four cravings'],
  ['cards','Twins',s=>s.pairs>=4,'Match four pairs'],
  ['bath','Bubble buddy',s=>s.bath>=1,'Finish a bubble bath']
];

// Each game choice is a vote for one of three bedtime companions.
export const playmate=mode=>['bubbles','flies','bath'].includes(mode)?'duck':
  ['pairs','cups','bounce'].includes(mode)?'bunny':'bear';
export const favourite=m=>m.duck>m.bear&&m.duck>=m.bunny?'duck':m.bunny>m.bear?'bunny':'bear';

export const tricks=['wave','dance','nap','beg','cheer','stretch','sneeze','peekaboo'];
const count=v=>Number.isSafeInteger(v)&&v>0?Math.min(v,99999999):0;
export function tidyName(value){
  if(typeof value!=='string')return 'Crest';
  return Array.from(value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,12).join('')||'Crest';
}
export function normalize(raw={},prefersCalm=false,phone=false){
  if(!raw||typeof raw!=='object')raw={};
  const bool=(k,d)=>typeof raw[k]==='boolean'?raw[k]:d;
  return {
    name:tidyName(raw.name),lang:raw.lang==='pt'?'pt-PT':['en','nl','pt-PT'].includes(raw.lang)?raw.lang:'auto',awake:bool('awake',true),
    hat:wardrobe.includes(raw.hat)?raw.hat:'plain',...appearance(raw),...holiday(raw),
    snack:treats.includes(raw.snack)?raw.snack:'sweet',called:callHistory(raw.called),
    relationship:normalizeRelationship(raw.relationship),
    candies:count(raw.candies),stars:count(raw.stars),cuddles:count(raw.cuddles),
    dances:count(raw.dances),volley:count(raw.volley),bubbles:count(raw.bubbles),
    flies:count(raw.flies),cups:count(raw.cups),echo:count(raw.echo),
    bounce:count(raw.bounce),bath:count(raw.bath),snacks:count(raw.snacks),pairs:count(raw.pairs),
    bear:count(raw.bear),duck:count(raw.duck),bunny:count(raw.bunny),
    tricks:tricks.filter(n=>Array.isArray(raw.tricks)&&raw.tricks.includes(n)),
    music:bool('music',true),motion:bool('motion',phone&&!prefersCalm),
    haptics:bool('haptics',true),calm:bool('calm',prefersCalm),light:bool('light',false),
    // Older versions showed the paw lesson on every visit. Existing
    // players have already seen it, even if they never fed a treat.
    pawKnown:bool('pawKnown',count(raw.visits)>0||raw.intro===true||count(raw.stars)>0),
    intro:bool('intro',false),visits:count(raw.visits)+1,
    lastSeen:countDate(raw.lastSeen)
  };
}
function countDate(n){return Number.isSafeInteger(n)&&n>=0?Math.min(Date.now(),n):0}
export function bond(s){
  const level=1+Math.floor(Math.sqrt(s.stars/16));
  const progress=s.stars-16*(level-1)**2,goal=16*(2*level-1);
  return {level,progress,goal,pct:clamp(progress/goal)*100};
}
// A regular tab can outlive an installed window. Preserve entries earned
// in either window and only publish preferences that changed here.
const saves=new WeakMap();
const totals=['bath','bear','duck','bunny','candies','stars','cuddles','dances','bubbles','flies','cups','bounce','snacks','pairs'];
const choices=['name','hat','festive','season',...styleKeys,'snack','called','lang','music','motion','haptics','awake','calm','light'];
function remember(m,text){
  saves.set(m,{text,base:{...m,tricks:[...m.tricks]}});
}
function fromJSON(text){
  try{return JSON.parse(text)}catch{return null}
}
export function readMemory(){
  let text=null;
  try{text=localStorage.getItem(key)}catch{}
  const initial=normalize(fromJSON(text),matchMedia('(prefers-reduced-motion: reduce)').matches,
    !!(window.CrestDevice||navigator.maxTouchPoints>0));
  remember(initial,text);
  return initial;
}
export function syncMemory(m){
  const record=saves.get(m);
  if(!record)return false;
  let text;
  try{text=localStorage.getItem(key)}catch{return false}
  if(!text||record.text===text)return false;
  const raw=fromJSON(text);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
  const incoming=normalize(raw);
  incoming.visits=count(raw.visits);
  const old=record.base;
  mergeRelationship(m,old,incoming,raw.relationship);
  for(const name of choices)if(m[name]===old[name])m[name]=incoming[name];
  for(const name of totals){
    incoming[name]=Math.max(old[name],incoming[name]);
    m[name]=count(incoming[name]+Math.max(0,m[name]-old[name]));
  }
  for(const name of ['volley','echo','visits','lastSeen'])m[name]=Math.max(m[name],incoming[name]);
  m.tricks=tricks.filter(n=>incoming.tricks.includes(n)||m.tricks.includes(n));
  m.intro=m.intro||incoming.intro;
  m.pawKnown=m.pawKnown||incoming.pawKnown;
  saves.set(m,{text,base:incoming});
  return true;
}
export function saveMemory(memory){
  try{
    syncMemory(memory);
    memory.relationship=normalizeRelationship(memory.relationship);
    if(memory.season)Object.assign(memory,holiday(memory));
    const text=JSON.stringify({...memory,lastSeen:Date.now()});
    localStorage.setItem(key,text);
    remember(memory,text);
    return true;
  }catch{return false}
}
