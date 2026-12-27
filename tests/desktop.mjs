import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
// Run after node tools/build.mjs --test. The game clock is controlled, but
// each gesture goes through the actual browser mouse and capture handlers.
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
 const p=await browser.newPage({offline:true,viewport:{width:1366,height:768},deviceScaleFactor:1});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
 p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('Remote request')});
 await fs.mkdir('check-results',{recursive:true});
 await p.addInitScript(()=>{
   window.requestAnimationFrame=()=>1;
   let seed=3814;
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 });
 await p.goto(pathToFileURL(resolve('build/test.html')).href);
 await p.waitForFunction(()=>window.__crest,null,{polling:100});
 await p.evaluate(()=>{
   const {game:g,scene:s,stage,ui}=__crest;
   g.inviting=g.showPaw=false;g.animator.nextBlink=1e6;
   g.nextAsk=g.nextChat=g.nextPhone=1e6;
   g.feelings.pick=()=>null;ui.controls(false);
   g.begin('idle');g.nextEmote=1e6;
   window.advance=n=>{
     for(let j=0;j<Math.round(n*60);j++)g.step(1/60);
     ui.prompt();s.draw();
     return {name:g.name,air:g.air,fly:stage.fly,x:g.shownX,y:g.pathY,scale:g.petScale,
       receiver:s.pet.receiver?.visible,position:s.glass.style.transform,gaze:g.pose.gazeX,beats:g.action.beats};
   };
   advance(.33);
 });
 const point=(dx,dy)=>p.evaluate(([dx,dy])=>{
   const {stage:s,game:g}=__crest;
   return [s.px(g.shownX+dx),s.py(dy+g.air)];
 },[dx,dy]);
 const advance=n=>p.evaluate(n=>advance(n),n);
 const place=async(x,y)=>p.mouse.move(...await point(x,y));
 const shot=name=>p.screenshot({path:'check-results/desktop-'+name+'.png',scale:'css'});
 // A hover follows the mouse. Holding the caress should never slide the
 // rendered pet around, even while the body leans into the player's hand.
 await place(-1,1);assert.ok((await advance(.36)).gaze<-.7);
 await place(.94,1);assert.ok((await advance(.36)).gaze>.66);
 await place(0,1.05);await p.mouse.down();await place(.262,1.087);
 const hug=await advance(.55);assert.equal(hug.name,'cuddle');
 for(let i=0;i<8;i++){const a=await advance(.165);assert.equal(a.position,hug.position)}
 await shot('purr');await p.mouse.up();await advance(1.81);
 // Catch Crest with the mouse during a fall. The caress and gravity must
 // both work before mouseup.
 await place(0,1.04);await p.mouse.down();await place(0,2.1);
 const lift=await advance(.38);assert.equal(lift.name,'lift');
 assert.ok(lift.air>.96*Math.min(1.06,lift.fly));await p.mouse.up();
 await advance(.044);await place(0,1.026);await p.mouse.down();await place(.294,1.1);
 const pet=await advance(.095);assert.equal(pet.name,'cuddle');assert.ok(pet.air<lift.air);
 assert.equal((await advance(.78)).air,0);await p.mouse.up();await advance(2.93);
 // Exercise each local pretend-call gesture once per paw. Inspect the CSS
 // position of the WebGL canvas too, since the pose can add a separate hop.
 for(const side of [-1,1]){
   const x=await p.evaluate(side=>{
     const {game:g,stage:s}=__crest;g.x=-side*s.limit;
     const a=g.begin('phone',{side,auto:true});
     a.call.next=Infinity;
     return g.x;
   },side);
   const main=await advance(1.743);
   assert.equal(main.x,x);assert.equal(main.y,0);assert.ok(main.position);
   for(const gesture of ['wave','tell','whisper','nod','giggle','wonder','listen']){
     await p.evaluate(gesture=>{
       const a=__crest.game.action;
       Object.assign(a.call,{turn:2,speaker:gesture==='listen'?'friend':'crest',gesture,started:a.time,length:.57});
     },gesture);
     for(const time of [.282,.23,.362]){
       const a=await advance(time);
       assert.equal(a.air,0);assert.equal(a.x,x);assert.equal(a.y,0);assert.equal(a.scale,1);
       assert.equal(a.position,main.position,gesture+' should stay grounded');
       assert.ok(a.receiver);
       if(gesture==='whisper'&&time===.282)await shot('whisper-'+(side===1?'right':'left'));
     }
   }
   await place(0,1.03);await p.mouse.down();const interrupted=await advance(.332);
   assert.equal(interrupted.name,'cuddle');assert.equal(interrupted.position,main.position);
   await p.mouse.up();await advance(1.918);
 }
 // Three ordinary clicks should be echoed with their original rhythm.
 await p.evaluate(()=>{const g=__crest.game;g.x=0;g.begin('idle');advance(.44)});
 for(const [x,gap] of [[-.26,.24],[.29,.56],[-.32,.08]]){
   await p.mouse.click(...await point(x,1.111));await advance(gap);
 }
 const echo=await advance(.955);assert.equal(echo.name,'copyTaps');
 assert.deepEqual(echo.beats.map(q=>q.side),[-1,1,-1]);
 assert.deepEqual(echo.beats.map(q=>Math.round((q.time-echo.beats[0].time)*60)),[0,14,48]);
 await shot('tap-copy');
 // Click the rendered prop, well outside the ordinary belly hit target.
 // Clicking untouched space afterwards must still drop a real treat.
 for(const name of ['hideSweet','perchToy']){
   const pt=await p.evaluate(name=>{
     const {game:g,scene:s}=__crest;
     g.begin(name,{side:1,auto:true});advance(name==='hideSweet'?.96:1.75);
     const toy=name==='hideSweet'?s.pet.sweet:s.pet.friend;
     if(!toy.visible)throw Error('Invisible '+name+' prop');
     return [g.stage.px(g.x+toy.position.x),g.stage.py(toy.position.y)];
   },name);
   await shot(name);await p.mouse.click(...pt);
   const result=await advance(.319);
   assert.equal(result.name,'boop');
   assert.equal(await p.evaluate(()=>__crest.game.treats.length),0);await advance(1.298);
 }
 await p.mouse.click(...await point(1.424,1.949));assert.equal((await advance(.078)).name,'approach');
 assert.deepEqual(errors,[]);
 console.log('Desktop Chrome 1366x768 passed hover, petting, fall, grounded calls, tap rhythm, both props and a candy drop.');
}finally{await browser.close()}
