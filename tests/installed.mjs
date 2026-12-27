import {chromium} from 'playwright';
import {taggedGuitar} from './guitar-fixture.mjs';
import fs from 'node:fs/promises';
import sharp from 'sharp';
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
  const hasMenu=async page=>{if(await page.getAttribute('#fab','aria-expanded')==='false')await page.tap('#fab')};
  async function dress(page,color){
    await hasMenu(page);await page.tap('[data-do=outfit]');
    const path=await page.getAttribute('link[rel=manifest]','href');
    if(color){
      await page.tap('[data-look=coat][data-choice='+color+']');
      await page.tap('[data-look=fur][data-choice=fluffy]');
      await page.tap('[data-look-tab=horns]');
      await page.tap('[data-look=horns][data-choice=buds]');
      await page.tap('[data-look-tab=print]');
      await page.tap('[data-look=print][data-choice=heart]');
    }else await page.tap('[data-look-tool=reset]');
    await page.tap('#tray .dismiss');
    await page.waitForFunction(path=>document.querySelector('link[rel=manifest]').getAttribute('href')!==path,path,{timeout:8500}).catch(async e=>{
      console.log(await page.evaluate(async()=>{
        const pet=JSON.parse(localStorage.getItem('crest.memories.v1'));
        const cache=await caches.match(new URL('user-icon.json',document.baseURI));
        return [pet.coat,pet.horns,pet.print,document.hidden,document.querySelector('link[rel=manifest]').href,cache?(await cache.json()).key:'no image'];
      }));throw e;
    });
    await page.waitForTimeout(500);
    const client=await context.newCDPSession(page);
    const response=await client.send('Page.getAppManifest');
    const manifest=JSON.parse(response.data);
    assert.equal(manifest.orientation,'any');
    console.log('Chrome read icons',manifest.icons.map(icon=>[icon.type,icon.src.length]),response.errors.length);
    assert.deepEqual(response.errors,[]);
    assert.equal((await client.send('Page.getAppId')).appId,manifestId);
    assert.deepEqual((await client.send('Page.getInstallabilityErrors')).installabilityErrors,[]);
    for(const [i,icon] of manifest.icons.entries()){
      assert.equal(icon.src.startsWith('data:image/'),!!color);
      if(!color)continue;
      const image=sharp(Buffer.from(icon.src.split(',')[1],'base64'));
      assert.equal((await image.metadata()).width,i?512:192);
      if(i===0)assert.ok(await page.getAttribute('link[rel=icon]','href')===icon.src);
    }
    await client.detach();
  }
  await dress(p,'wisteria');
  const result=await browserSession.send('PWA.install',{manifestId,installUrlOrBundleUrl:url});
  installed=true;
  console.log('Installed successfully',result,await browserSession.send('PWA.getOsAppState',{manifestId}));
  const paths=await fs.readdir(home+'/profile/Default/Web Applications',{recursive:true});
  const iconPath=paths.find(f=>f.endsWith('/Icons/192.png'))||paths.find(f=>f.endsWith('/Icons/128.png'));
  if(iconPath){
    const art=await fs.readFile(home+'/profile/Default/Web Applications/'+iconPath);
    await fs.writeFile('check-results/installed-icon.png',art);
    const [r,g,b]=await sharp(art).resize(96,96).extract({left:48,top:35,width:1,height:1}).removeAlpha().raw().toBuffer();
    console.log('Installed icon sample RGB',r,g,b);
    assert.ok(r>g+15&&b>r+15,'Chrome used the lilac pet as its actual launcher icon');
  }
  await browserSession.send('PWA.changeAppUserSettings',{manifestId,displayMode:'standalone'});
  await context.setOffline(true);
  await context.addInitScript(()=>{
    window.playedLoops=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      const result=start.apply(this,args);
      if(this.loop&&this.buffer)window.playedLoops.push(this.buffer.duration/this.playbackRate.value);
      return result;
    };
  });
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
    fur:JSON.parse(localStorage.getItem('crest.memories.v1')).fur,
    prompt:localStorage.getItem('crest.home-screen.v1'),
    name:document.getElementById('name').textContent,seen:document.getElementById('takeHome').hidden
  }));
  console.log('Installed and reopened',actual);
  assert.equal(actual.name,'Bibi');
  assert.equal(actual.fur,'fluffy');
  assert.equal(actual.prompt,'installed');assert(actual.offline&&actual.app&&actual.seen);
  await app.tap('#fab');
  await app.tap('[data-do=settings]');
  await app.waitForSelector('#offlineStatus[data-state=ready]');
  assert.equal(await app.innerText('#getCrest b'),'Crest is installed');
  await app.screenshot({path:'check-results/pwa-installed.png'});
  console.log('Verified offline installed app with shared local progress.');
  await app.tap('#dialog .dismiss');
  await hasMenu(app);await app.tap('[data-do=dance]');
  await app.tap('[data-choice=adios]');
  assert.equal(await app.textContent('#trackTitle'),'Adios');
  await app.waitForFunction(()=>window.playedLoops.some(d=>Math.abs(d-64*60/114)<.001));
  await app.tap('[data-do=nextSong]');
  assert.equal(await app.textContent('#trackTitle'),'The Pretender');
  await app.waitForFunction(()=>window.playedLoops.some(d=>Math.abs(d-84*60/89)<.001));
  await app.tap('[data-do=endPerformance]');
  console.log('Both built-in guitar arrangements decoded and played offline from the installed app.');
  await hasMenu(app);await app.tap('[data-do=tricks]');
  await app.tap('#choices .tile[data-choice=phone]');
  await app.waitForSelector('#hangUp:visible');
  const guest=await app.evaluate(()=>JSON.parse(localStorage.getItem('crest.memories.v1')).called.split(' ').at(-1));
  assert.ok(guest&&await app.textContent('#status')==='Bibi is calling '+guest+'.');
  await app.waitForTimeout(2350);await app.tap('#hangUp');
  await app.waitForSelector('#hangUp',{state:'hidden'});
  console.log('Called',guest,'and hung up in the offline installed app.');
  await hasMenu(app);await app.tap('[data-do=settings]');
  const choose=async buffer=>{
    const [chooser]=await Promise.all([app.waitForEvent('filechooser'),app.tap('[data-do=guitarFile]')]);
    await chooser.setFiles({name:'guitar.mp3',mimeType:'audio/mpeg',buffer});
  };
  const stock=await fs.readFile('public/sounds/rock.mp3');
  await choose(stock);
  await app.waitForFunction(()=>document.querySelector('#guitarStatus').textContent.includes('guitar cues'));
  assert.equal(await app.evaluate(()=>localStorage.getItem('crest.guitar.v1')),null);
  await choose(taggedGuitar(stock));
  await app.waitForFunction(()=>document.querySelector('#guitarTitle').textContent.startsWith('Studio'));
  await app.reload();
  await app.locator('body[data-ready=true]').waitFor();
  await hasMenu(app);await app.tap('[data-do=tricks]');await app.tap('#choices .tile[data-choice=phone]');
  await app.waitForSelector('#hangUp:visible');
  const next=await app.evaluate(()=>JSON.parse(localStorage.getItem('crest.memories.v1')).called.split(' ').at(-1));
  assert.ok(next&&next!==guest);
  await app.tap('#hangUp');
  console.log('After an offline reload the next friend was',next);
  await hasMenu(app);await app.tap('[data-do=dance]');
  assert.equal(await app.textContent('[data-choice=rock] span'),'Studio');
  await app.tap('[data-choice=rock]');
  assert.equal(await app.textContent('#trackTitle'),'Studio');
  await hasMenu(app);await app.tap('[data-do=settings]');
  await app.tap('[data-do=guitarFile]');
  await app.waitForFunction(()=>document.querySelector('#trackTitle').textContent==='Hard Rock');
  assert.equal(await app.evaluate(()=>localStorage.getItem('crest.guitar.v1')),null);
  await app.tap('#dialog .dismiss');await app.tap('[data-do=endPerformance]');
  await hasMenu(app);await app.tap('[data-do=settings]');
  console.log('Offline guitar import, validation, relaunch and reset during playback verified.');
  await app.tap('[data-option=music]');
  await app.tap('#dialog .dismiss');
  assert.equal(await app.evaluate(()=>JSON.parse(localStorage.getItem('crest.memories.v1')).coat),'wisteria');
  const before=app.viewportSize();
  await app.setViewportSize({width:740,height:360});
  await hasMenu(app);
  await app.tap('[data-do=photo]');
  await app.waitForSelector('#dialog [data-do=selfie]:visible');
  await app.tap('#dialog .dismiss');
  await app.setViewportSize(before);
  assert.equal(await app.textContent('#name'),'Bibi');
  await dress(app,'apricot');
  await dress(app,null);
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
