import {tr} from './lang.js';
import {PI,abs,clamp,damp,hypot,max,min,mix,pick,ramp,rand,sin} from './math.js';
import {treats} from './memory.js';
import {mouthPoint,firstBite,lastBite} from './mouth.js';

function shuffle(items) {
  const a=items.slice();
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}

class Activity {
  constructor(p){this.p=p;this.g=p.g;this.s=p.stage}
}

// Play on the same ground plane as the ordinary lift and drop interaction.
// A landing compresses the mat before its rebound launches the next jump.
export class Bounce extends Activity {
  constructor(p) {
    super(p);
    this.pad=this.target=0;this.velocity=0;this.touched=0;this.chain=0;
    this.press=0;this.airTime=0;this.star=null;this.first=true;
    this.dir=pick([-1,1]);this.nextBoost=0;
    p.phaseTo('ready');this.placeStar();
    p.guide('Slide the trampoline under me');
  }
  get limit(){return max(.5,this.s.half-1.57)}
  get peak(){return min(this.s.ceiling-3.04,this.s.fly-.156,this.g.calm?3.16:5.74)}
  placeStar(){
    const x=(this.star?-Math.sign(this.star.x):this.dir)*this.limit*rand(.493,.96);
    this.star={x,y:min(this.s.ceiling-.54,this.peak*rand(.71,.96)+1.4),born:this.p.time};
  }
  launch(){
    const {g,p}=this;
    const goal=clamp(this.peak*(.71+.077*min(this.chain,3))+(this.boost?.61:0),.24,this.peak);
    const reach=2*Math.sqrt(2*goal/14.6);
    this.velocity=this.first?this.dir*this.limit*.756/reach:
      clamp((g.x-this.pad)*2.151+this.dir*1.65+.24*this.velocity,-3.15,3.15);
    if(abs(this.velocity)<.88)this.velocity=this.dir*1.054;
    this.first=false;this.boost=false;
    p.leap(goal);this.airTime=0;
    this.dir=-Math.sign(this.velocity);
    p.phaseTo('up');
    g.sound.pop(.977+min(this.chain,6)*.076,.125,.186);
  }
  step(dt) {
    const {g,s,p}=this,t=p.phaseTime;
    this.press=max(0,this.press-dt*3.395);
    if(this.star){
      this.star.x=clamp(this.star.x,-this.limit,this.limit);
      this.star.y=min(this.star.y,this.peak+1.57);
    }
    const change=!this.dragging&&p.time>this.touched?g.tiltX*dt*5.2:0;
    this.target=clamp(this.target+change,.955-s.half,s.half-.955);
    this.pad=damp(this.pad,this.target,24,dt);
    if(p.phase==='ready'){
      p.watch(this.star.x,this.star.y,.7);p.run(this.pad,dt,1.533);
      if(t>.631&&g.air<=0&&abs(g.x-this.pad)<.764)this.launch();
      else if(t>1.3&&g.air<=0){
        this.pad=this.target=g.x;this.launch();
      }
      return;
    }
    if(p.phase==='rest'){
      p.watch(this.pad,.08);p.run(g.x,dt);
      return;
    }
    if(p.phase==='spring'){
      if(t>.163)this.launch();return;
    }
    g.x+=this.velocity*dt;
    if(abs(g.x)>=this.limit){g.x=clamp(g.x,-this.limit,this.limit);this.velocity=-Math.sign(g.x)*abs(this.velocity)}
    p.runner=this.velocity*.571;p.speed=damp(p.speed,0,9,dt);
    p.stance=damp(p.stance,.904,11,dt);
    this.airTime+=dt;
    const dx=this.star.x-g.x,dy=this.star.y-g.air;
    if(g.vy>-.42&&!this.collected){
      p.watch(this.star.x,this.star.y);
      if(abs(dx)<1.17&&dy<2.32&&dy>.55)p.reach(this.star.x,this.star.y,.79);
    }else p.watch(this.pad,.12,.828);
    if(!this.collected&&abs(dx)<.965&&dy<2.064&&dy>.336){
      const x=this.star.x,y=this.star.y;
      this.placeStar();this.star.born=p.time+.53;
      this.bonus=true;p.joy=1;p.joyTime=0;
      g.fx.spawn('star',x,y,4,.72);g.fx.spawn('twinkle',x,y,6,.86);
      g.sound.sparkle();g.buzz();
      this.collected=true;
    }
    if(g.air>0||this.airTime<.081)return;
    const gap=abs(g.x-this.pad);
    if(gap<.961){
      this.press=1;this.chain++;p.phaseTo('spring');
      p.celebrate(g.x,.18,true,this.chain%5===0);
      if(this.bonus){
        g.score++;g.events.mode?.(g.mode,g.score);
        g.award(1);p.guide(tr('Star bonus! · {0} in a row',this.chain));
      }else p.guide(tr('Nice catch! · {0} in a row',this.chain));
      this.bonus=this.collected=false;
    }else{
      this.chain=0;this.first=true;this.bonus=this.collected=false;
      p.phaseTo('rest');p.wiggle=1;p.guide('Soft landing! Tap for another jump');
      g.sound.say('brrp',.216,.996);
    }
  }
  down(x){
    this.dragging=true;this.drag(x);
    if(this.p.phase==='rest'){
      this.p.phaseTo('ready');this.p.guide('Slide the trampoline under me');
      this.dir=x>0?-1:1;
    }
  }
  drag(x){this.target=x;this.touched=this.p.time+.574}
  up(){this.dragging=false}
  shake(){
    if(this.p.time<this.nextBoost)return;
    this.nextBoost=this.p.time+1.74;this.boost=true;
    if(this.p.phase==='rest'){this.down(this.g.x);this.up()}
    this.g.fx.spawn('star',this.pad,.176,4,.54);
  }
}

export class Pairs extends Activity {
  constructor(p){
    super(p);this.deal();
  }
  deal(){
    this.deck=shuffle(['ball','star','dress','berry','nap','heart','firefly','donut','drum','sweet','daisy','cup','trampoline']).slice(0,4);
    this.cards=shuffle([...this.deck,...this.deck]).map((id,i)=>({i,id,face:0,seen:false,found:false,glow:0}));
    this.matches=0;this.chosen=[];this.hint=null;this.fails=0;
    this.g.sound.clip('ruffle',.281,1.006);
    this.p.phaseTo('guess');this.p.guide('Turn over two matching cards');
  }
  pos(i){
    const s=this.s,step=min(s.w*.227/s.u,1.28);
    const size=step*.895;
    const room=(s.h-s.bottom-s.floor)/s.u;
    const mid=clamp(room*.48,step+.164,step+1.096);
    return {x:(i%4-1.5)*step,y:-mid+(i<4?.546:-.546)*step,size};
  }
  help(){
    const open=this.chosen[0];
    const matches=this.cards.filter(c=>!c.found&&c!==open&&c.seen&&(!open||c.id===open.id));
    if(matches.length){
      this.hint=pick(matches);this.hint.glow=1;
      this.p.guide('Psst… try this one');
      this.g.sound.say('coo',.169,1.013);
    }
  }
  step(dt){
    const {p}=this,t=p.phaseTime;
    let last=this.chosen.at(-1);
    if(this.hint&&this.hint.glow>.014)last=this.hint;
    if(last){
      const {x,y}=this.pos(last.i);
      p.watch(x,y,.816);
    }else p.watch(.17*sin(p.time),-.1,.583);
    for(const c of this.cards){
      const goal=c.found||this.chosen.includes(c)?1:0;
      c.face+=clamp(goal-c.face,-5.1*dt,5.1*dt);
      c.glow=max(0,c.glow-.36*dt);
    }
    if(p.phase==='compare'&&t>.363){
      const [a,b]=this.chosen;
      if(a.id===b.id){
        const {x,y}=this.pos(b.i),first=this.pos(a.i);
        a.found=b.found=true;
        this.matches++;this.fails=0;
        this.g.fx.spawn('heart',first.x,first.y,2,.53);
        this.g.sound.pop(1.297,.106,.166);
        p.celebrate(x,y,false,this.matches===4);
        this.chosen=[];
        if(this.matches===4){
          p.guide('All four pairs!');p.round++;p.phaseTo('clear');
        }else{
          p.guide(tr('You found a pair! · {0} / 4',this.matches));p.phaseTo('guess');
        }
      }else{
        this.fails++;p.wiggle=.698;p.guide('Let’s remember those two');p.phaseTo('close');
      }
    }else if(p.phase==='close'&&t>.722){
      this.chosen=[];p.phaseTo('guess');p.guide('Find a matching pair');
      this.g.sound.clip('ruffle',.252,1.417);
    }else if(p.phase==='clear'&&t>2.212)this.deal();
    else if(p.phase==='guess'&&this.chosen.length&&t>2.643&&!this.hint)this.help();
  }
  cardAt(x,y){
    return this.cards.find(c=>{
      const a=this.pos(c.i);return abs(x-a.x)<a.size*.548&&abs(y-a.y)<a.size*.58;
    });
  }
  down(x,y) {
    const {p,g}=this;
    if(p.phase!=='guess')return;
    const c=this.cardAt(x,y);
    if(!c||this.chosen.includes(c)||c.found)return;
    this.p.wiggle=0;
    if(this.hint)this.hint.glow=0;
    this.hint=null;
    this.chosen.push(c);c.seen=true;
    p.phaseTime=0;
    g.sound.clip('flip',.314,this.chosen.length===1?.954:1.124);
    g.buzz(0);
    if(this.chosen.length===2)p.phaseTo('compare');
    else{p.guide('Where’s the other one?');if(this.fails>=2)this.help()}
  }
  shake(){if(this.p.phase==='guess')this.help()}
}

export class Snacks extends Activity {
  constructor(p){super(p);this.previous=null;this.start()}
  start(){
    const options=shuffle(treats).slice(0,3);
    const order=shuffle(options);
    if(this.previous===order[0])order.reverse();
    this.food=options;this.order=order.slice(0,1+min(2,Math.floor(this.p.round/3)));
    this.previous=this.order[0];
    this.item=0;this.dragged=null;this.wrong=-1;
    this.munch=null;this.peek();
  }
  peek(){
    this.p.phaseTo('show');
    this.p.guide(this.order.length===1?'Remember my favorite snack':'Remember the order');
  }
  get goal(){return this.order[this.item]}
  get showTime(){return (this.g.calm?2.54:1.542)+.481*(this.order.length-this.item-1)}
  get thought(){
    const {s}=this;
    return min(s.ceiling-.592,3.471);
  }
  plate(i){return {x:(i-1)*this.s.spread,y:this.s.tableY}}
  get plateSize(){return min(1.241,this.s.spread*.909)}
  served(i){return this.order.slice(0,this.item).includes(this.food[i])}
  // A tap launches from the centre of the plate. A drag launches from
  // the last displayed position, even if the finger is already at the lips.
  snack(i){
    const d=this.dragged;
    if(d?.i===i&&d.move>.082)return {x:d.x,y:d.y+.087,size:1.048,angle:0};
    const {x,y}=this.plate(i);
    return {x,y:y+.086,size:.884*this.plateSize,angle:Math.cos(this.p.time*3+i)*.058};
  }
  flight(){
    const d=this.munch,t=this.p.phaseTime,to=mouthPoint(this.g);
    const f=ramp(0,d.arrival,t);
    // Bend sideways as the snack lifts, and ease into the mouth from
    // below. Once it gets there, follow both lips through every chew.
    const curve=4*f*(1-f);
    const x=mix(d.x,to.x,f)+d.bow*curve;
    const y=mix(d.y,to.y,f)-min(.126,max(0,to.y-d.y)*.119)*curve;
    const bite=ramp(firstBite-.036,firstBite+.053,t);
    const swallow=ramp(lastBite-.122,lastBite,t);
    const size=mix(d.size,.356,f)*(1-.439*bite)*(1-swallow);
    return {x,y,size,angle:mix(d.angle,0,f)+curve*.232};
  }
  step(dt){
    const {p,g}=this,t=p.phaseTime;
    if(this.dragged)p.watch(this.dragged.x,this.dragged.y);
    else if(p.phase==='show')p.watch(.26,this.thought,.771);
    else if(p.phase==='guess'){
      p.watch(sin(t*2.35)*.586,0,.449);
      if(t>5.33)this.peek();
    }else if(p.phase==='retry') {
      p.watch((this.wrong-1)*this.s.spread,this.s.tableY);
      if(t>1.084){this.wrong=-1;this.peek()}
    }
    if(p.phase==='show'&&t>this.showTime&&!this.dragged){
      p.phaseTo('guess');p.guide(this.order.length>1?'Feed me in order':'Tap a plate or drag a snack to me');
    }
    if(p.phase==='eat'){
      p.watch(0,1.028,.617);
      if(t>=firstBite&&!this.munch.bit){
        this.munch.bit=true;
        g.bite(this.goal,0,.419,7);g.buzz();
      }
      if(t>=lastBite&&!this.munch.chewed){
        this.munch.chewed=true;
        g.bite(this.goal,1,.403,4);
        const {x,y}=mouthPoint(g);
        g.feelings.notice('food');p.celebrate(x,y,true);
        g.events.fed?.(this.goal);
      }
      if(t>1.215){
        this.munch=null;this.item++;
        if(this.item===this.order.length){
          this.rushed=g.tasting.rushed(g.clock);
          p.round++;p.phaseTo('cheer');p.guide('Yum! You remembered!');
        }else {
          p.phaseTo('guess');p.guide('What was next?');
        }
      }
    }else if(p.phase==='cheer'){
      if(this.rushed){
        const beat=t*1.38-.213;
        if(beat>=.273&&beat-1.38*dt<.273)g.tinyHiccup();
        if(beat>=.806&&beat-1.38*dt<.806)g.tinyHiccup(true);
      }
      if(t>1.203)this.start();
    }
  }
  overFood(x,y){
    const i=Math.round(x/this.s.spread)+1;
    return i>=0&&i<=2&&!this.served(i)&&abs(y-this.s.tableY-.086)<this.plateSize*.453;
  }
  remind(){
    if(!this.dragged&&['guess','show'].includes(this.p.phase)){
      this.p.guide('Take another peek');this.p.phaseTo('show');
    }
  }
  down(x,y){
    if(!['guess','show'].includes(this.p.phase)||this.dragged)return;
    if(y>this.thought-.529){this.remind();return}
    const i=Math.round(x/this.s.spread)+1;
    if(i<0||i>2||abs(y-this.s.tableY)>.692||this.served(i))return;
    this.dragged={i,x,y,dx:x,dy:y,move:0};
    this.g.sound.clip('tap',.253,1.336);
  }
  drag(x,y){
    if(!this.dragged)return;
    const d=this.dragged;
    d.move=max(d.move,hypot(x-d.dx,y-d.dy));d.x=x;d.y=y;
  }
  up(x,y,cancel){
    const d=this.dragged;if(!d)return;
    const from=this.snack(d.i),to=mouthPoint(this.g);
    this.dragged=null;
    if(cancel||d.move>.186&&hypot(x-to.x,y-to.y)>1.24)return;
    if(this.goal!==this.food[d.i]){
      this.wrong=d.i;this.p.wiggle=.945;this.p.phaseTo('retry');
      this.p.guide('A different one, please');
      this.g.sound.say('mew',.189,1.035);return;
    }
    const distance=hypot(from.x-to.x,from.y-to.y);
    const arrival=clamp(.107+.184*distance,.12,firstBite-.078);
    const bow=clamp(from.x-to.x,-1,1)*min(.167,.112*distance);
    this.munch={i:d.i,...from,arrival,bow,bit:false,chewed:false};
    this.p.guide('Mmm…');this.p.phaseTo('eat');
  }
  shake(){if(['guess','show'].includes(this.p.phase))this.peek()}
}
