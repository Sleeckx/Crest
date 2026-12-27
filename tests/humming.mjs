import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {humPhrase} from '../src/singing.js';
import {bpm} from '../src/jam.js';

// Exercise the real compiled AudioContext offline. A silent oscillator or a
// score with the wrong notes would pass a simple "did hum() run" check.
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:360,height:748},locale:'en-GB',hasTouch:true,isMobile:true,offline:true,deviceScaleFactor:1});
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-200))});
  page.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1});
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest,null,{polling:100});
  await page.evaluate(()=>document.querySelector('#fab').getBoundingClientRect().toJSON())
    .then(({x,y,width,height})=>page.touchscreen.tap(x+width/2,y+height/2));
  await page.waitForFunction(()=>__crest.audio.ctx?.state==='running'&&__crest.audio.loops.has('home'),null,{polling:100});
  await page.evaluate(async()=>{
    const {game:g,audio:a,ui}=__crest;
    ui.controls(false);g.begin('idle');g.inviting=g.showPaw=false;g.animator.nextBlink=100;
    g.nextEmote=g.nextAsk=g.nextPhone=g.nextChat=Infinity;
    await a.buffer('vo-lu');
    const fft=a.ctx.createAnalyser();
    fft.fftSize=4096;fft.smoothingTimeConstant=0;a.master.connect(fft);
    window.measure=()=>{
      const values=new Float32Array(fft.frequencyBinCount);fft.getFloatFrequencyData(values);
      const db=Math.max(...values);
      return {db,hz:values.indexOf(db)*a.ctx.sampleRate/fft.fftSize};
    };
  });
  const start=async(song,verse,hat)=>page.evaluate(async({tune,hat})=>{
    const {game:g,scene:s,audio:a}=__crest;
    g.memory.hat=hat;g.attend();g.release();
    g.begin('hum',{side:1,tune,auto:true});
    for(let i=0;i<38;i++)g.step(1/60);
    await a.buffer('vo-lu');
    return {duration:a.voice?.end-a.voice?.start,expected:tune.duration,pitch:tune.notes[0].pitch};
  },{tune:humPhrase(song,bpm[song]/60,verse),hat});
  for(const [song,verse,hat] of [['sing',0,'glasses'],['groove',2,'phones'],['skip',1,'plain']]){
    const {duration,expected,pitch}=await start(song,verse,hat);
    assert.ok(Math.abs(duration-expected)<.01);
    await page.waitForFunction(()=>__crest.audio.ctx.currentTime-__crest.audio.voice.start>.214,null,{polling:28});
    const result=await page.evaluate(()=>{
      const {game:g,scene:s,audio:a}=__crest;
      const stats=measure();
      for(let i=0;i<35;i++)g.step(1/60);
      s.draw();
      return {...stats,mode:a.mode,speaking:a.voice?.name,home:a.loops.get('home').g.gain.value,closed:g.pose.mouth<.12};
    });
    const target=523.25*2**(pitch/12);
    assert.equal(result.mode,'day');assert.equal(result.speaking,'hum');
    assert.ok(Math.abs(result.hz-target)<20&&result.db>-55&&result.db<-14,JSON.stringify({result,target}));
    assert.ok(result.home<.056&&result.closed);
    console.log(song,Math.round(result.hz),'Hz, target',Math.round(target),'Hz, peak',Math.round(result.db),'dB');
    await page.screenshot({path:'check-results/hum-'+song+'.png',scale:'css'});
    await page.evaluate(()=>{const g=__crest.game;g.down(0,1.08);g.up(0,1.08)});
    await page.waitForFunction(()=>__crest.audio.loops.get('home').g.gain.value>.104,null,{polling:60});
    assert.equal(await page.evaluate(()=>__crest.audio.wantedVoice),null);
  }
  await start('sing',2,'bow');
  await page.evaluate(()=>__crest.audio.setMusic(false));
  assert.equal(await page.evaluate(()=>__crest.audio.wantedVoice),null);
  assert.equal(await page.evaluate(()=>__crest.audio.voice),null);
  const stale=await page.evaluate(async tune=>{
    const {audio:a,game:g}=__crest;g.attend();a.setMusic(true);
    let resolve;
    const original=a.buffer.bind(a),buffer=await original('vo-lu');
    a.buffer=name=>name==='vo-lu'?new Promise(r=>resolve=r):original(name);
    const order=a.hum(tune);
    a.hush();resolve(buffer);await order;
    a.buffer=original;return [a.wantedVoice,a.voice?.name??null];
  },humPhrase('groove',bpm.groove/60,0));
  assert.deepEqual(stale,[null,null]);
  assert.deepEqual(errors,[]);
  console.log('Offline hum, cancellation, backing volume, mute and delayed decode all passed.');
}finally {await browser.close()}
