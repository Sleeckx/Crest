import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:360,height:742},hasTouch:true,isMobile:true,offline:true,deviceScaleFactor:1});
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,320))});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>1;
    let seed=3814;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    class Sensor {
      start(){window[this.constructor.name]=this}
      stop(){this.stopped=true}
      send(data){Object.assign(this,data);this.onreading?.()}
    }
    window.ProximitySensor=class prox extends Sensor{};
    window.AmbientLightSensor=class lux extends Sensor{};
  });
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest,null,{polling:100});
  await page.evaluate(()=>{
    const {game:g,scene:s,ui}=__crest;
    g.inviting=false;g.showPaw=false;ui.controls(false);
    g.animator.nextBlink=g.nextChat=g.nextAsk=100;
    g.feelings.pick=()=>undefined;
    g.begin('idle');g.nextEmote=100;
    s.quality.level=0;s.fitLayers();
    window.advance=seconds=>{
      for(let j=0;j<Math.round(seconds*60);j++)g.step(1/60);
      ui.prompt();s.draw();
      return {name:g.name,air:g.pose.air,eyes:s.pet.eyes.map(e=>e.visible),treats:g.treats.length,covered:g.peek.held};
    };
    advance(.33);
  });
  const point=async(dx,y,id=1)=>page.evaluate(([dx,y,id])=>{
    const {game:g,stage:s}=__crest;return {x:s.px(g.shownX+dx),y:s.py(y),id};
  },[dx,y,id]);
  const advance=seconds=>page.evaluate(n=>advance(n),seconds);
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const shot=id=>page.screenshot({path:'check-results/phone-'+id+'.png',scale:'css'});
  const top={x:170,y:99,id:3};
  await touch('touchStart',top);await touch('touchEnd');
  assert.equal((await advance(.044)).treats,1);
  await page.evaluate(()=>__crest.game.act('idle'));
  await advance(.38);
  await touch('touchStart',top);await touch('touchStart',top,{x:205,y:94,id:4});
  const hidden=await advance(.691);
  assert.equal(hidden.name,'peekaboo');assert.equal(hidden.treats,0);
  assert.deepEqual(hidden.eyes,[false,false]);await shot('hide');
  const peek=await advance(.45);await shot('peek');
  assert.equal(peek.eyes.filter(Boolean).length,1);
  const hold=await advance(1.48);
  assert.equal(hold.name,'peekaboo');assert.equal(hold.covered,true);
  assert.notDeepEqual(hold.eyes,peek.eyes);await shot('other-eye');
  await touch('touchEnd');
  const shown=await advance(.445);
  assert.ok(shown.air>.124);assert.equal(shown.covered,false);await shot('surprise');
  await advance(1.141);
  await touch('touchStart',await point(.89,1.31));
  for(const x of [.67,.43,.09,-.27,-.67,-.85])await touch('touchMove',await point(x,1.31));
  await touch('touchEnd');
  const swipe=await advance(.71);
  assert.equal(swipe.name,'peekaboo');assert.equal(swipe.treats,0);
  await advance(2.42);
  await touch('touchStart',top);
  assert.equal((await advance(.48)).name,'peekaboo');
  await touch('touchCancel');
  // Chrome can acknowledge the injected cancel before dispatching it.
  // Wait for the real handler before advancing the frozen animation clock.
  await page.waitForFunction(()=>!__crest.game.peek.held,null,{polling:20,timeout:2000});
  await advance(1.85);
  assert.equal((await advance(.32)).name,'idle');
  assert.equal(await page.evaluate(()=>__crest.game.peek.waiting.size),0);
  const sensor=await page.evaluate(async()=>{
    const {game:g,senses:s}=__crest;
    const initial=!window.lux&&!window.prox;
    g.memory.light=true;
    await s.start();window.prox.send({near:true});s.cover.frame(performance.now()+184);
    const hand=advance(.73);
    window.prox.send({near:false});const release=advance(1.83);
    s.stop();
    const stopped=window.prox.stopped&&window.lux.stopped;
    window.ProximitySensor=undefined;
    await s.start();window.lux.send({illuminance:98});window.lux.send({illuminance:2});
    s.cover.frame(performance.now()+196);
    const dark=advance(.91);
    window.lux.send({illuminance:80});const day=advance(2.32);
    g.memory.light=false;await s.start();
    return [initial,hand.name,release.name,stopped,dark.name,day.name,g.dim];
  });
  assert.deepEqual(sensor,[true,'peekaboo','idle',true,'peekaboo','idle',0]);
  console.log('Touch cover, alternating peeks, lift, swipe, cancellation and simulated sensors passed');
  await page.context().grantPermissions(['accelerometer','gyroscope']);
  await page.evaluate(async()=>{
    const {game:g,senses:s}=__crest;
    g.memory.motion=true;g.begin('idle');g.nextEmote=g.nextAsk=g.nextChat=100;
    await s.start();
    window.tilt=(beta,gamma,seconds)=>{
      for(let j=0;j<Math.round(seconds*60);j++){
        window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta,gamma}));
        g.orient(...s.motion.frame(1/60,performance.now()));
        g.step(1/60);
      }
      return {...advance(0),status:s.status,last:s.motion.last,tx:s.motion.tx,motion:g.memory.motion,angle:screen.orientation.angle,x:g.shownX,lean:g.pose.tilt,pitch:g.pose.pitch,pad:g.pose.feet[0]};
    };
    tilt(38,0,.2);
  });
  const tilt=(...args)=>page.evaluate(args=>tilt(...args),args);
  const first=await tilt(38,0,.177),leaning=await tilt(38,31,.74);
  assert.ok(leaning.x===first.x&&leaning.lean<-.106,JSON.stringify({first,leaning}));await shot('lean');
  const settled=await tilt(38,31,2.4);
  assert.equal(settled.x,first.x);assert.ok(Math.abs(settled.tx)<.04);
  assert.equal((await tilt(-68,5,.134)).name,'idle');
  assert.equal((await tilt(-68,5,.981)).name,'roll');
  const roll=await tilt(-64,1,.627);await shot('roll');
  assert.ok(roll.pitch<-.53&&roll.pad[1]>.431);
  const [x,y]=roll.pad;
  await touch('touchStart',await point(x,y));
  await touch('touchMove',await point(x+.24,y));
  assert.ok(await page.evaluate(()=>__crest.game.response?.ticklish));await shot('feet');
  await touch('touchEnd');
  const up=await tilt(38,0,1.371);
  assert.equal(up.name,'idle');assert.ok(Math.abs(up.pitch)<.13&&Math.abs(up.x-first.x)<.02);
  console.log('Chrome orientation, steady lean, automatic centring, roll, ticklish raised pad and recovery passed');
  const pulse=amp=>page.evaluate(amp=>{
    const shake=x=>window.dispatchEvent(new DeviceMotionEvent('devicemotion',{
      acceleration:{x,y:0,z:0},rotationRate:{alpha:0,beta:0,gamma:0}
    }));
    shake(0);shake(amp);shake(0);
  },amp);
  for(const [auto,force] of [[false,3.8],[true,8.2]]){
    const before=await page.evaluate(auto=>{
      const {game:g,senses:s}=__crest;
      s.motion.lastShake=-5000;
      g.begin('phone',{auto});advance(auto?2.45:.61);
      return g.action.call.turn;
    },auto);
    await pulse(force);await page.waitForTimeout(137);await pulse(-force);
    assert.ok(await page.evaluate(()=>__crest.senses.motion.lastShake>=0));
    assert.equal((await advance(3.2)).name,'phone');
    assert.ok(await page.evaluate(n=>__crest.game.action.call.turn>n,before));
    await page.evaluate(()=>__crest.game.hangUp());
    assert.equal((await advance(2.42)).name,'idle');
  }
  console.log('Light and firm shakes kept both manual and spontaneous calls going');
  await page.evaluate(()=>{__crest.senses.motion.lastShake=-5000});
  await pulse(3.92);await page.waitForTimeout(133);await pulse(-4.18);
  const dizzy=await advance(.463);
  assert.equal(dizzy.name,'dizzy');await shot('stars');
  const laugh=await advance(.997);
  assert.ok(laugh.air>.103&&laugh.eyes.every(v=>!v));await shot('giggle');
  assert.equal((await advance(1.235)).name,'idle');
  assert.equal(await page.evaluate(()=>__crest.scene.fgDirty),false);
  console.log('Simulated light shake, star orbit, giggle, hop and cleanup passed');
  await page.evaluate(()=>{__crest.senses.motion.lastShake=-5000});
  await touch('touchStart',await point(0,1.05,9));
  await touch('touchMove',await point(0,2.17,9));
  assert.equal((await advance(.61)).name,'lift');
  await pulse(4.01);await page.waitForTimeout(137);await pulse(-4.52);
  const elated=await advance(.185);
  assert.equal(elated.name,'lift');assert.ok(elated.air>.68&&elated.eyes.every(v=>!v));
  assert.equal(await page.evaluate(()=>__crest.game.touch.laughs),1);
  await shot('wiggle');
  await touch('touchEnd');
  assert.equal((await advance(1.047)).air,0);
  console.log('A phone shake during a lift produces a giggle without interrupting gravity');
  await page.evaluate(()=>__crest.game.begin('idle'));
  await advance(.38);
  const a=await point(-.663,.968,12),b=await point(.663,.968,15);
  await touch('touchStart',a);await touch('touchStart',a,b);
  await advance(.136);
  await touch('touchMove',{...a,x:a.x+36},{...b,x:b.x-36});
  await advance(.201);await shot('cheeks');
  assert.ok(await page.evaluate(()=>__crest.game.pose.pinch>.92));
  await touch('touchEnd');const cheeks=await advance(.542);
  assert.equal(cheeks.treats,0);
  assert.ok(await page.evaluate(()=>!__crest.game.responding&&__crest.game.pose.pinch<.01));
  console.log('Two fingers, one squeeze and clean release passed');
  await touch('touchStart',await point(0,2.185,19));
  await touch('touchMove',await point(.11,2.22,19));
  await touch('touchMove',await point(-.117,2.194,19));
  await advance(.421);
  assert.ok(await page.evaluate(()=>__crest.game.tingle?.horn===1&&__crest.game.pose.open<.09));
  await shot('shiver');await touch('touchEnd');
  assert.equal((await advance(.864)).treats,0);
  assert.ok(await page.evaluate(()=>!__crest.game.tingle&&!__crest.game.touch));
  console.log('Horn rub, shiver and recovery passed');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
