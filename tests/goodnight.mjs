import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

await mkdir('check-results',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
  const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:320,height:568},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1});
  const press=async selector=>{
    const {x,y,width,height}=await page.locator(selector).boundingBox();
    await page.touchscreen.tap(x+width/2,y+height/2);
  };
  for(const [hat,toy,side,level,calm] of [['plain','bear',1,0,false],['glasses','bunny',-1,6,true],['bow','duck',1,2,false]]){
    await page.goto(pathToFileURL(resolve('build/test.html')).href);
    await page.waitForFunction(()=>window.__crest,null,{polling:100});
    await page.addStyleTag({content:'* {animation:none!important;transition:none!important}'});
    await page.evaluate(({hat,toy,side,level,calm})=>{
      const {game:g,scene:s,audio:a}=__crest;
      Object.assign(g.memory,{hat,calm,bunny:0,duck:0,bear:0,[toy]:7});
      g.x=-side*g.stage.limit;
      s.quality.level=level;s.fitLayers();
      const pop=a.pop.bind(a);
      window.pops=[];
      a.pop=(...args)=>{window.pops.push(args);return pop(...args)};
      window.run=n=>{
        for(let i=0;i<n;i++)g.step(1/60);
        s.draw();
      };
    },{hat,toy,side,level,calm});
    await press('#fab');await press('[data-do=nap]');
    const {x,y,stars}=await page.evaluate(({side,toy})=>{
      const {game:g,scene:s,stage}=__crest;
      if(!g.asleep||!g.action.goodnight||g.action.side!==side)throw Error('missing invitation');
      window.run(259);
      const {friend,camera,canvas}=s.pet;
      if(g.pose.toy!==toy||!friend.visible||g.pose.open<.91)throw Error('toy or expression');
      // Tap the forehead projected from the real, posed mesh.
      const uv=friend.localToWorld(friend.position.clone().set(0,.225,.136)).project(camera);
      const box=canvas.getBoundingClientRect();
      const x=box.x+(uv.x+1)*box.width/2,y=box.y+(1-uv.y)*box.height/2;
      if(document.elementFromPoint(x,y)?.id!=='touch'||Math.min(x,y,stage.w-x,stage.h-y)<23)throw Error('toy obscured');
      window.pops.length=0;
      return {x,y,stars:g.memory.stars};
    },{side,toy});
    const shot=part=>page.screenshot({path:'check-results/goodnight-'+toy+'-'+part+'.png'});
    await shot('offer');
    await page.touchscreen.tap(x,y);
    assert.deepEqual(await page.evaluate(()=>[__crest.game.action.goodnight?.accepted,window.pops.length]),[true,2]);
    await page.evaluate(()=>window.run(56));
    await shot('kiss');
    assert.deepEqual(await page.evaluate(()=>{
      const {game:g,audio:a}=__crest;
      return [g.asleep,g.pose.open,g.pose.near,g.fx.list.some(f=>f.type==='kiss'),a.ctx.state,window.pops.length];
    }),[true,0,0,true,'running',4]);
    await page.evaluate(()=>window.run(120));
    await shot('hug');
    assert.deepEqual(await page.evaluate(()=>{
      const {game:g}=__crest;
      return [g.asleep,g.pose.open,g.pose.plush,g.memory.stars,g.treats.length];
    }),[true,0,1,stars,0]);
    await page.touchscreen.tap(x,y);
    assert.equal(await page.evaluate(()=>__crest.game.name),'wake');
  }
  assert.deepEqual(errors,[]);
  console.log('Offline Chrome accepted kisses at all three plush foreheads and woke on a later tap.');
}finally{await browser.close()}
