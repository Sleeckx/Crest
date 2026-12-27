import test from 'node:test';
import assert from 'node:assert/strict';
import {christmasYear,festive,holiday,hornsOf,hatOf} from '../src/looks.js';
import {saveMemory,readMemory,key,syncMemory,normalize} from '../src/memory.js';
function setup(t){
  const values=new Map();
  let writes=0;
  const store={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;values.set(k,v)}};
  for(const [name,value] of Object.entries({localStorage:store,window:{},matchMedia:()=>({matches:false})})){
    const d=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{if(d)Object.defineProperty(globalThis,name,d);else delete globalThis[name]});
  }
  return {values,writes:()=>writes};
}
test('returning to an older tab after installation preserves the current pet',t=>{
  const {writes}=setup(t);
  const tab=readMemory();tab.name='Bibi';tab.candies=12;tab.tricks.push('sneeze');
  assert.equal(saveMemory(tab),true);
  const app=readMemory();
  app.stars=29;app.candies++;app.lang='nl';app.name='Peaches';app.music=false;app.hat='bow';
  app.tricks.push('wave');app.volley=9;
  saveMemory(app);
  assert(syncMemory(tab));assert.equal(writes(),2);
  assert(!syncMemory(tab));assert.equal(tab.music,false);assert.equal(tab.name,'Peaches');
  tab.stars+=2;tab.tricks.push('dance');tab.echo=7;tab.hat='phones';
  saveMemory(tab);
  saveMemory(app);
  const final=readMemory();
  assert.equal(final.stars,31);assert.equal(final.candies,13);
  assert.equal(final.name,'Peaches');assert.equal(final.hat,'phones');assert.equal(final.lang,'nl');
  assert.deepEqual(final.tricks,['wave','dance','sneeze']);
  assert.equal(final.echo,7);assert.equal(final.volley,9);assert.equal(final.visits,3);
});
test('independent earned rewards accumulate and personal bests stay at the higher value',t=>{
  setup(t);
  const tab=readMemory();tab.candies=50;tab.stars=20;
  saveMemory(tab);
  const app=readMemory();
  tab.stars+=2;tab.candies++;tab.echo=6;tab.hat='star';
  app.stars+=3;app.echo=5;app.lang='pt';app.tricks.push('jump');app.candies++;
  saveMemory(tab);saveMemory(app);saveMemory(tab);
  assert.equal(tab.candies,52);assert.equal(tab.stars,25);assert.equal(tab.echo,6);
  assert.equal(tab.lang,'pt-PT');assert.equal(tab.hat,'star');
});
test('malformed snapshots and old progress cannot erase the current score',t=>{
  const {values}=setup(t);
  const tab=readMemory();
  tab.stars=40;tab.volley=9;saveMemory(tab);
  for(const text of ['oops','[]','false',null]){
    values.set(key,text);assert(!syncMemory(tab));
  }
  values.set(key,JSON.stringify({stars:13,volley:6}));
  assert(syncMemory(tab));
  assert.equal(tab.stars,40);assert.equal(tab.volley,9);
});

test('coat, fur, horns and paw markings survive changes from another window',t=>{
  const {values}=setup(t);
  const tab=readMemory();tab.stars=18;saveMemory(tab);
  const app=readMemory();
  app.coat='wisteria';app.fur='fluffy';app.padColor='mint';app.print='heart';
  app.horns='smooth';app.hat='bow';app.hornColor='rose';saveMemory(app);
  tab.stars+=2;saveMemory(tab);
  const final=readMemory();
  assert.equal(final.stars,20);assert.equal(final.coat,'wisteria');assert.equal(final.fur,'fluffy');
  assert.equal(final.hat,'bow');assert.equal(final.horns,'smooth');
  assert.equal(final.hornColor,'rose');assert.equal(final.print,'heart');
  assert.equal(final.padColor,'mint');
  values.set(key,JSON.stringify({coat:'bad',horns:'toString',print:'__proto__',feetColor:'ocean',padColor:null,stars:20}));
  const safe=readMemory();
  assert.equal(safe.coat,'lagoon');assert.equal(safe.horns,'classic');
  assert.equal(safe.print,'beans');assert.equal(safe.padColor,'rose');
  assert.equal(safe.stars,20);assert(!('feetColor' in safe));
});
test('Christmas is available 6 December through 6 January in local time only',()=>{
  for(const year of [2025,2026,2027,2028]){
    const around=(m,d,hour,minute=0,second=0)=>christmasYear(new Date(m===0?year+1:year,m,d,hour,minute,second));
    assert.equal(around(11,5,23,59,59),0);
    assert.equal(around(11,6,0),year);
    assert.equal(around(11,31,23,59,59),year);
    assert.equal(around(0,1,0),year);
    assert.equal(around(0,6,23,59,59),year);
    assert.equal(around(0,7,0),0);
    for(let i=1;i<=10;i++)assert.equal(around(i,15,12),0);
  }
  for(const piece of festive.slice(1)){
    const choice={festive:piece,season:2026};
    assert.deepEqual(holiday(choice,2026),choice);
    for(const season of [0,2025,2027])assert.deepEqual(holiday(choice,season),{festive:'everyday',season:0});
  }
  assert.equal(holiday({festive:'bad',season:2026},2026).season,0);
  const old=normalize({coat:'ocean',horns:'buds',hat:'glasses',season:2024,festive:'elf'});
  assert.equal(old.season,0);
  assert.equal(hatOf(old),'glasses');assert.equal(hornsOf(old),'buds');
  assert.equal(hornsOf({...old,festive:'santa'}),'smooth');
  assert.equal(hornsOf({...old,festive:'holly'}),'buds');
});

test('the paw lesson stays learned on upgrade, across tabs and after a reload',t=>{
  const {values}=setup(t);
  const old=normalize({visits:1});
  assert.equal(old.pawKnown,true);
  assert.equal(normalize({intro:true}).pawKnown,true);
  const tab=readMemory();assert.equal(tab.pawKnown,false);saveMemory(tab);
  const app=readMemory();assert.equal(app.pawKnown,false);
  app.pawKnown=true;saveMemory(app);assert.ok(syncMemory(tab));
  assert.equal(tab.pawKnown,true);
  saveMemory(tab);assert.equal(readMemory().pawKnown,true);
  assert.equal(JSON.parse(values.get(key)).pawKnown,true);
});
