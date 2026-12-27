import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {seeded} from '../src/math.js';
import {inflect} from '../src/chirp.js';
import {garden} from './garden-fixture.mjs';
import {planRemark} from '../src/remarks.js';
import {exchanges} from '../src/conversation.js';

// Use Chrome's decoded buffers to check the actual phrase length,
// including the recorded laugh with the longest tail.
const fresh=['li','ku','ba','mri','pa','ru'];
const {g}=garden(),random=seeded(4978),sentences=[];
for(const [tone,bag] of Object.entries(g.chatter.lines)){
  for(const sentence of bag.words){
    for(const shape of [()=>0,()=>.99999,random]){
      const line=inflect(sentence,tone,shape),a={line};
      planRemark(g,a,random);
      sentences.push({thought:a.thought,line:a.line});
      if(a.ending)sentences.push({thought:'ending',line:a.ending});
    }
  }
}
for(const [question,answer,tone] of exchanges){
  sentences.push({thought:'call',line:inflect(question,'curious',random)});
  sentences.push({thought:'call',line:inflect(answer,tone,random)});
}
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:360,height:748},locale:'pt-PT',hasTouch:true,isMobile:true,offline:true,deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-180))});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1});
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest,null,{polling:100});
  const rect=await page.evaluate(()=>document.querySelector('#fab').getBoundingClientRect().toJSON());
  await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
  await page.waitForFunction(()=>__crest.audio.ctx?.state==='running',null,{polling:80});
  const stats=await page.evaluate(async({fresh,sentences})=>{
    const {audio:a,game:g,ui}=__crest;
    ui.controls(false);a.setMusic(false);g.inviting=g.showPaw=false;g.animator.nextBlink=100;
    g.begin('idle');g.nextEmote=g.nextAsk=g.nextPhone=g.nextChat=Infinity;
    const phrases={};
    const names=[...new Set(sentences.flatMap(({line})=>line.parts.map(v=>v.name)))];
    await Promise.all(names.map(async name=>{
      const buffer=await a.buffer(name);
      const samples=buffer.getChannelData(0);
      let energy=0,peak=0;
      for(const x of samples){energy+=x*x;peak=Math.max(peak,Math.abs(x))}
      phrases[name]={duration:buffer.duration,rms:Math.sqrt(energy/samples.length),peak};
    }));
    // Measure the real scheduling, including joins, without playing all
    // 315 variations. Share the decoded buffers with the live checks.
    const ctx=new OfflineAudioContext(1,128,a.ctx.sampleRate);
    const silent=Object.assign(Object.create(a),{ctx,master:ctx.destination,whisper:null,earpiece:null});
    const counts={};
    for(const {thought,line} of sentences){
      const {start,end}=await silent.say(line,.25,1,0,true);
      const seconds=end-start;
      const x=counts[thought]??={min:Infinity,max:0,n:0};
      x.n++;x.min=Math.min(x.min,seconds);x.max=Math.max(x.max,seconds);
    }
    const heard=[];
    // Use genuine mouth samples rather than the animation's silent pose.
    // Select a real line starting on each new syllable, then interrupt it.
    for(const name of fresh){
      const {line}=sentences.find(({line})=>line.parts[0].name===name);
      g.begin('chat',{line,auto:true});
      const v=await a.say(line,.25);if(!v)throw new Error('no voice for '+name);
      const first=v.notes[0],opening=v.start;
      let seen=false,max=0;
      // Once the two syllables crossfade the lip shape follows both voices.
      const soloUntil=first.release?.from??first.end;
      while(a.ctx.currentTime<soloUntil){
        const mouth=a.mouth();
        if(mouth&&mouth.level>.01&&a.ctx.currentTime<soloUntil){
          seen=mouth.wide===line.parts[0].wide;
          if(!seen)throw new Error('lip width did not match '+name);
          max=Math.max(max,mouth.level);
        }
        await new Promise(resolve=>setTimeout(resolve,9));
      }
      const elapsed=a.ctx.currentTime-opening;
      g.down(0,1.08);g.up(0,1.08,true);
      heard.push({name,seen,max,elapsed,length:first.end-opening,
        expected:phrases[name].duration/line.parts[0].pitch,silent:!a.voice&&!a.wantedVoice});
    }
    return {phrases,counts,heard};
  },{fresh,sentences});
  for(const name of fresh){
    const sample=stats.phrases[name];
    assert.ok(sample.duration>.18&&sample.duration<.49&&sample.rms>.06&&sample.rms<.19&&sample.peak<1);
  }
  for(const [thought,v] of Object.entries(stats.counts)){
    assert.ok(v.min>.59&&v.max<(thought==='call'||thought==='ending'?2.78:2.1),JSON.stringify({thought,v}));
  }
  for(const heard of stats.heard){
    assert.ok(heard.seen&&heard.max>.138&&heard.silent,JSON.stringify(heard));
    assert.ok(Math.abs(heard.length-heard.expected)<.001);
  }
  assert.deepEqual(errors,[]);
  console.log(stats.counts);
  console.log('Six new recordings voiced and interrupted offline. Lip widths and decoded timing passed.');
}finally {await browser.close()}
