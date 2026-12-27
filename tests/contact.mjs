import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {profiles} from '../src/quality.js';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:360,height:748},deviceScaleFactor:1,locale:'en',offline:true,isMobile:true,hasTouch:true});
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,320))});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
  await page.addInitScript(()=>{
    let seed=127;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest);
  const cdp=await page.context().newCDPSession(page);
  const event=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const point=async(x,y,id=1)=>page.evaluate(([x,y,id])=>{
    const {stage:s,game:g}=__crest;
    return {x:s.px(g.shownX+x),y:s.py(g.pathY+g.pose.air+y),id};
  },[x,y,id]);
  const shot=name=>page.screenshot({path:'check-results/contact-'+name+'.png',scale:'css'});
  const tap=key=>page.locator('[data-do='+key+']:visible').first().tap();
  const tapGame=async name=>{
    if(await page.getAttribute('#fab','aria-expanded')==='false')await page.tap('#fab');
    await tap('play');await page.tap('[data-choice='+name+']');
    await page.waitForFunction(name=>__crest.game.mode===name&&__crest.stage.mode===name,name);
  };
  await tapGame('pairs');
  await page.waitForFunction(()=>__crest.audio.ctx?.state==='running'&&__crest.game.play.time>.25);
  await page.evaluate(()=>{
    const {game:g,audio}=__crest;
    g.animator.nextBlink=1000;
    window.calls=[];
    const say=audio.say.bind(audio);
    audio.say=async(...args)=>{
      const v=await say(...args);
      if(v)calls.push({name:v.name,laugh:v.laugh,tone:v.tone,count:v.notes.length,duration:v.end-v.start});
      return v;
    };
  });
  const cards=await page.evaluate(()=>{
    const {game:g,stage:s}=__crest,a=g.play.extra;
    return a.cards.map(c=>{const {x,y}=a.pos(c.i);return {x:s.px(x),y:s.py(y),id:2,art:c.id}});
  });
  await page.touchscreen.tap(cards[0].x,cards[0].y);
  const belly=await point(0,.761);
  await event('touchStart',belly);
  for(const delta of [21,-19,20,-21,23,-14])await event('touchMove',{...belly,x:belly.x+delta});
  await page.waitForFunction(()=>__crest.game.response?.ticklish&&calls.some(c=>c.laugh));
  await shot('memory-laugh');
  assert.deepEqual(await page.evaluate(()=>{
    const {game:g,audio}=__crest;
    return [g.play.extra.chosen.length,g.score,g.name,audio.loops.has('purr'),g.pose.blush>.9,g.pose.open<.3];
  }),[1,0,'watch',false,true,true]);
  const {x,y}=cards.slice(1).find(c=>c.art===cards[0].art);
  await event('touchStart',{...belly,x:belly.x-14},{x,y,id:2});
  await page.waitForFunction(()=>__crest.game.score===1);
  assert.ok(await page.evaluate(()=>__crest.game.responding));
  await event('touchEnd');
  await page.waitForFunction(()=>!__crest.game.responding);
  assert.equal(await page.evaluate(()=>__crest.game.memory.cuddles),1);
  await event('touchStart',await point(0,1.64));
  await page.waitForFunction(()=>__crest.audio.loops.has('purr'));
  await shot('memory-rub');
  await event('touchCancel');
  await page.waitForFunction(()=>!__crest.audio.loops.has('purr'));
  assert.ok(await page.evaluate(()=>!__crest.game.response&&__crest.game.score===1));
  await tap('finish');
  if(await page.getAttribute('#fab','aria-expanded')==='false')await page.tap('#fab');
  await tap('outfit');
  await page.waitForFunction(()=>__crest.ui.tray==='outfit'&&__crest.stage.mode==='home');
  await event('touchStart',await point(0,.79));
  await page.waitForFunction(()=>__crest.game.responding&&__crest.audio.loops.has('purr'));
  await shot('outfit');await event('touchEnd');
  assert.equal(await page.evaluate(()=>__crest.ui.tray),'outfit');
  await page.tap('#tray .dismiss');
  await tap('settings');await tap('help');
  const dialog=await page.locator('#dialog').boundingBox();
  await event('touchStart',{id:1,x:180,y:dialog.y+dialog.height*.77});
  for(let i=1;i<=5;i++)await event('touchMove',{id:1,x:180,y:dialog.y+dialog.height*.77-32*i});
  await event('touchEnd');
  await page.waitForFunction(()=>document.querySelector('#dialog').scrollTop>16);
  assert.ok(await page.evaluate(()=>!__crest.game.responding));
  await page.evaluate(()=>__crest.ui.close(false));
  console.log('Memory kept its match through two-finger tickling. Head pats, cancellation, outfit and dialog scrolling passed.');

  await tapGame('snacks');
  const plate=await page.evaluate(()=>{
    const {stage:s,game:g}=__crest,a=g.play.extra;
    const {x,y}=a.plate(a.food.indexOf(a.goal));
    return {x:s.px(x),y:s.py(y),id:3};
  });
  await event('touchStart',plate);
  await event('touchMove',await point(-.164,1.094,3));
  assert.ok(await page.evaluate(()=>!__crest.game.responding&&__crest.game.play.extra.dragged));
  await event('touchEnd');
  await page.waitForFunction(()=>__crest.game.score===1);
  assert.equal(await page.evaluate(()=>__crest.game.memory.snacks),1);
  await tap('finish');
  await page.evaluate(()=>{
    const {game:g,ui,audio:a}=__crest;
    ui.controls(false);g.nextAsk=g.nextEmote=999;
    g.nextChat=0;g.feelings.rest();g.showPaw=g.inviting=false;
    a.setMusic(false);g.begin('idle');
  });
  const heard=[];
  for(let i=0;i<4;i++){
    await page.waitForFunction(n=>calls.filter(v=>v.name==='chat').length>n,i);
    await page.waitForFunction(()=>__crest.game.name==='chat'&&__crest.game.action.time>1.92);
    const word=await page.evaluate(()=>{
      const {game:g,audio:a}=__crest;
      const hidden=['invitation','trail','welcome'].every(id=>!document.getElementById(id)||document.getElementById(id).hidden);
      return {...calls.at(-1),hidden,tone:g.action.line.tone,voiced:a.voice?.tone,mode:a.mode};
    });
    assert.ok(word.hidden);assert.equal(word.tone,word.voiced);assert.equal(word.mode,'day');
    assert.ok(word.duration>.59&&word.duration<2.1&&word.count>=3);
    await shot('voice-'+i);
    heard.push(word);
    if(i===3)break;
    await page.waitForFunction(()=>__crest.game.name==='idle');
    await page.evaluate(()=>__crest.game.nextChat=0);
  }
  assert.ok(new Set(heard.map(v=>v.tone)).size>=3);
  const answer=await point(0,1.12);
  await page.touchscreen.tap(answer.x,answer.y);
  await page.waitForFunction(()=>calls.at(-1).name!=='chat');
  assert.ok(await page.evaluate(()=>__crest.game.action.answer));
  console.log('Crest spoke spontaneously and answered a tap',heard.map(w=>[w.tone,w.count,+w.duration.toFixed(2)]));

  // Freeze the compositor and advance the actual game to the bite frames.
  // Read lip colour from WebGL independently of the 2-D snack transform.
  await page.evaluate(()=>{
    window.requestAnimationFrame=()=>1;
  });
  await page.waitForTimeout(350);
  const frames=await page.evaluate(levels=>{
    const {game:g,scene:s,stage:screen,ui}=__crest;
    g.release();g.begin('idle');ui.controls(false);
    const run=n=>{for(let i=0;i<n;i++)g.step(1/120)};
    const frames=[];
    for(const level of levels)for(const slot of [0,1,2]){
      g.startGame('snacks');
      const a=g.play.extra;
      a.order=['berry','cookie','donut'];a.item=slot;a.food=a.order.slice();
      s.quality.level=level;s.fitLayers();
      run(93);
      const plate=a.plate(slot);
      g.down(plate.x+.125,plate.y-.048);
      if(slot===1)g.drag(-.098,1.183);
      g.up(slot===1?-.098:plate.x,slot===1?1.183:plate.y);
      if(slot===2)g.down(.19,.727);
      const c=s.fg,native=c.drawImage;
      let target;
      c.drawImage=function(image,...args){
        if(image===s.art[a.goal]){
          const m=c.getTransform(),dpr=s.fxCanvas.width/screen.w;
          target={x:m.e/dpr,y:m.f/dpr,size:args[2]};
        }
        native.call(c,image,...args);
      };
      for(const f of [15,27,40,44,50,59,68,76,85]){
        if(slot===2)g.drag(f%2?.34:-.34,.754);
        run(f-Math.round(g.play.phaseTime*120));
        target=null;s.draw();
        const rec={level,slot,f,size:target?.size??0};
        if(target&&f>=40){
          const pet=s.pet,gl=pet.renderer.getContext(),{left,right,bottom}=pet.camera;
          const unit=gl.drawingBufferWidth/(right-left);
          const cx=(target.x-screen.px(g.shownX))/screen.u;
          const cy=(screen.py(g.pose.air+g.pathY)-target.y)/screen.u;
          const x=Math.round((cx-left)*unit),y=Math.round((cy-bottom)*unit);
          const u=Math.ceil(.07*unit),v=Math.ceil(.164*unit),w=2*u+1,h=2*v+1;
          const pixels=new Uint8Array(w*h*4);
          gl.readPixels(x-u,y-v,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          const ys=[];
          for(let k=0;k<pixels.length;k+=4){
            if(pixels[k]<100&&pixels[k+1]<86&&pixels[k+2]<117)ys.push(Math.floor(k/(4*w))-v);
          }
          rec.count=ys.length;
          rec.offset=ys.length?((ys.at(-1)+ys[0])*.5+y+.5-(cy-bottom)*unit)*screen.u/unit:null;
        }
        if(level===0&&slot===2||f===40||f===59){
          rec.image=s.photo().toDataURL('image/webp',.94).split(',')[1];
        }
        frames.push(rec);
      }
      c.drawImage=native;
      if(slot===2)g.up(.18,.75);
    }
    return frames;
  },[0,profiles.length-1]);
  for(const {level,slot,f,image} of frames)if(image){
    await fs.writeFile('check-results/contact-'+[level,slot,f].join('-')+'.webp',Buffer.from(image,'base64'));
  }
  for(const {level,slot,f,count,size,offset} of frames){
    const detail=JSON.stringify({level,slot,f,count,offset,size});
    if(f>=40&&f<=76)assert.ok(count>3&&Math.abs(offset)<3.5,detail);
    if(f>=85)assert.equal(size,0,detail);
  }
  console.log('Rendered snacks vs. actual lip pixels, worst vertical offset',Math.max(...frames.map(f=>Math.abs(f.offset||0))).toFixed(2),'CSS px');
  assert.deepEqual(errors,[]);
}finally {await browser.close()}
