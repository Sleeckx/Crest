import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:320,height:568},deviceScaleFactor:1});
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
  // Step the simulation deterministically. All input goes through touch events.
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1});
  const press=async selector=>{
    const {x,y,width,height}=await page.locator(selector).boundingBox();
    await page.touchscreen.tap(x+width/2,y+height/2);
  };
  const action=()=>page.evaluate(()=>__crest.game.name);
  for(const [hat,side,level,calm] of [['glasses',1,0,false],['phones',-1,6,true]]){
    await page.goto(pathToFileURL(resolve('build/test.html')).href);
    await page.waitForFunction(()=>window.__crest,null,{polling:100});
    await page.addStyleTag({content:'* {animation:none!important;transition:none!important}'});
    await page.evaluate(({hat,level,calm})=>{
      const {game:g,scene:s}=__crest;
      Object.assign(g.memory,{hat,calm});
      g.animator.nextBlink=1000;
      g.continuity.random=()=>.83;
      s.quality.level=level;s.fitLayers();
      window.run=n=>{
        for(let i=0;i<n;i++)g.step(1/60);
        s.draw();
      };
    },{hat,level,calm});
    const play=async()=>{
      await press('#fab');await press('[data-do=play]');await press('[data-choice=bubbles]');
      assert.equal(await action(),'watch');
    };
    await play();
    const [x,y]=await page.evaluate(side=>{
      const {game:g,stage:s}=__crest;
      g.x=-side*s.limit;
      Object.assign(g.bubbles[0],{x:.031,y:1.524});
      window.run(5);
      const b=g.bubbles[0];
      return [s.px(b.x),s.py(b.y)];
    },side);
    await page.touchscreen.tap(x,y);
    const stars=await page.evaluate(()=>{
      if(__crest.game.score!==1)throw Error('missed bubble');
      return __crest.game.memory.stars;
    });
    await press('[data-do=finish]');
    assert.equal(await action(),'highFive');
    assert.equal(await page.getAttribute('#fab','aria-expanded'),'false');
    const pad=await page.evaluate(side=>{
      const {game:g,scene:s,stage}=__crest;
      window.run(60);
      if(g.action.side!==side)throw Error('paw faces the wall');
      const mitt=s.pet.mitts[side>0?1:0];
      if(!mitt.visible)throw Error('no pad');
      // Project the rendered print through the actual camera and CSS box.
      const uv=mitt.getWorldPosition(mitt.position.clone()).project(s.pet.camera);
      const box=s.pet.canvas.getBoundingClientRect();
      const x=box.x+(uv.x+1)*box.width/2,y=box.y+(1-uv.y)*box.height/2;
      if(document.elementFromPoint(x,y)?.id!=='touch')throw Error('controls cover pad');
      if(Math.min(x,y,stage.w-x,stage.h-y)<23)throw Error('paw reaches the edge');
      return {x,y};
    },side);
    await page.screenshot({path:'check-results/high-five-'+hat+'.png'});
    await page.touchscreen.tap(pad.x,pad.y);
    assert.equal(await action(),'fiveHit');
    const result=await page.evaluate(()=>{
      window.run(23);
      const {game:g}=__crest;
      return [g.score,g.memory.stars,g.pose.open,g.pose.air,g.treats.length];
    });
    assert.deepEqual(result.slice(0,3),[1,stars,0]);
    assert.ok(calm?result[3]<.07:result[3]>.14);
    assert.equal(result[4],0);
    await page.screenshot({path:'check-results/high-five-'+hat+'-joy.png'});
    await page.evaluate(()=>window.run(71));
    assert.equal(await action(),'idle');
    await play();await press('[data-do=finish]');
    assert.equal(await action(),'idle');
    assert.equal(await page.getAttribute('#fab','aria-expanded'),'true');
  }
  assert.deepEqual(errors,[]);
  console.log('Both 320×568 mitts accepted real touches at the rendered print. Normal and reduced motion, rail and score verified.');
}finally{await browser.close()}
