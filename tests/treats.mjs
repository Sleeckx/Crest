import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {treatVoices,phrases} from '../src/chirp.js';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:360,height:748},hasTouch:true,isMobile:true,offline:true});
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,320))});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
  await page.addInitScript(()=>{
    let seed=8502916;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest);
  await page.tap('#fab');await page.tap('#fab');
  await page.waitForFunction(()=>__crest.audio.ctx?.state==='running');
  const clips=[...new Set(Object.keys(treatVoices).flatMap(name=>phrases[name]?.[2].split(' ')||name))];
  const durations=await page.evaluate(async keys=>{
    const {game:g,audio:a}=__crest;
    g.begin('idle');g.nextEmote=g.nextAsk=1e6;
    a.setMusic(false);
    const dest=a.ctx.createMediaStreamDestination();a.master.connect(dest);
    window.chunks=[];window.record=new MediaRecorder(dest.stream);
    record.ondataavailable=e=>chunks.push(e.data);
    window.calls=[];window.sync=[];window.chews=[];
    const say=a.say.bind(a),mouth=a.mouth.bind(a),clip=a.clip.bind(a);
    a.say=async(...args)=>{
      const v=await say(...args);
      if(v)calls.push([v.name,v.start,v.end,g.name==='eat'?g.action.reaction:null]);
      return v;
    };
    a.clip=async(...args)=>{
      const note=await clip(...args);if(note&&['nibble','crunch','bite'].includes(note.name))chews.push(note.name);
      return note;
    };
    a.mouth=()=>{
      const v=mouth();if(v&&a.voice?.treat)sync.push(v.level);return v;
    };
    record.start();
    return Promise.all(keys.map(async k=>(await a.buffer(k)).duration));
  },clips);
  assert(durations.every(d=>Number.isFinite(d)&&d>0&&d<1.17));
  for(let i=0;i<4;i++)await page.touchscreen.tap(118+i*42,162);
  await page.waitForFunction(()=>__crest.game.memory.candies>=4&&!__crest.game.treats.length);
  const result=await page.evaluate(()=>{const g=__crest.game;g.nextEmote=g.nextAsk=1e6;g.action.pending=null;return {calls,sync,chews,count:g.memory.candies}});
  const liked=result.calls.filter(c=>c[3]);
  assert.equal(result.count,4);
  assert.equal(liked.length,4);
  assert.equal(new Set(liked.map(x=>x[0])).size,4);
  assert.equal(result.chews.length,12);
  for(let i=1;i<result.calls.length;i++)assert(result.calls[i][1]>=result.calls[i-1][2]);
  assert.ok(result.sync.some(x=>x>.115));
  console.log('Offline Chrome, four real taps, four completed reactions with music off',liked.map(x=>x[0]));
  const all=await page.evaluate(async names=>{
    const {audio:a}=__crest;
    const played=[];
    for(const key of names){
      while(a.voice?.end+.06>a.ctx.currentTime)await new Promise(r=>requestAnimationFrame(r));
      const v=await a.say(key,.282,1,0,true);
      played.push([v.name,v.end-v.start]);
    }
    while(a.voice?.end+.19>a.ctx.currentTime)await new Promise(r=>requestAnimationFrame(r));
    return played;
  },Object.keys(treatVoices));
  assert.equal(all.length,Object.keys(treatVoices).length);
  assert.ok(all.every(([,d])=>d>0&&d<1.178));
  const data=await page.evaluate(async()=>{
    const done=new Promise(r=>record.onstop=r);record.stop();await done;
    return new Promise(r=>{
      const reader=new FileReader();reader.onload=()=>r(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(chunks));
    });
  });
  await fs.writeFile('check-results/treats.webm',Buffer.from(data,'base64'));
  console.log('All snack calls decoded, scheduled and played',all.map(([name,t])=>[name,t.toFixed(2)]));
  assert.deepEqual(errors,[]);
}finally {await browser.close()}
