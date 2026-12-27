import {CoverSensor} from './peek.js';
import {PI,abs,sin,cos,hypot,clamp,damp} from './math.js';

export function screenGravity(x,y,z,angle=0) {
  const rad=angle*PI/180;
  return [x*cos(rad)+y*sin(rad),y*cos(rad)-x*sin(rad),z];
}
export function anglesToGravity(beta,gamma,angle=0) {
  const b=beta*PI/180,g=gamma*PI/180;
  return screenGravity(-sin(g)*cos(b),sin(b),cos(g)*cos(b),angle);
}

// Work in gravity vectors instead of raw angles: no jump at the ±180° seam.
export class MotionFilter {
  constructor(onShake=()=>{}){
    this.onShake=onShake;this.neutral=null;this.last=null;
    this.x=this.y=this.tx=this.ty=this.twist=0;
    this.lastShake=-5000;this.peak=-5000;this.lastSample=-5000;
    this.inverted=this.topDown=false;this.dwell=0;
    this.armed=true;this.turningUntil=-5000;
  }
  calibrate(){
    this.neutral=this.last?.slice()||null;
    this.rest=null;this.still=0;
    this.tx=this.ty=this.x=this.y=this.twist=0;
    this.armed=true;this.peak=this.turningUntil=-5000;
    this.topDown=this.inverted=false;this.dwell=0;
  }
  clear(){
    this.last=this.neutral=null;this.calibrate();this.lastSample=-5000;
  }
  reading(time,g,force,spin,angle=0){
    if(g&&g.every(v=>Number.isFinite(v))&&hypot(...g)>.47){
      const size=hypot(...g);
      const previous=this.last,age=time-this.lastSample;
      this.last=g.map(v=>v/size);this.lastSample=time;
      if(!this.neutral)this.calibrate();
      const [x,y,z]=this.last;
      // Lean follows the displayed page. Upside down follows the phone's
      // physical top edge, even if Android has just rotated the page.
      if(previous&&age<211&&x*previous[0]+y*previous[1]+z*previous[2]<.926)this.turningUntil=time+181;
      const [across,top]=angle?screenGravity(x,y,z,-angle):this.last;
      this.topDown=this.inverted?top<-.31&&abs(across)<.86:top<-.51&&abs(across)<-.93*top;
      this.aim();
    }
    if(Number.isFinite(spin))this.twist=clamp(spin*.0024,-.46,.46);
    if(!Number.isFinite(force))return;
    // Two distinct impulses with a quiet valley. A slow pickup, a
    // sustained acceleration and a rotation are not light shakes.
    if(force<1.46)this.armed=true;
    if(force<2.78||time-this.lastShake<1800)return;
    const strong=force>6.35;
    if(!strong&&(time<this.turningUntil||abs(spin||0)>164)){
      this.peak=-5000;
      return;
    }
    // A hard stroke may cross the light threshold one sample before
    // reaching its peak. Keep measuring until the valley re-arms it.
    if(!this.armed){
      if(strong)this.strongPeak=true;
      return;
    }
    this.armed=false;
    const gap=time-this.peak;
    if(gap>74&&gap<532){
      this.onShake(strong||this.strongPeak?'strong':'light');
      this.peak=-5000;this.lastShake=time;
    }else if(gap>=532){
      this.peak=time;this.strongPeak=strong;
    }
  }
  aim(){
    const [x,y,z]=this.last,[u,v,w]=this.neutral;
    const horiz=(u-x)*2.34,vert=(y*w-z*v)*1.99;
    this.tx=clamp(horiz,-1,1);
    this.ty=clamp(vert,-1,1);
  }
  settle(dt){
    // Measure against the beginning of a quiet interval so that a slow
    // deliberate turn cannot look like a series of stationary samples.
    const [x,y,z]=this.last,r=this.rest;
    if(!r||hypot(x-r[0],y-r[1],z-r[2])>.054||abs(this.twist)>.063){
      this.rest=this.last;this.still=0;
    }else if((this.still+=dt)>.92){
      const n=this.neutral;
      for(let i=0;i<3;i++)n[i]=damp(n[i],this.last[i],2.96,dt);
      this.aim();
    }
  }
  frame(dt,time,autoCentre=true) {
    const alive=time-this.lastSample<5000;
    const request=alive&&this.topDown;
    // Settle into a changed grip in the garden. While steering a toy,
    // holding a tilt must keep moving it until the player levels the phone.
    if(autoCentre&&alive&&this.last&&!request&&!this.inverted)this.settle(dt);
    else this.rest=null;
    this.dwell=request===this.inverted?0:this.dwell+dt;
    if(this.dwell>=(request?.28:.135)){
      this.inverted=request;
      this.dwell=0;
    }
    const tx=clamp(this.tx+this.twist,-1,1);
    this.x=damp(this.x,alive&&abs(tx)>.057?tx:0,8.6,dt);
    this.y=damp(this.y,alive&&abs(this.ty)>.057?this.ty:0,7.8,dt);
    this.twist=damp(this.twist,0,9,dt);
    return [this.x,this.y,this.inverted];
  }
}

export class Senses {
  constructor({settings,onShake,onStatus,onLight,onCover=()=>{}}){
    this.settings=settings;
    this.motion=new MotionFilter(onShake);
    this.onStatus=onStatus;this.light=onLight;
    this.native=window.CrestDevice;
    this.nativeInfo={};
    try{this.nativeInfo=JSON.parse(this.native?.capabilities()||'{}')}catch{}
    this.cover=new CoverSensor(onCover);this.onCover=onCover;
    this.hasLight=!!(this.nativeInfo.light||window.AmbientLightSensor);
    this.hasProximity=!!window.ProximitySensor;
    this.listener=null;this.status='off';this.lastBuzz=-400;this.session=0;
    this.hasMotion=this.native?!!this.nativeInfo.motion:!!(window.DeviceOrientationEvent||window.DeviceMotionEvent);
    this.hasHaptics=this.native?!!this.nativeInfo.haptics:!!navigator.vibrate;
    this.needsAsk=!!(!this.native&&(typeof window.DeviceMotionEvent?.requestPermission==='function'||typeof window.DeviceOrientationEvent?.requestPermission==='function'));
    window.CrestReadings=(x,y,z,accel,rotation,light)=>{
      if(document.hidden)return;
      if(this.settings.motion&&this.nativeInfo.motion)this.accept([x,y,z],accel,rotation);
      if(this.settings.light&&light>=0)this.receiveLight(light);
    };
    this.onRotate=()=>this.motion.clear();
    screen.orientation?.addEventListener?.('change',this.onRotate);
    window.addEventListener('orientationchange',this.onRotate);
  }
  receiveLight(lux){
    if(!Number.isFinite(lux)||lux<0)return;
    this.light?.(lux);
    if(!this.proximity)this.cover.light(lux,performance.now());
  }
  watchSensor(kind,Sensor,read){
    if(!Sensor)return;
    try{
      const sensor=new Sensor({frequency:8});
      this[kind]=sensor;
      sensor.onreading=()=>{
        if(this[kind]===sensor&&!document.hidden)read(sensor);
      };
      sensor.onerror=()=>{
        if(this[kind]!==sensor)return;
        this[kind]=null;this.cover.reset();this.onCover(false);
      };
      sensor.start();
    }catch{this[kind]=null}
  }
  setStatus(status){
    if(status!==this.status){this.status=status;this.onStatus?.(status)}
  }
  accept(g,force,spin,angle) {
    this.motion.reading(performance.now(),g,force,spin,angle);
    if(this.motion.last)this.setStatus('active');
  }
  async start(ask=false){
    this.stop();
    const enabled=this.settings.motion,session=this.session;
    this.native?.sensors(!!(enabled&&this.hasMotion),!!this.settings.light);
    // Both sensors are optional on Android Chrome. Never ask for camera
    // access. Top-screen touch and the face swipe are independent of them.
    if(this.settings.light){
      this.watchSensor('proximity',window.ProximitySensor,s=>{
        const near=typeof s.near==='boolean'?s.near:Number.isFinite(s.distance)&&s.distance<3;
        this.cover.proximity(near,performance.now());
      });
      if(!this.nativeInfo.light)this.watchSensor('ambient',window.AmbientLightSensor,s=>this.receiveLight(s.illuminance));
    }
    if(!enabled)return;
    if(!this.hasMotion){this.setStatus('unavailable');return}
    if(this.native){this.setStatus('starting');return}
    if(this.needsAsk) {
      if(!ask){
        // Check a previous grant without opening a permission prompt at launch.
        const permissions=await Promise.all(['accelerometer','gyroscope'].map(async name=>{
          try{return (await navigator.permissions.query({name})).state}catch{return 'prompt'}
        }));
        if(session!==this.session)return;
        if(!permissions.every(p=>p==='granted')){
          this.setStatus(permissions.includes('denied')?'denied':'ask');return;
        }
      }else {
        this.setStatus('requesting');
        const kind=window.DeviceMotionEvent?.requestPermission?window.DeviceMotionEvent:window.DeviceOrientationEvent;
        let response;
        try{response=await kind.requestPermission()}catch{}
        if(session!==this.session)return;
        if(response!=='granted'){this.setStatus('denied');return}
      }
      if(!this.settings.motion||document.hidden)return;
    }
    this.setStatus('starting');
    let lastOrientation=-1e5;
    const screenAngle=()=>screen.orientation?.angle??window.orientation??0;
    const tilt=e=>{
      if(!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
      lastOrientation=performance.now();
      const angle=screenAngle();
      this.accept(anglesToGravity(e.beta,e.gamma,angle),undefined,undefined,angle);
    };
    const shake=e=>{
      const a=e.acceleration,g=e.accelerationIncludingGravity;
      const acc=[a?.x,a?.y,a?.z];
      const grav=[g?.x,g?.y,g?.z];
      const hasGravity=grav.every(Number.isFinite);
      const force=acc.every(Number.isFinite)?hypot(...acc):hasGravity?abs(hypot(...grav)-9.81):0;
      const angle=screenAngle();
      const measured=hasGravity&&performance.now()-lastOrientation>740?screenGravity(...grav,angle):null;
      this.accept(measured,force,e.rotationRate?.gamma||0,angle);
    };
    window.addEventListener('deviceorientation',tilt,{passive:true});
    window.addEventListener('devicemotion',shake,{passive:true});
    const timer=setTimeout(()=>{if(!this.motion.last)this.setStatus('unavailable')},2600);
    this.listener=()=>{
      window.removeEventListener('deviceorientation',tilt);
      window.removeEventListener('devicemotion',shake);
      clearTimeout(timer);
    };
  }
  stop(){
    ++this.session;
    for(const kind of ['ambient','proximity']){
      this[kind]?.stop();this[kind]=null;
    }
    this.cover.reset();this.onCover(false);
    this.listener?.();this.listener=null;
    this.motion.clear();this.native?.sensors(false,false);
    this.setStatus('off');
  }
  buzz(strength=1) {
    const now=performance.now();
    if(!this.settings.haptics||!this.hasHaptics||now-this.lastBuzz<100||document.hidden)return;
    this.lastBuzz=now;
    try{
      if(this.native)this.native.tap(strength);
      else navigator.vibrate(strength>1?18:strength===1?10:6);
    }catch{}
  }
}
