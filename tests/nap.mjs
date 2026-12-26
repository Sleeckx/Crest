import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
await fs.mkdir('check-results',{recursive:true});
try{
  const p=await browser.newPage({viewport:{width:360,height:748},deviceScaleFactor:1,locale:'en',offline:true,isMobile:true,hasTouch:true});
  p.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,320))});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
  await p.goto(pathToFileURL(resolve('build/test.html')).href);
  await p.waitForFunction(()=>window.__crest);
  // Inspect the sky alone so that the pet, dream and sparkles can’t
  // hide a duplicate sun, light leaking over the hill or a stationary moon.
  await p.evaluate(()=>{
    const {scene:s,game:g}=__crest,sky=s.daylight;
    const c=sky.canvas.getContext('2d'),{width:w,height:h}=sky.canvas;
    const sample=(night,calm=false)=>{
      sky.paint(night,calm);
      const data=c.getImageData(0,0,w,h).data;
      const alpha=(x,y)=>data[4*(Math.floor(h*y)*w+Math.floor(w*x))+3];
      let sun=h,moon=h;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=(y*w+x)*4;
        if(data[i+3]>(night===0?45:200)){
          if(x<.5*w)sun=Math.min(sun,y);
          else moon=Math.min(moon,y);
        }
      }
      if(alpha(.14,.94)>0||alpha(.88,.96)>0)throw Error('light over a hill');
      return {sun:sun/h,moon:moon/h,alpha};
    };
    const day=sample(0),dusk=sample(.31),rise=sample(.44),dim=sample(.69),dark=sample(1);
    if(day.sun<.5||day.alpha(.24,.81)<40||day.alpha(.76,.81)<40)
      throw Error('expected one large sun behind Crest');
    if(!(day.sun<dusk.sun&&dusk.sun<rise.sun&&dark.sun===1))throw Error('sun did not set');
    if(!(rise.moon<1&&rise.moon>dim.moon&&dim.moon>dark.moon&&dark.moon<.33))
      throw Error('moon did not rise above the clouds');
    if(sample(.31).sun!==dusk.sun||sample(0).sun!==day.sun)throw Error('sunrise changed path');
    if(Math.abs(sample(.82,true).moon-dark.moon)>2/h)throw Error('moon moved with reduced motion');
    sky.paint(g.night,g.calm);
  });
  await p.tap('#fab');await p.tap('[data-do=play]');await p.tap('[data-choice=bounce]');
  await p.waitForFunction(()=>__crest.audio.ctx?.state==='running'&&__crest.game.mode==='bounce');
  const played=await p.evaluate(()=>{
    const {game:g,ui,audio:a}=__crest;
    window.voices=[];
    const next=a.say.bind(a);
    a.say=async(...args)=>{
      const voice=await next(...args);if(voice)window.voices.push(voice.name);return voice;
    };
    g.down(g.x,0);
    for(let i=0;i<60*25;i++){g.drag(g.x,0);g.step(1/60)}
    g.up(g.x,0);
    return [g.feelings.tired,g.score,g.name];
  });
  assert.equal(played[0],true);
  assert.ok(played[1]>8);assert.equal(played[2],'watch');
  await p.tap('[data-do=finish]');
  await p.waitForFunction(()=>__crest.game.name==='yawn');
  await p.waitForFunction(()=>__crest.game.action.time>.86);await p.screenshot({path:'check-results/nap-yawn.png'});
  await p.waitForFunction(()=>__crest.game.asleep&&__crest.game.night>.996&&__crest.audio.loops.has('moon'));
  assert.ok(await p.evaluate(()=>__crest.game.action.auto&&__crest.game.action.dream==='trampoline'));
  await p.screenshot({path:'check-results/nap-sleep.png'});
  await p.waitForFunction(()=>__crest.game.action.time>__crest.game.action.dreamAt+1.6);
  await p.screenshot({path:'check-results/nap-dream.png'});
  const sleeping=await p.evaluate(()=>{
    const {game:g}=__crest;
    return [g.feelings.alone,g.feelings.fatigue,g.pose.tear,g.pose.open,g.action.duration];
  });
  assert.deepEqual(sleeping.slice(0,4),[0,0,0,0]);
  assert.ok(sleeping[4]>=17&&sleeping[4]<=24);
  await p.waitForFunction(()=>__crest.game.name==='wake'&&__crest.game.action.time>.47);
  await p.screenshot({path:'check-results/nap-wake.png'});
  await p.waitForFunction(()=>__crest.game.name==='idle'&&__crest.audio.loops.has('home'));
  await p.screenshot({path:'check-results/nap-happy.png'});
  const voices=await p.evaluate(()=>window.voices.slice(-6));
  console.log('After trampoline',played,'sleep',sleeping,'heard',voices);
  for(const name of ['yawn','sleep','coo','hello'])assert.ok(voices.includes(name),name);
  await p.evaluate(()=>{__crest.game.feelings.exert(1);__crest.game.nextEmote=9999});
  await p.waitForFunction(()=>__crest.game.asleep&&__crest.game.action.time>1.3);
  await p.touchscreen.tap(180,369);
  assert.equal(await p.evaluate(()=>__crest.game.name),'wake');
  // Sample the motion independently of the compositor on a short phone.
  await p.setViewportSize({width:320,height:568});
  await p.waitForFunction(()=>__crest.stage.w===320);
  const pictures=await p.evaluate(()=>{
    const {game:g,scene:s}=__crest;
    const shots=[];g.memory.horns='bunny';g.memory.hat='glasses';g.memory.coat='wisteria';g.memory.print='star';
    g.feelings.away(175);g.begin('idle');g.nextEmote=1e6;
    for(let i=0;i<80;i++)g.step(1/60);
    g.feelings.exert(1);g.begin('yawn',{auto:true,side:1});
    s.quality.level=2;s.fitLayers();
    for(let i=0;i<224;i++){
      g.step(1/60);
      if(i%28===15){
        s.draw();
        shots.push(s.photo().toDataURL('image/webp',.94).split(',')[1]);
      }
    }
    return shots;
  });
  for(const [i,pic] of pictures.entries())await sharp(Buffer.from(pic,'base64')).resize(320,568).png().toFile('check-results/nap-small-'+i+'.png');
  assert.deepEqual(errors,[]);
  console.log('Auto nap, game-specific dream, moon track, early wake and timer reset passed.');
}finally{await browser.close()}
