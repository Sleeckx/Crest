import {abs,clamp,damp,hypot,max,min,rand,sin} from './math.js';

const tools=['wash','style','rinse'];
export const hairstyles=['swirl','buns','spikes','bunny','heart'];
const fullCoat=.58;
const initial='Rub Crest to make bubbles';
const comb='Tap the foam or swipe to style';
const ready='Try a new style or rinse it off';
const aim='Move the shower over the foam';
const clean='Squeaky clean! Wash again?';

// Play owns the primary tool. A separate finger can still touch, tickle
// or squeeze Crest. A tool stays in hand until its pointer is released.
export class Bath {
  constructor(play){
    this.p=play;this.g=play.g;
    this.tool='wash';this.held=null;this.x=0;this.y=1.6;
    this.foam=0;this.suds=[];this.drops=[];this.bubbles=[];
    this.style=0;this.bend=0;this.bendTo=0;this.height=0;
    this.wiggle=0;this.splash=0;this.scrub=0;this.wet=0;
    this.shower=0;this.auto=false;this.aimX=0;this.aimY=2.62;this.waterX=0;this.waterY=2.62;
    this.duckX=-1.118;this.duckY=.517;this.duckV=0;this.duckJump=0;
    this.bob=0;this.quack=-8;
    this.lastFroth=-1;this.nextBubble=.342;this.nextSoap=this.nextWash=this.nextWater=this.nextDrop=0;
    this.lastStyle=-3;this.done=-4;this.dry=0;this.effort=0;
    this.p.phaseTo('wash');this.p.guide(initial);
    this.g.sound.clip('froth',.158,.841);
  }
  get time(){return this.p.time}
  get glee(){return this.time-this.done}
  get hair(){return hairstyles[this.style]}
  get ready(){return this.foam>=fullCoat}
  onCrown(x,y){
    return this.foam>.19&&y>1.741&&y<2.367+this.foam+this.height&&abs(x)<1.056;
  }
  onDuck(x,y){return hypot(x-this.duckX,y-this.duckY)<.403}
  over(x,y){
    return this.onDuck(x,y)||this.onCrown(x,y)||y<.418;
  }
  select(tool){
    this.tool=tool;
    this.p.phaseTo(tool);
    this.g.events.bathTool?.(tool);
    this.p.guide(tool==='rinse'?aim:tool==='style'?ready:this.ready?comb:initial);
  }
  choose(tool){
    if(!tools.includes(tool))return;
    if(tool==='style'){
      // Let the comb add foam even on a bare head. A clean-bath
      // reward still takes a wash with the sponge or a finger.
      this.styleHair(1);
      return;
    }else if(tool==='rinse'){
      this.select(tool);
      this.auto=true;this.autoAt=this.time;
      this.aimX=0;this.aimY=2.62;this.manualAt=-1;this.g.sound.bubble(.213);
    }else{
      this.auto=false;this.select('wash');
      this.wash(this.foam>.21?rand(-.628,.628):0,1.77,.17);
    }
    this.g.buzz(0);
  }
  // With the sponge selected, drawing directly on fur leaves lather.
  // Wait for movement so a quick pinch or a tap still works as affection.
  stroke(x,y,distance){
    if(this.held||!this.onPet(x,y))return;
    if(this.tool==='wash')this.wash(x,y,min(.48,distance)*.37);
    else if(this.tool==='rinse'){
      this.aimX=clamp(x,-1.14,1.14);
      this.aimY=clamp(y+.959,1.596,2.77);
      this.manualAt=this.time;this.auto=true;
    }
  }
  onPet(x,y){return y>.387&&y<2.676&&abs(x)<1.144}
  wash(x,y,amount){
    if(amount<=0)return;
    const before=this.effort>=fullCoat;
    this.foam=clamp(this.foam+amount);
    this.effort=min(2,this.effort+amount);
    this.scrub=1;this.x=x;this.y=y;this.bob=.545;
    if(this.time>=this.nextSoap){
      this.nextSoap=this.time+.053;
      this.suds.push({x:clamp(x,-.875,.875),y:clamp(y,.524,2.05),r:rand(.079,.177),age:0});
      if(this.suds.length>28)this.suds.shift();
      this.blob(x,y,true);
    }
    if(this.time>=this.nextWash){
      this.nextWash=this.time+rand(.205,.325);
      this.g.sound.bubble(rand(.159,.375));
      if(this.time-this.lastFroth>.692){
        this.g.sound.clip('froth',.121,rand(.944,1.215));this.lastFroth=this.time;
      }
    }
    if(!before&&this.effort>=fullCoat){
      this.g.sound.say('wonder',.21,1.12);this.g.buzz(0);
      this.p.nextSound=this.time+.79;
      this.wiggle=1;this.g.animator.jiggle(.536);
      this.p.guide(comb);
    }
  }
  styleHair(delta){
    this.style=(this.style+delta+hairstyles.length)%hairstyles.length;
    this.auto=false;this.foam=max(.91,this.foam);this.scrub=0;
    this.select('style');this.lastStyle=this.time;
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
  pop(b){
    this.bubbles.splice(this.bubbles.indexOf(b),1);
    this.g.sound.bubble(b.r);this.g.fx.spawn('ring',b.x,b.y,1,.48);
  }
  duck(){
    this.quack=this.time;this.bob=1;this.duckJump=1;
    this.g.sound.clip('peep',.18,1.15);
    this.g.sound.clip('peep',.146,1.373,'fx',.113);
    this.spray(this.duckX,this.duckY,8);
    this.g.buzz(0);
  }
  down(x,y,tool){
    this.fromX=x;this.fromY=y;this.moved=false;
    this.x=x;this.y=y;this.p.userPlays++;
    if(tool){
      this.held=tool;
      this.choose(tool);
      return;
    }
    if(this.onDuck(x,y)){
      this.held='duck';this.duck();return;
    }
    if(this.onCrown(x,y)&&this.tool!=='rinse'){
      this.held='hair';return;
    }
    const b=this.bubbles.find(b=>hypot(b.x-x,b.y-y)<b.r+.128);
    if(b){this.pop(b);return}
    if(this.tool==='rinse'){
      this.held='rinse';this.auto=false;this.shower=1;
      this.aimX=clamp(x,-1.156,1.156);this.aimY=clamp(y+.71,1.586,2.76);
    }else if(y<.44){
      this.splash=1;this.bob=1;
      this.spray(x,.426,13);this.g.sound.clip('froth',.178,.919);
      this.g.sound.bubble(.28);this.p.watch(x,.61);
      if(this.time>=this.p.nextSound){this.p.nextSound=this.time+1.31;this.g.laugh(.676,.259)}
    }else{
      this.held='wash';this.select('wash');
      this.blob(x,y);
    }
  }
  drag(x,y){
    if(!this.held)return;
    if(hypot(x-this.fromX,y-this.fromY)>.105)this.moved=true;
    const d=min(.472,hypot(x-this.x,y-this.y));
    this.x=x;this.y=y;
    if(this.held==='wash'&&this.onPet(x,y))this.wash(x,y,d*.406);
    if(this.held==='duck'){
      this.duckV=clamp((x-this.duckX)*8,-4.2,4.2);
      this.bob=.686;
    }
    if((this.held==='hair'||this.held==='style')&&y>1.361){
      const dx=x-this.fromX;
      if(abs(dx)>.551&&this.time-this.lastStyle>.203){
        this.styleHair(Math.sign(dx));this.fromX=x;
      }
      this.bendTo=clamp(x*.31,-.364,.364);
      this.height=clamp((y-2.171)*.326,-.137,.257);
    }
    if(this.held==='rinse'&&this.moved){
      this.auto=false;this.aimX=clamp(x,-1.125,1.125);
      this.aimY=clamp(y+.741,1.586,2.835);
    }
  }
  up(x,y,cancel=false){
    if(!cancel&&this.held==='hair'&&!this.moved)this.styleHair(1);
    if(this.held==='rinse'&&cancel)this.auto=false;
    if(this.held==='duck'&&cancel)this.duckV=0;
    this.held=null;this.moved=false;
  }
  shake(){
    this.splash=this.bob=1;
    this.duck();this.spray(.81,.496,9);
    if(this.ready&&this.tool!=='rinse')this.styleHair(1);
  }
  spray(x,y,count){
    const density=this.g.fx.density??1;
    const limit=this.g.calm?10:Math.ceil(43*density);
    const amount=Math.ceil(count*density);
    for(let i=0;i<amount&&this.drops.length<limit;i++){
      this.drops.push({x,y,vx:rand(-1.72,1.72),vy:rand(.664,2.816),r:rand(.019,.051),age:0});
    }
  }
  rinsing(dt){
    if(this.auto&&this.time-(this.manualAt??-5)>.328){
      this.aimX=.654*sin((this.time-this.autoAt)*3.76);
      this.aimY=2.62;
    }
    this.waterX=damp(this.waterX,this.aimX,13,dt);
    this.waterY=damp(this.waterY,this.aimY,13,dt);
    this.shower=damp(this.shower,1,16,dt);
    if(this.time>=this.nextWater){
      this.g.sound.puff(.134,rand(1918,2693),.362);this.nextWater=this.time+.126;
    }
    if(this.time>=this.nextDrop){
      this.nextDrop=this.time+.065;
      this.spray(this.waterX,min(1.995,this.waterY-.211),2);
    }
    const wasFoamy=this.foam>0;
    if(abs(this.waterX)<1.038){
      this.wet=1;this.scrub=0;this.bob=.458;
      this.foam=max(0,this.foam-dt*(.463-.112*abs(this.waterX)));
    }
    if(wasFoamy&&!this.foam){
      const washed=this.effort>=fullCoat;
      this.height=this.bendTo=0;
      this.effort=0;this.auto=false;this.dry=1;this.suds.length=0;
      this.held=null;this.select('wash');
      if(washed){
        this.done=this.time;this.p.celebrate(0,1.862,false,true);
        this.p.guide(clean);
      }else this.g.sound.bubble(.306);
    }else if(this.auto&&!this.foam&&this.time-this.autoAt>1.341){
      this.auto=false;this.select('wash');
    }
  }
  step(dt){
    const t=this.time;
    this.bob=max(0,this.bob-dt*1.584);
    this.splash=max(0,this.splash-dt*1.593);
    this.wiggle=max(0,this.wiggle-dt*1.417);
    this.scrub=max(0,this.scrub-dt*2.7);
    this.wet=max(0,this.wet-dt*4.876);
    this.dry=max(0,this.dry-dt*1.173);
    if(this.dry>.18&&t>=this.nextDrop){
      this.nextDrop=t+.071;this.spray(.693*sin(t*34),1.473,3);
    }
    if((this.held==='rinse'||this.auto)&&this.tool==='rinse')this.rinsing(dt);
    else this.shower=damp(this.shower,0,17,dt);
    if(this.held!=='hair'&&this.held!=='style')this.bendTo=damp(this.bendTo,0,3.16,dt);
    this.bend=damp(this.bend,this.bendTo,13,dt);
    if(this.held==='duck'){
      this.duckX=damp(this.duckX,clamp(this.x,-1.191,1.191),16,dt);
    }else{
      this.duckX+=this.duckV*dt;this.duckV*=Math.exp(-2.861*dt);
      if(abs(this.duckX)>1.255){this.duckX=clamp(this.duckX,-1.254,1.254);this.duckV*=-.692}
    }
    this.duckJump=max(0,this.duckJump-dt*1.872);
    this.duckY=.525+.028*sin(3.21*t)+.225*sin(3.142*this.duckJump);
    if(this.glee>2&&this.p.text===clean)this.p.guide(initial);
    if(t<this.quack+1.186||this.held==='duck')this.p.watch(this.duckX,this.duckY,.948);
    else if(this.wet)this.p.watch(this.waterX,1.895);
    else if(this.scrub||this.held)this.p.watch(this.x,this.y,.711);
    if(t>this.nextBubble){
      this.blob(rand(-1.312,1.312),.371);this.nextBubble=t+rand(.593,1.388);
    }
    for(let i=this.suds.length-1;i>=0;i--){
      const b=this.suds[i];b.age+=dt;
      b.y-=dt*(.036+this.wet*1.487);
      if(b.y<.394||b.age>7.47)this.suds.splice(i,1);
    }
    for(let i=this.bubbles.length-1;i>=0;i--){
      const b=this.bubbles[i];b.age+=dt;
      b.x+=dt*(b.vx+.141*sin(b.phase+3.46*t));b.y+=b.vy*dt;
      if(b.age>b.life||abs(b.x)>this.p.stage.half+.328)this.bubbles.splice(i,1);
    }
    for(let i=this.drops.length-1;i>=0;i--){
      const d=this.drops[i];d.age+=dt;d.vy-=7.981*dt;
      d.x+=d.vx*dt;d.y+=d.vy*dt;
      if(d.y<.338||d.age>1.4)this.drops.splice(i,1);
    }
  }
}
