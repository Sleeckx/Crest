import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {styles,original} from '../src/looks.js';
import {wardrobe} from '../src/memory.js';
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
const file=pathToFileURL(resolve('build/test.html')).href;
await fs.mkdir('check-results',{recursive:true});
try {
 const p=await browser.newPage({locale:'pt-PT',viewport:{width:360,height:748},deviceScaleFactor:1,hasTouch:true,isMobile:true,offline:true});
 p.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,320))});
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
 p.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())});
 const shot=async n=>p.screenshot({path:'check-results/look-'+n+'.png',scale:'css'});
 const tab=id=>p.tap('[data-look-tab="'+id+'"]');
 const select=(key,id)=>p.tap('[data-look="'+key+'"][data-choice="'+id+'"]');
 const check=async name=>{
   const layout=await p.evaluate(()=>{
     const {game:g,stage:s}=__crest;
     const clip=[];
     for(const b of document.querySelectorAll('#tray,#choices,#choices button,#choices b')){
       const box=b.getBoundingClientRect();
       if(box.left<-.01||box.right>innerWidth+.01||box.top<0||box.bottom>innerHeight+.01)
         clip.push([b.outerHTML.slice(0,55),box.left,box.top,box.right,box.bottom]);
     }
     return {clip,gap:document.querySelector('#tray').getBoundingClientRect().top-s.floor,pet:s.u,style:g.memory.horns};
   });
   assert.deepEqual(layout.clip,[],name);assert.ok(layout.gap>0,JSON.stringify(layout));
   await shot(name);
 };
 await p.goto(file);await p.waitForFunction(()=>window.__crest);
 const first=await p.getAttribute('#fab img','src');
 await p.tap('#fab');await p.tap('[data-do=outfit]');await p.waitForTimeout(460);await check('open');
 assert.ok(await p.isVisible('[data-look-tool=reset] svg path'),'Reset look has a visible icon');
 await select('coat','wisteria');await p.waitForTimeout(420);await check('lilac');
 await tab('horns');await select('horns','smooth');
 assert.ok(await p.isDisabled('[data-look=hornColor]'));
 await p.waitForTimeout(240);await check('smooth');
 await select('horns','buds');await select('hornColor','mint');await p.waitForTimeout(475);await check('buds');
 await tab('print');await select('print','heart');await select('padColor','coral');await p.waitForTimeout(380);await check('heart');
 await tab('hat');await select('hat','bow');await p.waitForTimeout(488);await check('bow');
 await p.tap('#tray .dismiss');await p.tap('#fab');await p.waitForTimeout(480);await shot('done');
 const changed=await p.getAttribute('#fab img','src');assert.notEqual(first,changed);
 await p.reload();await p.waitForFunction(()=>window.__crest);
 const expected={coat:'wisteria',horns:'buds',hornColor:'mint',print:'heart',padColor:'coral',hat:'bow',fur:'soft'};
 const look=()=>p.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,__crest.game.memory[k]])),Object.keys(expected));
 assert.deepEqual(await look(),expected);
 assert.equal(await p.getAttribute('#fab img','src'),changed);
 await p.tap('#fab');await p.tap('#profile');await shot('profile');
 const fileDownload=p.waitForEvent('download');await p.tap('.portrait');
 await (await fileDownload).saveAs('check-results/look-icon.png');
 assert.equal((await sharp('check-results/look-icon.png').metadata()).width,512);
 await p.tap('#dialog .dismiss');await p.tap('[data-do=outfit]');
 for(const [w,h,language] of [[320,568,'nl'],[412,894,'pt-PT'],[748,360,'en']]){
   await p.setViewportSize({width:w,height:h});
   await p.evaluate(code=>__crest.ui.setLanguage(code),language);
   for(const category of ['coat','horns','print','hat']){
     await tab(category);await p.waitForTimeout(320);await check(w+'-'+category);
   }
   console.log(language,w,h,'all dresser tabs fit');
 }
 await p.setViewportSize({width:360,height:748});
 await p.tap('[data-look-tool=reset]');
 assert.deepEqual(await look(),{...original,hat:'plain'});
 await p.tap('[data-look-tool=shuffle]');
 assert.notEqual((await look()).coat,original.coat);
 await p.tap('#tray .dismiss');await p.tap('#fab');
 await p.evaluate(()=>{
   const {game:g,scene:s}=__crest;
   g.begin('idle');g.nextAsk=g.nextEmote=g.animator.nextBlink=1e7;
   s.quality.level=1;s.fitLayers();
 });
 const colors=[];
 for(const [i,coat] of styles.coat.entries()){
   const style={coat,horns:styles.horns[i%6],hornColor:styles.hornColor[(i+3)%8],
     print:styles.print[i%6],padColor:styles.padColor[i%8],hat:wardrobe[(6-i%6)%6]};
   const pose=await p.evaluate(({style,i})=>{
     const {game:g,scene:s}=__crest;
     Object.assign(g.memory,style);
     g.inviting=g.showPaw=false;g.x=g.air=g.returnX=0;g.begin('idle');g.feelings.attend();
     for(let k=0;k<55;k++)g.step(1/60);
     s.quality.level=i%2?2:5;s.fitLayers();s.draw();
     const thumb=s.photo();
     return {spikes:s.pet.crest.filter(t=>t.visible).length,tint:s.pet.skin.material.uniforms.mid.value.toArray(),
       f:s.pet.foot[0].children[0].material.uniforms.mid.value.toArray(),mark:s.pet.mark,shot:thumb.toDataURL('image/webp',.94).split(',')[1]};
   },{style,i});
   assert.equal(pose.spikes,[3,0,2,1,2,2][i%6]);assert.equal(pose.mark,style.print);
   assert.ok(pose.tint.every(Number.isFinite)&&pose.f.every(Number.isFinite));
   assert.deepEqual(pose.tint,pose.f);
   colors.push(pose.tint.join(','));
   await sharp(Buffer.from(pose.shot,'base64')).resize(360,748).png().toFile('check-results/look-style-'+i+'.png');
 }
 assert.equal(new Set(colors).size,10);
 assert.deepEqual(errors,[]);
 console.log('All 10 coats, horn shapes, pads, feet, accessory choices, save, HUD, PNG icon and full-quality photos passed.');
}finally {await browser.close()}
