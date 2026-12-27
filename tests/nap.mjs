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
  await p.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
  await p.goto(pathToFileURL(resolve('build/test.html')).href);
  await p.waitForFunction(()=>window.__crest);
  // Idle preparation must be invisible in daylight. Use an actual frame
  // with the prebuilt toy, then verify the same mesh can be reused.
  await p.waitForFunction(()=>__crest.scene.dark&&__crest.scene.pet.friends.has('bear'));
  await p.evaluate(()=>{
    const {scene:s,game:g}=__crest,plush=s.pet.friends.get('bear');
    if(plush.visible||s.dark.style.opacity!=='0'||s.night!==0||g.asleep)
      throw Error('bedtime assets appeared during the day');
    s.pet.preparePlush('bear');
    if(s.pet.plush('bear')!==plush||s.pet.friends.size!==1)
      throw Error('repeated bedtime preparation allocated a second toy');
  });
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
  assert.deepEqual(voices.slice(0,3),['yawn','sleep','coo']);
  assert.ok(['teehee','giggle','titter','chuckle'].includes(voices[3]),'soft laughter in second dream');
  assert.deepEqual(voices.slice(4),['mru','hello']);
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
  // Check real mesh boundaries on a tall phone at maximum relative pet
  // size. The bobble and antlers are asymmetric, so try both directions.
  await p.setViewportSize({width:360,height:876});
  await p.waitForFunction(()=>__crest.stage.h===876);
  const frames=await p.evaluate(()=>{
    const {game:g,scene:{pet},stage}=__crest;
    const bear=pet.friends.get('bear');
    const point=pet.body.position.clone(),paw=point.clone();
    let count=0;
    for(const [hat,horns] of [['santa','smooth'],['elf','smooth'],['reindeer','smooth'],
      ['phones','classic'],['plain','bunny'],['plain','buds']]){
      for(const side of [-1,1]){
        const festive=['santa','reindeer','elf'].includes(hat);
        Object.assign(g.memory,{hat:festive?'plain':hat,horns,calm:false,
          festive:festive?hat:'everyday',season:festive?2026:0});
        const a=g.begin('nap',{side,auto:true});
        a.dreamAt=4.94;a.toy='bear';a.duration=16.95;
        for(let i=0;i<60*19.5;i++){
          g.step(1/60);
          if(i<108||i%6)continue;
          const pose=g.pose,where=[hat,horns,side,g.name,i].join(' ');
          pet.pose(pose);pet.root.updateMatrixWorld(true);
          if(pose.hat!==hat)throw Error('wrong hat '+where);
          for(const node of [...pet.crest,pet.hats[hat]]){
            if(!node?.visible)continue;
            node.traverseVisible(mesh=>{
              if(!mesh.geometry)return;
              const vertices=mesh.geometry.attributes.position;
              for(let j=0;j<vertices.count;j++){
                point.fromBufferAttribute(vertices,j).applyMatrix4(mesh.matrixWorld);
                if(Math.abs(point.x+g.shownX)>stage.half-.02||
                  Math.abs(point.x)>pet.camera.right-.02||point.y<-.01)
                  throw Error('outfit clipped '+where+' '+point.toArray());
              }
            });
          }
          if(g.asleep&&i>=200){
            if(pet.friend!==bear||!pet.friend.visible||pose.collect<.94)throw Error('lost plush '+where);
            for(const sign of [-1,1]){
              // The plush's button eyes must stay clear of both wrists.
              point.set(sign*.096,.119,.162).applyMatrix4(pet.friend.matrixWorld);
              for(const arm of pet.arms){
                paw.copy(arm.b).applyMatrix4(pet.body.matrixWorld);
                if(paw.z>point.z-.15&&Math.hypot(paw.x-point.x,paw.y-point.y)<.184)
                  throw Error('covered plush eye '+where);
              }
            }
          }
          count++;
        }
      }
    }
    return count;
  });
  assert.equal(frames,2124);
  assert.deepEqual(errors,[]);
  console.log('Auto nap, game-specific dream, moon track, early wake and timer reset passed.');
}finally{await browser.close()}
