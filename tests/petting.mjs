import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {key} from '../src/memory.js';

await mkdir('check-results',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
  const page=await browser.newPage({viewport:{width:360,height:748},deviceScaleFactor:1,
    isMobile:true,hasTouch:true,locale:'en',offline:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
  await page.addInitScript(()=>{
    // Sample the greeting at the same instant even on a slow GPU.
    // Chrome still delivers actual touches and runs the Web Audio clock.
    window.requestAnimationFrame=()=>1;
    let seed=3814;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  const session=await page.context().newCDPSession(page);
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
  const frame=n=>page.evaluate(n=>window.advance(n),n);
  const shot=name=>page.screenshot({path:'check-results/petting-'+name+'.png',scale:'css'});
  const wait=fn=>page.waitForFunction(fn,null,{polling:35,timeout:6000});
  const point=spot=>page.evaluate(spot=>{
    const {stage:s,game:g}=__crest;
    const [x,y]=spot==='left'?[-.858,.268]:[0,1.635];
    return {x:s.px(g.shownX+x),y:s.py(y+g.pose.air),id:1};
  },spot);
  async function checkSave(stars,cuddles,greetings,spots){
    const data=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    assert.deepEqual([data.stars,data.cuddles,data.candies],[stars,cuddles,0]);
    assert.deepEqual(data.relationship.greetings.list,greetings);
    assert.deepEqual(data.relationship.spots.list,spots);
  }
  async function visit(greeting=null){
    if(page.url()==='about:blank')await page.goto(pathToFileURL(resolve('build/test.html')).href);
    else await page.reload();
    await page.waitForFunction(()=>window.__crest,null,{polling:100});
    await page.evaluate(()=>{
      const {game:g,scene:s,audio:a}=__crest;
      let anchor;
      window.advance=n=>{
        for(let i=0;i<n;i++){
          g.step(1/60);
          if(g.shownX!==0||g.pathY!==0||g.pose.near||g.petScale!==1)throw Error('root moved during '+g.name);
        }
        s.draw();
        const {pitch,blush,open,cheek,toes}=g.pose;
        const position=s.glass.style.transform;
        anchor??=position;
        if(!position||position!==anchor||s.pet.root.scale.x!==1)throw Error('pet canvas shifted during '+g.name);
        return {name:g.name,pitch,blush,open,cheek,toes,greeting:g.action.greeting,
          favourite:g.relationship.favouriteSpot,warm:g.touch?.favourite,delighted:g.touch?.delighted,
          purr:a.loops.has('purr')};
      };
    });
    const hello=await frame(75);
    assert.equal(hello.name,'hi');
    assert.equal(hello.greeting,greeting);
    if(greeting==='head'){
      assert.ok(hello.pitch>.12&&hello.open<.25&&hello.blush>.99);
      await shot('welcome');
    }
    if(greeting==='left'){
      assert.equal(hello.toes.i,0);
      assert.ok(hello.toes.amount>.94);
      await shot('toes');
    }
    const rest=await frame(72);
    assert.equal(rest.name,'idle');
    return rest;
  }
  async function rub(favourite){
    const pt=await point('head');
    await touch('touchStart',pt);
    await frame(4);
    for(const dx of [-13,12,-14,10]){
      await touch('touchMove',{...pt,x:pt.x+dx});
      await frame(8);
    }
    await wait(()=>__crest.audio.ctx?.state==='running'&&__crest.audio.loops.has('purr'));
    // Listen to just the purr (no music, voice or UI clicks). Observe
    // real Web Audio automation without replacing the sound generator.
    await page.evaluate(()=>{
      const a=__crest.audio,loop=a.loops.get('purr');
      const meter=a.ctx.createAnalyser();
      loop.g.connect(meter);
      const data=new Float32Array(meter.fftSize);
      window.heard=()=>{
        meter.getFloatTimeDomainData(data);
        return data.some(x=>Math.abs(x)>.003);
      };
      const gain=loop.g.gain,update=gain.setTargetAtTime.bind(gain);
      gain.setTargetAtTime=(value,...args)=>{
        window.level=value;return update(value,...args);
      };
    });
    const warm=await frame(74);
    assert.equal(warm.name,'cuddle');
    assert.equal(warm.warm,favourite);
    assert.equal(!!warm.delighted,favourite);
    if(favourite){
      assert.ok(warm.blush>1.01&&warm.cheek>.028&&warm.open<.12);
      await shot('favourite');
    }
    await wait(()=>{
      const a=__crest.audio;
      return heard()&&a.ctx.currentTime-a.loops.get('purr').changed>.05;
    });
    await frame(1);
    const volume=await page.evaluate(()=>window.level);
    await touch('touchEnd');
    assert.equal((await frame(1)).purr,false);
    return volume;
  }
  const tap=async spot=>{
    const {x,y}=await point(spot);await page.touchscreen.tap(x,y);
    assert.equal((await frame(1)).name,'boop');
  };
  await visit();
  await checkSave(0,0,[],[]);
  await touch('touchStart',await point('head'));await frame(35);await touch('touchCancel');
  await checkSave(0,0,[],[]);
  await tap('head');
  await checkSave(1,0,['head'],[]);
  await visit();
  const ordinary=await rub(false);
  await checkSave(4,1,['head','head'],['head']);
  await visit('head');await rub(false);
  await checkSave(7,2,['head','head','head'],['head','head']);
  assert.equal((await visit('head')).favourite,'head');
  const familiar=await rub(true);
  assert.ok(familiar>ordinary+.035,JSON.stringify({ordinary,familiar}));
  const heads=['head','head','head'];
  await checkSave(10,3,[...heads,'head'],heads);
  console.log('Ordinary and favourite purr gain',ordinary,familiar);

  // Two new first touches teach a different hello without overwriting
  // Crest's favourite place for a slow rub. Visits alone earn no points.
  const greetings=[...heads,'head'];
  for(let n=0;n<2;n++){
    assert.equal((await visit('head')).favourite,'head');
    await tap('left');
    greetings.push('left');
    await checkSave(11+n,3,greetings,heads);
  }
  assert.equal((await visit('left')).favourite,'head');
  await checkSave(12,3,greetings,heads);
  const foot=await point('left');
  await touch('touchStart',foot);
  await touch('touchMove',{...foot,x:foot.x+16});
  const tickle=await frame(12);
  assert.equal(tickle.name,'tickling');
  assert.equal(tickle.purr,false);
  await wait(()=>__crest.audio.voice?.laugh);
  await touch('touchEnd');
  await checkSave(15,4,[...greetings,'left'],[...heads,'left']);
  console.log('New toe greeting, original favourite, giggles and single awards persisted across visits');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
