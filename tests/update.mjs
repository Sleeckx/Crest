// Serve a series of real, separately verified game releases on one origin.
import {watchOffers,advanceOffer} from './offer-clock.mjs';
import {chromium} from 'playwright';
import {readFile,readdir,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

await mkdir('check-results',{recursive:true});
const directory='build/pages/';
const template=await readFile(directory+'index.html','utf8');
const worker=await readFile(directory+'sw.js','utf8');
const version=worker.match(/const revision = '([a-f0-9]+)'/)[1];
const cacheId=worker.match(/cacheName = prefix \+ '([a-f0-9]+)'/)[1];
const digest=data=>'sha256-'+createHash('sha256').update(data).digest('base64');
const original=digest(template);
const assets=await readdir(directory);
const contentType={'html':'text/html; charset=utf-8','js':'text/javascript','png':'image/png','webmanifest':'application/manifest+json'};
let release,hold,served;
function publish(tag,corrupt=false){
  const revision=tag.repeat(20);
  const html=template.replace('content="'+version+'"','content="'+revision+'"');
  assert.notEqual(html,template);
  release={
    revision,
    'sw.js':worker.replace(version,revision).replace(cacheId,revision).replace(original,digest(html)),
    'index.html':corrupt?html+'<!-- damaged transfer -->':html
  };
  hold=Promise.withResolvers();served=Promise.withResolvers();
}
const requests=[];
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1/').pathname;
  const file=path.slice('/Crest/'.length)||'index.html';
  if(!path.startsWith('/Crest/')||!assets.includes(file))return res.writeHead(404).end();
  const current=release;
  requests.push([current.revision[0],file]);
  if(file==='index.html'){served.resolve();await hold.promise}
  res.writeHead(200,{'Content-Type':contentType[file.split('.').at(-1)],'Cache-Control':'max-age=600'});
  res.end(current[file]??await readFile(directory+file));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/Crest/';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
const errors=[];
const ctx=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:360,height:748},locale:'pt-PT'});
ctx.setDefaultTimeout(40000);
const key='crest.memories.v1';
const revision=page=>page.locator('meta[name=crest-release]').getAttribute('content');
const cached=async page=>page.evaluate(async()=>await caches.keys());
const ready=page=>page.locator('body[data-ready=true]').waitFor();
const waitForInstall=async page=>{
  await page.evaluate(async id=>{
    const timeout=AbortSignal.timeout(35000);
    while(!timeout.aborted){
      const reg=await navigator.serviceWorker.getRegistration();
      const names=await caches.keys();
      if(reg?.active?.state==='activated'&&!reg.installing&&!reg.waiting&&
        navigator.serviceWorker.controller===reg.active&&names.length===1&&names[0].endsWith(id)&&
        await (await caches.open(names[0])).match('./index.html'))return;
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    throw Error('Waiting for active worker '+id);
  },release.revision);
};
const waitForDownload=async()=>{
  const timeout=AbortSignal.timeout(35000);
  await Promise.race([served.promise,new Promise((_,reject)=>timeout.onabort=()=>reject(Error('Update download never started')))]);
};
async function launch(){
  const page=await ctx.newPage();
  await watchOffers(page);
  await page.addInitScript(()=>{
    window.opening=[];
    new MutationObserver(records=>{
      for(const {target} of records){
        if(!target.hidden&&['welcome','takeHome','pawTrail'].includes(target.id))
          opening.push(target.id==='takeHome'?target.dataset.kind:target.id);
      }
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['hidden']});
  });
  page.on('pageerror',e=>errors.push(String(e.message)));
  await page.addInitScript(()=>sessionStorage.setItem('test.loads',String(1+Number(sessionStorage.getItem('test.loads')))));
  await page.goto(url,{waitUntil:'commit'});
  return page;
}
const count=page=>page.evaluate(()=>+sessionStorage.getItem('test.loads'));
try {
  publish('a');hold.resolve();
  let page=await launch();
  await ready(page);await waitForInstall(page);
  assert.equal(await count(page),1);
  // Model an existing save written before the Portuguese language migration.
  await page.evaluate(key=>{
    const memory=JSON.parse(localStorage.getItem(key));
    localStorage.setItem('crest.home-screen.v1','installed');
    localStorage.setItem(key,JSON.stringify({...memory,name:'Fofinho',candies:24,lang:'pt',music:false}));
  },key);
  await page.close();
  page=await launch();await ready(page);
  assert.equal(await count(page),1);
  assert.equal(await page.textContent('#name'),'Fofinho');
  assert.equal(await page.getAttribute('html','lang'),'pt-PT');
  assert.equal(await page.textContent('#candies'),'24');
  assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).lang,key),'pt-PT');
  await page.waitForSelector('#welcome:visible');
  assert.equal(await page.evaluate(()=>opening[0]),'welcome');
  console.log('Same release, touch hint shown. Previous save and Portuguese preference retained.');
  await page.close();

  publish('b');
  page=await launch();await ready(page);await waitForDownload();
  assert.equal(await revision(page),'a'.repeat(20));
  // Let the normal hand-and-heart cue and the paw lesson both come due
  // while the candidate is still downloading into its own cache.
  await page.waitForFunction(()=>window.offerUI.game.clock>5.8);
  assert.deepEqual(await page.evaluate(()=>opening),[]);
  assert.equal(await page.evaluate(()=>offerUI.game.introTime),0);
  assert.ok(await page.isEnabled('#fab'));
  hold.resolve();
  await waitForInstall(page);
  await page.waitForSelector('#takeHome[data-kind=update]:visible');
  assert.equal(await revision(page),'a'.repeat(20));
  assert.equal(await count(page),1);
  assert.deepEqual(await page.evaluate(()=>opening),['update']);
  assert.ok(await page.evaluate(()=>offerUI.game.action.update&&offerUI.game.pawTime===-1));
  assert.equal(await page.textContent('#homeQuestion'),'Encontrei uma atualização! Experimentamos?');
  assert.equal(await page.textContent('.homeYes'),'Recarregar');
  await page.waitForTimeout(665);
  await page.screenshot({path:'check-results/update-pt.png'});
  await page.tap('#fab');
  assert.equal(await page.textContent('#homeQuick span'),'Recarregar');
  assert.equal(await page.getAttribute('#fab','aria-description'),'Atualização pronta');
  await page.waitForTimeout(360);
  await page.screenshot({path:'check-results/update-quick.png'});
  await page.tap('#fab');
  assert.equal((await advanceOffer(page,9)).showing,false);
  const reminder=await advanceOffer(page,12);
  assert.ok(reminder.showing&&reminder.update&&reminder.gesture);
  assert.equal(reminder.spoken,'update');
  assert.equal(reminder.label,'A minha atualização está pronta! Recarregamos?');
  await page.tap('.homeYes');
  await page.waitForSelector('meta[name=crest-release][content="'+release.revision+'"]',{state:'attached'});
  await ready(page);await waitForInstall(page);
  assert.equal(await count(page),2);
  assert.ok(await page.locator('#homeQuick').isHidden());
  assert.equal(await page.getAttribute('#fab','aria-description'),null);
  assert.equal(await page.textContent('#name'),'Fofinho');
  assert.equal(await page.textContent('#candies'),'24');
  console.log('Launch found a new release. Crest offered it to an installed user in pt-PT. One tap reloaded.');
  await page.close();

  publish('c');
  page=await launch();await ready(page);await waitForDownload();
  await page.tap('#fab');await page.tap('[data-do=play]');await page.tap('[data-choice=bubbles]');
  await page.waitForSelector('body.playing');
  hold.resolve();await waitForInstall(page);
  await page.waitForFunction(()=>Number(document.querySelector('#playScore').textContent)>0);
  assert.equal(await revision(page),'b'.repeat(20));
  assert.equal(await count(page),1);
  assert.ok(await page.locator('#takeHome').isHidden());
  console.log('Bubbles continued without interruption while the next release installed.');
  await page.tap('[data-do=finish]');
  if(await page.getAttribute('#fab','aria-expanded')==='true')await page.tap('#fab');
  await page.waitForSelector('#takeHome[data-kind=update]:visible');
  await page.tap('.homeLater');
  assert.equal((await advanceOffer(page,40)).showing,false);
  assert.ok((await advanceOffer(page,21)).showing);
  assert.equal(await page.getAttribute('#takeHome','data-kind'),'update');
  await page.tap('.homeLater');
  assert.equal(await count(page),1);
  await page.tap('#fab');await page.tap('[data-do=settings]');
  await page.waitForSelector('#reloadCrest:visible');
  assert.equal(await page.textContent('#reloadCrest b'),'Atualização pronta');
  await page.selectOption('#language','nl');
  assert.equal(await page.textContent('#reloadCrest b'),'Update klaar');
  await page.selectOption('#language','en');
  assert.equal(await page.textContent('#reloadCrest b'),'Update ready');
  await page.screenshot({path:'check-results/update-settings.png'});
  console.log('Repeated after tap-away and Later. Reload available in the paw menu and Settings in all three languages.');
  await ctx.setOffline(true);
  await page.close();page=await launch();await ready(page);
  assert.equal(await revision(page),release.revision);
  assert.ok(await page.locator('#takeHome').isHidden());
  assert.equal(await page.textContent('#name'),'Fofinho');
  assert.equal(await count(page),1);
  console.log('Updated release and progress available offline.');
  const previous=await cached(page);
  publish('d',true);
  await page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.getRegistration();
    window.attempt=new Promise(resolve=>{
      reg.addEventListener('updatefound',()=>{
        const candidate=reg.installing;
        candidate.addEventListener('statechange',()=>{
          if(['activated','redundant'].includes(candidate.state))resolve(candidate.state);
        });
      },{once:true});
    });
  });
  await ctx.setOffline(false);
  await waitForDownload();hold.resolve();
  assert.equal(await page.evaluate(()=>Promise.race([window.attempt,new Promise(resolve=>setTimeout(()=>resolve('timeout'),30000))])),'redundant');
  assert.deepEqual(await cached(page),previous);
  await ctx.setOffline(true);
  await page.close();page=await launch();await ready(page);
  assert.equal(await revision(page),'c'.repeat(20));
  assert.equal(await page.textContent('#candies'),'24');
  await page.waitForSelector('#welcome:visible');
  assert.equal(await page.evaluate(()=>opening[0]),'welcome');
  console.log('Damaged update rejected. Last complete release still launches offline with the hand-and-heart cue.');
  assert.deepEqual(errors,[]);
  console.log('Network requests',requests.filter(r=>r[1]==='index.html').map(r=>r[0]));
}finally{
  hold?.resolve();await browser.close();server.closeAllConnections();server.close();
}
