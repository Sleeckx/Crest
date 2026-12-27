import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';

execFileSync(process.execPath,['tools/build.mjs','--test']);
const url=pathToFileURL(resolve('build/test.html')).href;
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
const errors=[],requests=[];
await fs.mkdir('check-results',{recursive:true});
try {
  console.log('Chrome',browser.version());
  const page=await browser.newPage({viewport:{width:390,height:746},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  await page.context().grantPermissions(['accelerometer','gyroscope']);
  page.setDefaultTimeout(14000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,200))});
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-180))});
  page.on('request',req=>{if(req.url().startsWith('http'))requests.push(req.url().split('?')[0])});
  const ready=async()=>await page.waitForFunction(()=>window.__crest?.ui);
  const el=q=>page.locator(q);
  const tap=async key=>{
    if(['settings','photo','profile','nap','tricks','play','outfit','feed','dance'].includes(key)&&
      await el('#fab').isVisible() && await el('#fab').getAttribute('aria-expanded')==='false')await el('#fab').tap();
    await el('[data-do="'+key+'"]:visible').first().tap();
  };
  const pick=async key=>await el('[data-choice="'+key+'"]').tap();
  const close=async()=>await page.locator('#dialog .dismiss').tap();
  const shot=async name=>await page.screenshot({path:'check-results/'+name+'.png',animations:'disabled'});
  const data=async()=>await page.evaluate(()=>{
    const {game:g,stage:s,ui,audio:a}=__crest;
    return {action:g.name,score:g.score,mode:g.mode,loops:[...a.loops.keys()],music:g.memory.music,px:s.px(g.x),py:s.py(1.07+g.pose.air),u:s.u,floor:s.floor,live:a.ctx?.state,candies:g.memory.candies,hat:g.hat,opened:ui.open};
  });
  const point=async key=>await page.evaluate(key=>{
    const {game:g,stage:s}=__crest;
    const o=key==='bubble'?g.bubbles.slice().sort((x,y)=>x.y-y.y).find(b=>s.py(b.y)>s.top&&s.py(b.y)<s.floor+1):g.ball;
    return o?[s.px(o.x),s.py(o.y)]:[];
  },key);
  const checkUI=async name=>{
    const issues=await page.evaluate(()=>{
      const bad=[];
      for(const el of document.querySelectorAll('button:not([hidden]), #guide, #tray, #choices, #dialog, #modeBar, .tile span, #name')){
        const box=el.getBoundingClientRect();
        if(!el.getClientRects().length||getComputedStyle(el).visibility==='hidden'||el.closest('[inert]'))continue;
        if(box.x<-1||box.right>innerWidth+2||!el.closest('#dialog')&&(box.y<-2||box.bottom>innerHeight+1))
          bad.push([el.outerHTML.slice(0,66),box.x,box.y,box.right,box.bottom]);
        if(el.matches('#choices .tile span')&&box.width>el.parentNode.offsetWidth-1)
          bad.push(['wide label',el.textContent,box.width,el.parentNode.offsetWidth]);
      }
      return bad;
    });
    if(issues.length){console.log(name,issues);errors.push(name+' layout overflow')}
  };
  await page.goto(url);await ready();
  await shot('home');await checkUI('home');
  await tap('settings');await shot('settings');await checkUI('settings');
  const hasCoverSensor=await page.evaluate(()=>!!(__crest.senses.hasLight||__crest.senses.hasProximity));
  assert.equal(await el('[data-option]').count(),hasCoverSensor?6:5);
  const option=k=>el('[data-option="'+k+'"]');
  assert.equal(await option('music').getAttribute('aria-checked'),'true');
  await page.waitForFunction(()=>__crest.audio.loops.has('home'));
  const sounds=await page.evaluate(async()=>{
    const clips=[...__crest.audio.buffers];
    return await Promise.all(clips.map(async ([name,promise])=>[name,(await promise)?.duration]));
  });
  console.log(sounds.length,'sound clips');
  for(const [name,seconds] of sounds)assert.ok(seconds>.1,name+' decoded');
  await option('music').tap();
  assert.equal(await option('music').getAttribute('aria-checked'),'false');
  assert.ok(!(await data()).loops.includes('home'));
  assert.equal(await el('[data-option="effects"]').count(),0);
  await tap('help');await shot('help');await close();
  await tap('outfit');await el('[data-look-tab=hat]').tap();await pick('bow');await shot('outfits');await el('#tray .dismiss').tap();
  await tap('tricks');await shot('tricktray');await checkUI('tricks');await pick('stretch');
  await page.waitForFunction(()=>__crest.game.action.time>1.3);
  assert.equal((await data()).action,'stretch');
  await shot('stretch2');
  await tap('photo');await el('#shot').evaluate(e=>e.decode());await shot('photopanel');
  const promise=page.waitForEvent('download');await el('#download').tap();
  const saved=await promise;const outFile='check-results/snapshot.png';await saved.saveAs(outFile);
  const metadata=await sharp(outFile).metadata();assert.ok(metadata.width>700&&metadata.height>1200);
  const means=await sharp(outFile).resize(60,106).raw().toBuffer();
  let teal=0;
  for(let i=0;i<means.length;i+=metadata.channels)if(means[i]+42<means[i+1])teal++;
  assert.ok(teal>330,'snapshot includes teal pet, found '+teal);
  console.log('Audio, HUD, outfit, tricks, snapshot',metadata.width,metadata.height,teal);
  await close();await tap('profile');await shot('profile');
  await el('#nickname').fill('Pudding');await el('#content form button').tap();
  await tap('feed');await shot('snacks');await pick('berry');
  await page.waitForFunction(()=>__crest.game.memory.candies===1);
  await page.reload();await ready();
  assert.equal((await data()).music,false);assert.equal((await data()).candies,1);
  assert.equal((await data()).hat,'bow');assert.equal(await el('#name').textContent(),'Pudding');
  await tap('nap');await page.waitForFunction(()=>__crest.game.night>.965);
  assert.equal((await data()).action,'nap');await shot('sleeping');await tap('nap');
  await tap('dance');await pick('dance');await page.waitForFunction(()=>__crest.game.action.name==='dance');
  assert.ok(!(await data()).loops.includes('dance'));
  await page.touchscreen.tap(200,302);await shot('dancing');await tap('settings');
  await option('music').tap();await close();
  await page.waitForFunction(()=>__crest.audio.loops.has('dance'));
  for(const song of ['rock','adios','pretender','drumset','techno','dance']){
    const previous=await page.evaluate(()=>__crest.game.jam.song);
    await tap('dance');
    assert.ok((await data()).loops.includes(previous));
    assert.equal(await el('#choices [aria-pressed=true]').getAttribute('data-choice'),previous);
    if(song==='rock'){await shot('switch-song');await checkUI('song picker')}
    await pick(song);
    await page.waitForFunction(song=>__crest.audio.loops.has(song),song);
    assert.deepEqual((await data()).loops,[song]);
    assert.equal(await page.evaluate(()=>__crest.game.jam.song),song);
  }
  await tap('dance');await pick('dance');
  assert.deepEqual((await data()).loops,['dance']);
  await tap('dance');await tap('stopSong');
  assert.ok(!(await data()).loops.includes('dance'));
  console.log('Feed, reload, music switching, nap and dance OK');
  await tap('play');await pick('bubbles');await shot('bubbles');
  let pts=await point('bubble');assert.equal(pts.length,2);
  await page.touchscreen.tap(...pts);assert.ok((await data()).score>0);
  await tap('finish');await tap('play');await pick('ball');await shot('ball');
  await page.touchscreen.tap(193,312);
  await page.waitForFunction(()=>__crest.game.score>0);
  await page.setViewportSize({width:746,height:390});await page.waitForFunction(()=>__crest.stage.w===746);
  await shot('catch-land');await checkUI('catch landscape');
  const sc=await data();assert.ok(sc.floor<357&&sc.floor>175);
  await tap('finish');
  await page.setViewportSize({width:390,height:746});await page.waitForFunction(()=>__crest.stage.w===390);
  await page.evaluate(()=>__crest.game.act('idle'));
  console.log('Both mini games & rotation OK');
  let {px,py,u}=await data();
  await page.mouse.move(px,py);await page.mouse.down();
  for(let j=0;j<7;j++)await page.mouse.move(px+(j%2?1:-1)*.31*u,py);
  assert.ok((await data()).loops.includes('purr'));
  await page.mouse.up();assert.ok(!(await data()).loops.includes('purr'));
  await page.mouse.move(px,py);await page.mouse.down();await page.mouse.move(px,py-139,{steps:4});
  await page.waitForFunction(()=>__crest.game.name==='lift'&&__crest.game.air>.25);
  await page.mouse.up();await page.waitForFunction(()=>__crest.game.air===0);
  console.log('Rub, purr and drag OK');
  const checks=await page.evaluate(()=>{
    const {game:g,senses:s}=__crest;
    s.motion.clear();
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:35,gamma:1}));
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:36,gamma:26}));
    const before=g.action,vector=s.motion.last;
    const now=performance.now();s.motion.reading(now,null,8);s.motion.reading(now+80,null,.5);s.motion.reading(now+170,null,8);
    return {uninterrupted:g.action===before,vector,status:s.status};
  });
  assert.ok(checks.vector[0]<-.3);
  assert.ok(checks.uninterrupted);
  console.log('Motion input',checks);
  await tap('settings');
  await option('motion').tap();assert.equal(await option('motion').getAttribute('aria-checked'),'false');
  await option('calm').tap();await close();
  assert.equal(await page.evaluate(()=>__crest.game.calm),true);
  await page.evaluate(()=>{const g=__crest.game;g.begin('idle');g.feelings.away(250);g.quietAfter=0;g.pawTime=-1;g.showPaw=false});
  await page.waitForFunction(()=>__crest.game.asleep);
  await shot('quiet');
  await page.touchscreen.tap(187,307);
  assert.equal(await page.evaluate(()=>__crest.game.name),'wake');
  assert.equal(await page.evaluate(()=>__crest.game.feelings.alone),0);
  await tap('settings');await option('calm').tap();await close();
  console.log('Calm, idle, reunion OK');
  for(const [w,h] of [[320,568],[360,800],[375,667],[384,761],[390,844],[412,914],[430,916]]){
    await page.setViewportSize({width:w,height:h});
    await page.waitForFunction(w=>__crest.stage.w===w,w);
    await checkUI('home '+w);
    if(w===320||w===390||w===430)await shot('home-'+w);
    // Each viewport starts with the same closed rail, independent of screenshot time.
    await page.evaluate(()=>__crest.ui.controls(false));
    await tap('tricks');await shot('tricks-'+w);await checkUI('tricks '+w);await el('#tray .dismiss').tap();
  }
  // On a short landscape phone, labels must fit their controls and the
  // open activity rail must leave Crest's face and both paws exposed.
  for(const [width,height,lang] of [[568,248,'nl'],[690,308,'pt-PT'],[854,393,'en']]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(w=>__crest.stage.w===w,width);
    await page.evaluate(lang=>{
      const {ui,game}=__crest;
      game.begin('idle');game.x=0;ui.setLanguage(lang,false);ui.controls(true);
    },lang);
    await checkUI('landscape '+width);
    assert.ok(await page.evaluate(()=>{
      const {stage}=__crest;
      return document.querySelector('#dock').getBoundingClientRect().left>stage.px(1.34);
    }));
    for(const mode of ['dance','sing','play']){
      if(await el('#fab').getAttribute('aria-expanded')==='false')await el('#fab').tap();
      await tap(mode);
      await shot('landscape-'+mode+'-'+width);
      assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#choices .tile')].filter(el=>{
        const tile=el.getBoundingClientRect(),label=el.querySelector('span').getBoundingClientRect();
        return el.scrollWidth>el.clientWidth+1||label.bottom>tile.bottom+1||label.left<tile.left-1;
      }).map(el=>el.textContent)),[]);
      await el('#tray .dismiss').tap();
    }
  }
  console.log('Seven portrait and three landscape phone sizes checked');
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  console.log('No console errors, layout overflows or remote requests.');
}finally{await browser.close()}
