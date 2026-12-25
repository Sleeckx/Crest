// Run on a local instrumented game. No live site or personal browser profile.
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const executablePath=process.env.CHROME||'/usr/bin/chromium';
const file=process.env.BENCH_FILE||'build/test.html';
const label=process.env.BENCH_LABEL||'phone';
const rate=Number(process.env.CPU_RATE||3);
const modes=(process.env.BENCH_MODES||'idle ball bubbles drumset techno menu').split(' ');
const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:360,height:760},deviceScaleFactor:2.625,hasTouch:true,isMobile:true,locale:'pt-PT'});
  page.setDefaultTimeout(75000);
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>{errors.push(e.message);console.error(String(e.stack).slice(0,200))});
  const session=await page.context().newCDPSession(page);
  await session.send('Emulation.setHardwareConcurrencyOverride',{hardwareConcurrency:4});
  await session.send('Emulation.setCPUThrottlingRate',{rate});
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'deviceMemory',{value:4});
    let seed=3819;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    window.loadedAt=performance.now();
  });
  await page.goto(pathToFileURL(resolve(file)).href);
  await page.waitForFunction(()=>window.__crest);
  const initial=await page.evaluate(()=>{
    const {game,scene,stage,ui}=__crest;
    ui.contact();game.inviting=false;game.showPaw=false;game.nextAsk=1e6;
    window.stats={delta:[],paint:[],update:[],calls:[],tri:[],sizes:[]};
    const draw=scene.draw.bind(scene),step=game.step.bind(game);
    scene.draw=(...args)=>{
      const start=performance.now();
      draw(...args);
      const n=performance.now();
      stats.paint.push(n-start);
      stats.calls.push(scene.pet.renderer.info.render.calls);
      stats.tri.push(scene.pet.renderer.info.render.triangles);
    };
    game.step=(...args)=>{
      const start=performance.now();step(...args);stats.update.push(performance.now()-start);
    };
    return {boot:Math.round(performance.now()-loadedAt),software:scene.lite,canvas:scene.glass.width,dpr:scene.dpr,device:navigator.deviceMemory,threads:navigator.hardwareConcurrency};
  });
  console.log('Benchmark',label,browser.version(),rate+'x CPU slowdown',JSON.stringify(initial));
  const results={initial,modes:{}};
  for(const name of modes){
    const data=await page.evaluate(async name=>{
      const {game:g,scene:s,stage,ui}=__crest;
      if(g.gameActive)g.endGame();
      ui.close(false);ui.controls(false);
      g.begin('idle');g.fx.list=[];g.x=g.air=g.returnX=0;g.feelings.alone=0;g.nextEmote=g.nextAsk=1e6;
      if(name==='menu')ui.settings();
      else if(['rock','drumset','techno'].includes(name))g.act('dance',{song:name});
      else if(name!=='idle')g.startGame(name);
      const frame=()=>new Promise(r=>requestAnimationFrame(r));
      const init=await frame();
      let t=init,count=0;
      while(t-init<1650||count<8){t=await frame();count++}
      for(const k in stats)stats[k]=[];
      let start=t;
      while(t-start<2850&&stats.delta.length<160||stats.delta.length<16){
        const prev=t;t=await frame();
        stats.delta.push(t-prev);
      }
      const sum=v=>v.reduce((a,b)=>a+b,0);
      const percentile=(a,q)=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length*q)];
      const fix=x=>+x.toFixed(2);
      const px=c=>c.width*c.height;
      return {
        fps:fix(1000*stats.delta.length/(t-start)),drawsPerSecond:fix(1000*stats.paint.length/(t-start)),
        interval50:fix(percentile(stats.delta,.50)),interval90:fix(percentile(stats.delta,.90)),
        avgScript:fix((sum(stats.paint)+sum(stats.update))/stats.delta.length),
        steps:stats.update.length,rendered:stats.paint.length,
        calls:Math.round(sum(stats.calls)/Math.max(stats.calls.length,1)),
        triangles:Math.round(sum(stats.tri)/Math.max(stats.tri.length,1)),
        pixelCount:px(s.glass)+px(s.bgCanvas)+px(s.fxCanvas),
        pet:s.glass.width,bg:s.bgCanvas.width,quality:s.quality?.level,score:g.score
      }
    },name);
    results.modes[name]=data;
    console.log(name,JSON.stringify(data));
    if(process.env.BENCH_SHOT==='1')await page.screenshot({path:'check-results/'+label+'-'+name+'.png',scale:'css'});
    await fs.writeFile('check-results/'+label+'.json',JSON.stringify(results,null,2));
  }
  assert.deepEqual(errors,[]);
}finally {await browser.close()}
