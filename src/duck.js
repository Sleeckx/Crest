import {abs,clamp,cos,damp,exp,hypot,max,min,ramp,rand,sin} from './math.js';

// A duck drifts between the two paws. Crest can make a short rally,
// but the player always gets first dibs, even halfway through a stroke.
export const duckTap=.719;
const edge=1.239;
export class Duck {
  constructor(bath){
    this.bath=bath;
    this.x=-1.118;this.y=.517;this.v=0;this.hop=0;
    this.facing=-1;this.quack=-8;this.glide=false;
    this.next=rand(2.62,3.98);
    this.paddle=null;
    this.reply=false;this.passes=0;
  }
  get scaleX(){return (this.facing>0?1:-1)*(.674+.326*abs(this.facing))}
  get angle(){
    return .124*sin(this.bath.time*3.21)+.229*this.hop+.103*Math.sign(this.scaleX)*clamp(this.v,-2,2);
  }
  hit(x,y,overFoam=false){
    // Keep a generous grab radius in the clear. Where it overlaps the
    // foam, test the bill, head and body in the duck drawing's 120 px box.
    const dx=x-this.x,dy=this.y-y;
    if(!overFoam)return hypot(dx,dy)<(this.bath.tool?.251:.372);
    if(abs(dx)>.35||abs(dy)>.35)return false;
    const a=this.angle,c=cos(a),s=sin(a),u=dx/this.scaleX;
    const X=60+(u*c+dy*s)*120/.619,Y=60+(dy*c-u*s)*120/.619;
    return (X-45)**2+(Y-48)**2<34**2||
      ((X-63)/51)**2+((Y-80)/26)**2<1||
      (X>0&&X<27&&Y>=45&&Y<=64)||(X>80&&X<109&&Y>=52&&Y<=77);
  }
  peep(byPlayer=true){
    const b=this.bath,g=b.g;
    this.quack=b.time;this.hop=byPlayer?1:.86;b.bob=1;
    const pitch=rand(1.047,1.204);
    g.sound.clip('peep',byPlayer?.18:.12,pitch);
    if(byPlayer){
      g.sound.clip('peep',.145,min(1.49,pitch*1.193),'fx',.113);
      g.buzz(0);
    }
    b.spray(this.x,this.y,byPlayer?8:6);
  }
  stop(){
    const a=this.paddle;
    if(a&&!a.cancelled){
      a.cancelled=this.bath.time;
      a.x??=this.x;a.y??=this.y;
      this.passes=0;
    }
  }
  grab(){
    this.stop();this.v=0;this.reply=false;this.glide=false;this.passes=0;
    this.lastDrag=this.bath.time;
    this.peep();
  }
  drag(x){
    this.v=clamp((x-this.x)*8,-4.2,4.2);
    this.lastDrag=this.bath.time;
  }
  release(cancel){
    // A held duck should stay where it was put. A recent flick coasts.
    if(cancel)this.v=0;
    else this.v*=1-ramp(.18,.31,this.bath.time-this.lastDrag);
    this.reply=!cancel;
    this.next=this.bath.time+(cancel?3.6:.23);
  }
  drift(dt){
    const b=this.bath;
    if(b.held==='duck'){
      this.x=damp(this.x,clamp(b.x,-1.191,1.191),16,dt);
    }else{
      // Exponential drag has a predictable stopping distance at any FPS.
      const k=this.glide?1.67:2.861,decay=exp(-k*dt);
      this.x+=this.v*(1-decay)/k;this.v*=decay;
      if(abs(this.x)>edge){
        this.x=clamp(this.x,-edge,edge);
        this.v*=-.526;
      }
    }
    this.hop=max(0,this.hop-dt*1.872);
    this.y=.525+.028*sin(3.21*b.time)+.225*sin(3.142*this.hop)*(b.g.calm?.52:1)*(this.glide?.64:1);
    // Face the direction of travel until the duck comes to rest.
    const facing=abs(this.v)>.47?-Math.sign(this.v):Math.sign(abs(this.x)>.27?this.x:this.facing)||1;
    this.facing=damp(this.facing,facing,16,dt);
  }
  step(dt){
    const b=this.bath,t=b.time,g=b.g;
    this.drift(dt);
    const busy=b.held||b.tracking||g.responding||g.events.panel?.()||b.squint||
      b.sniff<1.6||b.glee<1.7||t-b.lastStyle<1.42||b.scrub>0||b.wet>0||b.splash>0;
    if(busy){
      this.stop();
      if(b.held!=='duck')this.next=max(this.next,t+(this.reply?.176:1.98));
    }
    if(!busy&&!this.paddle&&t>=this.next&&abs(this.v)<.79){
      const side=abs(this.x)>.016?Math.sign(this.x):this.v<0?-1:1;
      this.paddle={side,start:t,responding:this.reply,struck:false};
      this.reply=false;
    }
    const a=this.paddle;
    if(!a)return;
    const elapsed=t-a.start;
    if(elapsed>1.92||a.cancelled&&t-a.cancelled>.162){
      this.paddle=null;
      return;
    }
    if(a.cancelled)return;
    b.p.watch(this.x,this.y);
    if(elapsed>=duckTap&&!a.struck){
      a.struck=true;a.x=this.x;a.y=this.y;
      this.glide=true;
      this.v=-a.side*(abs(this.x)+rand(.776,1.01))*1.67;
      this.peep(false);
      g.animator.jiggle(.447);
      g.sound.bubble(.15);g.feelings.notice('cheer',.094);
      if(!this.passes&&(a.responding||Math.random()<.54)){
        this.passes=1;
        this.next=t+rand(1.312,1.791);
      }else{
        this.passes=0;
        this.next=t+rand(5.5,9.3);
      }
    }
    if(elapsed>=duckTap+.326&&!a.laughed){
      a.laughed=true;
      if(t>=b.p.nextSound){
        if(a.responding||this.passes===0)g.laugh(rand(.38,.602),.21);
        else g.sound.say('coo',.147,rand(1.06,1.18));
        b.p.nextSound=t+.949;
      }
      if(a.responding)g.fx.spawn('heart',a.side*.714,1.544,1,.48);
    }
  }
}
