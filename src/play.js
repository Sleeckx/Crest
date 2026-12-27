import {tr} from './lang.js';
import {PI,TAU,sin,cos,min,max,hypot,clamp,mix,ramp,damp,rand,pick,abs} from './math.js';
import {Bounce,Pairs,Snacks} from './more-play.js';
import {Bath} from './bath.js';

export const games=['ball','bubbles','flies','bounce','echo','cups','snacks','pairs','bath'];
export const gameArt={ball:'ball',bubbles:'bubbles',flies:'firefly',bounce:'trampoline',
  echo:'drum',cups:'cup',snacks:'berry',pairs:'cards',bath:'bath'};
const GRAVITY=14.6,BALL_G=11.46;
const sign=x=>x<0?-1:1;
const slots=[0,1,2],drums=['drum-blue','drum','drum-purple'];
export const drumArt=i=>drums[i];
const other=i=>pick(slots.filter(j=>j!==i));

// Simulation for both the pet and the toys. The same hand target drives the
// reach gesture, the gaze, and the moment of impact for a catch or a pop.
export class Play {
  constructor(game,mode) {
    this.g=game;this.mode=mode;this.stage=game.stage;
    this.time=0;this.next=0;this.runner=0;this.speed=0;this.stride=0;this.stance=0;
    this.target=null;this.side=1;this.aim=0;this.lift=0;this.extend=0;
    this.joy=0;this.joyTime=0;this.applause=0;this.hitAt=-1;this.jumpAt=-1;
    this.nextSound=0;this.nextHit=0;this.focusTime=0;this.owned=0;this.shared=0;
    this.wiggle=0;this.autoPops=0;this.userPlays=0;
    this.bugs=[];this.trail=[];this.halo=null;this.flash=[0,0,0];
    this.round=0;this.phase='';this.phaseTime=0;this.bonk=0;
    this.table=['cups','echo','pairs','snacks'].includes(mode);
    if(this.table||mode==='bath')game.x=0;
    game.events.mode?.(game.mode,0);
    const s=this.stage;
    if(mode==='bubbles'){
      for(let i=0;i<7;i++)this.newBubble(true);
      this.addTime=.72;this.next=.41;this.nextMirror=2.45;
    }else if(mode==='ball'){
      const dir=game.x>0?-1:1;
      game.ball={x:dir*min(2.07,s.half-.46),y:min(2.93,s.ceiling-.76),
        vx:-dir*.38,vy:1.75,r:.316,angular:-dir*1.651,spin:0,grab:false,lock:.12,held:false};
      this.returns=0;
    }else if(mode==='flies'){
      for(let i=0;i<3;i++)this.addBug(true);
    }else if(mode==='echo'){
      this.pattern=[];this.startEcho();
    }else if(mode==='cups')this.startCups();
    else if(mode==='bounce')this.extra=new Bounce(this);
    else if(mode==='pairs')this.extra=new Pairs(this);
    else if(mode==='snacks')this.extra=new Snacks(this);
    else if(mode==='bath')this.extra=new Bath(this);
  }
  guide(msg){
    if(this.text===msg)return;
    this.text=msg;this.g.events.guide?.(msg);
  }
  watch(x,y,weight=1) {
    const g=this.g;
    g.focus={x:clamp((x-g.x)*.97,-1,1),y:clamp((y-g.air-1.11)*.824,-1,1),weight};
  }
  run(to,dt,urgency=1){
    const g=this.g,s=this.stage;
    const dest=s.safe(to,1.58),delta=dest-g.x;
    const speed=min(5.5,max(2.9,s.half*1.29))*urgency*(g.calm?.72:1);
    const velocity=clamp(delta*7.7,-speed,speed);
    this.runner=damp(this.runner,velocity,g.air>0?8.7:14.5,dt);
    const step=this.runner*dt;
    g.x=s.safe(g.x+(Math.sign(step)===Math.sign(delta)&&abs(step)>abs(delta)?delta:step),1.58);
    this.speed=damp(this.speed,clamp(abs(this.runner)/2.04),13,dt);
    const before=this.stride;
    this.stride+=abs(step)*5.38;
    if(g.air<.02&&this.speed>.39&&Math.floor(before/PI)!==Math.floor(this.stride/PI))
      g.sound.step(.347);
    const up=max(this.speed,clamp(g.air*6),this.extend*.82,this.applause*.8);
    this.stance=damp(this.stance,up,up>this.stance?12.4:5.7,dt);
  }
  leap(height){
    const g=this.g,s=this.stage;
    if(g.air>.015||this.time<this.jumpAt||height<=.091)return;
    const goal=min(height,s.fly-.08,s.ceiling-2.85);
    if(goal<.092)return;
    g.feelings.exert(.017+.015*min(goal,3));
    g.air=.002;g.vy=Math.sqrt(2*GRAVITY*goal);
    this.jumpAt=this.time+2*g.vy/GRAVITY+.128;
    g.animator.jiggle(.52);
    g.sound.puff(.078,718,.129);g.fx.spawn('cloud',g.x,.088,3,.54);
  }
  reach(x,y,strength=1) {
    const g=this.g,dx=x-g.x;
    if(abs(dx)>.09)this.side=sign(dx);
    this.aim=clamp(abs(dx),.231,1.31);
    this.lift=clamp(y-g.air-1.14,-.656,.738);
    this.extend=max(this.extend,strength);
    this.hitAt=this.time+.093;
  }
  celebrate(x,y,pet=false,big=false) {
    const g=this.g;
    this.joy=1;this.joyTime=0;
    if(pet)this.owned++;else this.shared++;
    g.score++;g.feelings.notice('cheer',.51);
    // One vote per successful round. A shower of fast bubble pops
    // shouldn't outweigh a whole evening of solving puzzles together.
    if(g.score===1)g.relationship.played(this.mode);
    // Catching the ball, popping bubbles and landing a jump take more
    // energy than watching the player score or turning over a card.
    g.feelings.exert(this.table?.008:pet?.032:.015);
    g.events.mode?.(g.mode,g.score);
    g.fx.spawn('twinkle',x,y,6,.692);
    g.buzz(big?2:1);
    const great=big||g.score%5===0;
    if(this.mode==='snacks'){
      g.relationship.ate(this.extra.goal);
      this.reaction=g.enjoy(this.extra.goal);
    }else if(great||pet&&this.time>this.nextSound){
      this.nextSound=this.time+1.768;
      if(!great&&Math.random()<.32)g.laugh(.63,.281);
      else g.sound.say(great?'duet':pick(['lilt','found','brrp','coo']),great?.302:.281,rand(.997,1.105));
    }
    if(great)g.sound.sparkle(.846);
    if(great||pet){
      this.applause=great?1:.649;
      g.fx.spawn('heart',g.x,g.air+1.73,great?3:1,.675);
    }
    if(great)g.fx.spawn('paper',g.x,g.air+1.87,14);
    g.award(great?2:1,m=>{
      if(this.mode==='ball')m.volley=max(m.volley,g.score);
      else if(this.mode==='bubbles')m.bubbles++;
      else if(this.mode==='flies')m.flies++;
      else if(this.mode==='cups')m.cups++;
      else if(this.mode==='bounce')m.bounce++;
      else if(this.mode==='pairs')m.pairs++;
      else if(this.mode==='bath')m.bath++;
      else if(this.mode==='snacks'){m.snacks++;m.candies++}
      else if(this.mode==='echo')m.echo=max(m.echo,this.pattern.length);
    });
  }
  tick(dt) {
    this.time+=dt;this.phaseTime+=dt;
    const g=this.g;
    this.joyTime+=dt;
    this.joy=max(0,this.joy-dt*1.27);
    this.applause=max(0,this.applause-dt*1.81);
    this.bonk=max(0,this.bonk-dt*3.93);
    this.wiggle=max(0,this.wiggle-dt*1.33);
    if(this.time>this.hitAt)this.extend=max(0,this.extend-dt*4.06);
    this.flash=this.flash.map(f=>max(0,f-2.93*dt));
    if(this.mode==='ball')this.ballStep(dt);
    if(this.mode==='bubbles')this.bubbleStep(dt);
    if(this.mode==='flies')this.flyStep(dt);
    if(this.mode==='echo')this.echoStep();
    if(this.mode==='cups')this.cupStep();
    this.extra?.step(dt);
  }
  // Returns an easy-to-catch, lively volley. After a couple of passes, offer
  // the ball to the player. A finger can grab it at any point in the arc.
  toss(x,y,player=true) {
    const g=this.g,b=g.ball,s=this.stage;
    if(!b)return;
    if(player){this.returns=0;this.guide('Flick the ball or tap to throw');this.userPlays++}
    const duration=clamp(.489+abs(x-b.x)*.088,.528,.96);
    b.vx=clamp((x-b.x)/duration,-10,10);
    b.vy=clamp((y-b.y)/duration+.5*BALL_G*duration,2.52,10.45);
    b.lock=.171;b.grab=b.held=false;b.angular=-b.vx*1.637;
    this.target=null;
    g.sound.ball(.413);if(player)g.buzz(0);
  }
  ballStep(dt) {
    const g=this.g,b=g.ball,s=this.stage,width=s.half-b.r-.045;
    this.watch(b.x,b.y);
    if(b.held){
      const t=this.time-b.catchTime,wait=this.returns>=2;
      const wind=wait?0:ramp(.127,.35,t);
      const handX=g.x+b.side*(.541+.236*wind);
      const handY=g.air+1.054+.068*cos(6.78*t)+.284*wind;
      b.x=damp(b.x,handX,19,dt);b.y=damp(b.y,handY,19,dt);
      b.spin+=dt*.667;
      this.reach(b.x,b.y,.976);this.run(g.x,dt);
      if(wait){
        this.guide('Tap or flick to throw again');
        if(t>3.97&&this.time>this.nextSound){
          this.nextSound=this.time+8;g.sound.say('again',.205,1.031);g.animator.jiggle(.5);
        }
      }else if(t>.363){
        const dir=abs(g.x)<.12?-b.side:-sign(g.x);
        const dest=dir*min(width-.098,max(1.954,s.half*.738));
        this.toss(dest,1.26,false);
        b.vy=min(Math.sqrt(2*BALL_G*max(.721,s.ceiling-b.y-.671)),6.891+min(1.75,s.half*.255));
        const flight=(b.vy+Math.sqrt(b.vy*b.vy+max(0,2*BALL_G*(b.y-1.23))))/BALL_G;
        b.vx=(dest-b.x)/max(.57,flight);
        b.angular=-b.vx*1.556;
        b.lock=.511;this.reach(b.x+dir,.78+b.y);
        g.sound.pop(1.2,.117,.086);
      }
      return;
    }
    if(b.grab){
      this.run(b.x,dt,.718);
      if(abs(b.x-g.x)<1.307)this.reach(b.x,b.y,.438);
      return;
    }
    b.lock-=dt;b.vy-=BALL_G*dt;
    b.x+=b.vx*dt;b.y+=b.vy*dt;b.spin+=b.angular*dt;
    if(abs(b.x)>width) {
      b.x=clamp(b.x,-width,width);b.vx=-sign(b.x)*abs(b.vx)*.82;
      b.angular=-b.vx*1.47;g.sound.ball(.264);
    }
    if(b.y>s.ceiling-b.r){b.y=s.ceiling-b.r;b.vy=-abs(b.vy)*.73;g.sound.pop(1.215,.063)}
    if(b.y<b.r-.042){
      b.y=b.r-.042;const impact=abs(b.vy);
      b.vy=impact>1?impact*.696:0;b.vx*=.93;b.angular=b.vx*2.67;
      if(impact>.95)g.sound.ball(min(.901,impact*.141));
    }
    const predicted=clamp(b.x+b.vx*clamp((b.y-1.35)*.093+.084,0,.369),-width,width);
    const dx=b.x-g.x,goal=predicted-sign(predicted-g.x)*min(.568,abs(predicted-g.x)*.26);
    this.run(goal,dt,1.27);
    if(b.lock>0||b.vy>1.3)return;
    if(b.y>2.065&&abs(dx)<1.885&&b.vy<.39){
      const height=b.y-1.73+min(0,b.vy*.167);
      this.leap(max(.36,height*.651));
    }
    const relative=b.y-g.air;
    if(relative<2.421&&relative>-.145&&abs(dx)<1.71)this.reach(b.x,b.y,.92);
    const contact=clamp(relative,.51,1.923);
    const range=Math.hypot(max(0,abs(dx)-1.21),relative-contact);
    if(range<b.r+.132&&relative>-.052&&b.vy<=.67){
      b.held=true;b.catchTime=this.time;b.side=sign(dx);b.vx=b.vy=b.angular=0;
      this.returns++;
      this.reach(b.x,b.y,1);
      g.sound.ball(.719);
      this.celebrate(b.x,b.y,true);
      g.animator.jiggle(.728);
    }
  }
  newBubble(inView=false,bx,by){
    const g=this.g,s=this.stage;
    if(g.bubbles.length>=12)return;
    const r=rand(.209,.334);
    let x,y;
    for(let i=0;i<14;i++){
      x=clamp(bx??rand(-s.half+r,s.half-r),r-s.half,s.half-r);
      y=by!=null?clamp(by,.127,s.ceiling-r-.12):inView?rand(.24,s.ceiling-.494):.062;
      if(!g.bubbles.some(b=>hypot(x-b.x,y-b.y)<b.r+r+.092)&&
        (abs(g.x-x)>.95||y>1.92||y<.787))break;
    }
    g.bubbles.push({x,y,r,speed:rand(.386,.609),phase:rand(0,6.3),age:inView?1:0});
  }
  popBubble(b,pet) {
    const g=this.g,index=g.bubbles.indexOf(b);
    if(index<0)return;
    g.bubbles.splice(index,1);
    if(b===this.mirror){
      this.mirror=null;
      this.nextMirror=this.time+rand(14,22);
      this.wiggle=.71;
    }
    g.fx.spawn('ring',b.x,b.y,1,.704);
    g.sound.bubble(b.r);
    if(pet){
      this.autoPops++;this.next=this.time+rand(1.4,2.508);
      this.reach(b.x,b.y);g.animator.jiggle(.566);
    }else {
      this.userPlays++;this.watch(b.x,b.y);
      this.focusTime=this.time+.261;this.point={x:b.x,y:b.y};
    }
    this.celebrate(b.x,b.y,pet);
    if(this.target===b)this.target=null;
    if(g.bubbles.length<4)this.newBubble();
  }
  // A big, catchable bubble drifts up to eye level. It is an ordinary
  // target for a finger and takes one of Crest's normal turns to pop.
  discover(dt){
    const g=this.g,s=this.stage;
    if(!this.mirror){
      const dir=g.x>0?-1:1;
      this.mirror={dir,x:g.x+dir*1.52,y:.41,r:.68,age:0};
      g.bubbles.push(this.mirror);
      g.sound.clip('froth',.154,.908);
    }
    const b=this.mirror,last=b.age,t=b.age+=dt;
    const rise=ramp(0,1.08,t),poke=ramp(2.121,2.52,t);
    this.run(g.x,dt);
    b.r=.68+.061*sin(t*4.29)*rise-.107*poke;
    b.x=clamp(g.x+b.dir*(1.51-.22*poke+.079*sin(t*3)),b.r-s.half,s.half-b.r);
    b.y=.41+1.546*rise+.075*sin(t*4.6)-.214*poke;
    b.reflection=ramp(.348,.813,t);
    // Keep stray bubbles out of the way of the face in the mirror.
    for(const other of g.bubbles){
      if(other===b)continue;
      const dx=other.x-b.x,dy=other.y-b.y,d=hypot(dx,dy);
      const push=max(0,b.r+other.r+.047-d)*rise*min(1,dt*11);
      if(!push)continue;
      other.y+=sign(dy)*push*.83;
      other.x=clamp(other.x+sign(dx)*push*.49,other.r-s.half,s.half-other.r);
    }
    this.watch(b.x,b.y);
    if(last<.84&&t>=.84&&!g.responding)g.sound.say('wonder',.2,1.109);
    if(t>=2.52)this.popBubble(b,true);
  }
  bubbleStep(dt) {
    const g=this.g,s=this.stage;
    let near=Infinity,candidate=null;
    for(let i=g.bubbles.length-1;i>=0;i--){
      const b=g.bubbles[i];
      if(b===this.mirror)continue;
      b.age+=dt;
      b.x+=dt*.189*sin(b.phase+this.time*1.69);
      b.y+=dt*b.speed;
      b.x=clamp(b.x,b.r-s.half,s.half-b.r);
      if(b.y>s.ceiling+b.r||b.age>21){if(b===this.target)this.target=null;g.bubbles.splice(i,1);continue}
      const d=hypot(g.x-b.x,b.y-1.876);
      if(d<near&&b.y<min(4.68,s.ceiling-1.335)&&b.age>.195&&b.y>.541){
        candidate=b;near=d;
      }
    }
    if(this.time>=this.addTime){
      if(g.bubbles.length<9)this.newBubble();
      this.addTime=this.time+.738;
    }
    const takeTurn=this.autoPops<4+this.userPlays*2;
    if(this.mirror||takeTurn&&this.time>=this.nextMirror&&!this.target&&!g.air&&g.bubbles.length<12){
      this.discover(dt);
      return;
    }
    if(this.time>this.next&&!this.target&&candidate&&takeTurn){
      this.target=candidate;this.intent=this.time;this.targetSide=sign(candidate.x-g.x);
    }
    if(this.target&&this.target.y>s.ceiling-1.226)this.target=null;
    const b=this.target;
    if(b){
      this.watch(b.x,b.y);
      const dx=b.x-g.x;
      this.run(b.x-this.targetSide*.862,dt,.923);
      if(this.time-this.intent>.174&&abs(dx)<1.65&&b.y>1.77)
        this.leap(b.y-1.46+(b.y>2.4?.23:.126));
      const dy=b.y-g.air;
      if(abs(dx)<1.781&&dy<2.387&&dy>-.083){
        this.reach(b.x,b.y,ramp(.058,.339,this.time-this.intent));
        if(this.time-this.intent>.358&&abs(dx)<1.487&&dy<2.02&&dy>.166)this.popBubble(b,true);
      }
      if(this.time-this.intent>3.86)this.target=null;
    }else{
      this.run(g.x,dt);
      const look=this.time<this.focusTime?this.point:candidate;
      if(look)this.watch(look.x,look.y);
    }
  }
  addBug(inView=false){
    const s=this.stage;
    for(let i=0;i<24;i++){
      const x=rand(-s.half+.5,s.half-.5),y=rand(.98,min(4.29,s.ceiling-1.42));
      if(i<23&&(this.bugs.some(b=>hypot(x-b.x,y-b.y)<1.02)||hypot(x-this.g.x,y-1.2)<1.06))continue;
      this.bugs.push({x,y,base:y,phase:rand(0,6.28),age:inView?1:0});
      break;
    }
  }
  bugAt(x,y,padded=true){
    return this.bugs.find(b=>hypot(b.x-x,b.y-y)<(padded?max(.484,34/this.stage.u):.368*ramp(0,.334,b.age)));
  }
  lead(x,y){
    const s=this.stage;
    this.halo={x:clamp(x,.319-s.half,s.half-.319),y:clamp(y,.134,s.ceiling-.285),time:this.time};
    this.guide('Lead the way · Tap a firefly to hop');
    this.userPlays++;
    const bug=this.bugAt(x,y);
    if(bug){this.halo.bug=bug;this.halo.time+=.261}
  }
  flyStep(dt){
    const g=this.g,s=this.stage;
    if(this.time>this.next&&this.bugs.length<3){this.addBug();this.next=this.time+.714}
    for(const b of this.bugs){
      b.age+=dt;
      b.x=clamp(b.x+.249*sin(this.time*1.12+b.phase)*dt,-s.half+.39,s.half-.39);
      b.base=min(b.base,s.ceiling-1.36);
      b.y=b.base+.144*cos(this.time*2.83+b.phase);
    }
    const a=this.halo;
    if(a?.bug){a.x=a.bug.x;a.y=a.bug.y}
    const fresh=a&&this.time-a.time<1.53;
    const dx=fresh?a.x-g.x:0;
    const target=fresh?a.x-sign(dx)*min(.491,abs(dx)*.42):g.x;
    this.run(target,dt,1.14);
    if(fresh){
      this.watch(a.x,a.y);
      if(abs(dx)<1.49){
        if(a.y>1.91)this.leap(a.y-1.54);
        if(a.y-g.air<2.433)this.reach(a.x,a.y,.83);
      }
    }else if(this.bugs[0])this.watch(this.bugs[0].x,this.bugs[0].y,.65);
    for(const bug of this.bugs){
      if(!fresh||bug.age<.246||this.time<this.nextHit)continue;
      const bx=bug.x-g.x,by=bug.y-g.air;
      if(abs(bx)<1.325&&by>-.118&&by<1.971&&hypot(bug.x-a.x,bug.y-a.y)<1.055){
        this.reach(bug.x,bug.y);this.celebrate(bug.x,bug.y,true);
        this.bugs.splice(this.bugs.indexOf(bug),1);
        this.next=this.time+.642;this.nextHit=this.time+.438;
        if(a?.bug===bug)this.halo=null;
        g.fx.spawn('star',bug.x,bug.y,3,.84);
        g.sound.sparkle(.78);
        break;
      }
    }
  }
  phaseTo(phase){this.phase=phase;this.phaseTime=0}
  startEcho(repeat=false){
    if(!repeat){
      if(this.pattern.length>=6)this.pattern=[];
      while(this.pattern.length<2)this.pattern.push(this.pattern.length?other(this.pattern[0]):pick(slots));
      if(this.round&&this.pattern.length<6)this.pattern.push(pick(slots));
    }
    this.phaseTo('show');this.index=0;
    this.guide('Watch the drums light up');
    this.tempo=this.g.calm?.865:max(.523,.736-this.round*.033);
  }
  drum(i,pet){
    const g=this.g,s=this.stage;
    this.flash[i]=1;this.bonk=1;
    this.side=i===1?(this.side===1?-1:1):i===0?-1:1;
    this.strike=i;
    const x=(i-1)*s.spread;
    this.watch(x,s.tableY);
    g.sound.drum(i,pet?.8:1);
    g.fx.spawn('twinkle',x,s.tableY+.35,4,.456);
    if(!pet)g.buzz(0);
  }
  echoStep(){
    const t=this.phaseTime;
    if(this.bonk>.022)this.watch((this.strike-1)*this.stage.spread,this.stage.tableY);
    if(this.phase==='show'&&t>=.57+this.tempo*this.index){
      if(this.index<this.pattern.length)this.drum(this.pattern[this.index++],true);
      else{
        this.index=0;
        this.phaseTo('guess');
        this.guide(tr('Your turn · {0} / {1}',0,this.pattern.length));
      }
    }else if(this.phase==='cheer'&&t>1.779)this.startEcho();
    else if(this.phase==='retry'&&t>1.311)this.startEcho(true);
  }
  echoTap(i){
    if(this.phase!=='guess')return;
    this.drum(i,false);
    if(this.pattern[this.index]!==i){
      this.phaseTo('retry');this.guide('Let’s hear it together again');
      this.wiggle=1;this.g.sound.say('coo',.212,1.24);return;
    }
    this.index++;
    this.guide(tr('Your turn · {0} / {1}',this.index,this.pattern.length));
    if(this.index===this.pattern.length){
      this.celebrate(0,1.43,true,true);
      this.round++;this.phaseTo('cheer');
      this.guide('Perfect match!');
    }
  }
  startCups(){
    this.phaseTo('peek');
    this.slots=slots.slice();this.star=pick(slots);
    this.selected=-1;this.moves=[];this.step=0;
    this.delay=this.g.calm?1.13:max(.462,.847-this.round*.052);
    let last=-1,starPos=this.star;
    for(let i=0;i<min(5,2+Math.floor(this.round/2));i++){
      const a=i===0||Math.random()<.54?starPos:pick(slots);
      const opts=slots.filter(k=>k!==a&&a+k!==last);
      const b=pick(opts.length?opts:slots.filter(k=>k!==a));
      this.moves.push([a,b]);
      if(a===starPos)starPos=b;else if(b===starPos)starPos=a;
      last=a+b;
    }
    this.guide('Follow the star');
    this.g.sound.pop(1.24,.115);
  }
  get winner(){return this.slots.indexOf(this.star)}
  get swap(){
    if(this.phase!=='shuffle')return null;
    const [a,b]=this.moves[this.step],p=ramp(.015,.969,this.phaseTime/this.delay);
    return {a,b,p};
  }
  // Returns positions by current slot, tracking each physical cup through swaps.
  cups(){
    const swap=this.swap,s=this.stage,phase=this.phase,t=this.phaseTime;
    const size=min(s.spread*.886,1.179),baseY=s.tableY;
    return this.slots.map((id,i)=>{
      let x=i-1,y=0,z=1,angle=0;
      if(swap&&(swap.a===i||swap.b===i)){
        const d=swap.a===i?1:-1,k=sin(PI*swap.p);
        x+=d*(swap.b-swap.a)*swap.p;
        y=d*k*.337;z=1-.127*d*k;angle=-d*k*.129;
      }
      const lift=phase==='peek'&&id===this.star?1-ramp(1.061,1.524,t):
        phase==='reveal'&&(id===this.star||this.selected===i)?ramp(.044,.412,t):0;
      return {id,i,x:x*s.spread,baseY,y:baseY+y+lift*.832*size,size:size*z,lift,angle:angle+lift*.092,front:z};
    });
  }
  cupStep(){
    const t=this.phaseTime,g=this.g;
    if(this.phase==='peek'){
      this.watch((this.winner-1)*this.stage.spread,0);
      if(t>1.755){this.guide('Watch the shuffle');this.phaseTo('shuffle')}
    }else if(this.phase==='shuffle'){
      const {a,b,p}=this.swap;
      this.watch(mix(a-1,b-1,p)*this.stage.spread,-.35);
      if(t>=this.delay){
        [this.slots[a],this.slots[b]]=[this.slots[b],this.slots[a]];
        g.sound.clip('scuff',.268,1+this.step*.043);g.sound.clip('tap',.149,1.1,'fx',.192);
        this.step++;
        if(this.step===this.moves.length){
          this.phaseTo('guess');this.guide('Where’s the star? Tap a cup');
        }else this.phaseTime=0;
      }
    }else if(this.phase==='guess')this.watch(0,-.078,.714);
    else if(this.phase==='reveal'){
      this.watch((this.winner-1)*this.stage.spread,0);
      if(t>2.067)this.startCups();
    }
  }
  cupTap(i){
    if(this.phase!=='guess')return;
    this.phaseTo('reveal');this.selected=i;
    const g=this.g,s=this.stage;
    g.sound.clip('tap',.304,1.043);
    if(i===this.winner){
      this.round++;this.guide('You found it!');
      this.celebrate((i-1)*s.spread,s.tableY+.33,true,true);
    }else{
      this.guide('There it is! Try again');
      this.wiggle=1;g.sound.say('coo',.225,.941);
      g.fx.spawn('twinkle',(this.winner-1)*s.spread,s.tableY+.32,6,.47);
    }
  }
  bubbleAt(x,y,padded=true){
    let chosen=null,best=Infinity;
    for(const b of this.g.bubbles){
      const d=hypot(b.x-x,b.y-y);
      const radius=padded?max(b.r+.126,25/this.stage.u):b.r*ramp(0,.27,b.age)+.031;
      if(b===this.mirror&&d<=b.r*ramp(0,.27,b.age))return b;
      if(d<=radius&&d<best){best=d;chosen=b}
    }
    return chosen;
  }
  // Foreground toys win over Crest only where they are drawn. Generous
  // touch padding still applies around them on the empty playfield.
  overToy(x,y){
    const b=this.g.ball;
    if(b)return hypot(b.x-x,b.y-y)<b.r*1.08;
    if(this.mode==='bubbles')return !!this.bubbleAt(x,y,false);
    if(this.mode==='flies')return !!this.bugAt(x,y,false);
    if(this.mode==='bounce')return y<=.116;
    if(this.mode==='pairs')return !!this.extra.cardAt(x,y);
    if(this.mode==='bath')return !!this.extra.targetAt(x,y);
    if(this.mode==='snacks')return this.extra.overFood(x,y);
    return abs(y-this.stage.tableY)<.553&&abs(x)<this.stage.spread*1.5;
  }
  down(x,y) {
    const g=this.g,s=this.stage;
    if(this.extra){this.extra.down(x,y);return}
    if(this.table){
      const i=Math.round(x/s.spread)+1;
      if(i<0||i>2||abs(y-s.tableY)>max(.761,34/s.u))return;
      if(this.mode==='echo')this.echoTap(i);else this.cupTap(i);
      return;
    }
    if(this.mode==='flies'){this.lead(x,y);return}
    if(this.mode==='bubbles'){
      const chosen=this.bubbleAt(x,y);
      if(chosen)this.popBubble(chosen,false);
      else{
        if(g.bubbles.length>=12){
          const removed=g.bubbles.splice(g.bubbles[0]===this.mirror?1:0,1)[0];
          if(this.target===removed)this.target=null;
        }
        this.newBubble(false,x,y);
        this.userPlays++;
        g.sound.clip('froth',.186,rand(.988,1.206));
      }
      return;
    }
    const b=g.ball;
    if(hypot(b.x-x,b.y-y)<max(b.r+.186,29/s.u)){
      this.pointer={x,y,move:0,vx:0,vy:0,t:this.time};b.grab=true;b.held=false;
      g.sound.pop(.741);
    }else this.toss(x,y);
  }
  drag(x,y){
    const g=this.g;
    if(this.extra){this.extra.drag?.(x,y);return}
    if(this.mode==='flies'){this.lead(x,y);return}
    if(this.mode==='bubbles'){
      const b=g.bubbles.find(b=>b.age>.233&&hypot(x-b.x,y-b.y)<b.r+.058);
      if(b)this.popBubble(b,false);return;
    }
    const b=g.ball,d=this.pointer;
    if(!b?.grab||!d)return;
    const dt=max(1/72,this.time-d.t);
    d.move+=hypot(x-d.x,y-d.y);
    d.vx=clamp((x-d.x)/dt,-9,9);d.vy=clamp((y-d.y)/dt,-9,9);
    d.x=x;d.y=y;d.t=this.time;
    b.x=clamp(x,-this.stage.half+b.r,this.stage.half-b.r);b.y=clamp(y,.21,this.stage.ceiling-b.r);
    b.vx=0;b.vy=0;b.angular=0;
  }
  up(x,y,cancel){
    if(this.extra){this.extra.up?.(x,y,cancel);return}
    const g=this.g,b=g.ball,d=this.pointer;
    if(!b||!d)return;
    this.pointer=null;b.grab=false;this.returns=0;
    if(cancel){b.vx=b.vy=0;return}
    if(d.move<.088||this.time-d.t>.153||hypot(d.vx,d.vy)<1.17){
      this.toss(g.x,1.085);
    }else{
      this.userPlays++;b.vx=d.vx;b.vy=d.vy;b.lock=.098;b.angular=-b.vx;
      g.sound.puff(.11,676,.166);
    }
  }
  shake(){
    const g=this.g;
    if(this.extra){this.extra.shake?.();return}
    if(g.ball){this.returns=0;g.ball.held=g.ball.grab=false;g.ball.vy=7.684;g.ball.vx=rand(-2.51,2.51)}
    else if(this.mode==='bubbles'){for(let j=0;j<4;j++)this.newBubble();this.userPlays++}
    else if(this.mode==='flies'){this.leap(.824);if(this.bugs.length<5)this.addBug()}
    else if(this.mode==='echo'){this.startEcho(true);return}
    else return;
    g.fx.spawn('paper',g.x,1.86,14);g.buzz(2);
  }
}
