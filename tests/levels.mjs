import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {profiles} from '../src/quality.js';
import {festive,coversHorns} from '../src/looks.js';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:360,height:734},hasTouch:true,isMobile:true,offline:true,deviceScaleFactor:1});
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>errors.push(String(e.message).slice(0,340)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,470))});
  await page.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>1;
    let seed=3814;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest,null,{polling:100});
  await page.evaluate(()=>{
    const {game:g,ui}=__crest;g.inviting=false;g.showPaw=false;ui.controls(false);
    window.perform=(song,hat,holiday)=>{
      Object.assign(g.memory,holiday?{hat:'plain',season:2026,festive:hat}:{hat,season:0,festive:'everyday'});
      g.animator.nextBlink=1e6;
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
    const shot=l===6?s.photo():null;
    const worn=[...Object.values(pet.fullHats),...Object.values(pet.compactHats)]
      .filter(h=>h.parent===pet.body);
    const hat=pet.lastHat;
    const single=hat==='plain'?worn.length===0:worn.length===1&&worn[0]===pet.hats[hat];
    const restored=before[0]===pet.level&&before[1]===pet.arms[0].segments&&before[2]===pet.skin.geometry&&before[3]===pet.canvas.width;
    return {calls,triangles,solid,teal,pink,cream,restored,hat,single,width:shot?.width,level:pet.level,small:pet.compact};
  },l);
  const lowest=profiles.length-1;
  const performances=[
    ['drumset','bow'],['rock','phones'],['adios','star'],['pretender','phones'],['sing','plain'],['groove','star'],
    ['skip','bloom'],['techno','glasses'],['dance','plain'],
    ['sing','elf'],['rock','santa'],['drumset','reindeer'],['techno','holly'],['skip','frost']
  ];
  for(const [song,hat] of performances){
    const holiday=festive.includes(hat);
    await page.evaluate(args=>perform(...args),[song,hat,holiday]);
    const quality=holiday?[0,lowest,3,1,lowest,0]:[0,lowest,2,3,1,4,5,lowest,0];
    const frames=[];
    for(const l of quality){
      const stats=await level(l);
      assert.deepEqual(errors,[]);
      assert.equal(stats.level,l);assert.equal(stats.small,l>=3);
      assert.equal(stats.hat,hat);assert.ok(stats.single);
      assert.ok(stats.solid>4000&&stats.teal>1700&&stats.pink>50&&(coversHorns(hat)||stats.cream>40),
        JSON.stringify({song,l,stats}));
      assert.ok(stats.restored);
      if(stats.width)assert.ok(stats.width>800);
      if(frames.length<2)await page.screenshot({path:'check-results/quality-'+song+(holiday?'-'+hat:'')+'-'+l+'.png',scale:'css'});
      frames.push(stats);
    }
    const [max,min]=frames;
    assert.ok(min.triangles<max.triangles*.7);
    assert.ok(min.calls<max.calls);
    assert.deepEqual(min,frames.at(-2));
    assert.deepEqual(max,frames.at(-1));
    console.log(song,hat,'full',max.triangles,'minimum',min.triangles,'draw calls',min.calls);
  }
  // A reused background must never skip a live pose, a burst at contact,
  // a song switch or the first frame back in the garden.
  const stageFrames=await page.evaluate(()=>{
    const {game:g,scene:s}=__crest;
    const draw=s.pet.draw,paint=g.fx.paint;
    let effects=0,poses=0;
    s.pet.draw=function(p){poses++;return draw.call(this,p)};
    g.fx.paint=function(c,layer){effects++;return paint.call(this,c,layer)};
    const frames=[];
    const render=()=>{
      g.step(1/60);
      s.draw();
      if(!s.sky.hidden||s.fxCanvas.hidden!==g.performing)throw new Error('inconsistent stage layers');
      frames.push([poses,effects,s.fxCanvas.hidden]);
    };
    try{
      perform('rock','plain',false);
      s.quality.level=5;s.fitLayers();
      render();render();
      g.jam.flash(0,1.3);
      render();render();
      g.changeSong(1);
      render();render();
      s.quality.level=6;s.fitLayers();
      render();render();
      const last=s.stageDay;
      if(!last||last.width!==s.bgCanvas.width)throw new Error('missing scaled landscape');
      g.dim=.75;g.step(.25);
      render();
      if(!s.stageDark||last!==s.stageDay)throw new Error('night transition lost the stage');
      g.dim=g.night=0;
      g.begin('idle');
      render();
    }finally{
      s.pet.draw=draw;g.fx.paint=paint;
    }
    return frames;
  });
  assert.deepEqual(stageFrames,[
    [1,1,true],[2,1,true],[3,2,true],[4,2,true],
    [5,3,true],[6,3,true],[7,4,true],[8,4,true],[9,5,true],[10,6,false]
  ]);
  // A slow phone can reuse the distant sky. The live game, light sensor,
  // photo and first uncovered frame still have to follow the current pose.
  await page.evaluate(()=>{
    const {game:g,scene:s,ui}=__crest;
    const frame=()=>{g.step(1/60);s.draw()};
    const sample=c=>Array.from(c.getImageData(5,5,1,1).data);
    const check=(test,msg)=>{if(!test)throw Error(msg)};
    ui.controls(false);g.fx.list=[];
    g.begin('idle');frame();
    const before=s.lastScene;
    frame();
    check(before&&before===s.lastScene&&s.sky.hidden&&!s.fxCanvas.hidden,'no static garden');
    check(sample(s.bg)[3]===255,'missing garden sky');
    g.dim=.69;
    for(let i=0;i<5;i++){
      const n=s.lastScene.night;frame();
      check(s.lastScene.night>n,'dusk skipped a frame');
    }
    g.dim=g.night=0;
    g.startGame('bath');frame();
    const bath=s.lastScene;
    check(bath&&bath!==before&&s.fgDirty&&!s.fxCanvas.hidden,'bath not displayed');
    check(s.pet.foot.every(f=>!f.visible),'submerged feet still drawn');
    const {u,floor,cx}=s.stage;
    const redHeart=canvas=>{
      const c=canvas.getContext('2d'),d=canvas.width/s.stage.w;
      const [r,green,b,a]=c.getImageData(Math.round(cx*d),Math.round((floor+.292*u)*d),1,1).data;
      return r>215&&green<193&&b>89&&a>245;
    };
    check(redHeart(s.fxCanvas),'bath heart missing in play');
    check(redHeart(s.photo()),'bath heart missing in photo');
    const f=s.lastScene;
    frame();
    check(s.lastScene===f&&f===bath,'photo invalidated the bath');
    g.endGame();ui.controls(false);frame();
    check(!s.fgDirty&&!redHeart(s.fxCanvas)&&s.lastScene!==bath,'left bath on screen');
    check(s.pet.foot.every(f=>f.visible),'feet still hidden outside bath');
    g.startGame('bubbles');frame();
    check(s.fgDirty&&!s.fxCanvas.hidden,'bubbles hidden');
    s.quality.level=1;s.fitLayers();frame();
    check(!s.sky.hidden&&!s.fxCanvas.hidden&&!s.lastScene&&sample(s.bg)[3]===0,'stale sky after upgrade');
    g.endGame();ui.controls(false);
  });
  // Compare the mobile shader with the full-resolution outline in a common
  // crop. A missing tongue, flat smile or broken frown changes this mask.
  const expressions=await page.evaluate(()=>{
    const {game:g,scene:{pet}}=__crest;
    perform('dance','plain',false);
    g.begin('idle');
    for(let i=0;i<130;i++)g.step(1/60);
    const p=g.pose;
    Object.assign(p,{bodyY:1,near:0,turn:0,tilt:0,pitch:0,bend:0,spin:0,open:1,height:1,width:1,tint:[0,0,0]});
    const cases=[
      [.07],[.46],[.96],[.34,1,1,.97],[.2,.72],[.954,.62,0],[.92,1.14,1,.54],[1,.68,.21],
      [.018,.93,.3,0,1.09,1],[.14,.77,.1,0,.99,1],[.65,.85,.23,0,0,1],[.11,1.16],
      [.13,.6,.23],[.235,1.04],[.58,.85,.12],[.913,1.12]
    ];
    const gl=pet.renderer.getContext();
    const render=level=>{
      pet.resize(1,151,0,level);
      const {left,right,bottom}=pet.camera,unit=gl.drawingBufferWidth/(right-left);
      const w=Math.round(.48*unit),h=Math.round(.34*unit);
      const pixels=new Uint8Array(w*h*4);
      return cases.map(([mouth,wide=1,smile=1,tongue=0,pout=0,sad=0])=>{
        Object.assign(p,{mouth,wide,smile,tongue,pout,sad});
        pet.draw(p);
        gl.readPixels(Math.round((-.24-left)*unit),Math.round((.73-bottom)*unit),w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const mask=[];
        for(let i=0;i<pixels.length;i+=4){
          const [r,b]=[pixels[i],pixels[i+2]];
          mask.push(r<90&&pixels[i+1]<90&&b<116?1:r>180&&b>105?2:0);
        }
        return mask;
      });
    };
    const full=render(2),small=render(6);
    return full.map((mask,i)=>{
      let union=0,common=0;
      mask.forEach((v,j)=>{
        if(v||small[i][j])union++;
        if(v&&v===small[i][j])common++;
      });
      return {pose:cases[i],common,overlap:common/union};
    });
  });
  for(const e of expressions)assert.ok(e.common>20&&e.overlap>.75,JSON.stringify(e));
  console.log(expressions.length,'mouth shapes, minimum mask agreement',Math.min(...expressions.map(e=>e.overlap)));
  assert.deepEqual(errors,[]);
}finally {await browser.close()}
