import {vocalSongs} from './singing.js';

export const treats=['sweet','berry','donut','cookie'];
const spots=['head','belly','horn','left','right','cheek'];
// Keep save validation independent of the Play module, which loads memory.
const activities=['ball','bubbles','flies','bounce','echo','cups','snacks','pairs','bath'];
const pictures=[...activities,...treats,'dance','sing'];
const habits=['inspect','scratch','fidget','wink','sway'];
const windows={spots,greetings:spots,meals:treats,games:activities,songs:vocalSongs};
const size=10;
const greeted=new WeakSet();

// Only the last few experiences matter. A serial number lets a tab with
// unsaved progress merge a full window, even if every entry is identical.
function history(raw,allowed){
  const list=Array.isArray(raw?.list)?raw.list.slice(-size).filter(id=>allowed.includes(id)):[];
  const n=raw?.n;
  return {list,n:list.length===size&&Number.isSafeInteger(n)&&n>=size&&n<1e12?n:list.length};
}
function temperament(n){
  return Number.isInteger(n)&&n>=1&&n<=habits.length*2?n:0;
}

// A dream remembers the last time each little activity happened today.
// The cutoff follows local midnight, including days that change clocks.
function highlights(items,now){
  if(!Array.isArray(items))return [];
  const midnight=new Date(now).setHours(0,0,0,0);
  const recent=new Map();
  for(const entry of items.slice(-24)){
    if(!Array.isArray(entry))continue;
    const [at,id]=entry;
    if(!Number.isSafeInteger(at)||at<midnight||at>now||!pictures.includes(id))continue;
    if((recent.get(id)??-Infinity)>at)continue;
    recent.delete(id);recent.set(id,at);
  }
  return [...recent].map(([id,at])=>[at,id]).sort((a,b)=>a[0]-b[0]).slice(-12);
}
export function normalizeRelationship(raw){
  const character=temperament(raw?.character)||1+Math.floor(Math.random()*habits.length*2);
  const data={character,day:highlights(raw?.day,Date.now())};
  for(const key in windows)data[key]=history(raw?.[key],windows[key]);
  return data;
}

export function mergeRelationship(memory,base,incoming,source){
  const local=memory.relationship,saved=incoming.relationship,now=Date.now();
  // Two activities may have the same timestamp. Only append local
  // changes, or an old window could put yesterday's order back.
  const before=base.relationship.day;
  const pending=local.day.filter(([at,id])=>!before.some(([time,event])=>time===at&&event===id));
  saved.day=highlights([...before,...saved.day],now);
  const day=highlights([...saved.day,...pending],now);
  const character=temperament(source?.character)||local.character;
  const combined={character,day};
  for(const key in windows){
    const was=base.relationship[key],here=local[key];
    // Don't erase a learned preference when an old app publishes its save.
    if(saved[key].n<=was.n)saved[key]=was;
    const latest=saved[key],added=here.n-was.n;
    combined[key]=added>0?{
      n:latest.n+added,list:[...latest.list,...here.list.slice(-added)].slice(-size)
    }:latest;
  }
  memory.relationship=combined;
}

function preferred({list},threshold=2){
  // If two favourites tie, the most recently enjoyed one wins.
  let winner=null,high=threshold;
  for(let i=0;i<list.length;i++){
    let votes=1;
    for(let j=0;j<i;j++)if(list[j]===list[i])votes++;
    if(votes>=high){winner=list[i];high=votes}
  }
  return winner;
}
function append(memory,key,id){
  if(!windows[key].includes(id))return false;
  const data=memory.relationship,prior=data[key];
  // Replace, rather than mutate, the nested snapshot held by saveMemory.
  const next={n:prior.n+1,list:[...prior.list.slice(1-size),id]};
  memory.relationship={...data,[key]:next};
  return true;
}

export class Relationship {
  constructor(memory){this.memory=memory}
  get habit(){return habits[(this.memory.relationship.character-1)%habits.length]}
  get side(){return this.memory.relationship.character>habits.length?1:-1}
  get trust(){
    const m=this.memory;
    return 1-.936/(1+m.stars/124+m.cuddles/15);
  }
  get favouriteSpot(){return preferred(this.memory.relationship.spots)}
  get favouriteTreat(){return preferred(this.memory.relationship.meals,3)}
  get favouriteGame(){return preferred(this.memory.relationship.games)}
  get favouriteSong(){return preferred(this.memory.relationship.songs)}
  get greeting(){
    const {list}=this.memory.relationship.greetings;
    // Once learned, one unusual hello won't break the ritual.
    for(let i=list.length-1;i>0;i--)if(list[i]===list[i-1])return list[i];
    return null;
  }
  newVisit(){greeted.delete(this.memory)}
  get awaitingHello(){return !greeted.has(this.memory)}
  greet(spot){
    if(!this.awaitingHello||!append(this.memory,'greetings',spot))return false;
    greeted.add(this.memory);
    return true;
  }
  stroking(spot){return append(this.memory,'spots',spot)}
  ate(kind){return append(this.memory,'meals',kind)&&this.activity(kind)}
  played(game){return append(this.memory,'games',game)&&this.activity(game)}
  performed(song){return append(this.memory,'songs',song)&&this.activity('sing')}
  activity(id){
    if(!pictures.includes(id))return false;
    const now=Date.now(),data=this.memory.relationship;
    const day=highlights([...data.day,[now,id]],now);
    this.memory.relationship={...data,day};
    return true;
  }
  today(){return highlights(this.memory.relationship.day,Date.now()).map(([,id])=>id)}
}
