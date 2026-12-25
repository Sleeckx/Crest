import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {laughs} from '../src/chirp.js';
await fs.mkdir('check-results',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:360,height:748},hasTouch:true,isMobile:true,offline:true});
  page.setDefaultTimeout(28000);
  page.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,320))});
  await page.addInitScript(()=>{
    let seed=127;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest);
  await page.tap('#fab');await page.tap('#fab');
  await page.waitForFunction(()=>__crest.audio.ctx?.state==='running');
  const durations=await page.evaluate(async keys=>{
    const {game:g,audio:a}=__crest;
    g.begin('idle');g.nextEmote=g.nextAsk=1e6;
    a.setMusic(false);
    const dest=a.ctx.createMediaStreamDestination();a.master.connect(dest);
    window.chunks=[];window.record=new MediaRecorder(dest.stream);
    record.ondataavailable=e=>chunks.push(e.data);
    window.calls=[];window.sync=[];
    const say=a.say.bind(a),mouth=a.mouth.bind(a);
    a.say=async(...args)=>{
      const v=await say(...args);
      if(v)calls.push([v.name,+v.start.toFixed(2),+v.end.toFixed(2),v.laugh]);
      return v;
    };
    a.mouth=()=>{
      const v=mouth();if(v?.laugh)sync.push(v.level);return v;
    };
    record.start();
    return Promise.all(keys.map(async k=>(await a.buffer(k)).duration));
  },Object.keys(laughs));
  Object.values(laughs).forEach(({seconds},i)=>assert.ok(Math.abs(durations[i]-seconds)<.03));
  const touch=await page.context().newCDPSession(page);
  const event=(type,pt)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[pt]:[]});
  const point=async(x,y)=>page.evaluate(([x,y])=>{const s=__crest.stage;return {x:s.px(x+__crest.game.shownX),y:s.py(y)}},[x,y]);
  const start=async side=>{
    const pt=await point(side*.858,.268);
    await event('touchStart',pt);await event('touchMove',{x:pt.x+14,y:pt.y});
    await page.waitForFunction(()=>__crest.game.name==='tickling'&&__crest.audio.voice?.laugh);
    return pt;
  };
  const end=()=>event('touchEnd');
  for(const [i,side] of [-1,1,-1,1].entries()){
    await start(side);
    await page.waitForTimeout(162);
    assert.ok(await page.evaluate(()=>!__crest.audio.loops.has('purr')));
    await page.screenshot({path:'check-results/tickle-'+i+'.png',scale:'css'});
    await end();await page.waitForTimeout(820);
  }
  const first=await page.evaluate(()=>calls.filter(c=>c[3]).map(c=>c[0]));
  assert.equal(new Set(first).size,4);
  const pt=await start(1);
  const count=await page.evaluate(()=>calls.length);
  await page.waitForTimeout(1230);
  assert.equal(await page.evaluate(()=>calls.length),count);
  for(let i=0;i<32;i++){
    await event('touchMove',{x:pt.x+(i%2?17:-17),y:pt.y});
    await page.waitForTimeout(61);
    if(i===9||i===20)await page.screenshot({path:'check-results/tickle-'+i+'.png',scale:'css'});
  }
  assert.ok(await page.evaluate(()=>__crest.game.touch.laughs>2&&!__crest.audio.loops.has('purr')));
  await end();await page.waitForTimeout(1520);
  await event('touchStart',await point(0,1.15));
  await event('touchMove',await point(.06,2.1));
  await page.waitForFunction(()=>__crest.game.name==='lift'&&__crest.audio.voice?.name==='peep');
  await page.waitForTimeout(297);
  await page.screenshot({path:'check-results/tickle-lift.png',scale:'css'});
  await end();await page.waitForFunction(()=>__crest.game.air===0);
  const data=await page.evaluate(()=>({calls,amplitude:[Math.min(...sync),Math.max(...sync)]}));
  assert.ok(data.amplitude[0]<.16&&data.amplitude[1]>.6);
  if(process.env.AUDITION){
    const sound=await page.evaluate(()=>new Promise(resolve=>{
      record.onstop=()=>{
        const f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.readAsDataURL(new Blob(chunks));
      };record.stop();
    }));
    await fs.writeFile('check-results/tickles.webm',Buffer.from(sound,'base64'));
  }
  console.log(data);
  assert.deepEqual(errors,[]);
}finally {await browser.close()}
