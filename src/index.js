import {ScreenAwake} from './awake.js';
import {tr,selectLanguage} from './lang.js';
import {Game} from './game.js';
import {Effects,loadToys} from './effects.js';
import {Stage} from './layout.js';
import {Sound} from './audio.js';
import {Senses} from './senses.js';
import {key as memoryKey,readMemory,saveMemory,syncMemory} from './memory.js';
import {Scene} from './view.js';
import {UI} from './ui.js';
import {min,max,clamp} from './math.js';

const $=q=>document.querySelector(q);
let reflow=()=>{};
window.crestInsets=(l,t,r,b)=>{
  const props=document.documentElement.style;
  for(const [side,v] of Object.entries({left:l,top:t,right:r,bottom:b}))
    props.setProperty('--sys-'+side,v/devicePixelRatio+'px');
  reflow();
};
async function init(){
  const m=readMemory();
  selectLanguage(m.lang);
  $('#bootMsg').textContent=tr('Waking up Crest…');$('#lost').textContent=tr('Restoring the 3D scene…');
  // Never start the old garden or write to the save during a launch update.
  if(window.crestInstall)await window.crestInstall.launch;
  const stage=new Stage(),audio=new Sound(m.music);
  const awake=new ScreenAwake(m,()=>ui?.refreshAwake());
  const art=await loadToys(),fx=new Effects(stage,art);
  let ui;
  const game=new Game(stage,m,audio,fx,{
    buzz:strength=>senses.buzz(strength),
    action:()=>ui?.action(),mode:(mode,score)=>{
      ui?.mode(mode,score);
      if(ui&&stage.mode!==mode)fit();
    },
    guide:msg=>ui?.playGuide(msg),bathTool:tool=>ui?.bathTool(tool),
    announce:msg=>ui?.announce(msg),hint:(msg,icon)=>ui?.hint(msg,icon),
    panel:()=>ui?.open||!!ui?.together?.match,controlsVisible:()=>ui?.showing||ui?.together?.live||ui?.install?.reserved(),railOpen:()=>ui?.showing&&!ui.open,change:()=>ui?.updateMemory(),fed:()=>ui?.fed()
  });
  const scene=new Scene(stage,game,art);
  const senses=new Senses({settings:m,
    onShake:strength=>{if(!ui?.open&&!ui?.together?.match&&m.motion)game.shake(strength)},
    onStatus:status=>ui?.refreshSensors(status),
    onCover:covered=>game.peek.sensor(covered),
    onLight:lux=>{if(lux<12)game.dim=.69;else if(lux>30)game.dim=0}
  });
  const active=new Set();
  let last,raf=0,nextSize=0,hiddenAt=0;
  function fit(){
    const w=innerWidth,h=innerHeight,portrait=h>w,small=!portrait&&h<610;
    const top=$(game.gameActive?'#modeBar':'#hud').getBoundingClientRect();
    const dock=$(game.mode==='bath'?'#bathTools':game.gameActive?'#gameTip':'#guide').getBoundingClientRect();
    const baseBottom=h-dock.top;
    const bottom=game.gameActive?baseBottom+5:ui?.tray?Math.max(h-$('#tray').offsetTop-11,baseBottom):baseBottom;
    const topInset=game.gameActive?top.bottom+8:small?Math.min(h*.13,top.bottom):portrait?top.bottom:Math.min(top.bottom,h*.123);
    const old=[stage.w,stage.h,stage.u,stage.floor];
    stage.fit(w,h,topInset,bottom,game.mode);
    if(old[0]!==w||old[1]!==h||old[2]!==stage.u||old[3]!==stage.floor||!scene.bg){
      game.x=stage.safe(game.x);
      game.air=min(game.air,stage.fly);
      if(game.action.name==='approach'||game.action.name==='skip'){
        game.action.treat.target=stage.safe(game.action.treat.target);
        game.action.init=stage.safe(game.action.init);
      }
      for(const treat of game.treats)treat.target=stage.safe(treat.target);
      if(game.ball){
        const b=game.ball;
        b.x=clamp(b.x,b.r-stage.half,stage.half-b.r);
        b.y=clamp(b.y,.18,stage.ceiling-b.r);
      }
      scene.resize();
      ui?.positionInvite();
    }
  }
  reflow=()=>{cancelAnimationFrame(nextSize);nextSize=requestAnimationFrame(fit)};
  ui=new UI(game,scene,senses,reflow,awake);
  const touch=$('#touch');
  const firstContact=()=>{
    ui.contact();awake.request();
    document.removeEventListener('pointerdown',firstContact,true);
    document.removeEventListener('keydown',firstContact,true);
  };
  document.addEventListener('pointerdown',firstContact,{capture:true,passive:true});
  document.addEventListener('keydown',firstContact,true);
  window.addEventListener('languagechange',()=>{if(m.lang==='auto')ui.setLanguage('auto')});
  // Chrome activates mouse on press and touchscreen on release.
  for(const e of ['pointerdown','pointerup','keydown','click'])window.addEventListener(e,()=>audio.unlock(),{capture:true,passive:true});
  function down(e) {
    if(e.button!==0||e.target!==e.currentTarget||ui.page==='selfie')return;
    const {x,y}=stage.point(e.clientX,e.clientY);
    e.preventDefault();
    // The part of the stage still visible around a tray or dialog stays
    // interactive. Never send a press through to a covered game control.
    const petOnly=!!ui.open;
    if(petOnly&&!game.hit(x,y)){ui.close(!!ui.page);return}
    if(!petOnly){
      ui.tuck();
      if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    }
    const tool=e.currentTarget.dataset.bath;
    if(tool?!game.bathTool(tool,x,y,e.pointerId):
       game.down(x,y,e.pointerId,petOnly,max(e.width,e.height))===false)return;
    active.add(e.pointerId);
    e.currentTarget.setPointerCapture(e.pointerId);
    if(game.touch||game.responding)touch.dataset.drag='1';
  }
  function move(e) {
    const {x,y}=stage.point(e.clientX,e.clientY);
    if(active.has(e.pointerId))game.drag(x,y,e.pointerId);
    else if(!active.size&&e.pointerType!=='touch'&&e.currentTarget===touch&&!ui.open){
      if(game.mode==='bath'&&(game.play.extra.targetAt(x,y)||!game.hit(x,y)))return;
      game.look(x,y);
    }
  }
  function up(e,cancel=false) {
    if(!active.delete(e.pointerId))return;
    if(!active.size)delete touch.dataset.drag;
    const {x,y}=stage.point(e.clientX,e.clientY);
    game.up(x,y,cancel,e.pointerId);
  }
  function cancelGestures(){
    for(const id of active)game.up(0,0,true,id);
    active.clear();game.peek.reset();delete touch.dataset.drag;
  }
  ui.cancelGestures=cancelGestures;
  for(const surface of [touch,ui.curtain,...document.querySelectorAll('[data-bath]')]){
    surface.addEventListener('pointerdown',down);
    surface.addEventListener('pointermove',move);
    surface.addEventListener('pointerup',e=>up(e));
    surface.addEventListener('pointercancel',e=>up(e,true));
    surface.addEventListener('lostpointercapture',e=>up(e,true));
  }
  window.addEventListener('blur',cancelGestures);
  touch.addEventListener('contextmenu',e=>e.preventDefault());
  touch.addEventListener('dragstart',e=>e.preventDefault());
  window.addEventListener('resize',reflow);
  screen.orientation.addEventListener('change',reflow);
  await document.fonts.ready;fit();
  ui.together.fromURL();
  let lastDraw=0;
  function frame(t){
    if(document.hidden)return;
    const gap=t-last;
    const dt=last===undefined?1/60:min(.22,max(.0001,gap*.001));
    last=t;
    // The camera borrows the pet renderer. Freeze play, timers and the
    // hidden garden so there is only one 3D draw per preview frame.
    if(ui.page==='selfie'){
      ui.selfie.frame(t,dt);
      raf=requestAnimationFrame(frame);
      return;
    }
    senses.cover.frame(t);
    // Dance choreography samples the audio clock. Compute one pose per frame
    // while grounded. Keep the fine physics steps for jumps, tosses and games.
    // Resting, breathing and bath water have their own damping. They need
    // fewer substeps than a throw or jump when the screen runs below 54 Hz.
    const quiet=!game.air&&!game.touch&&!game.responding&&!game.treats.length&&
      (game.name==='idle'||game.name==='nap'||game.name==='phone'||game.mode==='bath');
    const steps=game.performing&&!game.air&&!game.touch?1:Math.ceil(dt*(quiet?24:54));
    for(let i=0;i<steps;i++)game.step(dt/steps);
    ui.prompt();
    // Menus cover the playfield. Keep audio, timers and touch processing
    // live, but don't pay for a full 3D render behind the blur every frame.
    const lost=document.body.classList.contains('lost');
    if(ui.page||lost)scene.quality.reset();
    else if(scene.quality.sample(gap))scene.fitLayers();
    if(!lost&&(!ui.page||t-lastDraw>=32)){
      lastDraw=t;scene.draw();
      ui.together.frame(t);
    }
    raf=requestAnimationFrame(frame);
  }
  function refreshSave(){
    const prev={...m};
    if(!syncMemory(m))return;
    if(prev.music!==m.music)audio.setMusic(m.music,game.action.time);
    if(prev.lang!==m.lang)ui.setLanguage(m.lang,false);
    else {
      ui.updateMemory(false);
      if(ui.page==='settings'){
        const input=document.querySelector('#language');
        if(input)input.value=m.lang;
        ui.refreshSwitches();
      }
    }
    if(!document.hidden){
      if(prev.awake!==m.awake)awake.request();
      if(prev.motion!==m.motion||prev.light!==m.light)senses.start();
    }
  }
  window.addEventListener('storage',e=>{if(e.key===memoryKey)refreshSave()});
  window.addEventListener('pageshow',refreshSave);
  function lifecycle(){
    const hidden=document.hidden;
    cancelAnimationFrame(raf);last=undefined;
    if(hidden){
      hiddenAt=Date.now();
      ui.together.suspend();
      ui.selfie.pause();
      cancelGestures();
      senses.stop();awake.release();saveMemory(m);
    }else{
      refreshSave();
      if(hiddenAt)game.resume(Math.max(0,Date.now()-hiddenAt)/1000);
      hiddenAt=0;
      awake.request();senses.start();raf=requestAnimationFrame(frame);
    }
    audio.suspend(hidden);
  }
  document.addEventListener('visibilitychange',lifecycle);
  window.addEventListener('pagehide',()=>{ui.together.suspend(true);ui.selfie.pause();awake.release();saveMemory(m)});
  window.addEventListener('pageshow',()=>awake.request());
  lifecycle();
  $('#boot').hidden=true;
  document.body.dataset.ready='true';
  if(typeof __TEST__!=='undefined'&&__TEST__)window.__crest={game,scene,stage,ui,senses,audio,fit,awake};
}
init().catch(error=>{
  console.error(error);
  $('.jumpingDots').hidden=true;
  $('#bootMsg').textContent=tr(error.message?.includes('WebGL')?
    'Crest needs WebGL 2. Open in the latest Chrome with graphics acceleration enabled.':
    'Crest couldn’t start. Reopen this page in the latest Chrome.');
});
