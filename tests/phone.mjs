import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,locale:'en-GB',viewport:{width:390,height:840},deviceScaleFactor:1});
  page.setDefaultTimeout(35000);
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())});
  const shot=async n=>page.screenshot({path:'check-results/call-'+n+'.png',scale:'css'});
  const cdp=await page.context().newCDPSession(page);
  const event=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const tile='#choices button.tile.choice[data-choice=phone]';
  const open=async()=>{
    if(!await page.locator('#dock').isVisible())await page.tap('#fab');
    await page.tap('[data-do=tricks]');
    await page.locator(tile).waitFor();
  };
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest);
  await open();
  assert.equal(await page.locator(tile+' span').innerText(),'Call');
  assert.equal(await page.locator(tile).getAttribute('aria-label'),'Call a friend');
  assert.equal(await page.locator('.trayHead [data-choice]').count(),0);
  await page.evaluate(()=>{
    const {audio:a,game:g}=__crest;
    const say=a.say.bind(a),hang=a.hangUp.bind(a),dial=a.dial.bind(a);
    window.testCall={heard:[],ends:0,rings:0,mouth:[0,0],bye:[0,0]};
    a.dial=(...args)=>{testCall.rings++;return dial(...args)};
    a.hangUp=()=>{testCall.ends++;testCall.endedAt=a.ctx.currentTime;hang()};
    a.say=async(...args)=>{
      const v=await say(...args);
      if(v?.name==='phone'){
        testCall.heard.push({remote:v.remote,start:v.start,end:v.end,turn:g.action.call.turn,
          guest:g.action.call.guest.name,role:args[0].role,exchange:args[0].exchange,
          filtered:v.remote&&a.earpiece?.type==='highpass'});
      }
      return v;
    };
    const step=g.step.bind(g);
    g.step=dt=>{
      step(dt);
      const c=g.action.call;
      if(c&&c.level>.06&&a.voice?.name==='phone'){
        const i=Number(a.voice.remote);
        if(c.speaker===(i?'friend':'crest')){
          testCall.mouth[i]++;
          if(c.farewells)testCall.bye[i]++;
        }
      }
    };
  });
  await shot('menu');await page.tap(tile);
  await page.waitForSelector('#hangUp:visible');
  await page.waitForFunction(()=>testCall.heard.length>0&&__crest.scene.pet.receiver?.visible);
  await shot('friend');
  await page.waitForFunction(()=>testCall.heard.length>=4&&testCall.heard.some(v=>v.role==='answer'));
  await shot('reply');
  const log=await page.evaluate(()=>testCall);
  assert.equal(log.rings,2);assert.equal(log.ends,0);
  assert.ok(log.mouth.every(count=>count>0));
  const first=log.heard[0].guest;
  assert.ok(log.heard.every(v=>v.guest===first));
  assert.equal(await page.evaluate(()=>__crest.game.memory.called),first);
  for(const [i,v] of log.heard.entries()){
    assert.equal(v.remote,i%2===0);assert.equal(v.turn,i+1);
    assert.ok(v.end>v.start&&(!i||v.start>=log.heard[i-1].end));
    if(v.remote)assert.ok(v.filtered);
    if(v.role==='answer'){
      assert.equal(log.heard[i-1].role,'question');
      assert.equal(log.heard[i-1].exchange,v.exchange);
    }
  }
  console.log('Both voices decoded, alternated without overlapping and drove the expressions.',log.mouth);
  async function press(foot){
    const point=await page.evaluate(foot=>{
      const {stage:s,game:g}=__crest;
      const [x,y]=foot?g.pose.feet[0]:[0,1.12];
      return {x:s.px(g.shownX+x*g.petScale),y:s.py(g.pathY+y*g.petScale),id:1};
    },foot);
    await event('touchStart',point);
    await page.waitForFunction(name=>__crest.game.name===name,foot?'tickling':'cuddle');
    assert.equal(await page.locator('#hangUp').isVisible(),false);
    await event('touchEnd');
    await page.waitForFunction(()=>!__crest.game.hangup&&!__crest.scene.pet.receiver.visible);
    assert.ok(await page.evaluate(()=>__crest.audio.voice?.name!=='phone'));
  }
  await press(true);
  assert.equal(await page.evaluate(()=>testCall.ends),1);
  // Skip just the initial idle interval. The game decides when to place this call.
  await page.evaluate(()=>{
    const {game:g,ui}=__crest;
    ui.controls(false);g.begin('idle');g.feelings.rest();g.feelings.away(59);
    g.nextAsk=g.nextChat=g.nextEmote=Infinity;g.nextPhone=g.quietAfter=0;
  });
  await page.waitForFunction(()=>__crest.game.action.call?.turn>=1&&__crest.game.action.auto);
  const second=await page.evaluate(()=>__crest.game.action.call.guest.name);
  assert.notEqual(first,second);
  await press(false);
  assert.equal(await page.evaluate(()=>testCall.ends),2);
  console.log('Tickling a foot during a menu call and petting during a spontaneous call both worked on the first touch.');
  await open();await page.tap(tile);
  await page.waitForFunction(()=>__crest.game.action.call?.turn>=1);
  const third=await page.evaluate(()=>__crest.game.action.call.guest.name);
  assert.ok(![first,second].includes(third));
  await page.setViewportSize({width:740,height:360});
  await page.waitForFunction(()=>__crest.stage.w===740);
  assert.equal(await page.evaluate(()=>__crest.game.action.call.guest.name),third);
  await shot('landscape');await page.tap('#hangUp');
  await page.waitForFunction(()=>!__crest.game.hangup&&!__crest.scene.pet.receiver.visible);
  assert.equal(await page.evaluate(()=>testCall.ends),3);
  assert.ok(!await page.locator('#hangUp').isVisible());
  console.log('Rotation kept the call going. The red phone ended it exactly once.');

  // Allow the game to complete a whole check-in on the real audio clock.
  await page.setViewportSize({width:390,height:840});
  await page.evaluate(()=>{
    const {game:g,ui}=__crest;
    ui.controls(false);g.begin('idle');g.feelings.rest();g.feelings.away(59);
    g.nextAsk=g.nextChat=g.nextEmote=g.feelings.playtime=Infinity;
    g.nextPhone=g.quietAfter=0;testCall.heard=[];
  });
  await page.waitForFunction(()=>__crest.game.action.call?.farewells===1,null,{timeout:56000});
  const fourth=await page.evaluate(()=>__crest.game.action.call.guest.name);
  await shot('goodbye');
  await page.waitForFunction(()=>testCall.ends===4&&!__crest.game.hangup&&!__crest.scene.pet.receiver.visible);
  const check=await page.evaluate(()=>testCall);
  const exchanges=check.heard.filter(line=>line.role);
  assert.deepEqual(exchanges.slice(-4).map(line=>line.role),['question','answer','goodbye','goodbye']);
  assert.ok(exchanges.filter(line=>line.role==='answer').length>=2);
  assert.ok(check.bye.every(n=>n>1));
  assert.ok(check.heard.at(-1).remote!==check.heard.at(-2).remote);
  assert.ok(check.endedAt>=check.heard.at(-1).end);
  assert.equal(await page.locator('#hangUp').isVisible(),false);
  console.log('Both goodbye lines finished before the automatic hangup.',check.heard.length,'turns in',
    (check.endedAt-check.heard[0].start).toFixed(2),'seconds after pickup.');

  await page.reload();await page.waitForFunction(()=>window.__crest);
  assert.equal(await page.evaluate(()=>__crest.game.memory.called),[first,second,third,fourth].join(' '));
  const names=[first,second,third,fourth];
  for(let i=4;i<7;i++){
    await open();await page.tap(tile);
    await page.waitForFunction(()=>__crest.game.action.call?.turn>=1);
    const guest=await page.evaluate(()=>__crest.game.action.call.guest.name);
    assert.notEqual(guest,names.at(-1));names.push(guest);
    await shot('guest-'+guest);
    await page.tap('#hangUp');
  }
  assert.equal(new Set(names.slice(0,6)).size,6);
  console.log('Six distinct friends across both call types and reload, followed by a new round.',names.join(', '));

  // Check real label and image bounds, including the three centered tiles at the end.
  await page.addStyleTag({content:'* {animation:none!important;transition:none!important}'});
  for(const [width,height] of [[320,568],[360,740],[390,844],[412,915],[568,248],[640,360],[844,390]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(w=>__crest.stage.w===w,width);
    for(const [lang,label] of [['en','Call'],['nl','Bellen'],['pt-PT','Ligar']]){
      await page.evaluate(lang=>{
        const {ui}=__crest;ui.close(false);ui.setLanguage(lang,false);ui.controls(true);ui.openTray('tricks');
      },lang);
      await page.locator(tile+' img').evaluate(img=>img.decode());
      assert.equal(await page.locator(tile+' span').textContent(),label);
      const issues=await page.evaluate(()=>{
        const tiles=Array.from(document.querySelectorAll('#choices > button.tile.choice'));
        const bad=[],first=tiles[0].getBoundingClientRect();
        const last=tiles.at(-1).getBoundingClientRect();
        if(Math.abs(last.right+tiles.filter(el=>el.getBoundingClientRect().top===last.top)[0].getBoundingClientRect().left-innerWidth)>2)
          bad.push('off center');
        for(const el of tiles){
          const box=el.getBoundingClientRect(),span=el.querySelector('span'),image=el.querySelector('img');
          const rect=document.createRange();rect.selectNodeContents(span);
          const text=rect.getBoundingClientRect();
          if(!image.naturalWidth||box.left<0||box.right>innerWidth+1||box.bottom>innerHeight||
             box.width!==first.width||box.height!==first.height||text.left<box.left||text.right>box.right||
             text.bottom>box.bottom||box.height<43||box.width<42)bad.push([span.textContent,box.width,box.height,text.width]);
        }
        return bad;
      });
      if(issues.length)errors.push([width,lang,issues]);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Call uses the same tile and art dimensions as every other trick across seven phone layouts in all three languages.');
}finally {await browser.close()}
