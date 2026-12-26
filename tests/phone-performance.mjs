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
const modes=(process.env.BENCH_MODES||'idle ball bubbles bath dance drumset rock adios pretender techno sing menu').split(' ');
const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:360,height:760},deviceScaleFactor:Number(process.env.DPR||2.625),hasTouch:true,isMobile:true,locale:'pt-PT'});
  page.setDefaultTimeout(75000);
  await fs.mkdir('check-results',{recursive:true});
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,320))});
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
  if(process.env.BENCH_MUSIC==='1'){
    // A real tap unlocks the same music clock used on Android.
    await page.tap('#fab');await page.tap('#fab');
    await page.waitForFunction(()=>__crest.audio.ctx?.state==='running');
  }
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
    const data=await page.evaluate(async ({name,interactive,play})=>{
      const {game:g,scene:s,stage,ui}=__crest;
      if(g.gameActive)g.endGame();
      ui.close(false);ui.controls(false);
      g.begin('idle');g.fx.list=[];g.x=g.air=g.returnX=0;g.feelings.alone=0;g.nextEmote=g.nextAsk=1e6;
      if(name==='menu')ui.settings();
      else if(['dance','rock','adios','pretender','drumset','techno'].includes(name))g.act('dance',{song:name});
      else if(['sing','groove','skip'].includes(name))g.act('sing',{song:name});
      else if(name==='phone')g.act('phone');
      else if(name!=='idle')g.startGame(name);
      if(play&&name==='bath'){
        const b=g.play.extra;
        b.down(-.94,-1,'wash');
        for(const x of [-.61,.62,-.51,.49])b.drag(x,1.617);
        b.up();b.choose('style');b.down(0,2.1);b.up();
      }
      const frame=()=>new Promise(r=>requestAnimationFrame(r));
      const init=await frame();
      let t=init,count=0;
      while(t-init<2450||count<10){t=await frame();count++}
      if(interactive&&g.performing)await g.sound.buffer(name);
      let next=t,beat=0;
      for(const k in stats)stats[k]=[];
      let start=t;
      while(t-start<2850&&stats.delta.length<160||stats.delta.length<16){
        if(interactive&&g.performing&&t>=next){
          g.jam.input([-.9,.41,.88,-.33,0][beat++%5],.835);
          next=t+355;
        }
        if(play&&name==='bath'&&t>=next){
          const bath=g.play.extra;
          if(beat===0)bath.duck.peep();
          else if(beat<3){bath.down(0,2.1);bath.up()}
          else if(beat===3){bath.choose('rinse');bath.down(-.78,1.966)}
          else if(beat<7)bath.drag(-.78+.504*(beat-3),1.966);
          else if(beat===7)bath.up();
          beat++;next=t+369;
        }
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
        music:g.performing&&g.sound.loops.has(name),inputs:g.jam?.count,
        calls:Math.round(sum(stats.calls)/Math.max(stats.calls.length,1)),
        triangles:Math.round(sum(stats.tri)/Math.max(stats.tri.length,1)),
        pixelCount:px(s.glass)+px(s.bgCanvas)+px(s.fxCanvas),
        pet:s.glass.width,bg:s.bgCanvas.width,quality:s.quality?.level,score:g.score
      }
    },{name,interactive:process.env.BENCH_MUSIC==='1',play:process.env.BENCH_PLAY==='1'});
    results.modes[name]=data;
    console.log(name,JSON.stringify(data));
    if(process.env.BENCH_SHOT==='1')await page.screenshot({path:'check-results/'+label+'-'+name+'.png',scale:'css'});
    await fs.writeFile('check-results/'+label+'.json',JSON.stringify(results,null,2));
  }
  assert.deepEqual(errors,[]);
}finally {await browser.close()}
