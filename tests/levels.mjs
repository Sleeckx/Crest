import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {profiles} from '../src/quality.js';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:360,height:734},hasTouch:true,isMobile:true,offline:true,deviceScaleFactor:1});
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>errors.push(String(e.message).slice(0,340)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,470))});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1});
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest,null,{polling:100});
  await page.evaluate(()=>{
    const {game:g,ui}=__crest;g.inviting=false;g.showPaw=false;ui.controls(false);
    window.perform=(song,hat)=>{
      g.memory.hat=hat;g.animator.nextBlink=1e6;
      g.begin(['sing','groove','skip'].includes(song)?'sing':'dance',{song});
      for(let i=0;i<127;i++)g.step(1/60);
      ui.prompt();
    };
  });
  const level=async l=>page.evaluate(l=>{
    const {game:g,scene:s}=__crest;
    s.quality.level=l;s.fitLayers();s.draw();
    const pet=s.pet;
    const {calls,triangles}=pet.renderer.info.render;
    const gl=pet.renderer.getContext();
    const pixels=new Uint8Array(4*gl.drawingBufferHeight*gl.drawingBufferWidth);
    gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let solid=0,teal=0,pink=0,cream=0;
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i+3]<216)continue;
      solid++;
      if(pixels[i+1]>pixels[i]+32&&pixels[i+2]>pixels[i]+30)teal++;
      if(pixels[i]>pixels[i+1]+28&&pixels[i]>143)pink++;
      if(pixels[i]>190&&pixels[i+1]>177&&pixels[i+2]<225)cream++;
    }
    const before=[pet.level,pet.arms[0].segments,pet.skin.geometry,pet.canvas.width];
    const shot=l===6&&g.singing?s.photo():null;
    const restored=before[0]===pet.level&&before[1]===pet.arms[0].segments&&before[2]===pet.skin.geometry&&before[3]===pet.canvas.width;
    return {calls,triangles,solid,teal,pink,cream,restored,width:shot?.width,level:pet.level,small:pet.compact};
  },l);
  const lowest=profiles.length-1;
  for(const [song,hat] of [['drumset','bow'],['rock','phones'],['sing','plain'],['groove','star'],['skip','bloom'],['techno','glasses'],['dance','plain']]){
    await page.evaluate(args=>perform(...args),[song,hat]);
    const quality=[0,lowest,2,3,1,4,5,lowest,0];
    const frames=[];
    for(const l of quality){
      const stats=await level(l);
      assert.deepEqual(errors,[]);
      assert.equal(stats.level,l);assert.equal(stats.small,l>=3);
      assert.ok(stats.solid>4000&&stats.teal>1700&&stats.pink>50&&stats.cream>40,JSON.stringify({song,l,stats}));
      assert.ok(stats.restored);
      if(stats.width)assert.ok(stats.width>800);
      if(frames.length<2)await page.screenshot({path:'check-results/quality-'+song+'-'+l+'.png',scale:'css'});
      frames.push(stats);
    }
    const [max,min]=frames;
    assert.ok(min.triangles<max.triangles);
    assert.deepEqual(max,frames.at(-1));
    console.log(song,hat,'full',max.triangles,'minimum',min.triangles,'draw calls',min.calls);
  }
  assert.deepEqual(errors,[]);
}finally {await browser.close()}
