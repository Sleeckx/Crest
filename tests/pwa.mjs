import {watchOffers,advanceOffer} from './offer-clock.mjs';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {games} from '../src/play.js';
import {createHash} from 'node:crypto';
const hash = data=>createHash('sha256').update(data).digest('hex');
const chrome=process.env.CHROME||'/usr/bin/chromium';
const remote=process.env.SITE;
const dir='build/pages/';
await fs.mkdir('check-results',{recursive:true});
const assets=await fs.readdir(dir);
const server = createServer(async(req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1/').pathname;
  const file=path.slice('/Crest/'.length)||'index.html';
  if(!path.startsWith('/Crest/')||!assets.includes(file))return res.writeHead(404).end();
  const contentType=({'html':'text/html; charset=utf-8','js':'text/javascript','png':'image/png','webmanifest':'application/manifest+json'})[file.split('.').at(-1)];
  res.writeHead(200,{'Content-Type':contentType,'cache-control':'max-age=600'});
  res.end(await fs.readFile(dir+file));
});
if(!remote)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=remote||'http://127.0.0.1:'+server.address().port+'/Crest/';
console.log('Checking',url);
const browser=await chromium.launch({executablePath:chrome,args:[
  '--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'
]});
const errors=[];
try {
  const ctx=await browser.newContext({viewport:{width:360,height:740},hasTouch:true,isMobile:true,deviceScaleFactor:1.15,locale:'en-US',acceptDownloads:true});
  ctx.setDefaultTimeout(28000);
  const status=(p)=>p.evaluate(async()=>({
    controller:navigator.serviceWorker?.controller?.scriptURL,
    keys:await caches.keys(),
    state:document.body.dataset.ready,
    ask:document.querySelector('#takeHome')?.hidden,
    boot:document.querySelector('#bootMsg')?.textContent,
  }));
  function watch(page){
    page.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,240))});
    page.on('console',e=>{if(e.type()==='error')console.log('console',e.text().slice(-270))});
    page.on('requestfailed',r=>{if(r.url().startsWith('http'))console.log('req failure',r.failure()?.errorText,r.url().slice(0,120))});
    page.on('response',r=>{if(r.status()>=400)console.log('http',r.status(),r.url().slice(0,120))});
  }
  const p=await ctx.newPage();watch(p);await watchOffers(p);
  const cdp=await ctx.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Network.enable',{maxTotalBufferSize:64000000,maxResourceBufferSize:24000000});
  await p.addInitScript(()=>{window.receivedInstall=false;window.addEventListener('beforeinstallprompt',()=>window.receivedInstall=true)});
  const first=await p.goto(url,{timeout:85000});
  assert.equal(first.status(),200);
  // A large HTML response may leave the DevTools inspector cache once
  // embedded images and audio decode. Check the original on the HTTP wire.
  const source=await ctx.request.get(url,{timeout:85000});
  assert.equal(source.status(),200);
  assert.equal(hash(await source.body()),hash(await fs.readFile(dir+'index.html')));
  await source.dispose();
  const ready=async p=>await p.locator('body[data-ready=true]').waitFor();
  await ready(p);
  console.log('Chrome',browser.version(),await status(p));
  assert.equal(await p.locator('#takeHome').isVisible(),false);
  assert.equal(await p.locator('#curtain').isVisible(),false);
  assert.equal(await p.getAttribute('#fab','aria-expanded'),'false');
  const manifest=await cdp.send('Page.getAppManifest');
  assert.equal(manifest.url,url+'manifest.webmanifest');
  assert.deepEqual(manifest.errors,[]);
  const m=JSON.parse(manifest.data);
  const identity=await cdp.send('Page.getAppId');
  assert.equal(identity.appId,url);
  assert.equal(new URL(m.start_url,manifest.url).href,url);
  assert.equal(new URL(m.scope,manifest.url).href,url);
  assert.equal(m.display,'standalone');
  assert.equal(m.orientation,'any');
  assert.deepEqual(m.icons.map(o=>o.sizes),['192x192','512x512','512x512']);
  const tap=async(p,key)=>await p.locator('[data-do="'+key+'"]:visible').first().tap();
  const gear=async p=>{await tap(p,'toggle');await tap(p,'settings')};
  const close=async p=>{await p.tap('#dialog .dismiss');await tap(p,'toggle')};
  await p.touchscreen.tap(182,350);
  await p.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:53000});
  const checks=await cdp.send('Page.getInstallabilityErrors').catch(e=>({unsupported:e.message}));
  const cache=await p.evaluate(async()=>{
    const names=(await caches.keys()).filter(n=>n.startsWith('crest:'));
    const cache=await caches.open(names[0]);
    return [names,(await cache.keys()).map(k=>k.url)];
  });
  assert.equal(cache[0].length,1);assert.equal(cache[1].length,5);
  console.log('Cache OK',cache,'Chrome PWA checks',checks);
  await p.locator('#takeHome:visible').waitFor();
  await p.waitForTimeout(500);
  await p.screenshot({path:'check-results/pwa-ask.png'});
  console.log('Native install event received:', await p.evaluate(()=>window.receivedInstall));
  assert.equal(await p.innerText('#homeQuestion'),'Can I live on your phone?');
  if(!await p.evaluate(()=>window.receivedInstall)){
    await p.tap('.homeYes');
    assert.match(await p.innerText('#homeHow'),/Add to Home screen/);
    await p.screenshot({path:'check-results/pwa-instructions.png'});
  }
  await p.tap('.homeLater');
  assert.equal(await p.locator('#takeHome').isVisible(),false);
  assert.equal((await advanceOffer(p,65)).showing,false);
  const repeat=await advanceOffer(p,26);
  assert.ok(repeat.showing&&repeat.gesture&&!repeat.update);
  assert.equal(repeat.spoken,'home');
  assert.equal(repeat.label,'Take me home! Can we play offline?');
  assert.ok(await p.locator('.homeYes').isVisible());
  await p.tap('#fab');
  assert.equal(await p.textContent('#homeQuick span'),'Install Crest');
  await p.waitForTimeout(330);
  await p.screenshot({path:'check-results/install-quick.png'});
  if(!await p.evaluate(()=>window.receivedInstall)){
    await p.tap('#homeQuick');
    assert.match(await p.innerText('#homeHow'),/Add to Home screen/);
    await p.tap('.homeLater');
    await p.tap('#fab');
  }
  await tap(p,'settings');
  await p.waitForSelector('#offlineStatus[data-state=ready]');
  assert.equal(await p.innerText('#offlineStatus'),'Ready offline');
  await p.screenshot({path:'check-results/pwa-settings.png'});
  for(const [code,install,ready] of [['pt-PT','Instalar o Crest','Pronto para jogar sem Internet'],['nl','Crest installeren','Offline beschikbaar'],['en','Install Crest','Ready offline']]){
    await p.selectOption('#language',code);
    assert.equal(await p.innerText('#getCrest b'),install);
    assert.equal(await p.innerText('#offlineStatus'),ready);
  }
  console.log('Invitation, install and localization OK');
  await p.tap('[data-option=music]');
  assert.equal(await p.getAttribute('[data-option=music]','aria-checked'),'false');
  await ctx.setOffline(true);
  await p.close();
  const second=await ctx.newPage();watch(second);
  const offline=await second.goto(url);
  assert.equal(offline.fromServiceWorker(),true);
  assert.equal(offline.status(),200);
  await ready(second);
  assert.equal(await second.evaluate(()=>navigator.onLine),false);
  await gear(second);
  await second.waitForSelector('#offlineStatus[data-state=ready]');
  assert.equal(await second.getAttribute('[data-option=music]','aria-checked'),'false');
  console.log('Closed and reopened offline, stored progress OK',await status(second));
  await second.locator('#saveCrest').scrollIntoViewIfNeeded();
  const [download]=await Promise.all([second.waitForEvent('download'),second.tap('#saveCrest')]);
  assert.equal(download.suggestedFilename(),'Crest.html');
  await download.saveAs('build/downloaded-crest.html');
  assert.equal(hash(await fs.readFile('build/downloaded-crest.html')),hash(await fs.readFile('dist/Crest.html')));
  console.log('Offline HTML download is identical to standalone build');
  await second.tap('#dialog .dismiss');
  // Use Chromium's virtual camera through the real media API. No network
  // or test hooks are available on this offline restart of the release.
  await tap(second,'photo');await tap(second,'selfie');
  await second.waitForSelector('#shutter:enabled');
  assert.ok(await second.evaluate(()=>{
    const v=document.querySelector('#photoStage video');
    window.testTrack=v.srcObject.getVideoTracks()[0];
    return v.videoWidth>0&&v.videoHeight>0&&v.srcObject.getAudioTracks().length===0;
  }));
  await second.setViewportSize({width:740,height:360});
  await second.waitForSelector('#dialog[data-wide] #shutter:enabled');
  assert.ok(await second.evaluate(()=>{
    const stage=document.querySelector('#photoStage').getBoundingClientRect();
    const snap=document.querySelector('#shutter').getBoundingClientRect();
    return stage.width>stage.height&&stage.right<snap.left&&testTrack.readyState==='live';
  }));
  await second.tap('#shutter');
  await second.waitForSelector('button[data-camera=save]:visible');
  assert.ok(await second.evaluate(()=>window.testTrack.readyState==='ended'&&!document.querySelector('#photoStage video').srcObject));
  const [selfie]=await Promise.all([second.waitForEvent('download'),second.tap('button[data-camera=save]')]);
  assert.match(selfie.suggestedFilename(),/^Crest-selfie-\d+\.png$/);
  await selfie.saveAs('check-results/pwa-offline-selfie.png');
  await second.setViewportSize({width:360,height:740});
  await second.waitForSelector('#dialog:not([data-wide]) button[data-camera=save]');
  console.log('Offline landscape selfie captured and saved with Chrome’s simulated camera');
  await second.tap('#dialog .dismiss');
  await tap(second,'play');
  assert.deepEqual(await second.locator('#choices button').evaluateAll(nodes=>nodes.map(el=>el.dataset.choice)),games);
  await second.tap('[data-choice=bubbles]');
  await second.waitForFunction(()=>Number(document.querySelector('#playScore').textContent)>0);
  await second.screenshot({path:'check-results/pwa-offline-play.png'});
  await tap(second,'finish');
  const cached=await second.goto(url+'index.html?start=1');
  assert.equal(cached.fromServiceWorker(),true);
  await ready(second);
  await second.close();
  const file=await ctx.newPage();watch(file);
  file.on('request',req=>{if(req.url().startsWith('http'))errors.push('unexpected network in file')});
  await file.goto(pathToFileURL(resolve('build/downloaded-crest.html')).href);
  await ready(file);
  assert.equal(await file.locator('link[rel=manifest]').count(),0);
  assert.equal(await file.locator('#takeHome').count(),0);
  console.log('Offline game and downloaded file launch OK');
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();if(!remote)server.close();
}
