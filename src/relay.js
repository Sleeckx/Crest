// A pass uses the same horizontal axis on both phones. Each player sees
// their own end at the bottom. No shared wall clock or latency estimate.
const {sin,PI,min,max,abs}=Math;
export const clampX=x=>min(.92,max(.08,x));
const valid=x=>Number.isFinite(x)&&x>=.08&&x<=.92;
export const powers=['basket','breeze','shine'];
export const goal=12;
const bounce=x=>.08+.84-abs((x+1.6)%1.68-.84);
export function gates(round,phase){
  const shift=round.turn*1.65;
  if(round.stage===0){
    return [{x:.5+sin(phase+shift)*(round.catches?.246:.12),r:round.catches?.143:.19,type:'star'}];
  }
  const goldLeft=round.turn%3===0;
  const drift=round.stage===2?.114:.096;
  return [0,1].map(i=>{
    const gold=goldLeft===(i===0);
    return {x:(i===0?.266:.734)+sin(phase*(i?1.19:1)+shift+2.2*i)*drift,
      r:(gold?.094:.131)-(round.stage===2?.012:0),type:gold?'gold':'heart'};
  });
}
// The finger sets the crossing point. A bent path lets players bank off
// either wall. Wind reverses between throws, with a second gust in stage 3.
export function flight(round,aim,phase){
  const {turn,start,stage}=round;
  const gate=gates(round,phase).find(g=>abs(aim-g.x)<=g.r);
  const wind=(stage===0?0:stage===1?.146:.224)*(turn%2?1:-1)*round.slow;
  const end=aim+(aim-start)*.46+wind;
  return {start,aim,end,phase,gate,wind,wave:stage===2?.142*round.slow:0,
    duration:(2330-288*stage-(gate?.type==='gold'?265:0))/round.slow};
}
export function position(shot,t){
  const {start,aim,end,wind,wave}=shot;
  if(t===.5)return aim;
  const v=2*t;
  const bend=(v-1)*v*.5;
  return bounce(start+(aim-start)*v+(end-2*aim+start)*bend+
    (sin(2*PI*t)*wind*.31+wave*sin(4*PI*t)));
}
function initial(){
  return {turn:0,stage:0,catches:0,streak:0,score:0,energy:3,start:.5,net:.5,aim:.5,
    phase:0,slow:1,radius:.142,boost:1,used:[],choosing:null,done:false};
}
export class Relay{
  constructor(player,send){
    Object.assign(this,initial());
    this.me=player;this.send=send;
    this.last=0;this.nextSend=0;this.hold=0;
  }
  get throwing(){return (this.turn%2)===this.me}
  get preview(){return this.shot||flight(this,this.aim,this.phase)}
  get playing(){return !this.done&&this.choosing===null}
  progress(now){return this.shot?min(1,max(0,(now-this.launched)/this.shot.duration)):0}
  move(x,now){
    if(!this.playing||now<this.hold||!Number.isFinite(x))return;
    if(this.throwing){
      if(this.shot)return;
      this.aim=clampX(x);
    }else this.net=clampX(x);
    this.sync(now);
  }
  sync(now){
    if(!this.playing||now<this.nextSend||now<this.hold||this.throwing&&this.shot)return;
    const x=this.throwing?this.aim:this.net;
    if(!this.throwing&&x===this.lastNet)return;
    this.nextSend=now+58;this.lastNet=x;
    this.send({kind:'move',turn:this.turn,x,phase:this.phase});
  }
  launch(now){
    if(!this.throwing||!this.playing||this.shot||now<this.hold)return false;
    this.fire(this.aim,this.phase,now);
    this.send({kind:'throw',turn:this.turn,x:this.aim,phase:this.phase});
    return true;
  }
  fire(x,phase,now){
    this.aim=x;this.phase=phase;
    this.shot=flight(this,x,phase);this.launched=now;this.hold=0;
  }
  receive(msg,now){
    if(this.done||msg?.turn!==this.turn)return;
    const {x,phase,kind}=msg;
    if(kind==='pick'){this.pick(msg.power,1-this.me);return}
    if(!this.playing||!valid(x))return;
    if(this.throwing){
      if(kind==='move')this.net=x;
      if(kind==='catch'&&this.shot)this.finish(x,now);
    }else if(!this.shot&&Number.isFinite(phase)&&phase>=0&&phase<=1e6){
      if(kind==='move'){this.aim=x;this.phase=phase}
      if(kind==='throw')this.fire(x,phase,now);
    }
  }
  tick(now){
    const dt=this.last?min(100,max(0,now-this.last)):0;
    this.last=now;
    if(!this.playing||now<this.hold)return;
    if(!this.shot){
      this.phase+=dt*.001*(1.15+this.stage*.448)*this.slow;
      if(this.throwing)this.sync(now);
    }else if(!this.throwing&&now>=this.launched+this.shot.duration){
      // Catch on the receiver's own clock using its actual touch position.
      // Both devices derive the score from the same shot and basket.
      const msg={kind:'catch',turn:this.turn,x:this.net};
      this.finish(this.net,now);
      this.send(msg);
    }
  }
  finish(net,now){
    const {shot}=this,at=position(shot,1),dist=abs(at-net);
    const ok=!!shot.gate&&dist<=this.radius;
    const perfect=ok&&dist<=this.radius*.29;
    const route=shot.gate?.type;
    this.streak=ok?this.streak+1:0;
    const bonus=perfect?45:0;
    const points=ok?Math.round(((route==='gold'?200:100)+bonus+min(5,this.streak-1)*15)*this.boost):0;
    this.score+=points;
    if(ok){
      this.catches++;
      if(route==='heart')this.energy=min(3,this.energy+1);
    }else this.energy--;
    this.result={ok,perfect,points,route,net,at,shot};
    this.turn++;this.hold=now+1100;this.lastNet=null;this.shot=null;
    this.start=net;this.net=shot.start;this.aim=.5;this.phase=0;
    this.done=this.energy===0||this.catches===goal;
    if(ok&&!this.done&&this.catches%4===0){
      this.stage++;
      this.choosing=this.stage%2;
      this.radius-=.018;
    }
  }
  pick(power,player=this.me){
    if(player!==this.choosing||!powers.includes(power)||this.used.includes(power))return;
    this.used.push(power);
    if(power==='basket')this.radius+=.05;
    if(power==='breeze')this.slow=.76;
    if(power==='shine')this.boost=1.5;
    this.choosing=null;
    if(player===this.me)this.send({kind:'pick',turn:this.turn,power});
  }
}
