import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {festive,coversHorns} from '../src/looks.js';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
await fs.mkdir('check-results',{recursive:true});
try {
 const p=await browser.newPage({locale:'pt-PT',viewport:{width:360,height:748},deviceScaleFactor:1,hasTouch:true,isMobile:true,offline:true,timezoneId:'Europe/Lisbon'});
 p.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,320))});
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
 const shot=async n=>p.screenshot({path:'check-results/festive-'+n+'.png',scale:'css'});
 const tab=id=>p.tap('[data-look-tab="'+id+'"]');
 const select=(key,id)=>p.tap('[data-look="'+key+'"][data-choice="'+id+'"]');
 const entry='[data-look-tab=festive]';
 const calendar=async (date,pageshow=false)=>{
   await p.clock.setFixedTime(new Date(date));
   if(pageshow)await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
 };
 const open=async()=>{
   await p.tap('#fab');await p.tap('[data-do=outfit]');
 };
 const check=async expected=>{
   await p.waitForFunction(()=>__crest.game.clock>.1&&__crest.scene.pet.lastHat===__crest.game.hat);
   const actual=await p.evaluate(()=>{
     const {game:g,scene:s}=__crest;
     const m=JSON.parse(localStorage.getItem('crest.memories.v1'));
     return {coat:m.coat,horns:m.horns,hat:m.hat,season:m.season,festive:m.festive,show:g.hat,spikes:s.pet.crest.filter(t=>t.visible).length};
   });
   assert.deepEqual(actual,{coat:'ocean',horns:'buds',hat:'bow',season:expected?2026:0,festive:expected||'everyday',show:expected||'bow',spikes:coversHorns(expected)?0:2});
 };
 await calendar('2026-12-05T21:59:54.000Z');
 await p.goto(pathToFileURL(resolve('build/test.html')).href);
 await p.waitForFunction(()=>window.__crest);
 await open();
 assert.equal(await p.locator(entry).count(),0);
 await select('coat','ocean');await tab('horns');await select('horns','buds');
 await tab('hat');await select('hat','bow');
 await calendar('2026-12-05T23:59:59.690Z',true);
 assert.equal(await p.locator(entry).count(),0);
 await calendar('2026-12-06T00:00:00.010Z');
 await p.waitForSelector(entry,{timeout:3500});
 assert.equal(await p.getAttribute(entry,'aria-label'),'Natal');
 await tab('festive');await p.waitForTimeout(300);
 await shot('open');
 for(const id of festive.slice(1)){
   await select('festive',id);
   await p.waitForTimeout(505);await check(id);
   await shot(id);
   const img=await p.evaluate(()=>{
     const {game:g,ui,scene:s}=__crest;
     ui.outfit.refreshIcon();
     return ui.outfit.art.toDataURL('image/png').split(',')[1];
   });
   await fs.writeFile('check-results/festive-icon-'+id+'.png',Buffer.from(img,'base64'));
 }
 await select('festive','santa');
 await p.tap('#tray .dismiss');
 await p.tap('#fab');
 await calendar('2027-01-06T14:58:24.700Z');
 await p.reload();await p.waitForFunction(()=>window.__crest);await p.waitForTimeout(427);await check('santa');
 await open();await tab('festive');
 await p.setViewportSize({width:320,height:568});await p.waitForTimeout(440);
 await shot('small');
 for(const id of festive.slice(1)){
   await select('festive',id);await p.waitForTimeout(271);
   assert.ok(await p.evaluate(()=>{
     const desc=document.querySelector('.description');
     return document.querySelector('#tray').getBoundingClientRect().top>__crest.stage.floor&&
       desc.scrollWidth<=desc.clientWidth+1&&desc.offsetHeight<=39;
   }),id);
 }
 await tab('horns');await select('horns','smooth');await p.waitForTimeout(220);
 assert.equal(await p.evaluate(()=>__crest.game.hat),'frost');
 await select('horns','buds');await tab('festive');await select('festive','reindeer');
 await p.waitForTimeout(260);await check('reindeer');
 await calendar('2027-01-06T23:59:59.605Z',true);
 assert.equal(await p.locator(entry).count(),1);
 await calendar('2027-01-07T00:00:00.042Z');
 await p.waitForSelector(entry,{state:'detached',timeout:3900});await p.waitForTimeout(250);await check(false);
 await shot('expired');
 await p.reload();await p.waitForFunction(()=>window.__crest);await p.waitForTimeout(240);await check(false);
 await open();assert.equal(await p.locator(entry).count(),0);
 await calendar('2027-12-20T08:00:00Z',true);
 assert.equal(await p.locator(entry).count(),1);
 await check(false);
 await select('coat','wisteria');
 await tab('festive');await select('festive','elf');
 await p.tap('#tray .dismiss');await p.tap('#fab');
 for(const [i,id] of festive.slice(1).entries()){
   const image=await p.evaluate(({id,i})=>{
     const {game:g,scene:s}=__crest;
     g.inviting=g.showPaw=false;g.x=g.air=g.returnX=0;g.memory.festive=id;
     g.begin('stretch');g.animator.nextBlink=1e6;
     for(let k=0;k<88;k++)g.step(1/60);
     s.quality.level=i%2?1:6;s.fitLayers();s.draw();
     return s.photo().toDataURL('image/png').split(',')[1];
   },{id,i});
   await sharp(Buffer.from(image,'base64')).resize(320,568).png().toFile('check-results/festive-stretch-'+id+'.png');
 }
 assert.deepEqual(errors,[]);
 console.log('Christmas 6 December through 6 January, open-window expiry, saved outfit, 3D accessories and matching portraits passed.');
}finally {await browser.close()}
