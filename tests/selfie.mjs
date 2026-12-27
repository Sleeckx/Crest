import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {clearance} from '../src/framing.js';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:[
  '--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'
]});
const errors=[];
try{
  await fs.mkdir('check-results',{recursive:true});
  // Optional public-domain portrait fixture. See tools/vision/README.md.
  // Never connect a real camera or fetch test photos over the network.
  const source=await fs.readFile('check-results/faces/astronaut.png','base64').catch(()=>null);
  const p=await browser.newPage({viewport:{width:393,height:854},isMobile:true,hasTouch:true,deviceScaleFactor:1,offline:true,locale:'en-GB'});
  p.setDefaultTimeout(28000);
  p.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,320))});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
  p.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())});
  await p.addInitScript(sample=>{
    window.streams=[];window.ask=[];window.scenario='two';
    window.orientationMode='portrait';
    const image=new Image();
    if(sample)image.src='data:image/png;base64,'+sample;
    const modes={
      two:[[235,380,3.55],[689,623,2.4]],
      solo:[[235,380,3.55]],
      // The new arrival is on the other side of the frame.
      close:[[440,520,4.59]],empty:[]
    };
    navigator.mediaDevices.getUserMedia=async constraints=>{
      ask.push(constraints);
      if(scenario==='denied')throw new DOMException('Denied','NotAllowedError');
      if(scenario==='busy')throw new DOMException('In use','NotReadableError');
      if(scenario==='late')await new Promise(r=>window.grant=r);
      if(sample)await image.decode();
      const canvas=document.createElement('canvas'),c=canvas.getContext('2d',{alpha:false});
      canvas.width=900;canvas.height=1200;
      const paint=()=>{
        // A camera may lag the display or keep delivering the raw tall
        // feed while the phone is held sideways with portrait lock.
        const wide=orientationMode!=='portrait',native=orientationMode==='native';
        const w=wide?1200:900,h=wide?900:1200;
        if(canvas.width!==(native?1200:900)){
          canvas.width=native?1200:900;canvas.height=native?900:1200;
        }
        c.save();
        if(wide&&!native){
          c.translate(canvas.width/2,canvas.height/2);
          c.rotate(-orientationMode*Math.PI/2);
          c.translate(-w/2,-h/2);
        }
        c.fillStyle='#ffdac9';c.fillRect(0,0,w,h);
        const people=wide?[[311,327,2.95],[900,390,2.4]]:modes[scenario]||[];
        if(sample)for(const [x,y,k] of people)
          c.drawImage(image,151,3,155,289,x-73*k,y-110*k,155*k,289*k);
        // Asymmetry at the top detects an accidental second mirror.
        c.fillStyle='#ff1743';c.fillRect(0,0,64,64);
        c.fillStyle='#047ff9';c.fillRect(w-64,0,64,64);
        c.restore();
      };
      paint();
      const stream=canvas.captureStream(12),track=stream.getVideoTracks()[0];
      streams.push(track);
      const id=setInterval(()=>{if(track.readyState!=='live')clearInterval(id);else paint()},80);
      return stream;
    };
  },source);
  await p.goto(pathToFileURL(resolve('build/test.html')).href);
  await p.waitForFunction(()=>window.__crest);
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const photo=async()=>{
    if(await p.getAttribute('#fab','aria-expanded')==='false')await p.tap('#fab');
    await p.tap('#hud [data-do=photo]');
    await p.locator('#shot').evaluate(img=>img.decode());
  };
  const button=n=>'button[data-camera="'+n+'"]';
  const tap=n=>p.tap(button(n));
  const shot=async n=>p.screenshot({path:'check-results/selfie-'+n+'.png'});
  const choose=mode=>p.evaluate(mode=>window.scenario=mode,mode);
  const state=name=>p.waitForFunction(name=>__crest.ui.selfie.state===name,name);
  const info=()=>p.evaluate(()=>{
    const s=__crest.ui.selfie;
    return {state:s.state,pose:s.pose,manual:s.manual,faces:s.faces,spot:s.spot,caption:s.caption,
      stream:!!s.stream,worker:!!s.detector,tracks:streams.map(t=>t.readyState),
      photo:!!s.photo,timer:s.timer,clock:__crest.game.action.time};
  });
  const moving=async()=>{
    const sample=await p.evaluate(()=>{
      const view=__crest.ui.selfie.view;
      const x=view.layer;
      const bytes=x.getContext('2d').getImageData(0,0,x.width,x.height).data;
      let count=0,total=0;
      for(let j=3;j<bytes.length;j+=4)if(bytes[j]>128){count++;total+=bytes[j-2]}
      const r=x.getBoundingClientRect();
      return {count,total,tilt:view.last.tilt,visible:r.height>0&&r.width>0};
    });
    assert.ok(sample.count>1800&&sample.visible,JSON.stringify(sample));
    await p.waitForFunction(last=>{
      const v=__crest.ui.selfie.view,x=v.layer;
      if(Math.abs(v.last.tilt-last.tilt)<.001)return false;
      const bytes=x.getContext('2d').getImageData(0,0,x.width,x.height).data;
      let total=0;
      for(let j=3;j<bytes.length;j+=4)if(bytes[j]>128)total+=bytes[j-2];
      return total>0&&last.total!==total;
    },sample,{timeout:5300});
  };
  const waitFaces=async n=>{
    await state('live');
    await p.waitForFunction(n=>{
      const s=__crest.ui.selfie;
      // Sensor, video dimensions and detector can change on separate
      // frames. Check placement once the preview has eased to the new spot.
      const {spot:p,target:q}=s;
      return s.faces.length===n&&s.detector&&!s.scanning&&isFinite(s.lastScan)&&!s.dirty&&
        Math.hypot(p.x-q.x,p.y-q.y,p.size-q.size)<.002;
    },source?n:0);
    assert.ok(await p.evaluate(()=>{
      const s=__crest.ui.selfie;
      return s.video.srcObject===s.stream&&s.stream.getAudioTracks().length===0&&
        !document.querySelector('#visitorPicture video').srcObject;
    }));
  };
  const inside=async()=>{
    const issues=await p.evaluate(()=>{
      const bad=[];
      for(const el of document.querySelectorAll('#dialog,#dialog button,#dialog a,#photoStage,#cameraHint,#dialog h2')){
        if(!el.getClientRects().length)continue;
        const r=el.getBoundingClientRect();
        if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
          el!==document.querySelector('#photoStage')&&el.scrollWidth>el.clientWidth+2)
          bad.push([el.id||el.textContent.trim().slice(0,40),r.left,r.top,r.width,r.height,el.clientWidth,el.scrollWidth]);
      }
      return bad;
    });
    assert.deepEqual(issues,[]);
  };
  const clear=async n=>{
    const s=await info();
    assert.equal(s.faces.length,source?n:0);
    for(const f of s.faces)assert.ok(clearance(s.spot,f)>=-.004,JSON.stringify(s));
  };
  const safe=async()=>{
    const s=await info();
    assert.ok(!s.stream&&!s.worker&&s.tracks.every(t=>t==='ended'));
  };
  const close=async()=>{
    await p.tap('#dialog .dismiss');
    await safe();
    const s=await info();
    assert.ok(!s.photo&&!s.faces.length&&!s.state&&!s.spot);
    // Together owns a separate, permanent receiver. The selfie element
    // should be gone, and the receiver must never have the camera stream.
    assert.ok(await p.evaluate(()=>!__crest.ui.page&&!__crest.ui.selfie.video&&
      [...document.querySelectorAll('video')].every(v=>v.closest('#visitorPicture')&&!v.srcObject)));
  };
  const open=()=>p.tap('[data-do=selfie]');
  await photo();
  await shot('snapshot');
  assert.equal(await p.evaluate(()=>ask.length),0);
  assert.match(await p.getAttribute('#download','href'),/^data:image\/png/);
  await open();await waitFaces(2);await inside();await moving();
  await shot('live');
  const live=await info();
  assert.ok(live.worker&&live.stream&&!live.manual);
  assert.ok(await p.evaluate(()=>ask.length===1&&!ask[0].audio&&ask[0].video.facingMode.ideal==='user'));
  await tap('snap');await state('review');await safe();await clear(2);await inside();
  const review=await info();
  assert.ok(review.photo&&review.spot.x>.395&&review.spot.x<.61);
  assert.equal(review.clock,live.clock,'game advances behind the viewfinder');
  await shot('review');
  console.log('Offline front camera, auto framing, freeze and release',review.faces.length,'faces',review.spot);
  // Only the camera frame freezes. Test for real changes to the mesh and
  // on-screen pixels independently of the camera and button animations.
  for(const i of [1,2,3,0]){
    await p.tap('[data-pose="'+i+'"]');
    await p.waitForFunction(i=>{
      const s=__crest.ui.selfie;
      return !s.dirty&&!s.view.from&&s.view.style===i;
    },i);
    await moving();
    assert.deepEqual((await info()).spot,review.spot);
  }
  const event=p.waitForEvent('download');
  await tap('save');
  const download=await event;
  assert.match(download.suggestedFilename(),/^Crest-selfie-\d+\.png$/);
  const path='check-results/selfie-saved.png';
  await download.saveAs(path);
  const {data,info:meta}=await sharp(path).removeAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(meta.width,900);assert.equal(meta.height,1200);
  const pixel=(x,y)=>[...data.subarray((y*900+x)*3,(y*900+x)*3+3)];
  assert.ok(pixel(25,25)[2]>209&&pixel(875,25)[0]>209,'mirrored background');
  const {x,y,size}=review.spot;
  const [red,green,blue]=pixel(Math.round(x*900),Math.round((y+.198*size)*900));
  assert.ok(green>red+45&&blue>red+45,'Crest missing from exported PNG');
  assert.equal(await p.evaluate(()=>ask.length),1);
  const stage=await p.locator('#photoStage').boundingBox();
  const finger=(x,y,id=1)=>({x:stage.x+x*stage.width,y:stage.y+y*stage.height,id});
  await touch('touchStart',finger(.46,.69));
  await touch('touchMove',finger(.60,.42));
  await touch('touchEnd');
  const dragged=await info();
  assert.ok(dragged.manual&&dragged.spot.x>review.spot.x+.08&&dragged.spot.y<review.spot.y-.24);
  await touch('touchStart',finger(.42,.36),finger(.58,.36,2));
  await touch('touchMove',finger(.32,.36),finger(.68,.36,2));
  await touch('touchEnd');
  const zoomed=await info();
  assert.ok(zoomed.spot.size>dragged.spot.size*1.29);
  await tap('auto');
  assert.equal((await info()).manual,false);
  await clear(2);await safe();
  console.log('All four poses animated, mirrored PNG, multi-touch and Auto on the frozen frame');
  // Keep the preview on a solo subject, then add a second face without
  // giving the next live scan a chance to see it. The shutter must reframe.
  await choose('solo');await tap('retake');await waitFaces(1);
  if(source)assert.ok((await info()).spot.x<.445);
  await shot('solo');
  await p.evaluate(()=>{__crest.ui.selfie.lastScan=Infinity;window.scenario='two'});
  await p.waitForTimeout(358);
  await tap('snap');await state('review');await clear(2);await safe();
  if(source)assert.ok((await info()).spot.x>.39);
  await choose('close');await tap('retake');await waitFaces(1);
  await tap('timer');await tap('snap');await p.locator('#countdown').waitFor();await moving();
  await tap('snap');assert.equal(await p.isVisible('#countdown'),false);
  assert.equal((await info()).state,'live');
  await tap('snap');await state('review');await safe();await clear(1);
  await shot('close');
  console.log('Solo, late arrival, shutter rescan, timer cancel and timed shot');
  // Reframe by hand and make sure the shutter and a rotation respect it.
  await choose('two');await tap('retake');await waitFaces(2);await tap('timer');
  await p.locator('#photoStage').focus();await p.keyboard.press('ArrowUp');await p.keyboard.press('+');
  const manual=await info();
  assert.ok(manual.manual);
  await tap('snap');await state('review');await safe();
  assert.deepEqual((await info()).spot,manual.spot);
  for(const [width,height,lang,title] of [
    [320,568,'pt-PT','A tua selfie'],[360,742,'nl','Je selfie'],[740,360,'en','Your selfie'],[412,915,'en','Your selfie']
  ]){
    await p.setViewportSize({width,height});
    await p.evaluate(lang=>__crest.ui.setLanguage(lang,false),lang);
    await p.waitForFunction(w=>__crest.stage.w===w&&!__crest.ui.selfie.dirty,width);
    await inside();
    assert.equal(await p.textContent('#dialogTitle'),title);
    assert.deepEqual((await info()).spot,manual.spot);
    await shot('review-'+width);
  }
  await tap('auto');await clear(2);
  await close();
  console.log('Manual framing across capture and rotation, all three languages');
  await photo();await choose('denied');await open();await state('error');await safe();await inside();
  assert.match(await p.textContent('#cameraNotice strong'),/Allow camera/);
  await moving();await shot('denied');
  await choose('busy');await tap('retry');await state('error');
  assert.match(await p.textContent('#cameraNotice strong'),/other apps/);
  await tap('back');await p.locator('#shot').evaluate(img=>img.decode());
  await choose('late');await open();await p.waitForFunction(()=>window.grant);await moving();
  await close();await p.evaluate(()=>grant());
  await p.waitForFunction(()=>streams.length===5&&streams.every(t=>t.readyState==='ended'));
  await safe();
  await photo();await choose('empty');await open();await waitFaces(0);
  await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
  await state('error');await safe();
  await tap('retry');await state('live');
  await p.evaluate(()=>{const t=streams.at(-1);t.stop();t.dispatchEvent(new Event('ended'))});
  await state('error');await safe();
  await tap('retry');await state('live');await close();
  // Use real orientation events and a moving, asymmetric two-person
  // stream. An extra mirror or quarter turn breaks the corner checks.
  const orient=async(width,height,angle,mode)=>{
    await p.evaluate(mode=>window.orientationMode=mode,mode);
    await p.setViewportSize({width,height});
    const type={0:'portraitPrimary',90:'landscapePrimary',270:'landscapeSecondary'}[angle];
    await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1,
      screenWidth:width,screenHeight:height,screenOrientation:{type,angle}});
    await p.waitForFunction(([w,a])=>__crest.stage.w===w&&screen.orientation.angle===a,[width,angle]);
  };
  const hold=async side=>{
    await p.evaluate(side=>{
      window.orientationMode=side||'portrait';
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:side?0:79,gamma:-side*78}));
    },side);
    await p.waitForFunction(side=>__crest.ui.selfie.turn===side,side);
  };
  const landscape=async(quarter,n)=>{
    await p.waitForFunction(k=>{
      const s=__crest.ui.selfie;
      return s.landscape&&s.source?.quarter===k&&s.source.width===1200&&!s.dirty;
    },quarter);
    await waitFaces(2);await inside();
    if(!(await info()).manual)await clear(2);
    await moving();
    await shot(n);
  };
  const checkWide=async name=>{
    await tap('snap');await state('review');await inside();await safe();await clear(2);
    const [download]=await Promise.all([p.waitForEvent('download'),tap('save')]);
    const file='check-results/selfie-saved-'+name+'.png';
    await download.saveAs(file);
    const {data,info:m}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});
    assert.equal(m.width,1200);assert.equal(m.height,900);
    const rgb=x=>[...data.subarray((25*1200+x)*3,(25*1200+x)*3+3)];
    assert.ok(rgb(25)[2]>209&&rgb(25)[0]<62&&rgb(1175)[0]>209&&rgb(1175)[2]<114,name);
  };
  await photo();await choose('two');await open();await waitFaces(2);
  const started=await p.evaluate(()=>ask.length);
  await p.tap('[data-pose="1"]');
  await p.locator('#photoStage').focus();await p.keyboard.press('ArrowUp');await p.keyboard.press('+');
  const held=await info();
  await orient(854,393,90,1);
  await landscape(1,'first-turn');
  assert.equal((await info()).spot.size,held.spot.size);
  assert.equal((await info()).pose,held.pose);
  await p.evaluate(()=>window.orientationMode='native');
  await landscape(0,'native-landscape');
  await tap('auto');
  await orient(740,360,270,'native');
  await landscape(0,'opposite');
  assert.equal(await p.evaluate(()=>ask.length),started);
  await checkWide('native');
  await orient(393,854,0,'portrait');await inside();
  assert.ok(await p.evaluate(()=>__crest.ui.selfie.photo.width===1200));
  await p.evaluate(()=>{
    window.actions=[];
    document.querySelector('#cameraControls').addEventListener('click',e=>{
      actions.push(e.target.closest('button').dataset.camera);
    });
  });
  for(const side of [1,-1]){
    await tap('retake');await waitFaces(2);
    await hold(side);await landscape(side,'locked-'+side);
    const box=await p.locator('#photoStage').boundingBox();
    const point=f=>({x:box.x+box.width*.5,y:box.y+box.height*(.5+side*f),id:1});
    const drag=async()=>{
      const a=await info();
      await touch('touchStart',point(0));await touch('touchMove',point(.13));await touch('touchEnd');
      await p.waitForFunction(()=>!__crest.ui.selfie.pointers.size&&!__crest.ui.selfie.dirty);
      const b=await info();
      assert.ok(b.manual&&b.spot.x>a.spot.x+.075);
      assert.equal(await p.getAttribute(button('auto'),'aria-pressed'),'false');
    };
    // Chrome sometimes omits a click on the next tap after a drag. Neither
    // a dropped tap nor a duplicate activation should pass this check.
    await p.evaluate(()=>actions.length=0);
    await drag();await tap('auto');
    assert.equal(await p.getAttribute(button('auto'),'aria-pressed'),'true');
    await waitFaces(2);await clear(2);
    await drag();await tap('timer');
    assert.ok((await info()).timer);
    await tap('timer');
    assert.ok(!(await info()).timer);
    // Swipes and canceled taps must leave manual framing intact.
    const r=await p.locator(button('auto')).boundingBox();
    const auto={x:r.x+r.width/2,y:r.y+r.height/2,id:1};
    await touch('touchStart',auto);await touch('touchCancel');
    await touch('touchStart',auto);await touch('touchMove',point(0));await touch('touchEnd');
    assert.ok((await info()).manual);
    await p.locator(button('auto')).focus();await p.keyboard.press('Enter');
    assert.ok(!(await info()).manual);
    await waitFaces(2);await clear(2);
    assert.deepEqual(await p.evaluate(()=>actions),['auto','timer','timer','auto']);
    await checkWide('locked-'+side);
    await hold(0);await inside();
  }
  await close();
  assert.ok(await p.evaluate(()=>ask.every(c=>c.audio===false&&c.video.facingMode.ideal==='user')));
  assert.equal(await p.getAttribute('#dialog','data-turn'),null);
  assert.equal(await p.getAttribute('#dialog','data-wide'),null);
  console.log('Both landscape directions, camera lag, portrait lock, touch, face placement and exported pixels passed');
  assert.deepEqual(errors,[]);
  console.log('Denied, busy, late permission, page exit, track ending, retry, close and privacy passed');
}finally{await browser.close()}
