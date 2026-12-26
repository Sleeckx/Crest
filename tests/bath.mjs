import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {games} from '../src/play.js';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
  await fs.mkdir('check-results',{recursive:true});
  for(const [width,height,locale,title] of [[320,568,'pt-PT','Banho de espuma'],[360,742,'nl-NL','Schuimbad'],[412,915,'en-GB','Bubble Bath']]){
    const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,offline:true,locale});
    p.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,320))});
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
    p.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())});
    await p.addInitScript(()=>{
      window.requestAnimationFrame=()=>1;
      let seed=3814;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    });
    await p.goto(pathToFileURL(resolve('build/test.html')).href);
    await p.waitForFunction(()=>window.__crest,null,{polling:100});
    await p.addStyleTag({content:'* {animation:none!important;transition:none!important}'});
    await p.evaluate(()=>{
      const {game:g,scene:s,ui}=__crest;
      g.memory.hat='bow';g.begin('idle');
      window.advance=n=>{
        for(let i=0;i<Math.round(n*60);i++)g.step(1/60);
        ui.prompt();s.draw();
        const b=g.play?.extra;
        return {mode:g.mode,tool:b?.tool,ready:b?.ready,foam:b?.foam,hair:b?.hair,
          driver:g.driver,held:b?.held,ticklish:!!g.response?.ticklish,pinch:g.pose.pinch,
          score:g.score,baths:g.memory.bath,hat:g.hat};
      };
      advance(.39);
    });
    const advance=n=>p.evaluate(n=>advance(n),n);
    const cdp=await p.context().newCDPSession(p);
    const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const bounds=selector=>p.evaluate(selector=>{
      const r=document.querySelector(selector).getBoundingClientRect();
      return {id:1,x:r.left+.5*r.width,y:r.top+.5*r.height};
    },selector);
    const tap=async selector=>{
      const {x,y}=await bounds(selector);
      await p.touchscreen.tap(x,y);
    };
    const shot=part=>p.screenshot({path:'check-results/bath-'+width+'-'+part+'.png',scale:'css'});
    await tap('#fab');await tap('[data-do=play]');
    await p.evaluate(()=>__crest.fit());
    assert.equal(await p.locator('#choices button').count(),games.length);
    assert.equal(await p.textContent('[data-choice=bath] span'),title);
    assert.ok(await p.evaluate(()=>[...document.querySelectorAll('#choices button')].every(el=>{
      const r=el.getBoundingClientRect();
      return r.left>=0&&r.right<=innerWidth+1&&r.top>0&&r.bottom<=innerHeight+1;
    })));
    await shot('menu');
    await tap('[data-choice=bath]');
    const {cx,u,floor}=await p.evaluate(()=>{
      __crest.fit();
      const {stage:{cx,u,floor,w},scene:s}=__crest;
      // The shortest phone exercises the cheapest graphics tier. The
      // tallest uses every bead, reflection and shadow.
      s.quality.level=w===320?6:w===360?3:0;
      s.fitLayers();
      return {cx,u,floor};
    });
    const pt=(x,y,id=1)=>({x:cx+x*u,y:floor-y*u,id});
    const checkLayout=async()=>{
      assert.deepEqual(await p.evaluate(()=>{
        const issues=[],q=s=>document.querySelector(s).getBoundingClientRect();
        if(q('#gameTip').top<q('#bathTools').bottom+5)issues.push('guide over tools');
        if(q('#modeBar').bottom>=__crest.stage.py(3.21))issues.push('title over foam');
        if(q('#bathTools').top<=__crest.stage.py(-.716))issues.push('tools over tub');
        for(const el of document.querySelectorAll('[data-bath],#gameName,#gameTip')){
          const r=el.getBoundingClientRect();
          if(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1||
             el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)issues.push([el.textContent,el.scrollWidth,el.clientWidth,el.scrollHeight,el.clientHeight]);
        }
        return issues;
      }),[]);
    };
    const start=await advance(.448);
    assert.equal(start.mode,'bath');assert.equal(start.hat,'plain');
    assert.equal(await p.textContent('#gameName'),title);
    await checkLayout();await shot('start');

    await touch('touchStart',pt(-.63,1.05));
    await touch('touchStart',pt(-.63,1.05),pt(.63,1.05,2));
    await touch('touchMove',pt(-.31,1.05),pt(.31,1.05,2));
    const squeeze=await advance(.25);
    assert.ok(squeeze.pinch>.78);assert.equal(squeeze.foam,0);
    await touch('touchEnd');await advance(.65);

    // Direct rub, then simultaneous sponge and tummy tickles.
    await touch('touchStart',pt(-.42,1.57));
    for(const x of [-.21,.17,.48]){
      await touch('touchMove',pt(x,1.57));await advance(.05);
    }
    await touch('touchEnd');
    assert.ok((await advance(.21)).foam>.25);
    await touch('touchStart',await bounds('[data-bath=wash]'));
    await touch('touchMove',pt(-.53,1.58));
    await touch('touchMove',pt(.45,1.62));
    await touch('touchStart',pt(.45,1.62),pt(-.35,.82,2));
    for(const x of [-.03,.31,.16,-.28]){
      await touch('touchMove',pt(.45,1.62),pt(x,.82,2));await advance(.067);
    }
    const scrub=await advance(.13);
    assert.ok(scrub.ticklish&&scrub.ready);assert.equal(scrub.held,'wash');
    assert.equal(scrub.score,0);
    await shot('scrub');await touch('touchEnd');await advance(.6);
    await checkLayout();

    const hairstyles=new Set([scrub.hair]);
    await touch('touchStart',pt(0,2.13));await touch('touchEnd');
    hairstyles.add((await advance(.53)).hair);
    await touch('touchStart',pt(-.33,2.23));await touch('touchMove',pt(.478,2.74));
    hairstyles.add((await advance(.5)).hair);
    await touch('touchEnd');
    for(let i=0;i<2;i++){
      await tap('[data-bath=style]');hairstyles.add((await advance(.57)).hair);
      if(!i)await shot('ears');
    }
    assert.equal(hairstyles.size,5);
    assert.equal(await p.getAttribute('[data-bath=style]','aria-pressed'),'true');
    await checkLayout();
    assert.ok(await p.evaluate(()=>__crest.scene.photo().toDataURL().length>50000));
    await touch('touchStart',await bounds('[data-bath=rinse]'));
    await touch('touchMove',pt(.32,1.86));await advance(.502);
    await touch('touchCancel');
    const interrupted=await advance(.32);assert.equal(interrupted.driver,null);
    assert.equal(interrupted.held,null);assert.ok(interrupted.foam>.32&&interrupted.foam<.84);
    assert.equal((await advance(.5)).foam,interrupted.foam);
    await tap('[data-bath=rinse]');await advance(.472);
    await checkLayout();await shot('rinse');
    const done=await advance(2.27);
    assert.equal(done.baths,1);assert.equal(done.score,1);assert.equal(done.tool,'wash');
    assert.equal(done.foam,0);assert.equal(done.driver,null);
    await shot('done');
    await tap('[data-do=finish]');
    const home=await advance(.24);
    assert.equal(home.mode,'home');assert.equal(home.hat,'bow');
    assert.equal(await p.isHidden('#bathTools'),true);
    assert.equal(await p.evaluate(()=>__crest.audio.ctx.state),'running');
    console.log('Passed Bubble Bath on',width,height,locale);
    await p.close();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
