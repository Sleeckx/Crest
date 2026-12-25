import test from 'node:test';
import assert from 'node:assert/strict';
import {saveMemory,readMemory,key,syncMemory} from '../src/memory.js';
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
