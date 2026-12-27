import {RenderQuality,modestDevice,skyScale} from './quality.js';
import {Puppet} from './puppet.js';
import {mouthPoint} from './mouth.js';
import {solveRig} from './rig.js';
import {PI,TAU,sin,cos,min,max,ramp,mix,clamp} from './math.js';
import {sticker,sparkle,shadow,oval} from './effects.js';
import {landscape,daylight,ornaments} from './sky.js';
import {playView,trampoline} from './play-view.js';
import {behindTub} from './bath-view.js';
import {paintCall} from './phone-view.js';
import {companionToy} from './companion.js';
import {paintButterfly} from './butterfly-view.js';
import {dreamFrame} from './dreams.js';
import {favourite} from './memory.js';

function film(canvas,w,h,dpr){
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);return c;
}
// The static sky is much larger than the effects layer on high-DPI phones.
// Cache it at the layer's actual pixel dimensions for a single opaque blit.
function scaledSky(sky,{width,height}){
  const c=document.createElement('canvas');
  c.width=width;c.height=height;
  const ctx=c.getContext('2d',{alpha:false});
  ctx.imageSmoothingQuality='medium';
  ctx.drawImage(sky,0,0,width,height);
  return c;
}
// A short palette lets the shadow cool with the sky while keeping the
// soft shadow sprite cache bounded, even across interrupted fades.
const shadowTints=['#833155','#783055','#6c2d56','#612b56','#562a56','#4a2856','#3f2657','#332457','#282257'];
function drawShadow(c,s,game,simple=false){
  const u=s.u*game.petScale,p=game.pose,X=s.px(game.shownX),Y=s.py(game.pathY);
  const air=max(0,p.air);
  const ink=shadowTints[Math.round(p.night*(shadowTints.length-1))];
  // Three penumbrae, each following its own contact point.
  const up=max(0,(p.bodyY+.017-p.height)*(1-p.resting)+air);
  if(simple){
    const drums=p.hits?p.instrumentScale:0;
    const strength=1/(1+up*1.65);
    c.globalAlpha=.182*strength;
    oval(c,X+.05*u,Y+.026*u,u*(1.09+.41*drums+.14*up),u*(.128+.056*up),ink);
    c.globalAlpha=1;
    return;
  }
  if(p.friend&&p.collect<.82)shadow(c,X+p.friend.x*u,Y,.437*u,.094*u,.43*p.plush*(1-ramp(.418,.824,p.collect)),ink);
  const footprint=1/(1+up*2.39);
  shadow(c,X+u*(.128+up*.125),Y+.041*u,(1.585+.448*up)*u,(.311+.179*up)*u,.218/(1+up*.98),ink);
  shadow(c,X+p.bend*u*.61,Y+.017*u,(1.067+.68*up)*u,(.132+.133*up)*u,.282*footprint,ink);
  shadow(c,X+p.bend*u*.73,Y+.001*u,.753*u,(.074+.225*up)*u,.295*footprint**3,ink);
  for(let i=0;i<2;i++) {
    const [x,y,z]=p.feet[i],shape=p.footShape[i];
    const height=max(0,air+y-shape.height);
    const center=X+u*(x*cos(p.spin)+z*sin(p.spin));
    const a=1/(1+height*4.33);
    const cy=Y+u*(.033*z*cos(p.spin)-.02*x*sin(p.spin));
    shadow(c,center+.031*u,cy,(1.38*shape.xRadius+.31*height)*u,(.091+.12*height)*u,.276*a,ink);
    shadow(c,center,cy,(.74*shape.xRadius+.162*height)*u,(.042+.063*height)*u,.283*a**3,ink);
  }
  for(let i=0;i<game.treats.length;i++){
    const food=game.candyPosition(i);
    if(!food||food.attach>.3)continue;
    shadow(c,s.px(food.x),Y+u*.036,u*(.19+food.y*.087),u*(.045+.018*food.y),.315/(1+food.y*1.6),ink);
  }
  if(game.ball){
    const b=game.ball,ht=max(0,b.y-b.r);
    shadow(c,s.px(b.x),Y+.04*u,u*(.322+.119*ht),u*(.066+.052*ht),.426/(1+ht*2.13),ink);
  }
}

// Mirror the just-rendered WebGL canvas, including this frame's costume,
// eyes and hand. One small copy, no second 3D draw or camera access.
function reflection(c,scene,b){
  const src=scene.glass,cam=scene.pet.camera,k=src.width/(cam.right-cam.left);
  c.save();
  c.beginPath();c.arc(0,0,.897,0,TAU);c.clip();
  c.globalAlpha*=.78*b.reflection;
  c.scale(-1,1);
  c.drawImage(src,(-1.43-cam.left)*k,(cam.top-2.734)*k,2.86*k,2.86*k,-1.035,-.921,2.07,2.07);
  c.restore();
}
// The glass and glints do not move relative to one another. Keep the
// reflected pet live underneath, and share one sprite between bubbles.
let soapFilm;
function bubbleArt(){
  const tile=document.createElement('canvas');
  tile.width=tile.height=320;
  const c=tile.getContext('2d');c.translate(160,160);c.scale(155,155);
  const gr=c.createRadialGradient(.088,.037,.14,0,0,1.005);
  for(const [pos,col] of [[0,'#b3f5ff14'],[.56,'#9b95ff30'],[.72,'#78cbff51'],[.88,'#fff5efa2'],[.961,'#7ae8f0da'],[1,'#da9cffca']])gr.addColorStop(pos,col);
  oval(c,0,0,1,1,gr);
  c.lineWidth=.043;c.strokeStyle='#fffbec';c.stroke();
  c.lineWidth=.098;c.strokeStyle='#ffd2f7';c.lineCap='round';
  c.beginPath();c.arc(0,0,.891,3.682,5.627);c.stroke();
  c.strokeStyle='#aefff1';c.beginPath();c.arc(0,0,.892,.327,2.1);c.stroke();
  oval(c,-.369,-.555,.266,.12,'#fffef9',-.54);
  oval(c,.357,-.652,.093,.092,'#fffef9');
  sparkle(c,.558,.567,.104,'#fff');
  return tile;
}
function bubbles(c,g,s,scene) {
  for(const b of g.bubbles){
    const x=s.px(b.x),y=s.py(b.y),r=b.r*s.u*ramp(0,.27,b.age);
    if(r<.1||b.opacity===0)continue;
    const fade=b.opacity??1;
    if(fade<1){c.save();c.globalAlpha*=fade}
    if(b.reflection){
      c.save();c.translate(x,y);c.scale(r,r);
      reflection(c,scene,b);
      c.restore();
    }
    const half=r*160/155;
    c.drawImage(soapFilm??=bubbleArt(),x-half,y-half,half*2,half*2);
    if(fade<1)c.restore();
  }
}

function sweets(c,game,s,model,art) {
  for(let i=game.treats.length-1;i>=0;i--){
    const t=game.treats[i],p=game.candyPosition(i);if(!p)continue;
    let {x,y,angle,size,attach}=p;
    const k=s.u;
    if(attach>0){
      const hands=model.project('catch'),mouth=mouthPoint(game);
      const biting=p.mouth||0;
      x=mix(x,mix(game.shownX+hands.x,mouth.x,biting),attach);
      y=mix(y,mix(game.pathY+game.pose.air+hands.y+.082,mouth.y,biting),attach);
    }
    const px=s.px(x),py=s.py(y);
    c.save();
    const scale=t.kind==='sweet'?1.113:.876;
    const alpha=attach*.827;
    if(attach>0)shadow(c,px,py+.036*k,size*scale*k*.541,size*k*.393,alpha*.374,'#251636');
    const start=ramp(0,.12,t.time);
    sticker(c,art[t.kind],px,py,size*scale*k*start,angle+(game.calm?0:.146*sin(game.clock*4)));
    c.restore();
  }
}
// Dream bubbles have no hit target. Each
// disappears immediately on waking, even with reduced motion enabled.
function dreamBubble(c,g,s,art){
  const a=g.action,frame=dreamFrame(a);
  if(!frame||!art[frame.art])return;
  const {weight:w,art:id,event,t,later}=frame;
  const sway=g.calm?0:sin(t*3);
  const x=s.px(g.shownX),y=s.py(2.369),u=s.u;
  const cx=clamp(x-a.side*.682*u,.57*u,s.w-.57*u),cy=max(.65*u,y-(.417+.024*sway)*u);
  c.save();
  c.translate(cx,cy);c.scale(u,u);
  const tint='#fff9ffed';
  for(let i=0;i<2;i++){
    const r=(.051+i*.035)*ramp(0,.231,t+.051-i*.151)*w;
    oval(c,a.side*(.351-i*.111),.586-i*.141,r,r,tint);
  }
  c.scale(.69+.31*w,.69+.31*w);c.globalAlpha=w;
  oval(c,0,.042,.469,.358,'#5d377b4d');
  oval(c,0,0,.469,.358,tint);
  oval(c,-.166,-.226,.114,.036,'#ffffff',-.36);
  c.save();c.beginPath();c.ellipse(0,0,.454,.341,0,0,TAU);c.clip();
  const hop=g.calm?.5:Math.abs(sin(t*4.86));
  const pos=g.calm?0:sin(t*3.1)*.125;
  if(event==='bounce'){
    sticker(c,art.trampoline,0,.103,.461);
    sticker(c,art.heart,pos,-.057-.149*hop,.193,.131*sway);
  }else if(event==='bath'){
    sticker(c,art.duck,pos,.063-.074*hop,.442,.165*sway);
    sticker(c,art.bubbles,.162-pos,-.093-.05*hop,.246,.089*sway);
  }else if(event==='cups'){
    sticker(c,art.star,0,.117,.208,.07*sway);
    sticker(c,art.cup,0,.019-.181*hop,.397,.111*sway);
  }else if(event==='sing'){
    sticker(c,art.dance,-.114,.033-.05*hop,.351,.149*sway);
    sticker(c,art.heart,.145,-.057,.201+.057*hop,-.141*sway);
  }else{
    const height=event==='ball'?.171:.119;
    sticker(c,art[id],pos,.073-height*hop,.474,.129*sway+pos);
    if(later)sticker(c,art.heart,-.212-pos,.114,.117+.056*hop);
  }
  c.restore();
  sparkle(c,.37,-.188,.103,'#fff2a1');
  c.restore();
}
function danceLights(c,g,s,lights){
  if(g.calm)return;
  const {song,beat,intensity}=g.jam;
  const t=beat*.5,e=ramp(0,.7,t)*(.56+.44*intensity);
  const techno=g.jam.song==='techno',full=lights==='full',low=lights==='low';
  if(techno){
    c.save();c.globalAlpha=e;
    if(full){
      const bg=c.createLinearGradient(0,0,0,s.h);
      bg.addColorStop(0,'#2c165fe0');bg.addColorStop(.58,'#671773ac');bg.addColorStop(1,'#291772cf');
      c.fillStyle=bg;
    }else c.fillStyle='#45156bc1';
    c.fillRect(0,0,s.w,s.h);
    // Add each beam colour in three passes. 'screen' reads the full
    // destination for every stroke on some Android canvas implementations.
    if(!low)c.globalCompositeOperation='lighter';
    for(const dir of [-1,1]){
      const x=s.cx+dir*s.w*.458,y=s.floor-.27*s.u;
      c.beginPath();
      for(let i=-2;i<=2;i+=low?2:1){
        const end=x-dir*s.w*(.426+i*.227+.351*sin(t*1.28+dir*.521+i*.466)+.29*g.flourish);
        c.moveTo(x,y);c.lineTo(end,0);
      }
      c.strokeStyle=dir>0?'#29ffe9':'#ff73da';
      const strokes=full?[[.096,.059],[.031,.221],[.009,.72]]:low?[[.022,.86]]:[[.041,.19],[.013,.84]];
      for(const [width,alpha] of strokes){
        c.lineWidth=s.u*width;c.globalAlpha=e*alpha;c.stroke();
      }
      if(full)shadow(c,x,y,.81*s.u,.164*s.u,.71,dir>0?'#70fff1':'#ff8bdf');
    }
    c.restore();
  }
  if(low&&techno)return;
  c.save();
  if(!low){
    c.globalAlpha=e*(.145+.035*sin(t*TAU*2));c.fillStyle='#be72ed';c.fillRect(0,0,s.w,s.h);
  }
  for(const i of [-1,1]){
    c.save();c.globalAlpha=.44*e;
    const u=s.u,x=s.cx+i*(.29*s.w),f=s.floor;
    const dx=(-i*.19*s.w)+sin(t*PI+i*.475)*u*(.29+.99*intensity);
    const col=song==='pretender'?(i>0?'#aff7ff':'#bccaff'):
      song==='adios'?(i>0?'#d2afff':'#ffc89d'):i>0?'#abfff9':'#fff79d';
    if(low)c.fillStyle=col+'76';
    else{
      const gradient=c.createLinearGradient(x,0,x+dx,f);
      gradient.addColorStop(0,col+'00');gradient.addColorStop(1,col+'cf');
      c.fillStyle=gradient;
    }
    c.beginPath();c.moveTo(x-u*.095,0);c.lineTo(x+u*.095,0);
    c.lineTo(x+dx+.792*u,f);c.lineTo(x+dx-.792*u,f);c.closePath();c.fill();
    if(full)shadow(c,x+dx,f,1.39*u,u*.259,.421,col);
    c.restore();
  }
  c.restore();
}

export class Scene {
  constructor(stage,game,art) {
    this.stage=stage;this.art=art;this.game=game;
    this.sky=document.querySelector('#sky');
    this.glass=document.querySelector('#pet');
    this.fxCanvas=document.querySelector('#fg');this.bgCanvas=document.querySelector('#bg');
    const modest=modestDevice(navigator);
    this.pet=new Puppet(this.glass,{modest});
    this.lite=this.pet.lite;
    this.quality=new RenderQuality(this.lite||navigator.deviceMemory<=2?2:modest?1:0);
    this.glass.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      document.body.classList.add('lost');
      game.sound.suspend(true);
    });
    this.glass.addEventListener('webglcontextrestored',()=>{
      document.body.classList.remove('lost');
      game.sound.suspend(document.hidden);
      this.resize();
    });
    this.night=0;
  }
  fitPet(){
    const {pet,fibres}=this.quality.settings;
    const {u}=this.stage;
    const resolution=this.lite?min(1.47,164/u,pet):min(pet,max(1.28,this.dpr));
    this.pet.resize(u,resolution,fibres,this.quality.level);
  }
  fitLayers(){
    // Keep scene coordinates and the static landscape independent of quality.
    const {w,h}=this.stage,{background,foreground}=this.quality.settings;
    this.bg=film(this.bgCanvas,w,h,min(this.dpr,background));
    const bath=this.stage.mode==='bath'&&this.quality.settings.singleLayer;
    this.fg=film(this.fxCanvas,w,h,min(this.dpr,foreground*(bath?.84:1)));
    this.fgDirty=false;
    this.stageJam=this.stageDay=this.stageDark=this.lastScene=null;
    // At low quality the sun, moon and cloud mask are still moving
    // every frame. Paint them at the resolution of the receiving layer.
    const scale=skyScale(this.dpr,this.quality.settings);
    if(this.daylight&&this.lightScale!==scale){
      const old=this.daylight.canvas;
      this.daylight=daylight(this.stage,this.art,scale);
      old.replaceWith(this.daylight.canvas);
    }
    this.lightScale=scale;
    this.game.fx.density=this.quality.settings.particles;
    document.body.classList.toggle('lean',this.quality.level>=2);
    this.fitPet();
  }
  resize(){
    const {w,h}=this.stage;
    cancelIdleCallback(this.preparing);
    this.daylight=null;
    this.dpr=min(window.devicePixelRatio||1,2.3,Math.sqrt(2950000/(w*h)));
    this.fitLayers();
    const day=landscape(this.stage,this.art,this.dpr,false);
    day.className='skyday';this.day=day;
    this.daylight=daylight(this.stage,this.art,this.lightScale);
    this.dark=null;this.night=0;this.sky.replaceChildren(day,this.daylight.canvas);
    this.quality.reset();
    this.draw();
    if(this.stage.mode==='home')this.prepareBedtime();
  }
  nightSky(){
    if(this.dark)return;
    // On compact graphics the static night is composited into an even
    // smaller effects layer. Keep its texture close to display resolution.
    const scale=this.quality.level>=3||this.lite?min(1.25,this.dpr):this.dpr;
    this.dark=landscape(this.stage,this.art,scale,true);
    this.dark.className='skynight';this.dark.style.opacity='0';
    this.day.after(this.dark);
  }
  prepareBedtime(){
    // Never bake a plush or paint the stars on the first frame of a
    // reach if Chrome gave us spare time earlier. Each job gets its own
    // idle slot, and a resize discards work for the previous viewport.
    const jobs=[
      ()=>this.pet.preparePlush(favourite(this.game.memory)),
      ()=>this.nightSky(),
      ()=>{if(this.quality.settings.singleLayer)this.stageDark??=scaledSky(this.dark,this.bgCanvas)}
    ];
    const next=()=>{
      if(this.stage.mode!=='home')return;
      jobs.shift()();
      if(jobs.length)this.preparing=requestIdleCallback(next);
    };
    this.preparing=requestIdleCallback(next);
  }
  stageEffects(c){
    const g=this.game;
    this.daylight.draw(c);
    danceLights(c,g,this.stage,this.quality.settings.lights);
    drawShadow(c,this.stage,g,true);
    g.fx.paint(c,'all');
  }
  drawStage(){
    const g=this.game;
    // Keep posing the pet and instruments on every frame. Reuse background
    // effects briefly between taps, never across a song or quality change.
    if(this.stageJam===g.jam&&this.stageFlash===g.jam.lastFlash&&
       g.clock-this.stageTime<.053&&g.calm===this.stageCalm)return;
    this.stageCalm=g.calm;
    this.stageJam=g.jam;
    this.stageFlash=g.jam.lastFlash;
    this.stageTime=g.clock;
    this.paintSky();
    this.stageEffects(this.bg);
  }
  paintSky(){
    const c=this.bg;
    c.save();c.resetTransform();
    c.drawImage(this.stageDay??=scaledSky(this.day,this.bgCanvas),0,0);
    if(this.dark&&this.night>.001){
      c.globalAlpha=this.night;
      c.drawImage(this.stageDark??=scaledSky(this.dark,this.bgCanvas),0,0);
    }
    c.restore();
  }
  // At the two lightest settings, keep the full landscape in the
  // background canvas. Never delay the pet, a moving toy or a sky fade.
  drawGarden(c,compact,toy){
    const g=this.game,s=this.stage,p=g.pose;
    const {lights,shadow:style}=this.quality.settings;
    const simple=style==='simple',bath=g.play?.mode==='bath';
    if(compact){
      const old=this.lastScene;
      if(old&&old.action===g.action&&old.play===g.play&&old.night===p.night&&old.calm===g.calm&&
        !g.performing&&g.mode!=='bounce'&&
        Math.abs(g.shownX-old.x)<.036&&Math.abs(p.air-old.y)<.058&&
        (bath||g.clock-old.time<.073))return;
      this.lastScene={action:g.action,play:g.play,night:p.night,calm:g.calm,
        time:g.clock,x:g.shownX,y:p.air};
      this.paintSky();
      this.daylight.draw(c);
    }else if(c===this.bg)c.clearRect(0,0,s.w,s.h);
    if(lights!=='low'||!g.performing)ornaments(c,s,this.art,g);
    if(g.performing)danceLights(c,g,s,lights);
    if(g.play?.mode==='bounce')trampoline(c,g,s);
    if(bath)behindTub(c,g,s,simple);
    else drawShadow(c,s,g,simple);
    if(g.asleep)dreamBubble(c,g,s,this.art);
    if(p.hits&&!simple)shadow(c,s.px(g.shownX),s.floor+.036*s.u,1.817*s.u,.256*s.u,.519*p.instrumentScale,'#612852');
    if(!simple&&toy&&!toy.held&&toy.art!=='bubble'&&toy.size>.02)shadow(c,s.px(toy.x),s.floor+.062*s.u,toy.size*s.u*.744,s.u*.117,.278/(1+toy.y*.526));
  }
  draw(){
    const g=this.game,s=this.stage,{w,h,u}=s,p=g.pose;
    if(!p.arms)solveRig(p);
    if(p.night>0)this.nightSky();
    if(this.dark&&this.night!==p.night) {
      this.night=p.night;this.dark.style.opacity=p.night.toFixed(3);
    }
    this.daylight.paint(p.night,g.calm);
    const {singleLayer=false}=this.quality.settings;
    const compactStage=g.performing&&!g.treats.length&&!!singleLayer;
    if(this.sky.hidden!==singleLayer)this.sky.hidden=singleLayer;
    if(this.fxCanvas.hidden!==compactStage)this.fxCanvas.hidden=compactStage;
    this.pet.place(s.px(g.shownX),s.py(p.air+g.pathY),u);
    this.pet.draw(p);
    if(compactStage){this.lastScene=null;return this.drawStage()}
    this.stageJam=null;
    const toy=companionToy(g);
    this.drawGarden(this.bg,singleLayer,toy);
    const c=this.fg;
    if(this.fgDirty)c.clearRect(0,0,w,h);
    if(g.performing)g.fx.paint(this.bg,singleLayer?'all':'behind');
    this.fgDirty=!!(g.name==='butterfly'||g.action.call||g.hangup||g.gameActive||toy||g.treats.length||g.ball||g.bubbles.length||g.fx.list.length);
    if(!this.fgDirty)return;
    if(g.action.call||g.hangup)paintCall(c,g);
    if(g.gameActive)playView(c,g,s,this.art);
    if(toy&&toy.size>.005){
      const x=s.px(toy.x),y=s.py(toy.y),size=toy.size*u;
      if(toy.art==='bubble'){
        bubbles(c,{bubbles:[{x:toy.x,y:toy.y,r:toy.size*.5,age:1,reflection:toy.reflection,opacity:toy.opacity}]},s,this);
      }else{
        if(toy.held)shadow(c,x+.026*u,y+.082*u,size*.563,size*.438,.421,'#241739');
        sticker(c,this.art[toy.art],x,y,size,toy.angle);
      }
    }
    sweets(c,g,s,this.pet,this.art);
    if(g.name==='butterfly')paintButterfly(c,g);
    if(g.ball){
      const b=g.ball;
      sticker(c,this.art.ball,s.px(b.x),s.py(b.y),b.r*2.335*u,b.spin);
    }
    if(g.bubbles.length)bubbles(c,g,s,this);
    if(!g.performing||!singleLayer)g.fx.paint(c,g.performing?'front':'all');
  }
  // Sample the game layers immediately after drawing WebGL. This never
  // reads the page, the pairing UI, camera previews or a remote video.
  shareFrame(ctx){
    const {w,h,u}=this.stage,g=this.game;
    if(!this.sky.hidden){
      ctx.drawImage(this.day,0,0,w,h);
      if(this.dark&&this.night>.001){
        ctx.globalAlpha=this.night;ctx.drawImage(this.dark,0,0,w,h);ctx.globalAlpha=1;
      }
      this.daylight.draw(ctx);
    }
    ctx.drawImage(this.bgCanvas,0,0,w,h);
    const x=this.stage.px(g.shownX),y=this.stage.py(g.pose.air+g.pathY);
    const {left,top,right,bottom}=this.pet.camera;
    ctx.drawImage(this.glass,x+left*u,y-top*u,(right-left)*u,(top-bottom)*u);
    if(!this.fxCanvas.hidden)ctx.drawImage(this.fxCanvas,0,0,w,h);
  }
  photo(){
    // Capture only the world, without controls or personal device information.
    const {w,h,u}=this.stage,g=this.game;
    const extra=min(2.55,2400/max(w,h));
    const c=document.createElement('canvas'),ctx=film(c,w,h,extra);
    const x=this.stage.px(g.shownX),y=this.stage.py(g.pose.air+g.pathY);
    ctx.drawImage(this.day,0,0,w,h);
    if(this.dark&&this.night>.001){
      ctx.globalAlpha=this.night;ctx.drawImage(this.dark,0,0,w,h);ctx.globalAlpha=1;
    }
    if(this.stageJam&&this.stageJam===g.jam)this.stageEffects(ctx);
    else {
      this.daylight.draw(ctx);
      if(g.mode==='bath'){
        ornaments(ctx,this.stage,this.art,g);
        behindTub(ctx,g,this.stage,false);
      }else if(this.lastScene){
        this.drawGarden(ctx,false,companionToy(g));
        if(g.performing)g.fx.paint(ctx,'all');
      }else ctx.drawImage(this.bgCanvas,0,0,w,h);
    }
    this.pet.resize(u,max(2.27,extra));
    this.pet.draw(g.pose);
    const {left,top,right,bottom}=this.pet.camera;
    ctx.drawImage(this.glass,x+left*u,y-top*u,(right-left)*u,(top-bottom)*u);
    if(g.mode==='bath'){
      playView(ctx,g,this.stage,this.art,true);
      g.fx.paint(ctx,'all');
    }else if(!this.stageJam)ctx.drawImage(this.fxCanvas,0,0,w,h);
    this.fitPet();
    this.pet.draw(g.pose);
    this.quality.reset();
    return c;
  }
}
