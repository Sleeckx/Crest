import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,locale:'pt-PT',
    viewport:{width:320,height:568},deviceScaleFactor:1});
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-240))});
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>1;
    let seed=3814;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  const ready=async()=>{
    await page.waitForFunction(()=>window.__crest,null,{polling:100});
    await page.addStyleTag({content:'* {animation:none!important;transition:none!important}'});
  };
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await ready();

  // Exercise the real scoring and saving paths without stubbing a favourite.
  // Leave the sound locked until a real touch so the simulation owns the beat.
  const earned=await page.evaluate(()=>{
    const {game:g,ui}=__crest,r=g.relationship;
    const advance=n=>{for(let i=0;i<n;i++)g.step(1/60)};
    const open=key=>{ui.close(false);ui.openTray(key)};
    const marked=()=>[...document.querySelectorAll('#choices .favourite')].map(e=>e.dataset.choice);
    const before=[],after=[];
    // Glancing at an activity without scoring, or leaving a performance
    // before the eighth beat, must not leave a heart on a new save.
    open('play');ui.choose('bubbles');g.endGame();
    open('sing');ui.choose('groove');advance(174);g.act('sing');
    for(let i=0;i<3;i++){
      open('feed');before.push(...marked());ui.choose('berry');
      advance(300);
    }
    open('feed');after.push(...marked());
    // A cookie becomes the next sky tap's snack. The berry keeps its heart.
    ui.choose('cookie');advance(300);
    for(let i=0;i<2;i++){
      open('play');before.push(...marked());ui.choose('bubbles');
      for(const b of g.bubbles.slice(0,3))g.play.popBubble(b,false);
      if(g.score!==3)throw Error('Expected three pops in session '+i);
      g.endGame();
    }
    open('play');after.push(...marked());
    for(let i=0;i<2;i++){
      open('sing');before.push(...marked());ui.choose('groove');
      // Cross two eight-beat boundaries. Only the first one counts.
      advance(618);
      if(g.jam.beat<16)throw Error('Performance did not finish');
      g.act('sing');
    }
    open('sing');after.push(...marked());
    ui.close(false);
    const {meals,games,songs}=JSON.parse(localStorage.getItem('crest.memories.v1')).relationship;
    return {before,after,meals:meals.list,games:games.list,songs:songs.list,character:g.memory.relationship.character,
      choices:[r.favouriteTreat,r.favouriteGame,r.favouriteSong],candies:g.memory.candies,bubbles:g.memory.bubbles};
  });
  const choices=['berry','bubbles','groove'];
  assert.deepEqual(earned.before,[]);assert.deepEqual(earned.after,choices);
  assert.deepEqual(earned.choices,choices);
  assert.deepEqual(earned.meals,['berry','berry','berry','cookie']);assert.equal(earned.candies,4);
  assert.deepEqual(earned.games,['bubbles','bubbles']);assert.equal(earned.bubbles,6);
  assert.deepEqual(earned.songs,['groove','groove']);
  await page.reload();await ready();
  const restored=await page.evaluate(()=>{
    const {game:g}=__crest,r=g.relationship;
    const saved=JSON.parse(localStorage.getItem('crest.memories.v1'));
    return [saved.relationship.character,g.memory.snack,r.favouriteTreat,r.favouriteGame,r.favouriteSong];
  });
  assert.deepEqual(restored,[earned.character,'cookie',...choices]);
  console.log('Three berries, two scored games and two performances earned persistent favourites.');

  // A real tap unlocks the game sound. Allow a quiet idle moment and let
  // Crest choose. This random value triggers a hum only with a learned song.
  const tap=async selector=>{
    const {x,y,width,height}=await page.locator(selector).boundingBox();
    await page.touchscreen.tap(x+width/2,y+height/2);
  };
  await tap('#fab');await tap('#fab');
  await page.waitForFunction(()=>__crest.audio.ctx?.state==='running',null,{polling:100});
  const idleSong=await page.evaluate(async()=>{
    const {game:g,audio:a}=__crest;
    await a.buffer('vo-lu');
    g.begin('idle');g.clock=18;g.feelings.rest();g.feelings.away(18);
    g.nextChat=g.nextAsk=g.nextPhone=Infinity;
    g.chatter.random=()=>.41;g.nextEmote=g.quietAfter=0;
    for(let i=0;i<40;i++)g.step(1/60);
    return [g.name,g.action.tune?.song];
  });
  assert.deepEqual(idleSong,['hum','groove']);
  await page.waitForFunction(()=>__crest.audio.voice?.name==='hum',null,{polling:60});
  await tap('#fab');await tap('[data-do=sing]');await tap('[data-choice=skip]');
  await page.waitForFunction(()=>__crest.audio.loops.has('skip'),null,{polling:60});
  const settle=()=>page.evaluate(()=>{
    const {game:g,ui}=__crest;
    for(let i=0;i<18;i++)g.step(1/60);
    ui.prompt();
  });
  await settle();
  const labels={en:'My favorite!',nl:'Mijn favoriet!','pt-PT':'O meu preferido!'};
  const inspect=async(key,favourite,pressed,lang)=>{
    const data=await page.evaluate(async({key,lang})=>{
      const {ui,fit,scene:s}=__crest;
      ui.close(false);ui.setLanguage(lang,false);ui.openTray(key);fit();s.draw();
      const root=document.querySelector('#tray');
      await Promise.all([...root.querySelectorAll('img')].map(img=>img.decode()));
      const tiles=[...root.querySelectorAll('button.tile.choice')];
      const marked=tiles.filter(b=>b.classList.contains('favourite'));
      const clipped=[];
      const offScreen=box=>box.left<-.1||box.right>innerWidth+.1||box.top<0||box.bottom>innerHeight+.1;
      if(offScreen(root.getBoundingClientRect()))clipped.push('tray');
      for(const b of tiles){
        const id=b.dataset.choice,box=b.getBoundingClientRect(),span=b.querySelector('span');
        const range=document.createRange();range.selectNodeContents(span);
        const label=range.getBoundingClientRect();
        if(offScreen(box)||label.left<box.left||label.right>box.right||label.bottom>box.bottom+.5)clipped.push(id);
        const badge=b.querySelector('i.favouriteMark');
        if(!badge)continue;
        const heart=badge.getBoundingClientRect(),svg=badge.querySelector('svg').getBoundingClientRect();
        if(offScreen(heart)||svg.width<6||svg.height<6||heart.bottom>=label.top||!badge.checkVisibility()||
           heart.right>=box.left+box.width*.5||badge.getAttribute('aria-hidden')!=='true')
          clipped.push(id+' heart');
        if(b.matches('[aria-pressed=true]')){
          const check=getComputedStyle(b,'::after');
          if(check.content==='none'||heart.right>=box.right-parseFloat(check.width))clipped.push(id+' check');
        }
      }
      return {clipped,language:document.documentElement.lang,
        marked:marked.map(b=>b.dataset.choice),marks:document.querySelectorAll('.favouriteMark').length,
        descriptions:tiles.filter(b=>b.hasAttribute('aria-description')).map(b=>[b.dataset.choice,b.getAttribute('aria-description')]),
        selected:tiles.filter(b=>b.matches('[aria-pressed=true]')).map(b=>b.dataset.choice)};
    },{key,lang});
    assert.deepEqual(data,{clipped:[],language:lang,marked:favourite?[favourite]:[],marks:favourite?1:0,
      descriptions:favourite?[[favourite,labels[lang]]]:[],selected:pressed?[pressed]:[]},
      JSON.stringify([key,lang,page.viewportSize(),data]));
  };
  for(const [width,height] of [[320,568],[568,248],[360,740]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(w=>innerWidth===w,width,{polling:50});
    for(const lang of Object.keys(labels)){
      for(const [key,favourite] of [['feed','berry'],['play','bubbles'],['sing','groove']]){
        await inspect(key,favourite,key==='sing'?'skip':null,lang);
        if(width===320&&lang==='pt-PT'||width===568&&lang==='nl')
          await page.screenshot({path:'check-results/favourite-'+width+'-'+key+'.png',scale:'css'});
      }
    }
  }
  await inspect('dance',null,null,'en');await inspect('tricks',null,null,'en');
  await inspect('sing','groove','skip','en');
  await tap('[data-choice=groove]');
  await page.waitForFunction(()=>__crest.audio.loops.has('groove'),null,{polling:60});
  await settle();await inspect('sing','groove','groove','en');
  await page.screenshot({path:'check-results/favourite-selected.png',scale:'css'});
  // A more recent tie moves all three hearts to the first tile. Check that
  // the old ones disappear, including after reload, and the edge stays clear.
  await page.evaluate(()=>{
    const {game:g}=__crest,r=g.relationship;
    for(let i=0;i<3;i++)r.ate('sweet');
    for(let i=0;i<2;i++){r.played('ball');r.performed('sing')}
    g.save();
  });
  await inspect('sing','sing','groove','nl');
  await page.setViewportSize({width:320,height:568});
  await page.reload();await ready();
  for(const [key,favourite] of [['feed','sweet'],['play','ball'],['sing','sing']])
    await inspect(key,favourite,null,'pt-PT');
  assert.deepEqual(errors,[]);
  console.log('The remembered song was hummed. Hearts, selected song checks and labels fit in English, Dutch and Portuguese.');
} finally {await browser.close()}
