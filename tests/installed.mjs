import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const chrome=process.env.CHROME||'/usr/bin/chromium';
import {createServer} from 'node:http';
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
const remote=process.env.SITE;
if(!remote)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=remote||'http://127.0.0.1:'+server.address().port+'/Crest/';
const manifestId=url;
const home=await fs.mkdtemp(resolve('build/phone-profile-'));
const env={...process.env,XDG_CONFIG_HOME:home+'/config',XDG_CACHE_HOME:home+'/cache',XDG_DATA_HOME:home+'/data'};
const context=await chromium.launchPersistentContext(home+'/profile',{
  executablePath:chrome,env,args:['--enable-unsafe-swiftshader','--bypass-app-banner-engagement-checks','--no-default-browser-check'],
  viewport:{width:360,height:740},hasTouch:true,locale:'en-GB',deviceScaleFactor:1,
  headless:true,timeout:40000
});
let installed=false;
const p=context.pages()[0];
const cdp=await context.newCDPSession(p);
const browserSession=await context.browser().newBrowserCDPSession();
try {
  context.setDefaultTimeout(45000);
  await cdp.send('Page.enable');
  await p.addInitScript(()=>{window.receivedInstall=false;window.addEventListener('beforeinstallprompt',()=>window.receivedInstall=true)});
  await p.goto(url,{timeout:95000});
  await p.locator('body[data-ready=true]').waitFor();
  await p.waitForFunction(()=>navigator.serviceWorker.controller);
  const errors=await cdp.send('Page.getInstallabilityErrors');
  console.log('Chrome',context.browser().version(),await p.title(),errors,await cdp.send('Page.getAppId'));
  assert.deepEqual(errors.installabilityErrors,[]);
  assert.equal((await cdp.send('Page.getAppId')).appId,manifestId);
  await p.tap('#fab');
  await p.tap('#profile');
  await p.fill('#nickname','Bibi');
  await p.tap('form button');
  const data=await p.evaluate(()=>JSON.parse(localStorage.getItem('crest.memories.v1')));
  assert.equal(data.name,'Bibi');
  console.log('Browser saved nickname and progress',data.name,data.stars,data.candies,'offered native install',await p.evaluate(()=>window.receivedInstall));
  const result=await browserSession.send('PWA.install',{manifestId,installUrlOrBundleUrl:url});
  installed=true;
  console.log('Installed successfully',result,await browserSession.send('PWA.getOsAppState',{manifestId}));
  await browserSession.send('PWA.changeAppUserSettings',{manifestId,displayMode:'standalone'});
  await context.setOffline(true);
  const windows=new Set(context.pages());
  const open=context.waitForEvent('page');
  const launch=await browserSession.send('PWA.launch',{manifestId});
  await open;
  const newPages=context.pages().filter(s=>!windows.has(s));
  let app;
  for(const candidate of newPages) {
    const target=(await (await context.newCDPSession(candidate)).send('Target.getTargetInfo')).targetInfo;
    if(target.targetId===launch.targetId){app=candidate;break}
  }
  app??=newPages.at(-1);
  console.log('Launched app window',launch,'new pages',newPages.length);
  await app.bringToFront();
  await app.waitForLoadState('domcontentloaded');
  await app.locator('body[data-ready=true]').waitFor();
  const actual=await app.evaluate(()=>({
    url:location.href,offline:!navigator.onLine,app:matchMedia('(display-mode: standalone)').matches,
    prompt:localStorage.getItem('crest.home-screen.v1'),
    name:document.getElementById('name').textContent,seen:document.getElementById('takeHome').hidden
  }));
  console.log('Installed and reopened',actual);
  assert.equal(actual.name,'Bibi');
  assert.equal(actual.prompt,'installed');assert(actual.offline&&actual.app&&actual.seen);
  await app.tap('#fab');
  await app.tap('[data-do=settings]');
  await app.waitForSelector('#offlineStatus[data-state=ready]');
  assert.equal(await app.innerText('#getCrest b'),'Crest is installed');
  await app.screenshot({path:'check-results/pwa-installed.png'});
  console.log('Verified offline installed app with shared local progress.');
  await app.tap('[data-option=music]');
  await app.tap('#dialog .dismiss');
  const hasMenu=async page=>{if(await page.getAttribute('#fab','aria-expanded')==='false')await page.tap('#fab')};
  await hasMenu(app);await app.tap('#profile');
  await app.fill('#nickname','Mimi');
  await app.tap('form button');
  await p.bringToFront();
  await p.waitForFunction(()=>document.querySelector('#name').textContent==='Mimi');
  await hasMenu(p);await p.tap('[data-do=settings]');
  assert.equal(await p.getAttribute('[data-option=music]','aria-checked'),'false');
  assert.equal(await p.innerText('#getCrest b'),'Crest is installed');
  console.log('The original tab kept the app nickname and music settings.');
}finally{
  if(installed)await browserSession.send('PWA.uninstall',{manifestId}).catch(e=>console.log(e.message));
  await context.close();
  if(!remote)server.close();
}
