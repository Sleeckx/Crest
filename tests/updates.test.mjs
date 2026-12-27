import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {buildSync} from 'esbuild';
import {idleForUpdate,Releases} from '../pwa/updates.js';
import {garden} from './garden-fixture.mjs';

const base='https://example.test/Crest/';
const events=fields=>Object.assign(new EventTarget(),fields);
const fire=(target,type,fields)=>target.dispatchEvent(Object.assign(new Event(type),fields));
// Drain the registration and launch promise chains without advancing the clock.
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function worker(state='activated'){
  return events({state,requests:[],postMessage(m){this.requests.push(m)},
    change(state){this.state=state;fire(this,'statechange')}});
}
function network(active=worker()){
  const reg=events({scope:base,active,updates:0,async update(){this.updates++},
    download(w){this.installing=w;fire(this,'updatefound')}});
  const workers=events({controller:active,started:0,registrations:[],lookups:[],
    startMessages(){this.started++},
    async getRegistration(url){this.lookups.push(url);return reg},
    async register(...args){this.registrations.push(args);return reg},
    claim(w){this.controller=w;fire(this,'controllerchange')},
    report(revision,source=this.controller,type='crest:release'){
      fire(this,'message',{source,data:{type,revision}});
    }});
  return {workers,reg,active};
}
function launch(t,{net=network(),online=true,revision='a'}={}){
  t.mock.timers.enable({apis:['setTimeout']});
  const trace=[],statuses=[];
  const releases=new Releases({workers:net.workers,base,online:()=>online,revision,
    status:s=>statuses.push(s),refresh:()=>trace.push('refresh'),reload:()=>trace.push('reload')});
  releases.launch.then(()=>trace.push('play'));
  const advance=async ms=>{t.mock.timers.tick(ms);await settle()};
  return {...net,trace,statuses,releases,advance};
}
const panel=(game={})=>({tip:{hidden:true},game:{name:'idle',action:{time:.18},
  pawTime:-1,treats:[],...game}});

test('only a settled garden is safe, including when a separate Together panel stays connected',()=>{
  assert.equal(idleForUpdate(panel()),true);
  for(const block of [{open:'settings'},{open:'selfie'},{open:'dance'},{showing:true},{tip:{hidden:false}},
    {together:{link:{}}},{together:{live:true}},{together:{match:{}}}]){
    assert.equal(idleForUpdate({...panel(),...block}),false,JSON.stringify(block));
  }
  for(const block of [{name:'sneeze'},{action:{time:.179}},{action:{time:2,pending:'wave'}},
    {gameActive:true},{onCall:true},{hangup:{}},{performing:true},{asleep:true},
    {touch:{}},{response:{released:2}},{tingle:{}},{air:.001},{treats:[{}]},
    {driver:0},{pawTime:0},{peek:{held:true,waiting:new Map()}},{peek:{waiting:new Map([[0,{}]])}}]){
    assert.equal(idleForUpdate(panel(block)),false,JSON.stringify(block));
  }
});

for(const name of ['highFive','butterfly','present','nap']){
  test('an update arriving during '+name+' waits for the garden and preserves the coat',async t=>{
    const {g,step,until}=garden({settings:{fur:'fluffy'}});
    const {workers,releases,trace}=launch(t,{online:false});
    await settle();
    const ui={...panel(),game:g,updateMemory(){trace.push('save '+g.memory.fur)}};
    g.events.controlsVisible=()=>!!releases.pending;
    if(name==='highFive'){
      g.startGame('pairs');
      g.play.celebrate(g.x,.631,true);
      g.endGame();
    }else if(name==='nap')g.act('nap');
    else g.begin(name,{personal:true,side:1,auto:true});
    step(.7);
    assert.equal(g.name,name);
    workers.report('b');
    releases.step(ui,1);
    step(.6);
    assert.equal(g.name,name);
    releases.step(ui,2);
    assert.deepEqual(trace,['play','refresh']);
    if(name==='nap'){
      // The short idle gap before a chosen wake-up cuddle isn't safe.
      g.feelings.pick=()=>'snuggle';
      g.act('nap');
      until(()=>g.action.pending==='snuggle');
      releases.step(ui,3);
      until(()=>g.name==='snuggle');
      step(.72);
      releases.step(ui,4);
      assert.deepEqual(trace,['play','refresh']);
    }else g.attend();
    until(()=>g.name==='idle'&&!g.action.pending&&g.action.time>.2);
    assert.equal(g.name,'idle');
    releases.step(ui,5);
    releases.step(ui,6);
    assert.deepEqual(trace,['play','refresh','save fluffy','reload']);
  });
}

test('real canceled touches, a pending peek, Memory and its exit each defer a verified update',async t=>{
  const {g,s,step}=garden();
  const {workers,releases,trace}=launch(t,{online:false});
  await settle();
  const ui={...panel(),game:g,updateMemory(){trace.push('save')}};
  workers.report('b');
  g.down(0,s.ceiling-.01,5);
  assert.equal(g.peek.waiting.size,1);
  releases.step(ui,1);
  g.up(0,s.ceiling-.01,true,5);
  assert.equal(idleForUpdate(ui),true);
  g.down(g.shownX,g.pose.bodyY,0);
  releases.step(ui,2);
  g.up(g.shownX,g.pose.bodyY,true,0);
  releases.step(ui,3);
  step(.32);
  assert.equal(idleForUpdate(ui),true);
  g.startGame('pairs');
  releases.step(ui,4);
  g.endGame();
  releases.step(ui,5);
  assert.deepEqual(trace,['play','refresh']);
  step(.32);
  releases.step(ui,6);
  assert.deepEqual(trace,['play','refresh','save','reload']);
});

test('a missing service worker API cannot strand a player at boot',async t=>{
  const {statuses,trace,releases}=launch(t,{net:{}});
  await settle();await releases.check();
  assert.deepEqual(statuses,['retry']);
  assert.deepEqual(trace,['play']);
});

test('the first visit runs immediately and registers only this game with an uncached worker script',async t=>{
  const net=network(null),registration=Promise.withResolvers();
  net.workers.getRegistration=()=>registration.promise;
  const {trace,statuses,workers,reg}=launch(t,{net});
  await settle();
  assert.deepEqual(trace,['play']);
  registration.resolve({scope:'https://example.test/',active:worker()});
  await settle();
  assert.deepEqual(workers.registrations,[['./sw.js',{scope:'./',updateViaCache:'none'}]]);
  const w=worker('installing');
  reg.download(w);w.change('redundant');
  assert.deepEqual(statuses,['retry']);
  assert.deepEqual(trace,['play']);
});

test('the current revision opens once, with duplicate checks and duplicate messages ignored',async t=>{
  const net=network(),hold=Promise.withResolvers();
  net.reg.update=function(){this.updates++;return hold.promise};
  const {trace,workers,active,reg,releases,advance}=launch(t,{net});
  await Promise.all([releases.check(),releases.check()]);
  workers.report('a');
  await settle();
  assert.deepEqual(trace,[]);
  hold.resolve();await settle();
  assert.equal(workers.started,1);
  assert.deepEqual(workers.lookups,[base]);
  assert.equal(reg.updates,1);
  assert.deepEqual(active.requests,[{type:'crest:check'}]);
  workers.report('a');workers.report('a');
  await settle();
  assert.deepEqual(trace,['play']);
  await releases.check();
  workers.report('a');
  await advance(90000);
  assert.equal(reg.updates,2);
  assert.deepEqual(trace,['play']);
});

test('a cached launch waits through installation and controller takeover, then skips the old game entirely',async t=>{
  const {trace,workers,active,reg,releases,advance}=launch(t);
  await settle();
  const w=worker('installing');
  reg.download(w);
  w.change('installed');
  workers.report('a');
  workers.report('b',w);
  await advance(25000);
  assert.deepEqual(trace,[]);
  reg.installing=null;reg.active=w;
  w.change('activating');
  workers.claim(w);
  assert.deepEqual(w.requests,[{type:'crest:check'}]);
  workers.report('a',active);
  w.change('activated');
  await advance(1999);
  assert.deepEqual(trace,[]);
  workers.report('b');workers.report('b');
  workers.report('a');releases.start();await releases.check();
  await advance(90000);
  assert.deepEqual(trace,['reload']);
  assert.deepEqual(workers.lookups,[base]);
});

test('the new page and its controlling worker agree after a reload',async t=>{
  const {workers,trace,releases,advance}=launch(t,{revision:'b'});
  await settle();
  workers.report('b');workers.report('b');
  await advance(90000);
  releases.step(panel(),90000);
  assert.deepEqual(trace,['play']);
});

test('a stalled lookup cannot hold the old copy past three seconds, late verification waits for idle',async t=>{
  const net=network(),hold=Promise.withResolvers();
  net.workers.getRegistration=()=>hold.promise;
  const {trace,workers,reg,releases,advance}=launch(t,{net});
  await advance(2999);assert.deepEqual(trace,[]);
  await advance(1);assert.deepEqual(trace,['play']);
  hold.resolve(reg);await settle();
  workers.report('b');
  const ui={...panel(),showing:true,updateMemory(){trace.push('save')}};
  releases.step(ui,4000);
  assert.deepEqual(trace,['play','refresh']);
  ui.showing=false;releases.step(ui,5000);
  assert.deepEqual(trace,['play','refresh','save','reload']);
});

test('an existing waiting download has a hard deadline even after duplicate updatefound events',async t=>{
  const net=network(),w=worker('installed');
  net.reg.waiting=w;
  const {trace,reg,releases,advance}=launch(t,{net});
  await settle();
  await advance(44000);
  reg.download(w);
  await releases.check();
  await advance(999);
  assert.equal(reg.updates,0);
  assert.deepEqual(trace,[]);
  await advance(1);
  assert.deepEqual(trace,['play']);
});

test('a browser already activating on launch gets two seconds to answer after activation',async t=>{
  const net=network(worker('activating'));
  net.active.postMessage=()=>{throw Error('controller stopped')};
  const {trace,advance}=launch(t,{net});
  await settle();
  await advance(6500);
  net.active.change('activated');
  await advance(1999);assert.deepEqual(trace,[]);
  await advance(1);assert.deepEqual(trace,['play']);
});

test('a newer candidate supersedes the first, and a rejected download releases the verified old game',async t=>{
  const {trace,statuses,reg,advance}=launch(t);
  await settle();
  const a=worker('installing'),b=worker('installing');
  reg.download(a);reg.download(b);
  a.change('redundant');
  await advance(4000);
  assert.deepEqual(trace,[]);
  b.change('redundant');
  await settle();
  assert.deepEqual(statuses,['ready']);
  assert.deepEqual(trace,['play']);
});

test('a failed update check still runs the cached game and allows a later network retry',async t=>{
  const net=network();
  net.reg.update=async function(){if(!this.updates++)throw Error('disconnected')};
  const {workers,trace,statuses,releases}=launch(t,{net});
  await settle();
  assert.deepEqual(trace,['play']);
  assert.deepEqual(statuses,['ready']);
  await releases.check();
  workers.report('b');
  assert.equal(net.reg.updates,2);
  assert.deepEqual(trace,['play','refresh']);
});

test('only a current controller can stage a release and it can withdraw a stale update',async t=>{
  const {active,workers,trace,reg,releases}=launch(t,{online:false});
  await settle();
  assert.equal(reg.updates,0);
  const b=worker();
  workers.claim(b);
  for(const revision of [null,undefined,12,{},''])workers.report(revision);
  workers.report('b',active);workers.report('b',null);workers.report('b',b,'crest:check');
  assert.deepEqual(trace,['play']);
  workers.report('b');workers.report('b');
  assert.equal(releases.pending,'b');
  workers.claim(active);workers.report('a');
  assert.equal(releases.pending,'');
  releases.step(panel(),5000);
  assert.deepEqual(trace,['play','refresh','refresh']);
});

test('full storage delays reload without repeated writes and rechecks Together before saving again',async t=>{
  const {trace,workers,releases}=launch(t,{online:false});
  await settle();
  workers.report('b');
  let full=true;
  const ui={...panel(),updateMemory(){trace.push('save');this.saved=!full}};
  releases.step(ui,1000);
  for(let n=1001;n<6000;n++)releases.step(ui,n);
  assert.deepEqual(trace,['play','refresh','save']);
  releases.step(ui,6000);
  full=false;
  ui.together={link:{}};
  releases.step(ui,11000);
  assert.deepEqual(trace,['play','refresh','save','save']);
  ui.together=null;
  releases.step(ui,11001);releases.step(ui,12000);
  assert.deepEqual(trace,['play','refresh','save','save','save','reload']);
});

// Pointer and install-prompt guards are owned by install.js, outside the
// game. Run the same hosted bundle in an isolated page with a manual clock.
async function hosted(){
  const {workers}=network(),trace=[];
  let now=0,quick;
  const node=()=>events({append(el){if(el.id==='homeQuick')quick=el},
    insertBefore(){},querySelector:node,setAttribute(){},removeAttribute(){}});
  const window=events({isSecureContext:true}),document=events({
    body:{dataset:{ready:'true'},classList:{toggle(){}}},
    createElement:node,querySelector:()=>({content:'a'}),
    getElementById:id=>id==='getCrest'?null:node()
  });
  window.top=window;
  const location={href:base,protocol:'https:',reload:()=>trace.push('reload')};
  const js=buildSync({entryPoints:['pwa/install.js'],bundle:true,write:false}).outputFiles[0].text;
  const navigator={serviceWorker:workers,onLine:false};
  runInNewContext(js,{window,document,location,URL,navigator,matchMedia:()=>events({matches:false}),
    setInterval(){},clearTimeout(){},performance:{now:()=>now}});
  await settle();
  navigator.onLine=true;
  const ui={...panel(),updateMemory(){trace.push('save')}};
  const view=window.crestInstall.connect(ui,s=>s,s=>s);
  const frame=ms=>{now+=ms;view.step()};
  return {window,document,workers,trace,frame,view,quick};
}

test('a button press, second finger, cancellation and keyboard input must all finish before a reload',async()=>{
  const {window,document,workers,trace,frame}=await hosted();
  fire(window,'pointerdown',{pointerId:0});
  fire(window,'pointerdown',{pointerId:9});
  workers.report('b');
  frame(8000);
  fire(window,'pointerup',{pointerId:9});
  frame(2000);
  fire(window,'pointercancel',{pointerId:0});
  frame(199);
  fire(window,'keydown',{key:'Enter'});
  frame(199);
  document.hidden=true;frame(5000);
  document.hidden=false;delete document.body.dataset.ready;frame(5000);
  assert.deepEqual(trace,[]);
  document.body.dataset.ready='true';frame(1);frame(1);
  assert.deepEqual(trace,['save','reload']);
});

test('an interrupted pointer cannot block an update forever, or interrupt an Android install prompt',async()=>{
  const {window,workers,trace,frame,view,quick}=await hosted();
  const choice=Promise.withResolvers();
  fire(window,'beforeinstallprompt',{prompt:()=>choice.promise});
  fire(quick,'click');
  assert.equal(quick.disabled,true);
  fire(window,'pointerdown',{pointerId:7});
  workers.report('b');
  frame(10000);
  assert.equal(view.reserved(),true);
  assert.deepEqual(trace,[]);
  fire(window,'blur');
  frame(1000);
  assert.deepEqual(trace,[]);
  choice.resolve({outcome:'dismissed'});
  await settle();
  assert.equal(quick.disabled,false);
  frame(10);
  assert.deepEqual(trace,['save','reload']);
});
