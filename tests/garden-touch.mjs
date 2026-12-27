import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {charms} from '../src/charms.js';
import {Stage} from '../src/layout.js';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
  await fs.mkdir('check-results',{recursive:true});
  for(const [width,height,level,calm] of [[320,568,6,true],[390,844,0,false],[730,370,2,false]]){
    const p=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width,height},deviceScaleFactor:1});
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
    p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
    await p.addInitScript(()=>{window.requestAnimationFrame=()=>1});
    await p.goto(pathToFileURL(resolve('build/test.html')).href);
    await p.waitForFunction(()=>window.__crest,null,{polling:100});
    await p.addStyleTag({content:'* {animation:none!important;transition:none!important}'});
    const {dims,clock}=await p.evaluate(({level,calm})=>{
      const {game:g,scene:s,stage}=__crest;
      g.memory.calm=calm;g.memory.pawKnown=true;g.showPaw=g.inviting=false;
      g.begin('idle');g.nextChat=g.nextEmote=g.nextAsk=g.animator.nextBlink=1000;
      s.quality.level=level;s.fitLayers();
      window.run=n=>{
        for(let i=0;i<n;i++)g.step(1/60);
        s.draw();
      };
      // Touch the actual foreground pixels, without importing the prop's
      // projection or target size. Disregard a soft shadow or a sparkle.
      window.propPixels=()=>{
        const c=s.fg,{width:w,height:h}=c.canvas;
        const data=c.getImageData(0,0,w,h).data;
        let x=0,y=0,count=0;
        for(let k=3;k<data.length;k+=4){
          if(data[k]<225)continue;
          const i=(k-3)/4;
          x+=i%w;y+=Math.floor(i/w);count++;
        }
        if(!count)return null;
        return {x:x*stage.w/w/count,y:y*stage.h/h/count,count};
      };
      window.run(20);
      return {dims:{...stage},clock:g.clock};
    },{level,calm});
    const s=Object.assign(new Stage(),dims);
    const tap=point=>p.touchscreen.tap(s.px(point.x),s.py(point.y));
    const action=()=>p.evaluate(()=>__crest.game.name);
    const run=n=>p.evaluate(n=>window.run(n),n);
    const {star}=charms({clock,calm,stage:s});
    await tap(star);assert.equal(await action(),'butterfly');
    await run(136);
    const nose=await p.evaluate(()=>{
      const {game:g,scene:s}=__crest;
      const [left,right]=s.pet.eyes.map(e=>e.material.uniforms.gaze.value.x);
      if(left<=.14||right>=-.14||g.pose.near)throw Error('Crest lost sight of the butterfly');
      return window.propPixels();
    });
    assert.ok(nose?.count>26,JSON.stringify(nose));
    assert.ok(Math.abs(nose.x-s.cx)<s.u*.16);
    const session=await p.context().newCDPSession(p);
    const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:13}]});
    await touch('touchStart',nose.x,nose.y);
    await run(37);
    const fx=s.px(-1.203),fy=s.py(1.48);
    await touch('touchMove',fx,fy);
    await run(49);
    const onFinger=await p.evaluate(()=>window.propPixels());
    assert.ok(onFinger&&Math.abs(onFinger.x-fx)<s.u*.117&&onFinger.y<fy-s.u*.173,JSON.stringify({onFinger,fx,fy}));
    assert.ok(await p.evaluate(()=>__crest.game.pose.gazeX<-.61));
    await touch('touchEnd');await run(162);
    assert.deepEqual(await p.evaluate(()=>[__crest.game.name,__crest.game.treats.length,__crest.game.touch]),['idle',0,null]);
    console.log(width,height,'butterfly touched, carried and released at quality',level);
    const now=await p.evaluate(()=>{
      const {game:g}=__crest;
      g.begin('idle');g.nextEmote=g.nextAsk=g.nextChat=1e6;
      window.run(19);
      return g.clock;
    });
    await tap(charms({clock:now,calm,stage:s}).heart);
    assert.equal(await action(),'present');
    await run(82);
    const paw=await p.evaluate(()=>{
      const {game:g,scene:s,stage}=__crest;
      const {x,y}=s.pet.project(g.action.side>0?1:0);
      if(s.pet.daisy.petals.position.z>0)throw Error('gift was not hidden');
      return [stage.px(x+g.shownX),stage.py(y)];
    });
    await p.touchscreen.tap(...paw);await run(63);
    const flower=await p.evaluate(()=>{
      const {game:g,scene:s,stage}=__crest;
      const {x,y,z}=s.pet.daisy.petals.position;
      if(z<.817||!s.pet.daisy.stem.visible)throw Error('no offered flower at '+g.action.time);
      return [stage.px(x+g.shownX),stage.py(y)];
    });
    await touch('touchStart',...flower);
    await touch('touchMove',s.px(-.57),s.py(1.43));await run(21);
    assert.equal(await p.evaluate(()=>__crest.game.action.hand?.moved),true);
    await touch('touchEnd');await run(156);
    assert.deepEqual(await p.evaluate(()=>{
      const {game:g,scene:s}=__crest;
      const {stem,petals}=s.pet.daisy;
      return [g.name,g.x,!!g.blossom,petals.visible,stem.visible,petals.position.y>1.3,g.treats.length,g.touch];
    }),['idle',0,true,true,false,true,0,null]);
    console.log(width,height,'flower offered and returned from a real touch on the 3D paw at quality',level);
    await p.close();
  }
  assert.deepEqual(errors,[]);
}finally {await browser.close()}
