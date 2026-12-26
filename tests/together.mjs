import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PeerServer} from 'peer';
import assert from 'node:assert/strict';
import {readCode} from '../src/link.js';
import {position,gates} from '../src/relay.js';
import sharp from 'sharp';
import jsQR from 'jsqr';

const cloud=process.env.CLOUD==='yes';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:[
  '--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'
]});
const server=cloud?null:await new Promise(r=>PeerServer({port:0,host:'127.0.0.1',path:'/crest'},r));
const config=server?{host:'127.0.0.1',port:server.address().port,path:'/crest',secure:false,config:{iceServers:[]},debug:1}:null;
const blockMedia=!!(server&&process.env.CREST_TEST_TURN&&process.env.CREST_TEST_MEDIA);
// In the forced route test the initial PC has no usable path. Only a
// successful TURN allocation on the second attempt can connect the phones.
if(server&&process.env.CREST_TEST_TURN){
  config.relayURL=process.env.CREST_TEST_TURN;
  if(!blockMedia)config.config.iceTransportPolicy='relay';
}
const errors=[],pages=[];
const shot=async(p,n)=>p.screenshot({path:'check-results/together-'+n+'.png',scale:'css'});
const open=async(p)=>{
  if(!await p.locator('#hud').isVisible())await p.tap('#fab');
  await p.tap('#together');
  await p.waitForSelector('#pairCode');
};
const state=async p=>p.evaluate(()=>[window.__crest?.ui.together.link?.state,
  document.querySelector('#content').innerText.slice(0,200),document.visibilityState,
  window.__crest?.ui.together.link?.media?.peerConnection?.iceConnectionState,
  window.__crest?.ui.together.match?.round.turn]);
const wait=async(p,s)=>p.waitForFunction(value=>window.__crest.ui.together.link?.state===value,s,{timeout:36000});
const codeFrom=async p=>readCode(await p.innerText('#pairNumber'));
async function playThrough(pages){
  for(let turn=1;turn<12;turn++){
    const sender=pages[turn%2],receiver=pages[1-turn%2];
    if(turn===4||turn===8){
      const chooser=pages[turn===4?1:0];
      await chooser.waitForSelector('.relayGift:enabled');
      await shot(chooser,'gift'+turn);
      await chooser.tap('[data-skill='+(turn===4?'breeze':'shine')+']');
    }
    await sender.waitForFunction(()=>{
      const r=__crest.ui.together.match.round;
      return r.playing&&r.throwing&&performance.now()>=r.hold;
    });
    const field=await sender.locator('#relay canvas').boundingBox();
    const before=await sender.evaluate(()=>__crest.ui.together.match.round);
    // Sample the gate when the pointer is released, as the player would.
    const ring=gates(before,before.phase).find(r=>r.type===(turn%2?'heart':'gold'))||gates(before,before.phase)[0];
    await sender.touchscreen.tap(field.x+field.width*ring.x,field.y+field.height/2);
    await receiver.waitForFunction(turn=>{
      const r=__crest.ui.together.match.round;
      return r.turn===turn&&r.shot;
    },turn,{timeout:6000});
    const shotData=await receiver.evaluate(()=>__crest.ui.together.match.round.shot);
    const x=position(shotData,1);
    const catchField=await receiver.locator('#relay canvas').boundingBox();
    await receiver.touchscreen.tap(catchField.x+x*catchField.width,catchField.y+catchField.height*.64);
    if([4,8].includes(turn))await shot(receiver,'stage'+turn);
    await Promise.all(pages.map(p=>p.waitForFunction(t=>__crest.ui.together.match.round.turn===t,turn+1)));
    const points=await Promise.all(pages.map(p=>p.evaluate(()=>{
      const r=__crest.ui.together.match.round;
      return [r.score,r.catches,r.energy,r.stage,r.done,r.streak];
    })));
    console.log('Turn',turn+1,points[0]);
    assert.deepEqual(points[0],points[1]);
    assert.equal(points[0][1],turn+1);
  }
  await pages[0].waitForSelector('[data-pair=again]');
  await shot(pages[0],'won');
  await pages[1].tap('[data-pair=again]');
  await pages[0].tap('[data-pair=yes]');
  for(const p of pages){
    await p.waitForFunction(()=>__crest.ui.together.match?.round.turn===0);
    assert.equal(await p.evaluate(()=>__crest.ui.together.match.round.score),0);
  }
  console.log('12 linked passes, both upgrades, switching roles, shared score, victory and rematch passed.');
}
const page=async (width,height,locale)=>{
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height},locale,deviceScaleFactor:1});
  pages.push(p);p.setDefaultTimeout(28000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(String(e.stack).slice(0,620))});
  p.on('requestfailed',r=>{if(r.resourceType()==='image')errors.push('Missing image '+r.url().slice(0,80))});
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-200))});
  p.on('websocket',w=>w.on('socketerror',why=>console.error('websocket',why)));
  await p.addInitScript(config=>{
    if(config)window.__CREST_PEER_OPTIONS__=config;
    window.captureRequests=[];
    const real=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=async request=>{
      window.captureRequests.push(request);
      return real(request);
    };
  },config);
  await p.goto(pathToFileURL(resolve('build/test.html')).href);
  await p.waitForFunction(()=>window.__crest);
  return p;
};
try{
  await fs.mkdir('check-results',{recursive:true});
  const a=await page(390,844,'en-US'),b=await page(360,740,'nl');
  await a.tap('#fab');await shot(a,'entry');await open(a);
  await a.evaluate(()=>Promise.all(document.getAnimations().filter(t=>t.effect.getTiming().iterations===1).map(t=>t.finished.catch(()=>{}))));
  await shot(a,'home');
  await a.tap('[data-pair=host]');await wait(a,'code');
  await shot(a,'qr');
  const code=await codeFrom(a);assert.ok(code);
  const png=await a.locator('#pairQR').screenshot();
  const {data,info}=await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(readCode(jsQR(new Uint8ClampedArray(data),info.width,info.height)?.data),code);
  await open(b);
  await b.fill('#pairCode',code.slice(0,4).toLowerCase()+'-'+code.slice(4));
  await b.tap('#pairJoin button');
  if(config?.relayURL&&!blockMedia){
    await b.waitForFunction(()=>__crest.ui.together.link?.relay);
    await shot(b,'relay-retry');
  }
  await wait(a,'knock');await b.waitForSelector('#pairCheck');
  assert.equal(await a.innerText('#pairCheck'),await b.innerText('#pairCheck'));
  await shot(a,'accept');
  for(const p of pages){
    assert.equal(await p.evaluate(()=>!!__crest.ui.together.media),false);
    // Let data through directly and prevent the first media PC from
    // gathering candidates. A second call must keep the original approval.
    if(blockMedia)await p.evaluate(()=>{
      __crest.ui.together.link.peer.options.config={iceTransportPolicy:'relay',iceServers:[]};
    });
  }
  await a.tap('[data-pair=accept]');
  await Promise.all(pages.map(async p=>{
    await wait(p,'live');
    await p.waitForFunction(()=>document.querySelector('#visitor video').readyState>=2);
    const media=await p.evaluate(()=>{
      const session=__crest.ui.together,v=session.video;
      window.localTracks=session.link.media.localStream.getTracks();
      return {requests:window.captureRequests.length,remote:v.srcObject.getTracks().map(t=>t.kind).sort(),
        source:v.srcObject.getTracks().every(t=>t.readyState==='live'),local:window.localTracks.map(t=>t.kind).sort()};
    });
    assert.deepEqual(media,{requests:0,remote:['audio','video'],source:true,local:['audio','video']});
    if(config?.relayURL){
      const routes=await p.evaluate(async()=>{
        const {data,media}=__crest.ui.together.link;
        return Promise.all([data,media].map(async c=>{
          const stats=await c.peerConnection.getStats();
          const pair=[...stats.values()].find(s=>s.type==='candidate-pair'&&s.nominated&&s.state==='succeeded');
          return [pair.localCandidateId,pair.remoteCandidateId].map(id=>stats.get(id).candidateType);
        }));
      });
      assert.deepEqual(routes,[blockMedia?['host','host']:['relay','relay'],['relay','relay']]);
      assert.equal(await p.evaluate(()=>__crest.ui.together.link.retryMedia),blockMedia);
      console.log('Verified data and media routes',routes);
    }
  }));
  console.log('Both calls live over',cloud?'PeerJS Cloud':'local PeerServer');
  await b.evaluate(()=>{
    const {ui,audio}=__crest;
    const meter=window.meter=audio.ctx.createAnalyser();
    ui.together.media.listener.connect(meter);
    meter.fftSize=4096;
  });
  await a.evaluate(()=>__crest.audio.caress(true));
  await b.waitForFunction(()=>{
    const data=new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(data);
    return data.some(x=>Math.abs(x)>.004);
  },null,{timeout:7000});
  await a.evaluate(()=>__crest.audio.caress(false));
  console.log('Received pet audio through the remote audio graph');
  await shot(a,'live');await shot(b,'live2');
  await b.tap('#visitorPicture');
  await b.waitForSelector('#visitor.expanded');
  await shot(b,'big');await b.tap('#visitorPicture');
  if(!process.env.SHORT){
    await b.setViewportSize({width:740,height:360});
    await a.waitForFunction(()=>__crest.ui.together.video.videoWidth>__crest.ui.together.video.videoHeight);
    await shot(a,'rotated');
    await b.setViewportSize({width:320,height:568});
    await b.evaluate(()=>__crest.ui.setLanguage('pt-PT'));
    await a.waitForFunction(()=>__crest.ui.together.video.videoHeight>__crest.ui.together.video.videoWidth);
    await shot(b,'small');
    await b.tap('#fab');await b.tap('[data-do=play]');await b.tap('[data-choice=bath]');
    await b.waitForSelector('#bathTools');await shot(b,'bath');
    await b.tap('[data-do=finish]');await b.tap('#fab');
    console.log('Rotated the live video and returned to a 320px Portuguese phone with a bath.');
  }
  await a.tap('#fab');await a.tap('[data-do=tricks]');
  await a.tap('[data-choice=wave]');
  await shot(b,'wave');
  await a.tap('[data-pair=invite]');
  await b.waitForSelector('[data-pair=yes]');
  await shot(b,'invite');
  await b.tap('[data-pair=yes]');
  await a.waitForSelector('#relay canvas');await b.waitForSelector('#relay canvas');
  await shot(a,'throw');await shot(b,'catch');
  if(!process.env.SHORT){
    await b.setViewportSize({width:658,height:320});
    await b.waitForFunction(()=>__crest.ui.together.match.w===document.querySelector('#relay canvas').clientWidth);
    await shot(b,'landscape');
    await b.setViewportSize({width:320,height:568});
  }
  console.log('Relay started');
  const thrower=a,catcher=b;
  await thrower.tap('#relay canvas');
  await catcher.waitForFunction(()=>__crest.ui.together.match?.round.shot);
  await shot(catcher,'flight');
  await Promise.all(pages.map(p=>p.waitForFunction(()=>__crest.ui.together.match.round.turn===1)));
  await shot(catcher,'caught');
  for(const p of pages)assert.equal(await p.evaluate(()=>__crest.ui.together.match.round.catches),1);
  if(!process.env.SHORT)await playThrough(pages);
  await b.tap('[data-pair=leave]');
  await a.waitForSelector('#relay',{state:'hidden'});
  await a.tap('[data-pair=end]');
  for(const p of pages){
    await p.waitForFunction(()=>!__crest.ui.together.link);
    assert(await p.evaluate(()=>localTracks.every(t=>t.readyState==='ended')&&!__crest.ui.together.video.srcObject));
  }
  if(!process.env.SHORT){
    await open(a);await a.tap('[data-pair=host]');await wait(a,'code');
    const qr=await a.evaluate(()=>document.querySelector('#pairQR').toDataURL());
    await b.evaluate(async url=>{
      const img=new Image();img.src=url;await img.decode();
      const field=document.createElement('canvas');field.width=640;field.height=480;
      const c=field.getContext('2d');const draw=()=>{
        c.fillStyle='#feffff';c.fillRect(0,0,640,480);c.drawImage(img,124,44,392,392);
      };
      navigator.mediaDevices.getUserMedia=async req=>{
        window.captureRequests.push(req);
        const stream=field.captureStream(10);
        window.qrTrack=stream.getVideoTracks()[0];
        const redraw=setInterval(()=>qrTrack.readyState==='ended'?clearInterval(redraw):draw(),100);
        return stream;
      };
    },qr);
    await open(b);await b.tap('[data-pair=scan]');
    await wait(a,'knock');await b.waitForSelector('#pairCheck');
    assert(await b.evaluate(()=>qrTrack.readyState==='ended'&&captureRequests.length===1&&captureRequests[0].audio===false));
    await a.tap('[data-pair=decline]');
    await b.waitForSelector('#pairJoin');
    assert.equal(await b.evaluate(()=>!!__crest.ui.together.media),false);
    console.log('Scanned rendered QR in the game, stopped camera, and declined without sharing.');
    await b.tap('#dialog [data-do=close]');
    await a.tap('[data-pair=host]');await wait(a,'code');
    const newCode=await codeFrom(a);
    await b.evaluate(code=>location.hash='together='+code,newCode);
    await b.waitForSelector('#pairJoin');
    assert.equal(await b.inputValue('#pairCode'),newCode);
    assert.equal(await b.evaluate(()=>location.hash),'');
    await shot(b,'short-menu');
    await b.tap('#pairJoin button');
    await a.tap('[data-pair=accept]');
    await Promise.all(pages.map(p=>wait(p,'live')));
    await b.tap('[data-pair=invite]');await a.tap('[data-pair=yes]');
    await b.waitForSelector('#relay canvas');
    await a.close();
    await b.waitForFunction(()=>!__crest.ui.together.link&&!__crest.ui.together.match);
    await b.waitForSelector('[data-do=toggle]');
    assert.equal(await b.evaluate(()=>document.getElementById('touch').inert),false);
    console.log('External QR URL, hangup on page close and local controls restored.');
  }
  assert.deepEqual(errors,[]);
  console.log('Call, QR, manual join, throw and catch, hangup passed.');
}catch(e){
  for(const p of pages)try{console.log('state',await state(p));await shot(p,'error-'+pages.indexOf(p))}catch{}
  console.error(e);process.exitCode=1;
}finally{
  await browser.close();server?.close();
  // PeerServer keeps its maintenance interval alive after closing the socket.
  if(server)process.exit(process.exitCode||0);
}
