import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
await mkdir('check-results',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
 const page=await browser.newPage({viewport:{width:360,height:742},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
   let seed=127;
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   // Step through poses on the actual WebGL model at exact times.
   window.requestAnimationFrame=()=>1;
 });
 await page.goto(pathToFileURL(resolve('build/test.html')).href);
 await page.waitForFunction(()=>window.__crest,null,{polling:100});
 await page.evaluate(()=>{
   const {game:g,scene:s}=__crest;
   s.quality.level=2;s.fitLayers();
   g.nextAsk=1e6;
   window.setup=(hat,x,home)=>{
     g.memory.hat=hat;g.inviting=false;g.x=x;g.introTime=0;
     g.memory.pawKnown=false;g.pawWait=30;g.showPaw=!home;g.pawTime=-1;
     g.begin(typeof home==='string'?home:home?'hi':'idle',{auto:true,home:home===true,side:x>.16?-1:1});
     g.animator.nextBlink=1e6;g.nextEmote=1e6;
     g.clock=0;
   };
 });
 for(const [name,hat,x,home,frames] of [
   ['gesture','plain',0,false,[.08,.35,.55,.724,.945,1.04,1.28,1.49,1.7,1.935,2.069,2.22,2.565,3.015,3.355,3.61]],
   ['beside','phones',.49,false,[1.36,1.612,1.814,2.09]],
   ['plead','bow',0,true,[.15,.42,.8,1.13,1.42,1.72]],
   ['request','phones',0,true,[.32,.56,.805,1.03,1.157,1.39]],
   ['stretch','bow',0,'stretch',[.42,.619,.83,1.27,1.58,2.1]],
   ['wave','plain',0,'wave',[.362,.536,.72,.92]]
 ]){
   await page.evaluate(args=>window.setup(...args),[hat,x,home]);
   for(const [i,t] of frames.entries()){
     const result=await page.evaluate(t=>{
       const {game:g,scene:s,ui}=__crest;
       while(g.clock<t-.00001){g.step(Math.min(t-g.clock,1/60));ui.prompt()}
       s.draw();
       const visible=!ui.trail.hidden,lap=Math.max(0,(g.pawTime-1.562)*1000);
       for(const anim of document.getAnimations()){anim.pause();anim.currentTime=lap}
       const {x,y}=s.pet.project(1);
       return [visible,g.stage.px(g.x+x),g.stage.py(g.pose.air+g.pathY+y)];
     },t);
     assert.equal(result[0],!home&&t>1.582&&t<3.19);
     assert.ok(result[1]>=0&&result[1]<=360&&result[2]>0&&result[2]<742);
     await page.screenshot({path:'check-results/'+name+'-'+i+'.png'});
   }
 }
 // A fresh profile gets one walk and one trail, even without contact.
 const lesson=await page.evaluate(()=>{
   const {game:g,ui}=__crest;
   window.setup('plain',0,false);g.inviting=true;g.pawWait=0;g.feelings.rest();
   let walks=0,trails=0;
   for(let i=0;i<60*42;i++){
     const last=g.pawTime,hidden=ui.trail.hidden;
     g.step(1/60);ui.prompt();
     if(last<0&&g.pawTime>=0){
       if(g.clock<30)throw Error('taught too early');
       walks++;
     }
     if(hidden&&!ui.trail.hidden)trails++;
   }
   ui.contact();
   for(let i=0;i<60*10;i++){g.step(1/60);ui.prompt()}
   return [walks,trails,g.pawTime,JSON.parse(localStorage.getItem('crest.memories.v1')).pawKnown];
 });
 assert.deepEqual(lesson,[1,1,-1,true]);
 await page.reload();await page.waitForFunction(()=>window.__crest,null,{polling:100});
 assert.equal(await page.evaluate(()=>{
   const {game:g,ui}=__crest;
   for(let i=0;i<60*48;i++){
     g.step(1/60);ui.prompt();
     if(g.pawTime>=0||!ui.trail.hidden)return false;
   }
   return g.memory.pawKnown;
 }),true);
 await page.evaluate(()=>localStorage.removeItem('crest.memories.v1'));
 await page.reload();await page.waitForFunction(()=>window.__crest,null,{polling:100});
 await page.tap('#fab');await page.tap('#fab');
 assert.ok(await page.evaluate(()=>{
   const {game:g}=__crest;
   for(let i=0;i<60*48;i++){g.step(1/60);if(g.pawTime>=0)return false}
   return g.memory.pawKnown&&!g.showPaw;
 }));
 assert.deepEqual(errors,[]);
 console.log('Checked gesture arc, phone edges and spoken offer.');
} finally {await browser.close()}
