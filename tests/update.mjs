// Serve a series of real, separately verified game releases on one origin.
import {watchOffers} from './offer-clock.mjs';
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
const cached=page=>page.evaluate(async()=>(await caches.keys()).filter(k=>k.startsWith('crest:')));
const ready=page=>page.locator('body[data-ready=true]').waitFor();
const waitForInstall=async page=>{
  await page.evaluate(async id=>{
    const timeout=AbortSignal.timeout(35000);
    while(!timeout.aborted){
      const reg=await navigator.serviceWorker.getRegistration();
      const names=(await caches.keys()).filter(k=>k.startsWith('crest:'));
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
async function launch(standalone=false){
  const page=await ctx.newPage();
  // Keep the installed-window and browser paths in one real storage and
  // service-worker scope. Only the display mode is simulated here.
  if(standalone)await page.addInitScript(()=>{
    const media=window.matchMedia.bind(window);
    window.matchMedia=q=>media(q==='(display-mode: standalone)'?'all':q==='(display-mode: browser)'?'not all':q);
  });
  await watchOffers(page);
  await page.addInitScript(()=>{
    // Keep this trace across reloads. A stale release might only be
    // playable for a single frame while a new worker takes control.
    const visits=Number(sessionStorage.getItem('test.loads'))+1;
    sessionStorage.setItem('test.loads',String(visits));
    const trace=JSON.parse(sessionStorage.getItem('test.trace')||'[]');
    const record=event=>{
      const revision=document.querySelector('meta[name=crest-release]')?.content;
      trace.push([visits,revision?.slice(0,1),event]);
      sessionStorage.setItem('test.trace',JSON.stringify(trace));
    };
    new MutationObserver(records=>{
      for(const {target,attributeName} of records){
        if(attributeName==='data-ready'&&target===document.body&&target.dataset.ready==='true')record('ready');
        if(attributeName==='hidden'&&target.id==='boot'&&target.hidden)record('uncovered');
        if(attributeName==='hidden'&&!target.hidden&&['welcome','takeHome','pawTrail'].includes(target.id))
          record(target.id==='takeHome'?target.dataset.kind:target.id);
      }
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['hidden','data-ready']});
  });
  page.on('pageerror',e=>errors.push(String(e.message)));
  await page.goto(url,{waitUntil:'commit'});
  return page;
}
const count=page=>page.evaluate(()=>+sessionStorage.getItem('test.loads'));
const timeline=page=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('test.trace')||'[]'));
const memory=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
async function assertSilent(page){
  const trace=await timeline(page);
  assert.ok(!trace.some(([, ,event])=>event==='update'),JSON.stringify(trace));
  assert.ok(await page.locator('#takeHome[data-kind=update]').isHidden());
  assert.ok(await page.locator('#reloadCrest').isHidden());
  assert.ok(await page.locator('#homeQuick').isHidden());
}
async function verified(page,candies=24){
  await page.locator('meta[name=crest-release][content="'+release.revision+'"]').waitFor({state:'attached'});
  await ready(page);await waitForInstall(page);
  const cachedDigest=await page.evaluate(async()=>{
    const response=await caches.match('./index.html');
    return 'sha256-'+new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())).toBase64();
  });
  assert.equal(cachedDigest,digest(release['index.html']));
  assert.equal(await revision(page),release.revision);
  assert.equal(await count(page),2);
  await assertSilent(page);
  assert.equal(await page.textContent('#name'),'Fofinho');
  assert.equal(await page.textContent('#candies'),String(candies));
  assert.equal((await memory(page)).fur,'fluffy');
}
const active=page=>page.evaluate(()=>window.offerUI?.game.name);
try {
  publish('a');hold.resolve();
  let page=await launch();
  await ready(page);await waitForInstall(page);
  assert.equal(await count(page),1);
  // Model an existing save written before the Portuguese language migration.
  await page.evaluate(key=>{
    const memory=JSON.parse(localStorage.getItem(key));
    localStorage.setItem('crest.home-screen.v1','installed');
    localStorage.setItem(key,JSON.stringify({...memory,name:'Fofinho',candies:24,lang:'pt',music:false,fur:'fluffy'}));
  },key);
  await page.close();
  page=await launch();await ready(page);
  assert.equal(await count(page),1);
  assert.equal(await page.textContent('#name'),'Fofinho');
  assert.equal(await page.getAttribute('html','lang'),'pt-PT');
  assert.equal(await page.textContent('#candies'),'24');
  assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).lang,key),'pt-PT');
  await page.waitForSelector('#welcome:visible');
  assert.ok((await timeline(page)).some(([, ,e])=>e==='welcome'));
  console.log('Same release, touch hint shown. Previous save and Portuguese preference retained.');
  await page.close();

  publish('b');
  page=await launch();
  await waitForDownload();
  await page.waitForSelector('#boot',{state:'attached'});
  assert.ok(await page.locator('#boot').isVisible());
  assert.equal(await revision(page),'a'.repeat(20));
  // Go past the short check deadline, but keep the verified download
  // pending. The old garden must never be shown in this launch.
  await page.waitForTimeout(3600);
  assert.ok(await page.locator('#boot').isVisible());
  assert.equal(await page.locator('body[data-ready=true]').count(),0);
  assert.deepEqual(await timeline(page),[]);
  assert.equal(await count(page),1);
  hold.resolve();
  await verified(page);
  const started=await timeline(page);
  assert.ok(started.every(([load,tag])=>load===2&&tag==='b'),JSON.stringify(started));
  assert.equal(started.filter(([, ,event])=>event==='ready').length,1);
  assert.equal(await page.getAttribute('html','lang'),'pt-PT');
  console.log('Only verified release B reached the garden during startup. No stale play frame or update offer.');
  await page.close();

  // Enter a game on B before publishing C. A network reconnect should
  // trigger a real update without interrupting the player's current turn.
  await ctx.setOffline(true);
  page=await launch();await ready(page);
  assert.equal(await revision(page),'b'.repeat(20));
  const app=await launch(true);await ready(app);
  assert.equal(await revision(app),await revision(page));
  assert.ok(await app.evaluate(()=>matchMedia('(display-mode: standalone)').matches));
  assert.ok(await page.evaluate(()=>matchMedia('(display-mode: browser)').matches));
  const before=await memory(page);
  await page.tap('#fab');await page.tap('[data-do=play]');await page.tap('[data-choice=bubbles]');
  await page.waitForSelector('body.playing');
  // Earn progress independently in the second window and let it become
  // idle. The active game should see its snack and remain uninterrupted.
  await app.tap('#fab');await app.tap('[data-do=feed]');await app.tap('[data-choice=cookie]');
  const candies=before.candies+1;
  for(const tab of [app,page])await tab.waitForFunction(n=>Number(document.querySelector('#candies').textContent)===n,candies);
  await app.waitForFunction(()=>window.offerUI.game.name==='idle'&&!window.offerUI.game.action.pending);
  publish('c');
  await ctx.setOffline(false);
  await waitForDownload();
  assert.ok(await page.isVisible('body.playing'));
  hold.resolve();await waitForInstall(page);await verified(app,candies);
  assert.deepEqual((await timeline(app)).filter(([, ,e])=>e==='ready'),[[1,'b','ready'],[2,'c','ready']]);
  assert.ok(await page.isVisible('body.playing'));
  await page.waitForFunction(()=>Number(document.querySelector('#playScore').textContent)>0);
  const score=Number(await page.textContent('#playScore'));
  await page.waitForFunction(n=>Number(document.querySelector('#playScore').textContent)>n,score);
  const {progress,points}=await page.evaluate(key=>({
    progress:JSON.parse(localStorage.getItem(key)),points:window.offerUI.game.score
  }),key);
  assert.equal(progress.bubbles,before.bubbles+points);
  assert.equal(progress.candies,candies);assert.equal(progress.snack,'cookie');
  assert.ok(progress.stars>=before.stars+3+points,'both the cookie and every bubble earned stars');
  await app.waitForFunction(n=>window.offerUI.m.bubbles>=n,progress.bubbles);
  assert.equal(await revision(page),'b'.repeat(20));
  assert.equal(await count(page),1);
  assert.equal(await active(page),'watch');
  await assertSilent(page);

  await page.tap('[data-do=finish]');
  // An already pending update reserves the quiet moment after a game.
  // Do not start a fresh invitation, or reload while the rail is open.
  assert.equal(await active(page),'idle');
  assert.equal(await page.getAttribute('#fab','aria-expanded'),'true');
  assert.equal(await count(page),1);
  // Settings should also be safe when the garden returns to idle.
  await page.tap('[data-do=settings]');
  await page.waitForSelector('#language:visible');
  await page.selectOption('#language','nl');
  await app.waitForFunction(()=>document.documentElement.lang==='nl');
  await page.waitForFunction(()=>window.offerUI.game.action.time>1.3);
  assert.equal(await active(page),'idle');
  assert.equal(await revision(page),'b'.repeat(20));
  assert.equal(await count(page),1);
  await assertSilent(page);
  await page.tap('#dialog .dismiss');
  if(await page.getAttribute('#fab','aria-expanded')==='true')await page.tap('#fab');
  await verified(page,candies);
  const updated=await memory(page);
  assert.ok(updated.bubbles>=progress.bubbles&&updated.stars>=progress.stars);
  assert.equal(updated.candies,candies);assert.equal(updated.snack,'cookie');
  await app.waitForFunction(n=>window.offerUI.m.bubbles===n,updated.bubbles);
  assert.equal(await count(app),2);
  await assertSilent(app);await app.close();
  assert.equal(updated.lang,'nl');assert.equal(await page.getAttribute('html','lang'),'nl');
  assert.equal(updated.music,false);
  assert.equal(updated.fur,'fluffy');
  assert.deepEqual((await timeline(page)).filter(([, ,e])=>e==='ready'),[[1,'b','ready'],[2,'c','ready']]);
  console.log('C reached the idle app first and waited through Bubbles and Settings in the browser. Both saves survived.');
  await ctx.setOffline(true);
  await page.close();page=await launch();await ready(page);
  assert.equal(await revision(page),release.revision);
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  await assertSilent(page);
  assert.equal((await memory(page)).bubbles,updated.bubbles);
  assert.equal((await memory(page)).fur,'fluffy');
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
  await assertSilent(page);
  assert.equal(await count(page),1);
  assert.equal(await revision(page),'c'.repeat(20));
  // Rejection while the boot screen is held must also let go of the
  // launch gate, even though no replacement worker takes control.
  await page.close();
  publish('e',true);page=await launch();await waitForDownload();
  await page.waitForSelector('#boot:visible');
  hold.resolve();await ready(page);
  assert.equal(await revision(page),'c'.repeat(20));
  assert.equal(await count(page),1);
  await assertSilent(page);
  assert.deepEqual(await cached(page),previous);
  await ctx.setOffline(true);
  await page.close();page=await launch();await ready(page);
  assert.equal(await revision(page),'c'.repeat(20));
  assert.equal(await page.textContent('#candies'),String(candies));
  await page.waitForSelector('#welcome:visible');
  await assertSilent(page);
  assert.ok((await timeline(page)).some(([, ,e])=>e==='welcome'));
  assert.equal((await memory(page)).bubbles,updated.bubbles);
  console.log('Damaged update rejected. Last complete release still launches offline with the hand-and-heart cue.');
  assert.deepEqual(errors,[]);
  console.log('Network requests',requests.filter(r=>r[1]==='index.html').map(r=>r[0]));
}finally{
  hold?.resolve();await browser.close();server.closeAllConnections();server.close();
}
