import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {playlists,labels} from '../src/jam.js';
await fs.mkdir('check-results',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
 const page=await browser.newPage({viewport:{width:360,height:748},locale:'pt-PT',hasTouch:true,isMobile:true,offline:true,deviceScaleFactor:1});
 page.setDefaultTimeout(49000);
 page.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,320))});
 page.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())});
 const shot=async n=>page.screenshot({path:'check-results/sing-'+n+'.png',scale:'css'});
 const tap=key=>page.tap('[data-do="'+key+'"]:visible');
 const track=async name=>{
   await page.waitForFunction(song=>__crest.audio.loops.has(song)&&__crest.game.jam?.song===song,name);
   assert.equal(await page.textContent('#trackTitle'),name==='drumset'?'Solo de bateria':labels[name]);
   assert.equal(await page.getAttribute('#fab','aria-expanded'),'false');
   assert.ok(await page.isVisible('#player'));
   assert.deepEqual(await page.evaluate(()=>[...__crest.audio.loops.keys()]),[name]);
   const bounds=await page.evaluate(()=>{
     const box=s=>document.querySelector(s).getBoundingClientRect();
     const rect=box('#player'),fab=box('#fab');
     return rect.left>0&&rect.right<fab.left-2&&rect.bottom<=innerHeight+1&&rect.height>=44;
   });
   assert.ok(bounds);
 };
 const menu=async kind=>{
   await page.waitForSelector('#tray[data-tray="'+kind+'"]:visible');
   await page.waitForTimeout(330);
   assert.deepEqual(await page.locator('#choices button').evaluateAll(all=>all.map(x=>x.dataset.choice)),playlists[kind]);
   await shot('menu-'+kind);
 };
 await page.goto(pathToFileURL(resolve('build/test.html')).href);
 await page.waitForFunction(()=>window.__crest);
 await page.tap('#fab');await page.waitForTimeout(330);await shot('rail');
 assert.equal(await page.textContent('[data-do=sing] span'),'Cantar');
 await tap('sing');await menu('sing');
 await page.evaluate(()=>{
   const {audio:a}=__crest;
   const dest=a.ctx.createMediaStreamDestination();a.master.connect(dest);
   window.clips=[];
   window.record=new MediaRecorder(dest.stream);
   record.ondataavailable=e=>clips.push(e.data);
   window.syllables=[];window.joins=[];
   const sing=a.sing.bind(a);
   a.sing=async(...args)=>{
     const song=a.song;
     syllables.push([song,a.ctx.currentTime,...args]);
     await sing(...args);
     if(a.sung?.join>.065)joins.push(song);
   };
 });
 const hear=async song=>{
   await page.evaluate(()=>{clips.length=0;record.start()});
   await page.waitForFunction(name=>__crest.audio.sung&&__crest.game.jam?.song===name&&__crest.game.pose.mic&&__crest.game.jam.singer.open>.5,song);
   await shot(song);
   const soundCheck=await page.evaluate(song=>{
     const {game:g,audio:a}=__crest,backing=a.loops.get(song).src;
     return {beats:backing.buffer.duration*g.jam.tempo/backing.playbackRate.value,sampleRate:backing.buffer.sampleRate,layers:a.sung.layers.length};
   },song);
   console.log(song,soundCheck);
   assert.ok(Math.abs(soundCheck.beats-32)<.000005);
   assert.equal(soundCheck.layers,2);
   if(process.env.AUDITION){
     const beats=song==='skip'?12.8:song==='groove'?19.2:16;
     await page.waitForTimeout(1000*beats);
   }else await page.waitForTimeout(1550);
   const sound=await page.evaluate(()=>new Promise(resolve=>{
     record.onstop=()=>{
      const f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.readAsDataURL(new Blob(clips));
     };record.stop();
   }));
   if(process.env.AUDITION)await fs.writeFile('check-results/sing-'+song+'.webm',Buffer.from(sound,'base64'));
   const sung=await page.evaluate(song=>syllables.filter(n=>n[0]===song).length,song);
   assert.ok(sung>=1);
   await page.waitForFunction(song=>syllables.some(n=>n[0]===song&&n[4]>=1.36),song);
   await page.waitForFunction(song=>joins.includes(song),song);
   console.log(song,sung,'solo notes. Connected vowels, mic and player verified.');
 };
 await page.tap('[data-choice=sing]');await track('sing');await hear('sing');
 await tap('nextSong');await track('groove');await hear('groove');
 await tap('nextSong');await track('skip');await hear('skip');
 await tap('nextSong');await track('sing');
 await tap('previousSong');await track('skip');
 await tap('pickSong');await menu('sing');
 await page.tap('[data-choice=groove]');await track('groove');
 const notes=await page.evaluate(()=>__crest.game.jam.count);
 for(const x of [49,179,311]){await page.touchscreen.tap(x,370);await page.waitForTimeout(135)}
 await page.waitForFunction(()=>__crest.game.jam.output>=3);
 assert.equal(await page.evaluate(()=>__crest.game.jam.count),notes+3);
 assert.equal(await page.evaluate(()=>__crest.game.name),'sing');
 console.log('Three taps sung back. Switching within Sing wraps in both directions.');
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:192,y:96}]});
 await page.waitForFunction(()=>__crest.game.jam.held&&__crest.audio.heldNote&&__crest.audio.sung?.word==='ma');
 const hold=await page.evaluate(()=>__crest.audio.sung.order);
 await page.waitForTimeout(1775);
 const sustained=await page.evaluate(()=>{
   const {game:g,audio:a}=__crest;
   return [a.sung.order,a.sung.src.loop,a.sung.end>a.ctx.currentTime,g.jam.singer.sustain>.7,g.pose.mouth>.5];
 });
 assert.deepEqual(sustained,[hold,true,true,true,true]);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:298,y:96}]});
 await page.waitForFunction(()=>__crest.audio.sung?.word==='pu'&&__crest.audio.sung.join>.045);
 assert.ok(await page.evaluate(()=>__crest.game.jam.singer.open>.5&&!!__crest.game.jam.held));
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.ok(await page.evaluate(()=>!__crest.game.jam.held&&__crest.audio.sung.end-__crest.audio.ctx.currentTime<.37));
 console.log('Sustained vowel, animation and release passed.');
 await page.tap('#fab');await tap('dance');await menu('dance');
 await page.tap('[data-choice=rock]');await track('rock');
 assert.equal(await page.evaluate(()=>__crest.audio.sung),null);
 await tap('previousSong');await track('drumset');
 await tap('nextSong');await track('rock');
 for(const [song,beats,count] of [['adios',64,219],['pretender',84,218]]){
   // Simulate a phone that takes longer to decode than the guitar pickup.
   await page.evaluate(()=>{
     const c=__crest.audio.ctx,decode=c.decodeAudioData.bind(c);
     c.decodeAudioData=async data=>{
       c.decodeAudioData=decode;
       await new Promise(resolve=>setTimeout(resolve,480));
       return decode(data);
     };
   });
   await tap('nextSong');await track(song);
   const report=await page.evaluate(name=>{
     const {game:g,audio:a}=__crest,src=a.loops.get(name).src;
     return [src.buffer.duration*g.jam.tempo/src.playbackRate.value,g.jam.chart.hits.length,g.jam.guitar,a.loops.get(name).offset];
   },song);
   assert.ok(Math.abs(report[0]-beats)<.00001);
   assert.deepEqual(report.slice(1),[count,true,0]);
   await page.waitForFunction(()=>__crest.game.pose.instrumentScale===1);
   await shot(song);
   const reportPick=await page.evaluate(async name=>{
     const {game:g,audio:a}=__crest,bank=await a.buffer(name+'-picks');
     const c=a.ctx,make=c.createBufferSource.bind(c),hits=[];
     c.createBufferSource=()=>{
       const src=make(),start=src.start.bind(src);
       src.start=(time,offset,duration)=>{
         if(src.buffer===bank)hits.push({offset,duration});
         return start(time,offset,duration);
       };
       return src;
     };
     g.jam.input(.35,1.4);
     await Promise.resolve();
     c.createBufferSource=make;
     return {hits,last:Math.max(...g.jam.chart.picks),seconds:bank.duration};
   },song);
   assert.equal(reportPick.hits.length,1);
   assert.equal(reportPick.hits[0].duration,.384);
   assert.ok(reportPick.hits[0].offset>=0&&reportPick.hits[0].offset<reportPick.seconds);
   assert.ok(Math.abs(reportPick.seconds-(reportPick.last+1)*.384)<.002);
 }
 await tap('nextSong');await track('dance');
 await tap('previousSong');await track('pretender');
 await tap('previousSong');await track('adios');
 await tap('pickSong');await menu('dance');await page.tap('[data-choice=techno]');await track('techno');
 await tap('endPerformance');
 await page.waitForFunction(()=>__crest.audio.loops.has('home')&&!__crest.game.performing);
 assert.ok(await page.isHidden('#player'));
 console.log('Direct dance switching, title menu and stop verified.');
 for(const [w,h] of [[320,568],[360,740],[412,892],[742,360]]){
   await page.setViewportSize({width:w,height:h});
   await page.evaluate(()=>{const {game:g,ui}=__crest;g.act('sing',{song:'skip'});ui.controls(false)});
   await page.waitForTimeout(425);await track('skip');await shot('phone-'+w);
   await page.evaluate(()=>__crest.game.act('sing'));
 }
 await page.evaluate(()=>{const {game:g,audio:a}=__crest;a.setMusic(false);g.act('sing',{song:'sing'})});
 await page.waitForTimeout(1200);
 assert.ok(await page.evaluate(()=>!__crest.audio.sung&&!__crest.audio.loops.size));
 await page.touchscreen.tap(302,170);
 await page.waitForFunction(()=>__crest.audio.sung);
 assert.equal(await page.evaluate(()=>__crest.audio.sung.layers.length),0);
 await page.evaluate(()=>{const {game:g,audio:a}=__crest;a.setMusic(true,g.action.time);window.trackLoads=0;const decode=a.ctx.decodeAudioData.bind(a.ctx);a.ctx.decodeAudioData=data=>{if(data.byteLength>150000)trackLoads++;return decode(data)};for(let i=0;i<32;i++)g.changeSong(1)});
 await track('skip');
 assert.ok(await page.evaluate(()=>window.trackLoads<=2));
 await tap('endPerformance');
 await page.waitForFunction(()=>__crest.audio.loops.has('home'));
 assert.ok(await page.evaluate(()=>!__crest.audio.sung&&__crest.audio.loops.has('home')));
 assert.deepEqual(errors,[]);
 console.log('Music off keeps interactive notes. Rapid switching and clean stop passed.');
} finally {await browser.close()}
