import {FaceCamera} from './face-camera.js';
import {CameraTurn,cameraFrame,cameraPointer} from './camera-turn.js';
import {compose,frameSize,initialSpot,reframeSpot,trackFaces,withinFrame} from './framing.js';
import {SelfieView,previewFrame} from './selfie-view.js';
import {poses} from './selfie-pose.js';
import {tr} from './lang.js';
import {abs,damp,hypot,max,min,ramp,sin} from './math.js';

const blocked='Allow camera access in Chrome’s site settings, then try again.';
const cameraError='Couldn’t open the camera. Try again.';
const paused='Camera paused. Tap to start again.';
const hint='Drag to move · Pinch to resize';
const stop=stream=>stream?.getTracks().forEach(track=>track.stop());

// Chrome can drop the compatibility click immediately after dragging
// the camera preview. Activate once on a completed, in-bounds touch and
// leave mouse, keyboard and accessibility activation on the native button.
function bindCameraTaps(controls,stage){
  let press=null;
  const cancel=()=>{press=null};
  const matches=finger=>press&&finger.identifier===press.id&&hypot(finger.clientX-press.x,finger.clientY-press.y)<=14;
  // A second finger can land in the preview during a pinch.
  stage.addEventListener('touchstart',cancel,{passive:true});
  controls.addEventListener('touchstart',e=>{
    const button=e.target.closest('button');
    const finger=e.touches[0];
    press=e.touches.length===1&&button&&!button.disabled
      ?{button,id:finger.identifier,x:finger.clientX,y:finger.clientY}:null;
  },{passive:true});
  controls.addEventListener('touchmove',e=>{
    if(e.touches.length!==1||!matches(e.touches[0]))cancel();
  },{passive:true});
  controls.addEventListener('touchcancel',cancel);
  controls.addEventListener('touchend',e=>{
    const finger=e.changedTouches[0],button=matches(finger)&&press.button;
    cancel();
    if(!e.cancelable||!e.target.closest('button'))return;
    e.preventDefault();
    if(!button||e.touches.length||button.disabled)return;
    const end=document.elementFromPoint(finger.clientX,finger.clientY);
    if(end?.closest('button')===button)button.click();
  },{passive:false});
}

function message(error){
  if(['NotAllowedError','SecurityError'].includes(error?.name))return blocked;
  if(error?.name==='NotFoundError')return 'No camera found on this device.';
  if(['NotReadableError','AbortError'].includes(error?.name))return 'Close other apps using your camera and try again.';
  return cameraError;
}

export class Selfie{
  constructor(ui,icon){
    this.ui=ui;this.icon=icon;this.audio=ui.audio;
    this.session=0;this.pointers=new Map();
    this.rotation=new CameraTurn();
    this.rotate=()=>{
      if(!this.view)return;
      this.orientation(performance.now(),true);
    };
    this.pose=0;this.timer=false;
  }
  open(){
    const ui=this.ui,icon=this.icon;
    if(ui.page!=='photo')return;
    ui.cancelGestures();ui.photo=null;
    ui.navigate('selfie','Selfie with Crest');
    if(ui.game.performing){
      this.audio.setScene('day');
    }
    const root=this.root=ui.content;
    root.innerHTML=`
      <div id="viewPort">
        <div id="photoStage" tabindex="0" role="group">
          <video autoplay muted playsinline disablepictureinpicture disableremoteplayback></video>
          <div id="frozen"></div>
          <b id="countdown" role="status" hidden></b>
        </div>
        <div id="cameraNotice" role="status">
          <canvas id="photoPet" aria-hidden="true"></canvas>
          <strong></strong>
          <button data-camera="retry" class="primary" data-caption="Retry">${icon('reload')}<span></span></button>
          <button data-camera="back" class="pill" data-caption="Snapshot">${icon('camera')}<span></span></button>
        </div>
      </div>
      <div id="cameraControls">
        <div id="cameraHint" role="status"></div>
        <div id="photoPoses" role="group">
          ${poses.map((name,i)=>`<button data-pose="${i}" data-caption="${name}"><canvas width="140" height="140"></canvas><span></span></button>`).join('')}
        </div>
        <div id="shutterRow">
          <button data-camera="timer" data-caption="Timer">${icon('timer')}<span></span></button>
          <button data-camera="retake" data-caption="Retake" hidden>${icon('reload')}<span></span></button>
          <button id="shutter" data-camera="snap" disabled>${icon('camera')}</button>
          <button data-camera="save" class="primary" data-caption="Save" hidden>${icon('download')}<span></span></button>
          <button data-camera="auto" data-caption="Auto">${icon('auto')}<span></span></button>
        </div>
      </div>`;
    this.$=s=>this.root.querySelector(s);
    this.button=name=>this.$('[data-camera="'+name+'"]');
    this.video=this.$('video');this.video.muted=true;
    this.notice=this.$('#cameraNotice');
    this.stage=this.$('#photoStage');
    this.count=this.$('#countdown');
    this.view=new SelfieView(ui.scene,this.$('#photoPet'));
    this.view.swatches(root.querySelectorAll('[data-pose] canvas'));
    bindCameraTaps(this.$('#cameraControls'),this.stage);
    this.stage.addEventListener('pointerdown',e=>this.down(e));
    this.stage.addEventListener('pointermove',e=>this.move(e));
    for(const ev of ['pointerup','pointercancel','lostpointercapture']){
      this.stage.addEventListener(ev,e=>this.up(e));
    }
    this.stage.addEventListener('contextmenu',e=>e.preventDefault());
    this.video.addEventListener('resize',this.rotate);
    screen.orientation.addEventListener('change',this.rotate);
    window.addEventListener('resize',this.rotate);
    this.observer=new ResizeObserver(()=>this.layout());
    this.observer.observe(this.$('#viewPort'));
    this.rotate();
    this.start();
  }
  translate(){
    this.ui.dialog.querySelector('h2').textContent=tr(this.state==='review'?'Your selfie':'Selfie with Crest');
    for(const el of this.root.querySelectorAll('[data-caption]')){
      el.querySelector('span').textContent=tr(el.dataset.caption);
    }
    for(const [el,label] of [[this.stage,'Move Crest'],[this.$('#photoPoses'),'Choose a pose'],
      [this.button('auto'),'Find a spot for Crest'],[this.button('timer'),'3-second timer'],
      [this.button('snap'),this.deadline?'Cancel timer':'Take selfie']]){
      el.setAttribute('aria-label',tr(label));el.title=tr(label);
    }
    if(this.timer)this.button('timer').querySelector('span').textContent='3 s';
    this.$('#cameraNotice strong').textContent=tr(this.reason||'Starting camera…');
    this.$('#cameraHint').textContent=tr(this.caption||hint);
  }
  setState(state,reason){
    this.state=state;this.reason=reason;
    const review=state==='review',waiting=state==='opening'||state==='error';
    this.ui.dialog.dataset.camera=state;
    const layer=this.view.layer;
    if(waiting&&layer.parentNode!==this.notice)this.notice.prepend(layer);
    else if(!waiting&&layer.parentNode!==this.stage)this.stage.insertBefore(layer,this.count);
    this.stage.hidden=!this.dims||waiting;
    this.notice.hidden=!waiting;
    this.button('retry').hidden=state!=='error';
    this.button('back').hidden=state!=='error';
    this.$('#cameraControls').hidden=state==='error';
    this.button('timer').hidden=this.button('snap').hidden=review;
    this.button('retake').hidden=this.button('save').hidden=!review;
    this.button('snap').disabled=state!=='live';
    this.button('snap').classList.toggle('cancel',!!this.deadline);
    this.caption=waiting?'Only on this device':state==='capturing'?'Preparing your photo…':hint;
    this.controls();
    this.translate();
    this.layout();this.dirty=true;
    if(waiting)this.frame(performance.now(),0);
  }
  controls(){
    const enabled=this.state==='live'||this.state==='review';
    const lock=!enabled||!!this.deadline;
    this.button('timer').disabled=lock;
    this.button('timer').setAttribute('aria-pressed',String(this.timer));
    this.button('auto').setAttribute('aria-pressed',String(!this.manual));
    this.button('auto').disabled=lock;
    for(const el of this.root.querySelectorAll('[data-pose]')){
      el.disabled=lock;el.setAttribute('aria-pressed',String(+el.dataset.pose===this.pose));
    }
  }
  async start(){
    this.reset();
    const session=this.session;
    this.setState('opening');
    if(document.hidden)return this.pause();
    if(!navigator.mediaDevices?.getUserMedia){
      this.fail('Open Crest in Chrome over HTTPS to use the camera.');return;
    }
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{
        facingMode:{ideal:'user'},width:{ideal:1920},height:{ideal:1440},frameRate:{ideal:30},resizeMode:'none'
      }});
      if(session!==this.session||document.hidden){stop(stream);return}
      this.stream=stream;
      const track=stream.getVideoTracks()[0];
      if(!track||track.readyState==='ended')throw new Error('No video');
      track.addEventListener('ended',()=>{
        if(this.stream===stream)this.fail(paused);
      },{once:true});
      const video=this.video;
      this.mirror=track.getSettings().facingMode!=='environment';
      video.srcObject=stream;video.hidden=false;
      this.startTimeout=setTimeout(()=>{if(this.session===session)this.fail(cameraError)},10500);
      await video.play();
      if(session!==this.session)return;
      clearTimeout(this.startTimeout);
      if(!video.videoWidth||!video.videoHeight)throw new Error('No frame');
      this.orientation(performance.now(),true);
      this.appeared=performance.now();
      this.setState('live');
      this.frame(this.appeared,0);
      try{this.detector=new FaceCamera()}catch{this.manualHint()}
      this.audio.say('hello',.206,1.094);
    }catch(error){
      if(this.session===session)this.fail(message(error));
    }
  }
  orientation(now,refresh=false){
    const wide=innerWidth>innerHeight;
    const turn=this.rotation.read(now,wide,this.ui.m.motion?this.ui.senses.motion:null);
    // Rotate only the camera panel if the OS is holding the page in
    // portrait. The rest of the game continues to follow the viewport.
    const landscape=wide||!!turn;
    if(!refresh&&turn===this.turn&&landscape===this.landscape)return;
    this.turn=turn;this.landscape=landscape;
    this.pointers.clear();this.drag=null;
    const dialog=this.ui.dialog;
    dialog.toggleAttribute('data-wide',landscape);
    if(turn)dialog.dataset.turn=turn;
    else delete dialog.dataset.turn;
    const v=this.video;
    if(this.stream&&v.videoWidth&&v.videoHeight){
      // A late video resize can arrive on either side of the display
      // change. Use Chrome's upright pixels once they are already wide.
      const angle=screen.orientation.angle;
      const native=wide&&angle%180?(angle===90?1:-1):0;
      const frame=cameraFrame(v.videoWidth,v.videoHeight,this.mirror,turn||native);
      const old=this.source;
      if(!old||old.width!==frame.width||old.height!==frame.height||old.quarter!==frame.quarter||this.angle!==angle){
        this.source=frame;this.angle=angle;
        const dims=frameSize(frame.width,frame.height);
        // Keep the pose and its position, including while the camera
        // catches up. Auto can glide to a new opening after the next scan.
        this.spot=this.target=old?reframeSpot(this.dims,dims,this.spot):initialSpot(dims);
        this.dims=dims;this.faces=[];this.placed=false;
        this.lastScan=-Infinity;
        const k=frame.quarter?frame.width/frame.height:1;
        v.style.width=100/k+'%';v.style.height=100*k+'%';
        v.style.transform='translate(-50%,-50%) rotate('+(-90*frame.quarter)+'deg) scaleX('+(this.mirror?-1:1)+')';
      }
    }
    this.layout();
  }
  layout(){
    if(!this.dims||this.stage.hidden)return;
    const box=this.$('#viewPort'),d=this.dims;
    const unit=this.unit=min(box.clientWidth/d.w,box.clientHeight/d.h);
    if(!unit)return;
    this.stage.style.width=d.w*unit+'px';this.stage.style.height=d.h*unit+'px';
    this.dirty=true;
  }
  manualHint(){
    this.caption='Drag Crest into the picture';this.translate();
  }
  async scan(t){
    const session=this.session,d=this.dims;
    this.scanning=true;this.lastScan=t;
    let boxes;
    try{boxes=await this.detector.scan(this.video,this.source)}catch{}
    if(session!==this.session)return;
    this.scanning=false;
    if(this.state!=='live'||d!==this.dims)return;
    if(!boxes){
      this.detector.close();this.detector=null;this.manualHint();return;
    }
    this.faces=trackFaces(this.faces,boxes,t);
    if(!this.manual){
      const next=compose(d,this.faces,this.placed?this.target:null);
      if(!this.placed||hypot(this.target.x-next.x,this.target.y-next.y)>.013||abs(this.target.size-next.size)>.019){
        this.target=next;
      }
      if(this.faces.length)this.placed=true;
    }
  }
  frame(t,dt){
    if(!this.view||document.body.classList.contains('lost'))return;
    if(dt>0)this.view.quality.sample(dt*1000);
    this.orientation(t);
    const age=(t-this.entered)/1000;
    if(this.state==='opening'||this.state==='error'){
      if(!this.dirty&&t-this.lastDraw<32)return;
      this.dirty=false;this.lastDraw=t;
      const layer=this.view.layer;
      layer.style.removeProperty('width');layer.style.removeProperty('transform');
      this.view.draw(135,0,1,age,0,0);
      return;
    }
    if(!this.unit)return;
    const live=this.state==='live';
    if(live){
      if(this.deadline){
        const left=this.deadline-t;
        if(left<=0){this.shoot();return}
        this.tick(Math.ceil(left/1000));
      }
      if(this.detector&&!this.scanning&&t-this.lastScan>(this.manual?488:this.view.quality.level>2?245:153)&&this.video.readyState>=2){
        this.scan(t);
      }
      if(!this.manual){
        const k=this.ui.m.calm?8:13;
        const p=this.spot,n=this.target;
        this.spot={x:damp(p.x,n.x,k,dt),y:damp(p.y,n.y,k,dt),size:damp(p.size,n.size,k,dt)};
      }
    }
    if(!this.dirty&&t-this.lastDraw<31)return;
    this.lastDraw=t;this.dirty=false;
    const p=this.spot,u=this.unit,layer=this.view.layer;
    const size=p.size*u*1.53;
    const side=this.side=p.x>this.dims.w*.5+.053?1:p.x<this.dims.w*.5-.053?-1:this.side;
    layer.style.width=size+'px';
    layer.style.transform='translate3d('+(p.x*u-size/2)+'px,'+(p.y*u-size/2)+'px,0)';
    const hop=live&&!this.ui.m.calm&&!this.manual?.043*sin(Math.PI*ramp(0,480,t-this.appeared)):0;
    const ready=this.deadline?ramp(2300,585,this.deadline-t):live?0:1-ramp(0,610,t-this.captured);
    this.view.draw(p.size*u,this.pose,side,age,ready,this.audio.mouth()?.level||0,hop);
  }
  select(i){
    this.pose=i;this.dirty=true;this.controls();
    if(this.caption!==hint&&!this.saving){this.caption=hint;this.translate()}
    this.ui.game.buzz(0);
    this.audio.pop(1+.161*i,.064);
    this.audio.say(['hello','love','found','giggle'][i],.199,1.064,.041);
  }
  tick(number){
    const value=String(number);
    if(this.count.textContent===value)return;
    this.count.textContent=value;
    if(!this.ui.m.calm)this.count.animate([{transform:'scale(.64)'},{transform:'scale(1.09)',offset:.66},{transform:'scale(1)'}],{duration:226});
    this.audio.pop(1.018+.145*(3-number),.096,.125);
    this.ui.game.buzz(0);
    if(number===1)this.audio.say('duet',.257,1.12);
  }
  countdown(){
    if(this.deadline){this.cancelTimer();this.setState('live');return}
    if(!this.timer){this.shoot();return}
    this.deadline=performance.now()+3000;
    this.pointers.clear();
    this.count.hidden=false;this.tick(3);this.setState('live');
  }
  cancelTimer(){
    this.deadline=0;this.count.hidden=true;this.count.textContent='';
  }
  async shoot(){
    if(this.state!=='live'||document.hidden)return;
    const session=this.session;
    this.cancelTimer();this.pointers.clear();
    if(this.video.readyState<2)return this.fail(paused);
    try{
      // Freeze the exact frame on the shutter beat, before doing any
      // extra detection or rendering. Release the camera immediately.
      const now=this.captured=performance.now();
      this.orientation(now,true);
      const photo=this.photo=previewFrame(this.video,this.source);
      this.$('#frozen').append(photo);
      this.stopCamera();
      this.setState('capturing');this.dirty=true;
      this.audio.puff(.147,4764,.071);this.audio.puff(.147,2964,.085,.081);
      this.ui.game.buzz(2);
      if(!this.ui.m.calm)this.stage.animate([{filter:'brightness(1.55)'},{filter:'brightness(1)'}],{duration:184});
      let boxes;
      if(this.detector){
        try{boxes=await this.detector.scan(photo)}catch{}
      }
      if(session!==this.session)return;
      this.detector?.close();this.detector=null;
      if(boxes)this.faces=trackFaces(this.faces,boxes,now,true);
      if(!this.manual)this.spot=this.target=compose(this.dims,this.faces,this.spot);
      this.setState('review');this.dirty=true;
      this.frame(performance.now(),0);
      this.audio.say('teehee',.192,1.057,.069);
      this.button('save').focus({preventScroll:true});
    }catch{
      if(session===this.session)this.fail(cameraError);
    }
  }
  save(){
    if(this.saving||!this.photo)return;
    const session=this.session,save=this.button('save');
    this.saving=true;this.caption='Saving your selfie…';this.translate();
    save.disabled=true;
    const done=ok=>{
      if(session!==this.session)return;
      this.saving=false;save.disabled=false;
      this.caption=ok?'Download started':'Photo wasn’t saved.';
      this.translate();
    };
    try{
      if(this.dirty)this.frame(performance.now(),0);
      const out=this.view.export(this.photo,this.spot,this.pose,this.side);
      this.dirty=true;
      out.toBlob(blob=>{
        out.width=0;
        if(session!==this.session)return;
        if(!blob){done(false);return}
        const url=URL.createObjectURL(blob);
        const link=document.createElement('a');
        link.href=url;link.download='Crest-selfie-'+Date.now()+'.png';link.click();
        setTimeout(()=>URL.revokeObjectURL(url),4000);
        done(true);
      },'image/png');
    }catch{done(false)}
  }
  click(el){
    const a=el.dataset.camera;
    if(a==='retry'||a==='retake'){this.start();return}
    if(a==='back'){this.ui.takePhoto();return}
    if(a==='snap'){this.countdown();return}
    if(a==='save'){this.save();return}
    if(a==='timer'){
      this.timer=!this.timer;this.controls();this.translate();this.audio.pop(1.1);return;
    }
    if(a==='auto'){
      this.manual=false;this.placed=!!this.faces.length;
      this.target=compose(this.dims,this.faces);this.lastScan=-Infinity;
      if(this.state==='review')this.spot=this.target;
      this.dirty=true;this.caption=hint;this.controls();this.translate();this.audio.pop(1.14);return;
    }
    if(el.dataset.pose!==undefined)this.select(Number(el.dataset.pose));
  }
  down(e){
    if(this.deadline||!['live','review'].includes(this.state)||e.button!==0||this.pointers.size>=2)return;
    e.preventDefault();
    this.stage.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId,cameraPointer(e,this.turn));
    this.anchor();
  }
  anchor(){
    const [a,b]=this.pointers.values();
    if(!a)return;
    this.drag={x:b?(a.x+b.x)/2:a.x,y:b?(a.y+b.y)/2:a.y,
      distance:b?max(8,hypot(a.x-b.x,a.y-b.y)):0,spot:this.spot};
  }
  move(e){
    if(!this.pointers.has(e.pointerId))return;
    this.pointers.set(e.pointerId,cameraPointer(e,this.turn));
    const [a,b]=this.pointers.values(),d=this.drag;
    const x=(b?(a.x+b.x)/2:a.x)-d.x,y=(b?(a.y+b.y)/2:a.y)-d.y;
    const scale=b?hypot(a.x-b.x,a.y-b.y)/d.distance:1;
    if(!b&&hypot(x,y)<3&&!d.changed)return;
    d.changed=true;
    this.place({x:d.spot.x+x/this.unit,y:d.spot.y+y/this.unit,size:d.spot.size*scale});
  }
  place(point){
    this.spot=this.target=withinFrame(this.dims,point);
    if(this.caption!==hint&&!this.saving){this.caption=hint;this.translate()}
    if(!this.manual){this.manual=true;this.controls()}
    this.dirty=true;
  }
  up(e){
    if(!this.pointers.delete(e.pointerId))return;
    if(this.pointers.size)this.anchor();
    else this.drag=null;
  }
  key(e){
    if(e.target!==this.stage||this.deadline||!this.spot||this.state==='capturing')return false;
    const delta={ArrowLeft:[-.032,0],ArrowRight:[.032,0],ArrowUp:[0,-.032],ArrowDown:[0,.032],'+':[0,0,.033],'=':[0,0,.033],'-':[0,0,-.033]}[e.key];
    if(delta){
      const [x,y,size=0]=delta,p=this.spot;
      this.place({x:p.x+x,y:p.y+y,size:p.size+size});
    }else if(e.key===' '||e.key==='Enter'){
      if(this.state==='live')this.countdown();
      else if(this.state==='review')this.save();
    }else return false;
    e.preventDefault();return true;
  }
  stopCamera(){
    clearTimeout(this.startTimeout);
    const stream=this.stream;this.stream=null;
    stop(stream);
    this.video.pause();this.video.srcObject=null;this.video.hidden=true;
  }
  reset(){
    this.session++;this.cancelTimer();this.stopCamera();
    this.detector?.close();this.detector=null;
    this.scanning=this.manual=this.placed=this.saving=false;
    this.faces=[];this.source=this.dims=this.spot=this.target=this.drag=null;
    this.side=1;this.appeared=this.lastDraw=0;this.unit=0;
    this.entered=performance.now();this.view.last=this.view.from=null;
    this.pointers.clear();
    if(this.photo){this.photo.width=0;this.photo.remove();this.photo=null}
    this.view.layer.width=0;this.dirty=true;
    this.button('save').disabled=false;
  }
  fail(reason){this.reset();this.setState('error',reason)}
  pause(){
    if(this.ui.page==='selfie'&&(this.state==='opening'||this.state==='live'))this.fail(paused);
  }
  close(){
    this.observer.disconnect();
    screen.orientation.removeEventListener('change',this.rotate);
    window.removeEventListener('resize',this.rotate);
    this.video.removeEventListener('resize',this.rotate);
    this.reset();
    this.ui.dialog.removeAttribute('data-wide');
    delete this.ui.dialog.dataset.turn;
    this.rotation=new CameraTurn();
    delete this.ui.dialog.dataset.camera;
    this.view.restore();
    this.root=this.video=this.stage=this.view=this.notice=this.count=this.observer=null;
    this.state=null;
    if(this.ui.game.performing)this.audio.setScene('performance',true,this.ui.game.action.time);
  }
}
