import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {profiles} from '../src/quality.js';
import {bubblePops} from '../src/companion.js';

await mkdir('check-results',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
  const page=await browser.newPage({viewport:{width:360,height:748},isMobile:true,
    hasTouch:true,deviceScaleFactor:1,offline:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
  page.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())});
  await page.addInitScript(()=>{
    // Sample exact rendered frames even on a slow software GPU.
    window.requestAnimationFrame=()=>1;
    let seed=341;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest,null,{polling:100});
  await page.evaluate(()=>{
    const {game:g,scene:s,stage,ui}=__crest;
    ui.controls(false);g.inviting=false;g.showPaw=false;
    g.animator.nextBlink=g.nextPhone=g.nextChat=g.nextAsk=Infinity;
    let start;
    window.beginBubble=(level,side)=>{
      s.quality.level=level;s.fitLayers();
      g.memory.coat='lagoon';g.fx.list=[];g.x=0;
      g.begin('solo',{prop:'bubbles',side,auto:true});
      start=g.clock;
    };
    // Locate the bubble in the actual foreground layer. Its centre has
    // neither the white rim nor glints, so it shows the reflected coat.
    window.frame=(time,coat)=>{
      if(coat)g.memory.coat=coat;
      while(start+time-g.clock>1e-8)g.step(Math.min(1/60,start+time-g.clock));
      s.draw();
      const {width:w,height:h}=s.fxCanvas;
      const rgba=s.fg.getImageData(0,0,w,h).data;
      let left=w,right=0,top=h,bottom=0,area=0;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const a=rgba[4*(y*w+x)+3];area+=a/255;
        if(a<50)continue;
        left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
      }
      const x=(left+right)/2,y=(top+bottom)/2;
      let color=0;
      for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++){
        const i=4*((Math.round(y)+dy)*w+Math.round(x)+dx);
        color+=(rgba[i+1]-rgba[i])*rgba[i+3]/255;
      }
      const {hands,turn,tilt}=g.pose;
      return {time,area:Math.round(area),colour:Math.round(color/169),x:x*stage.w/w,y:y*stage.h/h,
        width:(right-left)*stage.w/w,hands:hands.map(v=>v.slice(0,2)),turn,tilt,
        name:g.name,level:s.pet.level,film:g.fx.list.filter(p=>p.type==='film').length};
    };
  });
  const begin=(level,side)=>page.evaluate(args=>beginBubble(...args),[level,side]);
  const frame=(time,coat)=>page.evaluate(args=>window.frame(...args),[time,coat]);
  const shot=name=>page.screenshot({path:'check-results/bubble-'+name+'.png',scale:'css'});
  const low=profiles.length-1;
  const [first,second]=bubblePops;
  const resting=f=>f.hands.every(([x,y])=>Math.abs(x)<.46&&y<-.22);
  for(let level=3;level<=low;level++){
    const side=level%2?-1:1;
    await begin(level,side);
    // Alternate on three adjacent frames of a 30 Hz display. A stale
    // mirror texture will miss the entire pink frame.
    const reflected=[];
    for(const [i,coat] of ['lagoon','berry','lagoon'].entries()){
      const f=await frame(1.65+i/30,coat);
      reflected.push(f.colour);
      assert.equal(f.level,level);
      assert.ok(f.width>88&&f.width<120&&f.x-f.width/2>0&&f.x+f.width/2<360);
      assert.ok((f.x-180)*side>75&&f.turn*side>.15);
      assert.ok(coat==='berry'?f.colour<-16:f.colour>35,JSON.stringify(f));
    }
    if(level===low)await shot('reflection');
    for(const [i,t] of bubblePops.entries()){
      const before=await frame(t-.026),pop=await frame(t+.006);
      if(level===low&&i===0)await shot('burst');
      const fading=await frame(t+.064),after=await frame(t+.124);
      if(level===low&&i===0)await shot('poke');
      const rest=await frame(t+.57);
      const paw=side*(i?-1:1)>0?1:0;
      assert.ok((before.x-180)*(paw?1:-1)>75);
      assert.deepEqual([before,pop,fading,after,rest].map(f=>f.film),[0,1,1,1,0]);
      assert.ok(pop.area>fading.area&&fading.area>after.area&&after.area<before.area*.45);
      assert.ok(after.width>before.width&&rest.area<before.area*.12);
      // The film is gone while the reaching paw and head are still
      // turned toward it. Neither jumps back on the pop frame.
      assert.ok(Math.abs(after.hands[paw][0])>.84&&after.hands[paw][1]>.08);
      assert.ok(resting(rest)&&Math.abs(before.turn-after.turn)<.12&&Math.abs(before.tilt-after.tilt)<.15);
    }
    const done=await frame(second+1.5);
    assert.ok(done.name==='idle'&&resting(done)&&done.area===0,JSON.stringify(done));
    if(level===low)await shot('recovered');
    console.log('Level',level,'reflected colour samples',reflected,'and both pops settled');
  }
  // Use real browser touch dispatch. Petting during a pop must reach
  // Crest without switching games, and cancel the second bubble.
  await begin(low,-1);await frame(first+.05);
  const pet=await page.evaluate(()=>{
    const {game:g,stage:s}=__crest;
    return {x:s.px(g.shownX),y:s.py(g.pose.bodyY),id:1};
  });
  const session=await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pet]});
  assert.ok(await page.evaluate(()=>__crest.game.name==='press'&&!!__crest.game.touch));
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(await page.evaluate(()=>__crest.game.name==='boop'&&!__crest.game.touch));
  const done=await frame(second-.13);
  assert.ok(resting(done)&&done.area===0&&done.name!=='solo',JSON.stringify(done));
  // A deliberate tap within the moving reflection invites a real
  // game. Aim from rendered pixels, independently of the hit tester.
  await begin(low,1);
  const target=await frame(1.74);
  await page.touchscreen.tap(target.x,target.y);
  assert.ok(await page.evaluate(()=>__crest.game.mode==='bubbles'&&__crest.game.name==='watch'&&
    __crest.game.bubbles.length>0&&document.body.classList.contains('playing')));
  console.log('Petting interrupted the burst and tapping an intact reflection started Bubbles');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
