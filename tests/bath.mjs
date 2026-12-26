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
      window.nativeFrame=requestAnimationFrame;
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
          shower:b?.shower,suds:b?.suds?.length,crown:b?.crown,open:g.pose.open,sniff:b?.sniff,flecks:b?.flecks?.length,
          duck:b?.duck&&{x:b.duck.x,y:b.duck.y,playing:!!b.duck.paddle,hit:b.duck.paddle?.struck,v:b.duck.v},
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

    // The porcelain and the guide sit over the playfield, outside the water.
    const empty=pt(0,-.34);
    await p.touchscreen.tap(empty.x,empty.y);
    await tap('#gameTip');
    assert.ok(await p.evaluate(()=>{
      const g=__crest.game,b=g.play.extra;
      return !b.splash&&!g.response&&!g.touch&&!g.play.userPlays&&g.driver===null;
    }));

    await touch('touchStart',pt(-.63,1.05));
    await touch('touchStart',pt(-.63,1.05),pt(.63,1.05,2));
    await touch('touchMove',pt(-.31,1.05),pt(.31,1.05,2));
    const squeeze=await advance(.25);
    assert.ok(squeeze.pinch>.78);assert.equal(squeeze.foam,0);
    await touch('touchEnd');await advance(.65);

    const duck=await advance(.2);
    const below=pt(duck.duck.x,.203);
    await p.touchscreen.tap(below.x,below.y);
    assert.ok(await p.evaluate(()=>{
      const b=__crest.game.play.extra;
      return b.popAt===b.time&&b.duck.quack===-8;
    }));
    await touch('touchStart',pt(duck.duck.x,duck.duck.y));
    await touch('touchMove',pt(.749,.5));
    const caught=await advance(.66);
    assert.ok(caught.held==='duck'&&caught.duck.x>.6);
    await touch('touchEnd');
    const reaches=await advance(.654);
    assert.ok(reaches.duck.playing&&!reaches.duck.hit);
    await shot('reach');
    const bats=await advance(.379);
    assert.ok(bats.duck.hit&&bats.duck.v<0);await shot('duckie');
    const sent=await advance(.694);
    assert.ok(sent.duck.x<-.2&&sent.score===0&&!sent.foam);

    // Pop the foam opposite the duck with a real phone tap. Check
    // for a gap on every graphics tier, then let the bubbles return.
    const tub=()=>p.evaluate(()=>{
      const b=__crest.game.play.extra;
      return {missing:b.rim.filter(v=>v.refill>b.time).length,splash:b.splash,
        foam:b.foam,pop:b.popAt,t:b.time,x:b.duck.x};
    });
    const rim=await tub();
    const spot=pt(rim.x>0?-1.203:1.203,.215);
    await p.touchscreen.tap(spot.x,spot.y);await advance(.118);
    const popped=await tub();
    assert.ok(popped.missing>0&&popped.pop>=rim.t);
    assert.equal(popped.splash,0);assert.equal(popped.foam,0);
    await shot('pop');
    await advance(2.94);assert.equal((await tub()).missing,0);
    const water=pt(0,.088);
    await p.touchscreen.tap(water.x,water.y);await advance(.06);
    assert.ok((await tub()).splash>0);
    await advance(.84);
    const button=name=>'[data-bath='+name+']';
    const select=async name=>{
      await tap(button(name));
      const state=await advance(.062);
      const active=await p.locator('#bathTools [aria-pressed=true]').evaluateAll(nodes=>nodes.map(n=>n.dataset.bath));
      assert.deepEqual(active,state.tool?[state.tool]:[]);
      assert.equal(state.held,null);assert.ok(!state.shower);
      assert.equal(await p.getAttribute('#touch','aria-label'),await p.textContent('#playHint'));
      return state;
    };
    const dab=async(x,y)=>{await touch('touchStart',pt(x,y));await touch('touchEnd')};
    const scrubLine=async(y,x1=-.67,x2=.67)=>{
      await touch('touchStart',pt(x1,y));
      for(let i=1;i<=5;i++){
        await touch('touchMove',pt(x1+(x2-x1)*i/5,y));await advance(.052);
      }
      await touch('touchEnd');
    };
    assert.equal(start.tool,null);
    assert.equal(await p.locator('#bathTools [aria-pressed=true]').count(),0);
    for(const name of ['wash','style','rinse']){
      const picked=await select(name);assert.equal(picked.tool,name);
      assert.equal((await advance(1.13)).foam,0);assert.equal(picked.foam,0);
      assert.equal((await select(name)).tool,null);
    }
    await p.keyboard.press('1');assert.equal((await advance(.18)).tool,'wash');
    await p.focus(button('wash'));await p.keyboard.press('Enter');
    assert.equal((await advance(.181)).tool,null);
    await scrubLine(1.57);assert.equal((await advance(.4)).foam,0);

    // Direct draw, then simultaneous tool drag and regular tummy tickles.
    await select('wash');await scrubLine(1.63);
    const applied=await advance(.36);
    assert.ok(applied.foam>.38&&applied.ready&&!applied.crown);
    await shot('foam');
    await touch('touchStart',await bounds(button('wash')));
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
    assert.equal((await select('wash')).tool,null);
    const before=await advance(9.1);
    assert.equal(before.foam,scrub.foam);
    await select('rinse');
    const armed=await advance(3.41);
    assert.equal(armed.foam,before.foam);
    assert.ok(!armed.shower&&armed.score===0);
    const running=()=>p.evaluate(()=>__crest.audio.loops.has('rinse'));
    assert.equal(await running(),false);
    // The effect must also be audible with background music switched off.
    if(width===320)await p.evaluate(()=>__crest.audio.setMusic(false));
    await p.evaluate(()=>{window.beforeRinse=__crest.audio.loops.get('home')});
    await touch('touchStart',pt(-.58,1.659));
    const local=await advance(.32);assert.ok(local.suds>0&&local.suds<armed.suds);
    assert.ok(local.shower&&local.open===0);
    await p.waitForFunction(()=>(__crest.audio.loops.get('rinse')?.g.gain.value??0)>.005,null,{polling:68,timeout:3800});
    assert.ok(await p.evaluate(()=>{
      const a=__crest.audio,record=a.loops.get('rinse');
      return a.loops.get('home')===window.beforeRinse&&record.src.loop&&record.src.buffer.duration>4.8&&
        record.stream.type==='lowpass'&&record.src.buffer.numberOfChannels===1&&record.g.gain.value>.005;
    }));
    await shot('rinse');
    // A second finger landing on rim foam must not rub the hidden
    // feet, even if it slides up the belly while the shower is held.
    await touch('touchStart',pt(-.58,1.659),pt(.89,.22,2));
    await touch('touchMove',pt(-.58,1.659),pt(.22,.96,2));
    assert.ok(await p.evaluate(()=>{
      const {game:g,audio}=__crest;
      return g.driver!==null&&g.play.extra.shower&&!g.responding&&!g.touch&&!audio.loops.has('purr');
    }));
    // Chrome can acknowledge the CDP request before the compositor
    // delivers pointercancel. Wait for the DOM event before stepping time.
    await p.evaluate(()=>{window.cancelled=false;document.addEventListener('pointercancel',()=>{window.cancelled=true},{once:true,capture:true})});
    await touch('touchCancel');
    await p.waitForFunction(()=>window.cancelled&&__crest.game.driver===null,null,{polling:16,timeout:1800});
    const interrupted=await advance(.32);assert.equal(interrupted.driver,null);
    assert.equal(interrupted.held,null);assert.ok(!interrupted.shower);
    assert.equal(await running(),false);
    assert.equal((await advance(3.75)).suds,local.suds);
    assert.equal((await select('rinse')).tool,null);
    await shot('partial');
    await checkLayout();

    // A real eye-level swipe makes Crest sneeze out a few bubbles,
    // while leaving the player in control of the rest.
    await select('wash');await scrubLine(1.165,-.47,.45);
    assert.equal((await advance(.074)).open,0);
    await shot('squint');
    const sniff=await advance(0);assert.ok(sniff.sniff<.65);
    const pop=await advance(1.013-sniff.sniff);
    assert.ok(pop.flecks>0&&pop.open<.1&&pop.suds>0);
    assert.equal(pop.score,0);assert.equal(pop.tool,'wash');
    await shot('sneeze');
    const after=await advance(1.452);
    assert.equal(after.flecks,0);assert.equal(after.mode,'bath');

    const hairstyles=new Set();
    assert.equal((await select('style')).crown,0);
    await dab(0,2.13);
    hairstyles.add((await advance(.53)).hair);
    await touch('touchStart',pt(-.33,2.23));await touch('touchMove',pt(.478,2.74));
    hairstyles.add((await advance(.5)).hair);
    await touch('touchEnd');
    for(let i=0;i<3;i++){
      await dab(0,2.13);hairstyles.add((await advance(.57)).hair);
      if(i===1)await shot('ears');
    }
    assert.equal(hairstyles.size,5);
    assert.equal(await p.getAttribute(button('style'),'aria-pressed'),'true');
    await checkLayout();
    assert.ok(await p.evaluate(()=>__crest.scene.photo().toDataURL().length>50000));
    await advance(1.57);
    await touch('touchStart',await bounds(button('rinse')));
    await touch('touchMove',pt(-.681,2.035));await advance(.502);
    await touch('touchEnd');
    const half=await advance(.21);
    assert.equal(half.held,null);assert.ok(half.foam>0&&half.foam<after.foam);
    assert.equal((await advance(2)).foam,half.foam);
    await checkLayout();await shot('lock');
    await scrubLine(1.989,-.84,.89);
    const done=await advance(1.14);
    assert.equal(done.baths,1);assert.equal(done.score,1);assert.equal(done.tool,'rinse');
    assert.equal(done.foam,0);assert.equal(done.driver,null);assert.equal(done.shower,false);
    assert.equal(await running(),false);
    await shot('done');
    // Rapid stop while decoding, window blur and opening a snapshot
    // must not leave the stream audible in a different screen.
    await p.evaluate(async()=>{
      const {game:g,audio:a}=__crest;
      a.buffers.delete('rinse');
      g.down(.3,1.346,8);g.up(.3,1.346,false,8);
      await a.buffer('rinse');
    });
    assert.equal(await running(),false);
    await touch('touchStart',pt(0,1.3));await advance(.167);
    assert.equal(await running(),true);
    await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
    assert.equal(await running(),false);
    await touch('touchEnd');
    await touch('touchStart',pt(.45,1.58));await advance(.137);
    assert.equal(await running(),true);
    await p.evaluate(()=>__crest.ui.takePhoto());
    assert.equal(await running(),false);
    assert.equal((await advance(.09)).driver,null);
    await touch('touchEnd');
    await p.evaluate(()=>__crest.ui.close());
    // Resume the game loop for the last native button. Chrome suppresses
    // a tap immediately after a synthetic flick while frames are frozen.
    const time=await p.evaluate(()=>{
      window.requestAnimationFrame=window.nativeFrame;
      document.dispatchEvent(new Event('visibilitychange'));
      return __crest.game.play.time;
    });
    await p.waitForFunction(t=>__crest.game.play.time>t+.65,time,{polling:100,timeout:4000});
    await tap('[data-do=finish]');
    await p.waitForFunction(()=>__crest.game.mode==='home',null,{polling:100,timeout:3200});
    const home=await advance(.24);
    assert.equal(home.mode,'home');assert.equal(home.hat,'bow');
    assert.equal(await p.isHidden('#bathTools'),true);
    assert.equal(await p.evaluate(()=>__crest.audio.ctx.state),'running');
    console.log('Passed Bubble Bath on',width,height,locale);
    await p.close();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
