import test from 'node:test';
import assert from 'node:assert/strict';
import {Relationship} from '../src/relationship.js';
import {key,normalize,readMemory,saveMemory,syncMemory,treats} from '../src/memory.js';
import {vocalSongs} from '../src/singing.js';
import {games} from '../src/play.js';
import {lengths} from '../src/pose.js';
import {seeded} from '../src/math.js';

const spots=['head','belly','horn','left','right','cheek'];
const history=[
  ['stroking','favouriteSpot','spots',spots,2],
  ['ate','favouriteTreat','meals',treats,3],
  ['played','favouriteGame','games',games,2],
  ['performed','favouriteSong','songs',vocalSongs,2]
];
function fixture(t){
  const values=new Map();
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  for(const [name,value] of Object.entries({localStorage:storage,window:{},matchMedia:()=>({matches:false})})){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]});
  }
  return {values,storage};
}
function dayClock(t){
  const now=new Date(2026,11,31,23,59,57).getTime();
  let stamp=now;
  t.mock.method(Date,'now',()=>stamp);
  return {now,advance:n=>stamp+=n};
}
const pet=m=>new Relationship(m);
const invalid=[null,false,12,-1,{},[],['sing'],'','__proto__','toString','constructor','hello','missing','rock','pretender','adios'];

for(const [action,favourite,keyName,options,threshold] of history){
  test(action+' learns only on completed repetitions of a real choice, including each option',()=>{
    for(const id of options){
      const m=normalize({snack:'donut',stars:82}),r=pet(m);
      assert.equal(r[favourite],null);
      for(const value of invalid)assert.equal(r[action](value),false);
      for(let j=1;j<=threshold;j++){
        assert.equal(r[action](id),true);
        assert.equal(r[favourite],j===threshold?id:null);
      }
      assert.equal(m.snack,'donut');assert.equal(m.stars,82);
      const restored=pet(normalize(JSON.parse(JSON.stringify(m))));
      assert.equal(restored[favourite],id);assert.deepEqual(restored.today(),r.today());
    }
  });
  test(favourite+' favours recent ties and can move on from an old habit',()=>{
    const [old,next]=options,m=normalize(),r=pet(m);
    for(let i=0;i<4;i++)r[action](old);
    for(let i=0;i<3;i++)r[action](next);
    assert.equal(r[favourite],old);r[action](next);assert.equal(r[favourite],next);
    for(let i=0;i<40;i++)r[action](old);
    assert.equal(r[favourite],old);
    assert.equal(m.relationship[keyName].list.length,10);
    for(let i=0;i<5;i++)r[action](next);
    assert.equal(r[favourite],next);
  });
  test(favourite+' merges concurrent wins in a saturated history, one time only',t=>{
    fixture(t);
    const [one,two,three]=options,tab=readMemory(),first=pet(tab);
    for(let i=0;i<13;i++)first[action](one);
    assert.ok(saveMemory(tab));
    const app=readMemory(),second=pet(app);
    for(let i=0;i<5;i++){first[action](two);second[action](three)}
    assert.ok(saveMemory(tab));assert.ok(syncMemory(app));assert.ok(!syncMemory(app));
    assert.equal(second[favourite],three);
    assert.ok(saveMemory(app));assert.ok(saveMemory(tab));assert.ok(saveMemory(app));
    assert.equal(first[favourite],three);
    assert.deepEqual(readMemory().relationship[keyName],{n:23,list:[...Array(5).fill(two),...Array(5).fill(three)]});
  });
}
test('a visit teaches one voluntary hello, even when a new game object wraps the same save',()=>{
  for(const id of spots){
    const m=normalize(),r=pet(m);
    assert.equal(r.greeting,null);
    for(const value of invalid)assert.equal(r.greet(value),false);
    assert.ok(r.greet(id));assert.equal(r.greet(id),false);assert.equal(pet(m).greet(id),false);
    assert.equal(r.greeting,null);
    const later=pet(normalize(m));assert.ok(later.greet(id));assert.equal(later.greeting,id);
    later.newVisit();const next=id==='left'?'right':'left';later.greet(next);
    assert.equal(later.greeting,id);
    later.newVisit();later.greet(next);assert.equal(later.greeting,next);
    assert.equal(later.favouriteSpot,null);
  }
});
test('a visit can be quiet and a single unusual greeting does not train a habit',()=>{
  const m=normalize(),r=pet(m);
  for(const id of ['left','right','left','head','left','cheek','right']){
    r.newVisit();r.greet(id);assert.equal(r.greeting,null);
  }
  r.newVisit();r.newVisit();r.greet('right');assert.equal(r.greeting,'right');
});
test('a tap and a full stroke teach separate preferences without manufacturing rewards',()=>{
  const m=normalize(),r=pet(m);
  for(let i=0;i<3;i++){r.newVisit();r.greet('cheek');r.stroking('horn')}
  assert.equal(r.greeting,'cheek');assert.equal(r.favouriteSpot,'horn');
  assert.equal(m.stars,0);assert.equal(m.cuddles,0);assert.deepEqual(r.today(),[]);
});
test('two game instances can exchange consecutive greetings without reopening the local visit',t=>{
  fixture(t);
  const a=readMemory(),first=pet(a);first.greet('head');saveMemory(a);
  const b=readMemory(),second=pet(b);second.greet('head');saveMemory(b);
  assert.ok(syncMemory(a));assert.equal(first.greeting,'head');
  assert.equal(first.greet('belly'),false);assert.equal(second.greet('belly'),false);
  assert.ok(saveMemory(a));assert.deepEqual(readMemory().relationship.greetings.list,['head','head']);
});
test('all temperaments are stable across reloads, real gestures and both sides',()=>{
  const seen=new Set(),sides=new Set();
  for(let i=1;i<=10;i++){
    const m=normalize({relationship:{character:i}}),r=pet(m);
    assert.ok(lengths[r.habit]>0);assert.ok([-1,1].includes(r.side));
    seen.add(r.habit);sides.add(r.side);
    const next=pet(normalize({...m,coat:'honey',name:'Pip',stars:1e4}));
    assert.equal(next.habit,r.habit);assert.equal(next.side,r.side);
  }
  assert.deepEqual(seen,new Set(['inspect','scratch','fidget','wink','sway']));
  assert.equal(sides.size,2);
});
test('an installed copy started before the first save adopts the stored temperament',t=>{
  fixture(t);
  const app=readMemory(),tab=readMemory();
  app.relationship.character=7;tab.relationship.character=2;
  saveMemory(app);saveMemory(tab);
  assert.equal(tab.relationship.character,7);assert.equal(readMemory().relationship.character,7);
});
test('existing friendship contributes without extra rewards, trust cannot exceed one',()=>{
  const m=normalize(),r=pet(m);
  assert.ok(r.trust>0&&r.trust<.16);
  for(const amount of [1,5,50,100,1000,1e7]){
    const before=r.trust;m.stars+=amount;assert.ok(r.trust>before);
    const after=r.trust;m.cuddles+=amount;assert.ok(r.trust>after&&r.trust<=1);
  }
  const returning=pet(normalize({stars:100,cuddles:12,visits:55}));
  assert.ok(returning.trust>.52);assert.equal(returning.favouriteSong,null);
  assert.equal(returning.greeting,null);
});
test('only actual activities go into a dream and the menu preference remains independent',t=>{
  dayClock(t);
  const m=normalize({snack:'cookie'}),r=pet(m);
  for(const id of invalid)assert.equal(r.activity(id),false);
  for(const id of games){r.activity(id);assert.equal(r.favouriteGame,null)}
  assert.deepEqual(r.today(),games);
  r.ate('sweet');r.performed('skip');r.activity('dance');r.played('bath');
  assert.deepEqual(r.today(),[...games.slice(0,-1),'sweet','sing','dance','bath']);
  for(let i=0;i<100;i++)r.played('bubbles');
  assert.equal(r.today().at(-1),'bubbles');assert.equal(r.today().length,12);
  assert.equal(m.snack,'cookie');assert.equal(r.favouriteGame,'bubbles');
  r.today().pop();assert.equal(r.today().at(-1),'bubbles');
});
test('midnight clears dream memories without resetting learned preferences',t=>{
  const clock=dayClock(t);fixture(t);
  const tab=readMemory(),r=pet(tab);
  r.played('bath');r.performed('groove');r.performed('groove');r.ate('berry');saveMemory(tab);
  const installed=readMemory(),other=pet(installed);
  assert.deepEqual(other.today(),['bath','sing','berry']);
  clock.advance(2999);assert.equal(r.today().length,3);
  clock.advance(1);assert.deepEqual(r.today(),[]);assert.deepEqual(other.today(),[]);
  assert.equal(r.favouriteSong,'groove');other.played('cups');other.ate('cookie');
  saveMemory(installed);saveMemory(tab);
  assert.deepEqual(r.today(),['cups','cookie']);
  assert.deepEqual(readMemory().relationship.day.map(x=>x[1]),['cups','cookie']);
});
test('merging separate windows orders memories by activity time, independent of save order',t=>{
  const clock=dayClock(t);fixture(t);
  const tab=readMemory(),first=pet(tab);first.activity('dance');saveMemory(tab);
  const app=readMemory(),second=pet(app);
  clock.advance(10);first.activity('cups');
  clock.advance(10);second.performed('sing');
  clock.advance(10);first.ate('donut');
  clock.advance(10);second.played('cups');
  saveMemory(app);saveMemory(tab);saveMemory(app);
  assert.deepEqual(first.today(),['dance','sing','donut','cups']);
  assert.deepEqual(second.today(),first.today());assert.deepEqual(pet(readMemory()).today(),first.today());
});
test('returning to an older tab cannot move a shared event ahead of a newer event in the same millisecond',t=>{
  dayClock(t);fixture(t);
  const tab=readMemory(),first=pet(tab);first.activity('dance');saveMemory(tab);
  const app=readMemory(),second=pet(app);
  second.played('pairs');second.ate('sweet');saveMemory(app);
  first.performed('skip');saveMemory(tab);saveMemory(app);
  assert.deepEqual(first.today(),['dance','pairs','sweet','sing']);
  assert.deepEqual(second.today(),first.today());
});
test('invalid, future and stale dream memories cannot become today’s events',t=>{
  const {now}=dayClock(t);
  const day=[[now-86400000,'dance'],[now+1,'bubbles'],[now,'adios'],[now,'__proto__'],[now,'ball'],[],[now,''],null,{id:'sing'},['oops','sing']];
  const m=normalize({relationship:{day}});
  assert.deepEqual(pet(m).today(),['ball']);assert.deepEqual(m.relationship.day,[[now,'ball']]);
});
test('hostile local data is reduced to valid bounded identifiers and tiny histories',()=>{
  for(const bad of [false,null,9123,[],{},'x'.repeat(1e4)]){
    const m=normalize({relationship:bad}),r=pet(m);
    assert.equal(r.greeting,null);assert.equal(r.favouriteSpot,null);assert.ok(lengths[r.habit]>0);
  }
  const relationship={character:99,unwanted:'x'.repeat(2e5),day:Array(1000).fill([Infinity,'sing'])};
  for(const [, ,keyName] of history)relationship[keyName]={n:Infinity,list:Array(1e4).fill('__proto__')};
  relationship.greetings={n:Date.now(),list:[1,{},[],null,'hello','head']};
  const m=normalize({relationship}),r=pet(m);
  assert.deepEqual(m.relationship.greetings,{n:1,list:['head']});assert.equal(r.greeting,null);
  for(const [,fav] of history)assert.equal(r[fav],null);
  assert.equal(({}).unwanted,undefined);
  assert.ok(JSON.stringify(m.relationship).length<480);
});
test('an obsolete save cannot erase the current preferences, even with multiple unsaved changes',t=>{
  const {values}=fixture(t);
  const tab=readMemory(),first=pet(tab);
  first.stroking('left');first.stroking('left');first.greet('left');saveMemory(tab);
  first.stroking('belly');first.activity('flies');
  values.set(key,JSON.stringify({name:'Other',stars:16,relationship:{character:-1,day:'unknown',spots:null}}));
  assert.ok(syncMemory(tab));assert.equal(first.favouriteSpot,'left');assert.equal(tab.name,'Other');
  assert.ok(saveMemory(tab));assert.equal(pet(readMemory()).favouriteSpot,'left');
  assert.deepEqual(pet(readMemory()).today(),['flies']);
});
test('quota errors preserve unsaved learning and merge it once storage returns',t=>{
  const {storage}=fixture(t);
  const tab=readMemory(),r=pet(tab);r.ate('berry');r.ate('berry');saveMemory(tab);
  const app=readMemory(),second=pet(app);
  const write=storage.setItem;storage.setItem=()=>{throw new Error('quota')};
  r.ate('berry');assert.equal(saveMemory(tab),false);assert.equal(r.favouriteTreat,'berry');
  storage.setItem=write;second.ate('sweet');saveMemory(app);
  assert.ok(saveMemory(tab));assert.equal(pet(readMemory()).favouriteTreat,'berry');
  assert.equal(readMemory().relationship.meals.n,4);
});
test('ten thousand mixed experiences leave a small, reloadable local history',()=>{
  const m=normalize(),r=pet(m),random=seeded(885);
  for(let i=0;i<1e4;i++){
    const [action,,,options]=history[Math.floor(random()*history.length)];
    r[action](options[Math.floor(random()*options.length)]);
    if(i%11===0){r.newVisit();r.greet(spots[i%spots.length])}
  }
  assert.ok(JSON.stringify(m.relationship).length<1180);
  assert.deepEqual(normalize(m).relationship,m.relationship);
  assert.equal(m.stars,0);assert.equal(m.candies,0);
});
