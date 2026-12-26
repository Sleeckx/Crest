import {abs,clamp,cos,damp,hypot,max,min,ramp,rand,sin} from './math.js';
import {Duck} from './duck.js';
import {foamAt,rimFoam,rimY} from './foam.js';
import {projectPoint} from './rig.js';

const tools=['wash','style','rinse'];
export const hairstyles=['swirl','buns','spikes','bunny','heart'];
const fullCoat=.58;
export const pickTool='Tap a tool to pick it up';
const wash='Rub Crest to make bubbles';
const comb='Tap the foam or swipe to style';
const ready='Choose Style or Rinse';
const aim='Move the shower over the foam';
const clean='Squeaky clean! Wash again?';
const first='Wash first to make foam';
const rinseRadius=.458;
export const sneezePop=.889;

// Store suds in the moving coat's frame so both tools touch the same
// spot even when Crest leans, looks at the duck or gets tickled.
export function coatFrame(p){
  const origin=projectPoint(p,0,.022,.822);
  return {x:origin.x,y:origin.y+p.air,a:cos(p.tilt),b:sin(p.tilt)};
}
function local(f,x,y){
  const dx=x-f.x,dy=y-f.y;
  return {x:dx*f.a+dy*f.b,y:dy*f.a-dx*f.b};
}
// Keep a little clear space at the lid and the smile. A swipe across
// the face leaves a soapy eyebrow or moustache, not a second pair of eyes.
function spot(x,y){
  y=clamp(y,-.421,1.089);
  const side=x<0?-1:1;
  const dx=abs(x)-.384,dy=y-.183;
  const eye=dx*dx+dy*dy<.268**2;
  const nose=abs(x)<.248&&y>-.12&&y<.242;
  if(eye)y=.407;
  else if(nose){x=clamp(x,-.11,.11);y=.131}
  else if(abs(x)<.316&&y<.035)y=min(y,-.336);
  else if(hypot(dx,dy)<.353){
    if(dy>.145)y=.536;
    else if(dy<-.132)y=-.212;
    else x=.749*side;
  }
  const span=.948-.592*clamp(y-.094)**1.5;
  return {x:clamp(x,-span,span),y,eye,face:eye||nose};
}

// Selection persists between touches. Only a captured pointer over Crest
// can use a tool. A second finger can still pet or tickle.
export class Bath {
  constructor(play){
    this.p=play;this.g=play.g;
    this.tool=null;this.held=null;this.tracking=false;this.x=0;this.y=1.6;
    this.suds=[];this.drops=[];this.bubbles=[];
    this.rim=rimFoam();this.popAt=-4;this.popRun=0;
    this.crown=0;this.locks=[0,0,0];
    this.blinkUntil=-2;this.waterOff=-2;this.sneezeAt=-20;this.nextSneeze=0;
    this.flecks=[];this.sniffSide=1;
    this.style=0;this.bend=0;this.bendTo=0;this.height=0;
    this.wiggle=0;this.splash=0;this.scrub=0;this.wet=0;
    this.duck=new Duck(this);this.bob=0;
    this.lastFroth=-1;this.nextBubble=.342;this.nextSoap=this.nextWash=this.nextPlip=this.nextDrop=0;
    this.lastStyle=-3;this.done=-4;this.dry=0;this.effort=0;
    this.p.phaseTo('play');this.p.guide(pickTool);
    this.g.sound.clip('froth',.158,.841);
    this.g.sound.buffer?.('rinse');
  }
  get time(){return this.p.time}
  get glee(){return this.time-this.done}
  get hair(){return hairstyles[this.style]}
  get sniff(){return this.time-this.sneezeAt}
  get squint(){
    return this.held==='wash'&&this.byEye||this.time<this.blinkUntil||
      this.sniff<sneezePop&&this.suds.some(tuft=>tuft.eye);
  }
  get ready(){return this.effort>=fullCoat}
  get foam(){
    let total=this.crown*(this.locks[0]+this.locks[1]+this.locks[2])/3;
    for(const tuft of this.suds)total+=tuft.amount;
    return clamp(total);
  }
  get shower(){return this.held==='rinse'}
  get hasFoam(){return !!(this.crown||this.suds.length)}
  get showerX(){return clamp(this.x,-1.15,1.15)}
  get showerY(){return min(this.y+.737,this.p.stage.ceiling-.449)}
  covers(x,y){
    // Leave the rest of the exposed coat available for a second finger.
    if(this.held==='wash'||this.held==='style')return hypot(x-this.x,y-this.y)<.388;
    if(!this.shower)return false;
    const dx=x-this.showerX;
    return y>=this.y-.07&&y<=this.showerY+.055&&abs(x-this.x)<.412||
      y>=this.showerY-.224&&y<=this.showerY+.32&&dx>-.336&&dx<.545;
  }
  targetAt(x,y){
    // Pick a single foreground target before considering pet gestures.
    // Once a tool is in use, its button is still selected, but the
    // other finger is touching the scene, not holding another tool.
    const available=this.g.driver===null;
    const tool=available&&this.tool;
    if(!available&&this.covers(x,y))return 'blocked';
    const foam=foamAt(this,x,y,coatFrame(this.g.pose),tool&&this.inReach(x,y));
    if(this.duck.hit(x,y,!!foam))return 'duck';
    if(foam)return foam;
    if(y<.44){
      // The bowl curves upwards at the edges. Its front, the floor
      // and the labels below the tub are outside the water.
      return abs(x)<1.42&&y>-.13+.144*x*x?'water':'blocked';
    }
    if(tool)return 'tool';
    return null;
  }
  inReach(x,y){
    return y>.387&&y<2.422&&abs(x)<1.12-.43*ramp(1.48,2.38,y)||
      this.tool!=='wash'&&y>.408&&y<3.319&&abs(x)<1.264;
  }
  guide(){
    this.p.guide(!this.tool?pickTool:this.tool==='wash'?(this.ready?ready:wash):
      !this.hasFoam?first:this.tool==='style'?comb:aim);
  }
  select(tool){
    this.tool=tool;
    this.p.phaseTo(tool||'play');
    this.g.events.bathTool?.(tool);
    this.guide();
    this.g.buzz(0);
  }
  choose(tool){
    if(!this.tracking&&!this.held&&tools.includes(tool))this.select(this.tool===tool?null:tool);
  }
  wash(x,y,amount){
    if(amount<=0)return;
    const pos=spot(x,y);
    this.byEye=pos.eye;
    if(pos.eye)this.blinkUntil=this.time+.314;
    let nearest,dist=Infinity;
    for(const tuft of this.suds){
      if(tuft.face!==pos.face)continue;
      const d=(tuft.x-pos.x)**2+(tuft.y-pos.y)**2;
      if(d<dist){dist=d;nearest=tuft}
    }
    // A dense scrub fattens existing clusters instead of discarding
    // old ones, so lather never evaporates or jumps across the coat.
    if(!nearest||dist>.146**2&&this.suds.length<55){
      nearest={...pos,r:pos.face?.096:rand(.121,.155),amount:0,at:this.time};
      this.suds.push(nearest);
    }
    nearest.amount=min(.21,nearest.amount+amount);
    if(pos.face&&this.time>=this.nextSneeze&&nearest.amount>.043){
      this.sneezeAt=this.time+rand(.313,.672);
      this.sniffSide=x<0?-1:1;
      this.nextSneeze=this.sneezeAt+rand(6.7,10.6);
      this.p.nextSound=this.sneezeAt+1.482;
    }
    const before=this.ready;
    this.effort=min(1,this.effort+amount);
    this.scrub=1;this.bob=.545;this.dry=0;
    if(this.time>=this.nextSoap){
      this.nextSoap=this.time+.053;
      this.blob(this.x,this.y,true);
    }
    if(this.time>=this.nextWash){
      this.nextWash=this.time+rand(.205,.325);
      this.g.sound.bubble(rand(.159,.375));
      if(this.time-this.lastFroth>.692){
        this.g.sound.clip('froth',.121,rand(.944,1.215));this.lastFroth=this.time;
      }
    }
    if(!before&&this.ready){
      if(this.time>=this.p.nextSound)this.g.sound.say('wonder',.21,1.12);
      this.g.buzz(0);
      this.p.nextSound=max(this.p.nextSound,this.time+.79);
      this.wiggle=1;this.g.animator.jiggle(.536);
      this.guide();
    }
  }
  sneeze(dt){
    const t=this.sniff;
    if(t>1.61||t<0)return;
    const at=beat=>t>=beat&&t-dt<beat;
    if(t<sneezePop&&!this.suds.some(tuft=>tuft.face)){
      this.sneezeAt=-20;this.nextSneeze=this.time+.84;
      this.p.nextSound=this.time;
      return;
    }
    const g=this.g;
    if(at(.096)||at(.363))g.sound.puff(.046,2180,.09);
    if(at(sneezePop-.131))g.sound.say('achoo',.286,rand(1.09,1.224));
    if(at(sneezePop)){
      const f=coatFrame(g.pose);
      // Scatter just the foam tickling the face. Keep a little dab on
      // the cheek to wash off and leave every other patch untouched.
      const limit=g.calm?4:Math.ceil(12*(g.fx.density??1));
      for(const tuft of this.suds){
        if(!tuft.face)continue;
        const x=f.x+tuft.x*f.a-tuft.y*f.b,y=f.y+tuft.x*f.b+tuft.y*f.a;
        const side=tuft.x<0?-1:1;
        for(let i=0;i<4&&this.flecks.length<limit;i++){
          const speed=g.calm?.6:1;
          this.flecks.push({x,y,vx:side*rand(.52,2.173)*speed,vy:rand(.662,2.658)*speed,
            r:rand(.04,.11),age:0});
        }
        tuft.eye=tuft.face=false;
        tuft.amount*=.44;tuft.r*=.918;
        tuft.x=side*min(.83,abs(tuft.x)+.395);tuft.y=-.224;
      }
      this.bob=1;g.animator.jiggle(.837);g.buzz(0);
      g.sound.puff(.15,2616,.18);
    }
    if(at(1.373)&&!g.responding&&!this.shower)g.laugh(.349,.179);
  }
  styleHair(delta){
    if(!this.hasFoam)return;
    const starting=!this.crown;
    this.style=starting?0:(this.style+delta+hairstyles.length)%hairstyles.length;
    this.crown=this.foam;this.locks.fill(1);
    this.suds.length=0;this.scrub=0;
    this.lastStyle=this.time;
    this.wiggle=1;this.bendTo=.216*delta;this.height=0;
    this.g.sound.clip('froth',.173,1.212);
    this.g.sound.pop(.89+.137*this.style,.081,.116);
    this.g.animator.jiggle(.461);this.g.buzz(0);
    if(this.time>this.p.nextSound){
      this.g.laugh(.39,.221);this.p.nextSound=this.time+1.12;
    }
    for(let i=0;i<5;i++)this.blob(rand(-.467,.467),2.325,true);
  }
  blob(x,y,small=false){
    const capacity=this.g.calm?6:Math.ceil(5+10*(this.g.fx.density??1));
    if(this.bubbles.length>=capacity)return;
    this.bubbles.push({x,y,vx:rand(-.321,.321),vy:rand(.318,.665),phase:rand(0,6.28),
      age:0,life:rand(1.47,3.74),r:small?rand(.043,.123):rand(.078,.209)});
  }
  pop(hit){
    const {film,rim,tuft,lock,x,y,r}=hit;
    if(film)this.bubbles.splice(this.bubbles.indexOf(film),1);
    else if(rim){
      // Pop a small cluster around a fingertip. A lone gap in a dense
      // bank would be invisible behind its neighbours.
      for(const v of this.rim){
        if(v.refill>this.time)continue;
        if(v===rim||hypot(x-v.x,y-rimY(v,this.time,this))<max(.103,r*1.14))
          v.refill=this.time+rand(1.42,2.29);
      }
    }else{
      if(tuft)this.suds.splice(this.suds.indexOf(tuft),1);
      else{
        this.locks[lock]=max(0,this.locks[lock]-.5);
        if(this.locks[lock]<.139)this.locks[lock]=0;
        if(!this.locks.some(Boolean))this.crown=this.height=this.bendTo=0;
      }
      if(!this.hasFoam)this.effort=0;
      this.guide();
    }
    const g=this.g;
    this.popRun=this.time-this.popAt<.884?this.popRun+1:1;
    this.popAt=this.time;
    g.sound.bubble(clamp(r*1.32,.08,.381));
    g.fx.spawn('ring',x,y,1,clamp(.17+1.79*r,.32,.82));
    g.fx.spawn('twinkle',x,y,4,.526);
    g.buzz(0);
    if(this.popRun>=3&&this.time>=this.p.nextSound&&!this.squint&&this.sniff>1.6&&!g.responding){
      g.laugh(.51,.198);this.p.nextSound=this.time+1.348;this.popRun=0;
    }
  }
  down(x,y,target=this.targetAt(x,y)){
    if(!target||target==='blocked')return;
    this.duck.stop();
    this.x=x;this.y=y;this.p.userPlays++;
    this.tracking=false;this.button=null;this.moved=false;
    if(tools.includes(target)){
      const tool=target;
      // A button tap selects or puts away. Dragging even the selected
      // tool straight onto Crest is a stroke, never a toggle-off.
      this.button=tool;this.previous=this.tool;
      this.fromX=x;this.fromY=y;
      if(tool!==this.tool)this.select(tool);
      this.tracking=true;
      return;
    }
    if(target==='duck'){
      this.held='duck';this.duck.grab();return;
    }
    if(target==='tool'){
      this.tracking=true;this.use(x,y);return;
    }
    if(target==='water'){
      this.splash=1;this.bob=1;
      this.spray(x,.426,13);this.g.sound.clip('froth',.178,.919);
      this.g.sound.bubble(.28);this.p.watch(x,.61);
      if(this.time>=this.p.nextSound){this.p.nextSound=this.time+1.31;this.g.laugh(.676,.259)}
    }else this.pop(target);
  }
  use(x,y){
    if(!this.inReach(x,y)){
      if(this.shower)this.stopWater();
      this.held=null;this.x=x;this.y=y;
      return;
    }
    this.button=null;
    const start=this.held!==this.tool;
    const dx=start?0:x-this.x,dy=start?0:y-this.y;
    const length=hypot(dx,dy);
    this.x=x;this.y=y;
    if(start){
      this.held=this.tool;this.fromX=x;this.fromY=y;this.moved=false;
      if(this.shower)this.g.sound.rinse(true);
    }else if(hypot(x-this.fromX,y-this.fromY)>.105)this.moved=true;
    if(this.held==='style'){
      if(!this.hasFoam)return;
      if(y>1.361){
        const swipe=x-this.fromX;
        if(abs(swipe)>.551&&this.time-this.lastStyle>.203){
          this.styleHair(Math.sign(swipe));this.fromX=x;
        }
        if(this.crown){
          this.bendTo=clamp(x*.31,-.364,.364);
          this.height=clamp((y-2.171)*.326,-.137,.257);
        }
      }
      return;
    }
    // Interpolate fast swipes. Never paint the line from a button
    // or from the last place the pointer was before it left the fur.
    const frame=coatFrame(this.g.pose);
    const n=max(1,Math.ceil(length/.118));
    for(let i=1;i<=n;i++){
      const q=local(frame,x-dx*(1-i/n),y-dy*(1-i/n));
      if(this.held==='wash')this.wash(q.x,q.y,start?.085:length*.462/n);
      else this.rinse(q.x,q.y,start?.437:length*1.684/n);
    }
    if(this.shower)this.water();
  }
  drag(x,y){
    if(this.held==='duck'){
      this.x=x;this.y=y;
      this.duck.drag(x);
      this.bob=.686;
    }else if(this.tracking){
      if(this.button&&hypot(x-this.fromX,y-this.fromY)>.16)this.moved=true;
      this.use(x,y);
    }
  }
  up(x,y,cancel=false){
    if(this.button&&!this.moved){
      if(cancel&&this.tool!==this.previous)this.select(this.previous);
      else if(!cancel&&this.previous===this.tool)this.select(null);
    }
    if(!cancel&&this.held==='style'&&!this.moved)this.styleHair(1);
    if(this.held==='duck')this.duck.release(cancel);
    if(this.shower)this.stopWater();
    this.button=this.held=null;this.tracking=this.moved=false;
  }
  shake(){
    this.splash=this.bob=1;
    this.duck.peep();this.spray(.81,.496,9);
    if(this.crown&&this.tool==='style'&&!this.tracking)this.styleHair(1);
  }
  spray(x,y,count){
    const density=this.g.fx.density??1;
    const limit=this.g.calm?10:Math.ceil(43*density);
    const amount=Math.ceil(count*density);
    for(let i=0;i<amount&&this.drops.length<limit;i++){
      this.drops.push({x,y,vx:rand(-1.72,1.72),vy:rand(.664,2.816),r:rand(.019,.051),age:0});
    }
  }
  rinse(x,y,amount){
    if(!this.hasFoam)return;
    const before=this.suds.length;
    for(let i=this.suds.length-1;i>=0;i--){
      const tuft=this.suds[i];
      if((x-tuft.x)**2+(y-tuft.y)**2<rinseRadius**2)this.suds.splice(i,1);
    }
    if(this.suds.length<before&&this.time>=this.nextPlip){
      this.nextPlip=this.time+rand(.227,.433);
      this.g.sound.clip('plip',rand(.059,.082),rand(.827,1.281));
    }
    // Rinse the near bun, tuft or ear independently of the other side.
    // The three locks retain their shapes and never grow back on release.
    if(this.crown&&y>.426&&y<1.563+this.crown+this.height){
      for(let i=0;i<3;i++){
        const d=abs(x-(i-1)*.568-this.bend*clamp(y-.72));
        if(d<.458)this.locks[i]=max(0,this.locks[i]-amount);
        if(this.locks[i]<.139)this.locks[i]=0;
      }
      if(!this.locks.some(Boolean)){
        this.crown=this.height=this.bendTo=0;
      }
    }
    if(this.hasFoam)return;
    const washed=this.ready;
    this.effort=0;this.dry=1;
    if(washed){
      this.done=this.time;this.p.celebrate(0,1.862,false,true);
      this.p.guide(clean);
    }else{
      this.g.sound.bubble(.306);this.guide();
    }
  }
  stopWater(){
    this.waterOff=this.time;
    this.g.sound.rinse(false);
  }
  water(){
    this.wet=1;this.scrub=0;this.bob=.458;
    this.g.sound.water(this.x,this.y);
    if(this.time>=this.nextDrop){
      this.nextDrop=this.time+.065;
      this.spray(this.x,this.y,2);
    }
  }
  step(dt){
    const t=this.time;
    this.sneeze(dt);
    this.bob=max(0,this.bob-dt*1.584);
    this.splash=max(0,this.splash-dt*1.593);
    this.wiggle=max(0,this.wiggle-dt*1.417);
    this.scrub=max(0,this.scrub-dt*2.7);
    this.wet=max(0,this.wet-dt*4.876);
    this.dry=max(0,this.dry-dt*1.173);
    if(this.dry>.18&&t>=this.nextDrop){
      this.nextDrop=t+.071;this.spray(.693*sin(t*34),1.473,3);
    }
    if(this.shower){
      this.water();
      if(this.hasFoam){
        const q=local(coatFrame(this.g.pose),this.x,this.y);
        this.rinse(q.x,q.y,dt*2.83);
      }
    }
    if(this.held!=='style')this.bendTo=damp(this.bendTo,0,3.16,dt);
    this.bend=damp(this.bend,this.bendTo,13,dt);
    this.duck.step(dt);
    if(this.glee>2&&this.p.text===clean)this.guide();
    if(this.held==='duck'||t<this.duck.quack+1.186&&!this.tracking)this.p.watch(this.duck.x,this.duck.y,.948);
    else if(this.shower)this.p.watch(this.x,this.y);
    else if(this.held)this.p.watch(this.x,this.y,.711);
    if(t>this.nextBubble){
      this.blob(rand(-1.312,1.312),.371);this.nextBubble=t+rand(.593,1.388);
    }
    for(let i=this.bubbles.length-1;i>=0;i--){
      const b=this.bubbles[i];b.age+=dt;
      b.x+=dt*(b.vx+.141*sin(b.phase+3.46*t));b.y+=b.vy*dt;
      if(b.age>b.life||abs(b.x)>this.p.stage.half+.328)this.bubbles.splice(i,1);
    }
    for(let i=this.flecks.length-1;i>=0;i--){
      const d=this.flecks[i];d.age+=dt;d.vy-=6.052*dt;
      d.x+=d.vx*dt;d.y+=d.vy*dt;
      if(d.y<.348||d.age>.87)this.flecks.splice(i,1);
    }
    for(let i=this.drops.length-1;i>=0;i--){
      const d=this.drops[i];d.age+=dt;d.vy-=7.981*dt;
      d.x+=d.vx*dt;d.y+=d.vy*dt;
      if(d.y<.338||d.age>1.4)this.drops.splice(i,1);
    }
  }
}
