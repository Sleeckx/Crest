import {tr} from './lang.js';
import {mouthPoint} from './mouth.js';
import {hornsOf,hatOf,coversHorns} from './looks.js';
import {Laughter,TreatReactions,Chatter} from './chirp.js';
import {Jam,playlists} from './jam.js';
import {Animator,lengths,apparentSize} from './pose.js';
import {Play,games} from './play.js';
import {dreamPlan,sleepSounds} from './dreams.js';
import {goodnightCues,invite,kissPlush,offerGoodnight} from './goodnight.js';
import {PeekGesture} from './peek.js';
import {cheekSide,pinch,movePinch,letGo,strokeCheeks,hornAt,rubHorns,petSpot} from './touch.js';
import {PhoneCall,friendBubble} from './phone.js';
import {chooseFriend} from './friends.js';
import {Topics} from './conversation.js';
import {Personality} from './personality.js';
import {Relationship} from './relationship.js';
import {planRemark,remarkCues,replyTo,replyVoice} from './remarks.js';
import {idleTune,startHum,humCues} from './humming.js';
import {Continuity,reactionSounds} from './continuity.js';
import {fiveOffer,fiveCues,tapFive} from './high-five.js';
import {charmAt} from './charms.js';
import {visit,offerFinger,carryButterfly,butterflyCues} from './butterfly.js';
import {startPresent,takePresent,movePresent,presentCues,flowerPose} from './present.js';
import {prankLengths,prankSounds,TapRhythm} from './mischief.js';
import {propLengths,propSounds,heldProp} from './prank-props.js';
import {tripOffset,soloPlay,companionToy,selectedToy,bubblePops} from './companion.js';
import {solveRig,projectPoint,pointOn} from './rig.js';
import {PI,TAU,sin,cos,min,max,hypot,clamp,mix,ease,ramp,rand,pick,abs,damp} from './math.js';
import {tricks,treats,bond,milestones,playmate,favourite} from './memory.js';

export class Game {
  constructor(stage,memory,sound,effects,events={}) {
    this.stage=stage;this.memory=memory;this.sound=sound;this.fx=effects;
    this.events=events;
    this.relationship=new Relationship(memory);
    this.animator=new Animator();this.clock=0;this.x=0;this.air=0;this.id=0;
    this.chatter=new Chatter();this.nextChat=rand(8.2,11.8);
    this.feelings=new Personality();this.laughter=new Laughter();this.tasting=new TreatReactions();
    this.continuity=new Continuity();
    this.taps=new TapRhythm();
    if(memory.lastSeen>0&&!memory.calm)this.feelings.reunion=.85;
    this.vx=this.vy=this.rubs=this.flourish=this.night=0;
    this.dim=0;this.tint=[0,0,0];this.stride=0;this.speed=0;this.facing=1;
    this.inviting=false;this.introTime=0;this.pawTime=-1;this.pawWait=0;this.showPaw=false;this.firstTap=true;this.jam=null;
    this.treats=[];this.tastingUntil=0;this.mode='home';this.bubbles=[];this.ball=null;this.score=0;
    this.nextEmote=6;this.idleSince=0;this.touch=null;this.pointer=null;
    this.driver=null;this.response=null;this.peek=new PeekGesture(this);
    this.nextAsk=rand(14,22);this.lastGame=null;this.returnX=0;
    this.lastPlay=-Infinity;this.quietAfter=0;
    this.nextPhone=0;this.topics=new Topics();
    this.pose=this.animator.current;
    this.pose.hat=this.hat;this.pose.look=memory;
    this.begin(memory.calm?'idle':'hi',{side:-1,auto:true});
  }
  get hat(){return this.mode==='bath'?'plain':hatOf(this.memory)}
  get calm(){return this.memory.calm}
  get name(){return this.action.name}
  get asleep(){return this.name==='nap'}
  get dancing(){return this.name==='dance'}
  get singing(){return this.name==='sing'}
  get performing(){return !!this.jam}
  get onCall(){return this.name==='phone'||!!this.action.goodbye}
  get busy(){return this.mode!=='home'||['approach','eat','lift','fall','press','cuddle','tickling'].includes(this.name)}
  get gameActive(){return this.mode!=='home'}
  // Match the projected size and feet of the approaching pet in the scene,
  // shadows and touch targets. The underlying floor and gravity never move.
  get petScale(){return apparentSize(this.pose)}
  get pathY(){return this.pose.near?-this.pose.near*clamp(this.stage.front-.3,.2,.746):0}
  get shownX(){
    const x=this.x+(this.name==='fetch'?tripOffset(this.action,this.stage):this.returnX);
    return this.pose.near?mix(x,this.stage.safe(x,1.73),this.pose.near):x;
  }
  buzz(n=1){this.events.buzz?.(n)}
  announce(msg){this.events.announce?.(msg)}
  hint(msg,icon){this.events.hint?.(msg,icon)}
  save(){this.events.change?.()}
  rememberPaw(){
    this.showPaw=false;
    if(!this.memory.pawKnown){this.memory.pawKnown=true;this.save()}
  }
  hangUp(){
    if(this.name!=='phone')return;
    const side=-this.action.side;
    this.attend();
    this.begin('wave',{side,auto:true,goodbye:true});
    this.buzz(0);
  }
  attend() {
    const calling=this.name==='phone';
    const replying=this.name==='chat';
    this.quietAfter=this.clock+4.6;
    if(this.action.personal||['fetch','invite','solo','yawn','chat','phone'].includes(this.name)){
      this.sound.hush?.();this.begin('idle');
    }
    const welcome=this.feelings.attend();
    if(!calling&&!replying&&welcome>.16) {
      this.fx.spawn('heart',this.x,1.58,1+Math.round(welcome*2),.73);
      this.sound.say(welcome>.66?'back':'hello',.334,1.03);
      this.animator.jiggle(.72);this.buzz();
    }
    if(this.name==='idle'&&this.action.pending)this.action.pending=null;
  }
  resume(seconds) {
    this.taps.clear();
    // Don't turn time with the phone locked into waiting for the player.
    // Also leave a dance, a nap, an airborne pet or a game exactly in progress.
    this.quietAfter=this.clock+6;
    if(seconds>3.65){
      this.tasting.resetPace();this.continuity.clear();
      if(this.action.personal)this.attend();
    }
    if(this.name==='phone')return;
    if(this.name==='yawn'||this.name==='chat'||this.name==='hum'){this.sound.hush?.();this.begin('idle')}
    this.nextChat=max(this.nextChat,this.clock+rand(7.5,13));
    const waiting=this.feelings.bored>0;
    this.feelings.attend();
    this.animator.bored=0;
    if(this.asleep||this.performing||this.busy||this.air||this.touch||this.treats.length)return;
    if(!waiting&&seconds<12)return;
    if(this.name!=='idle'&&!this.action.auto)return;
    if(waiting){
      this.sound.hush?.();
      this.animator=new Animator();
      this.pose=this.animator.current;
      this.pose.hat=this.hat;this.pose.look=this.memory;
    }
    const panel=this.events.panel?.(),greet=!this.calm&&!panel;
    if(seconds>=12&&!panel){
      this.relationship.newVisit();
      delete this.continuity.cooldown.highFive;
      delete this.continuity.cooldown.goodnight;
    }
    this.feelings.reunion=greet?.95:0;
    this.nextAsk=max(this.nextAsk,this.clock+14);
    this.begin(greet?'hi':'idle',{auto:true,returning:true,side:this.x>0?-1:1});
  }
  askToPlay(){
    const wish=this.feelings.wish(games,this.memory,this.lastGame,this.relationship.favouriteGame);
    this.nextAsk=this.clock+rand(57,111);
    const side=abs(this.x)>.195?Math.sign(this.x):pick([-1,1]);
    this.begin(this.calm?'invite':'fetch',{wish,auto:true,from:this.x,side});
  }
  award(pts,change) {
    const m=this.memory;
    const before=bond(m).level,previous=milestones.map(k=>k[2](m));
    m.stars+=pts;change?.(m);
    const unlocked=milestones.find((k,i)=>!previous[i]&&k[2](m));
    if(unlocked||bond(m).level!==before){
      this.hint(unlocked?tr(unlocked[1]):tr('Friendship level {0}',bond(m).level),unlocked?.[0]||'heart');
      this.sound.sparkle(.785);this.fx.spawn('paper',this.x,1.96,15);this.buzz(2);
    }
    this.save();
  }
  begin(name,params={}) {
    // The full arc of the plush and the hidden sweet both need elbow
    // room. At a wall, inspect the inside paw instead of sliding to centre.
    if(Object.hasOwn(propLengths,name)&&this.stage.half-abs(this.x)<1.8-1e-6){
      name='inspect';params={...params,side:this.x>0?-1:1};
    }
    const prev=this.action?.name;
    if(prev==='phone'){
      const {call,time}=this.action,phone=this.pose.phone;
      this.hangup={at:this.clock,call,time,phone,grip:phone&&solveRig(this.pose).arms[phone.i].b.slice()};
      this.sound.hangUp?.();
      this.nextPhone=this.clock+rand(153,195);
      this.nextChat=max(this.nextChat,this.clock+rand(9,17));
      this.nextAsk=max(this.nextAsk,this.clock+rand(14,24));
    }
    if(prev==='nap'){
      this.sound.hush?.();this.feelings.rest();
      this.idleSince=this.clock;this.nextAsk=this.clock+rand(23,39);
      this.nextEmote=this.clock+rand(5,9);this.nextChat=this.clock+rand(9,17);this.lastPlay=-Infinity;
      this.pawTime=-1;this.introTime=0;
    }
    if(prev==='fetch'){
      const current=this.shownX;
      this.x=this.stage.safe(current,1.56);
      this.returnX=current-this.x;
    }
    const a=this.action={id:++this.id,name,time:0,side:this.x>.12?-1:1,progress:0,...params};
    if(name==='hi'&&!a.home&&!this.calm){
      const spot=this.relationship.greeting;
      a.greeting=spot==='horn'&&hornsOf(this.memory)==='smooth'?'head':spot;
    }
    if(name==='hi'||name==='kiss'||name==='snuggle')a.comfort=this.relationship.trust;
    if(name==='invite')a.favourite=a.wish===this.relationship.favouriteGame;
    if(name==='eat')a.favourite=a.treat.kind===this.relationship.favouriteTreat;
    if(name==='chat')planRemark(this,a);
    if(name==='hum')startHum(this,a);
    if(name==='butterfly')visit(this,a);
    if(name==='present')startPresent(this,a);
    if(name!=='press'&&name!=='boop'&&name!=='jump')this.taps.clear();
    if(Object.hasOwn(prankLengths,name)||Object.hasOwn(propLengths,name))a.personal=true;
    if(name==='perchToy')a.toy=favourite(this.memory);
    if(name==='phone'){
      this.hangup=null;
      a.side=params.side??(abs(this.x)>.126?-Math.sign(this.x):pick([-1,1]));
      a.call=new PhoneCall(a.side,chooseFriend(this.memory),this.topics,!!a.auto);
      this.save();
      this.sound.hush?.();
    }
    if(name==='nap'){
      this.continuity.clear();
      this.tasting.resetPace();
      this.sound.hush?.();
      this.feelings.rest();
      this.animator.bored=0;
      this.pawTime=-1;this.introTime=0;
      this.nextEmote=this.nextAsk=Infinity;
      a.duration=a.auto?rand(17,24):Infinity;
      a.toy=favourite(this.memory);
      Object.assign(a,dreamPlan(this));
      if(a.offer)invite(a);
    }
    if(name==='dance'||name==='sing'){
      const list=playlists[name];
      this.jam=new Jam(this,list.includes(params.song)?params.song:list[0]);this.flourish=0;
      this.sound.setSong(this.jam.song);
    }else if(this.jam)this.jam=null;
    this.sound.setScene(name==='nap'?'nap':this.performing?'performance':name==='cuddle'?'purr':'day');
    if(name==='idle'){
      this.nextEmote=this.clock+rand(3.71,7.44);
      this.idleSince=this.clock;
    }
    this.animator.jiggle(['idle','cuddle','tickling','nap','watch','press'].includes(name)?.04:.48);
    if(prev!==name||this.performing)this.events.action?.(name);
    return a;
  }
  changeSong(delta){
    if(!this.performing)return;
    const list=playlists[this.name];
    const index=(list.indexOf(this.jam.song)+delta+list.length)%list.length;
    this.attend();
    this.release();this.begin(this.name,{song:list[index]});this.buzz(0);
  }
  act(name,params={}){
    if(!(name in lengths)&&name!=='idle')return;
    this.attend();
    if(this.gameActive)this.endGame(false);
    if(this.asleep&&name==='nap')name='wake';
    if(name==='nap')params={...params,offer:offerGoodnight(this)};
    if(this.performing&&this.name===name&&(!params.song||this.jam.song===params.song))name='proud';
    this.release();
    this.dropQueue();
    this.begin(name,params);
    this.feelings.notice(name);
    if(tricks.includes(name)){
      const novel=!this.memory.tricks.includes(name);
      this.award(novel?2:1,m=>{if(novel)m.tricks.push(name)});
    }
    if(!['idle','wake'].includes(name))this.buzz();
  }
  release(){
    if(this.mode==='bath'&&this.driver!==null)this.play.extra.up(0,0,true);
    this.jam?.release(true);
    this.jam?.pointers?.clear();
    this.peek.reset();
    if(this.response)this.sound.caress(false);
    this.driver=null;this.response=null;this.tingle=null;
    this.touch=null;this.rubs=0;
    if(this.air<=0)this.vx=this.vy=0;
  }
  dropQueue(){this.treats.length=0}
  // A tapped treat follows a ballistic arc. The last part follows the approaching paws.
  drop(x=0,y=3,kind=this.memory.snack){
    this.attend();
    if(this.gameActive)this.endGame(false);
    if(this.asleep){this.act('nap');return}
    if(this.touch||this.treats.length>=4)return;
    const stage=this.stage,target=stage.safe(x);
    const treat={kind:treats.includes(kind)?kind:'sweet',target,startX:clamp(x,.215-stage.half,stage.half-.215),
      startY:clamp(y,1.43,stage.ceiling-.11),spin:rand(-.32,.32),time:0,waiting:!!this.treats.length};
    this.treats.push(treat);
    this.sound.pop(rand(.84,1.07));this.buzz(0);
    this.fx.spawn('ring',x,y,1,.6);
    if(this.treats.length===1)this.chase();
  }
  chase() {
    const treat=this.treats[0];
    const distance=abs(treat.target-this.x),duration=.764+distance*.296;
    this.begin('approach',{treat,init:this.x,duration});
    this.facing=Math.sign(treat.target-this.x)||1;
    if(treat.waiting){
      const x=treat.position?.x??treat.startX,y=treat.position?.y??treat.startY;
      Object.assign(treat,{startX:x,startY:y,waiting:false});
    }
    // A follow-up candy should never cut off the response to the last bite.
    if(this.clock>=this.tastingUntil)this.sound.say(this.tasting.spot(),.217,rand(.979,1.118));
  }
  bite(kind,index,volume,crumbs=6){
    const {name,pitch}=this.tasting.bite(kind,index);
    this.sound.clip(name,volume,pitch);
    this.crumbs=crumbs;
  }
  enjoy(kind){
    this.tasting.swallow(this.clock);
    const preferred=this.relationship.favouriteTreat;
    if(preferred===kind){this.feelings.add('joy',.23);this.feelings.add('trust',.113)}
    const {name,style,gain,pitch}=this.tasting.choose(kind,this.feelings,Math.random,preferred);
    this.tastingUntil=this.clock+1.178;
    this.sound.say(name,gain,pitch);
    return style;
  }
  candyPosition(i=0){
    const t=this.treats[i];if(!t)return null;
    const {name,time,duration}=this.action;
    if(i>0){
      const f=clamp(t.time/.864),x=mix(t.startX,t.target,f);
      const rest=.158+min(.19,i*.06);
      const y=mix(t.startY,rest,f*f)+.47*sin(PI*f)+max(0,sin((t.time-.864)*12))*.117;
      return t.position={x,y,angle:t.spin+f*.79,size:.473,attach:0};
    }
    if(name==='approach'){
      const v=clamp(time/duration),x=mix(t.startX,t.target,ramp(.14,.949,v));
      const y=mix(t.startY,.994,v*v)+.77*sin(v*PI);
      return {x,y,angle:t.spin+(1-v)*1.411,size:.525,attach:ramp(.813,1,v)};
    }
    if(name==='eat'&&time<1.09){
      const bite=1-.31*ramp(.478,.576,time)-.29*ramp(.752,.846,time)-.4*ramp(.979,1.089,time);
      return {x:this.x,y:1,size:.534*bite,angle:t.spin+.154*sin(time*17),attach:1,mouth:ramp(.22,.534,time)};
    }
    return null;
  }
  look(x,y,pointer=true){
    this.pointer={x,y,until:this.clock+(pointer?2.54:.64)};
  }
  // Match each actual pad in the rendered pose, including kicks and turns.
  foot(x,y){
    if(this.mode==='bath')return 0; // Both feet are hidden inside the tub.
    const p=solveRig(this.pose),px=(x-this.shownX)/this.petScale,py=(y-p.air-this.pathY)/this.petScale;
    let closest=1,side=0;
    for(let i=0;i<2;i++){
      const [a,b,z]=p.feet[i],cx=a*cos(p.spin)+z*sin(p.spin);
      // Keep a little touch padding around the moving, squashed silhouette.
      const {xRadius,height}=p.footShape[i];
      const distance=((cx-px)/(xRadius+.074))**2+((b-py)/(height+.085))**2;
      if(distance<closest){closest=distance;side=i?1:-1}
    }
    return side;
  }
  hit(x,y) {
    if(this.mode==='bath'&&y<.44)return false;
    const px=(x-this.shownX)/this.petScale,py=(y-this.pose.air-this.pathY)/this.petScale;
    const body=(px/1.065)**2+((py-this.pose.bodyY)/1.045)**2<1;
    const crown=(hornsOf(this.memory)==='classic'||coversHorns(this.hat))&&py>1.632&&py<2.538&&abs(px)<.77;
    const foot=this.mode!=='bath'&&py<.582&&py>-.095&&abs(px)<1.17;
    if(body||crown||foot||this.foot(x,y))return true;
    const p=solveRig(this.pose);
    if(p.prop){
      const target=heldProp(p);
      if(!target.hidden&&target.scale>.22&&hypot(target.x-px,target.y-py)<.369)return true;
    }
    if(p.phone?.scale>.4){
      const {i,side,angle,scale}=p.phone;
      const [x,y,z]=p.arms[i].b;
      for(const end of [-1,1]){
        const q=projectPoint(p,x+side*scale*(.073+end*.36*sin(angle)),y+scale*(.027+end*.36*cos(angle)),z-.128*scale);
        if(hypot(q.x-px,q.y-py)<.208)return true;
      }
    }
    for(let i=0;i<2;i++){
      for(let j=0;j<=4;j++){
        const q=projectPoint(p,...pointOn(p.arms[i],j/4));
        if(hypot(q.x-px,q.y-py)<.269)return true;
      }
    }
    return hornAt(this,x,y)>=0;
  }
  // A toy and a caress can each have a finger. Keep the owner until
  // release, even if a card flips or Crest crosses under a moving toy.
  down(x,y,id=0,petOnly=false,size=0) {
    if(this.asleep&&!petOnly&&!this.events.panel?.()&&kissPlush(this,x,y))return;
    // Resolve the foreground before a second finger can start a squeeze.
    // A busy bath object still shields the part of Crest behind it.
    const bath=this.mode==='bath'?this.play.extra:null;
    if(bath){
      const target=bath.targetAt(x,y);
      if(target)return !petOnly&&this.bathTool(target,x,y,id);
      if(!this.hit(x,y))return false;
    }
    if(pinch(this,x,y,id))return;
    if(this.touch&&this.name!=='lift'||this.responding&&this.response.pinch)return false;
    if(!petOnly&&!this.responding&&!this.events.panel?.()){
      if(this.name==='butterfly'&&offerFinger(this,x,y,id))return true;
      if(this.name==='present'&&takePresent(this,x,y,id))return true;
      const charm=charmAt(this,x,y);
      if(charm){
        this.attend();this.buzz(0);
        this.begin(charm,{auto:true});
        return true;
      }
    }
    if(!petOnly&&this.name==='highFive'&&!this.responding&&!this.events.panel?.()&&tapFive(this,x,y))return;
    if(!petOnly&&['invite','solo','fetch'].includes(this.name)){
      const game=selectedToy(this,x,y);
      if(game){
        this.startGame(game);this.sound.say('found',.271,1.034);
        return;
      }
    }
    if(this.name==='phone'){
      const bubble=friendBubble(this);
      if(bubble?.alpha>.18&&hypot(this.stage.px(x)-bubble.x,this.stage.py(y)-bubble.y)<bubble.r*1.12){
        this.hangUp();
        return;
      }
    }
    const hit=!!bath||this.hit(x,y);
    const previous=this.action;
    const answer=this.name==='chat'&&this.action.time>.712;
    if(petOnly&&!hit)return false;
    this.attend();
    this.look(x,y,false);
    if(!petOnly&&this.peek.down(x,y,id,hit,size))return;
    if(!petOnly&&!bath&&this.gameActive&&(!hit||this.play.overToy(x,y))){
      if(this.driver!==null&&this.driver!==id)return false;
      this.driver=id;this.toyDown(x,y);return;
    }
    const woke=this.asleep;
    if(woke)this.act('nap');
    // Each pad gets its own pointer. Two thumbs can strike together,
    // leaving the upper, exposed part of Crest free to pet.
    if(!petOnly&&this.jam?.onKit(x,y)){
      this.jam.pointers.add(id);
      this.jam.input(x,y);return;
    }
    const music=!petOnly&&this.performing&&this.driver===null;
    if(music){this.driver=id;this.jam.input(x,y,false,true)}
    if(!hit){
      if(!woke&&!this.performing&&!this.touch&&!this.responding)this.drop(x,y);
      return;
    }
    if(this.responding)return music;
    const layered=petOnly||woke||this.gameActive||this.performing||!!this.treats.length||
      this.name==='lift'||tricks.includes(this.name);
    const foot=this.foot(x,y);
    const height=(y-this.pose.air-this.pathY)/this.petScale;
    const pad=!!foot||(this.mode!=='bath'&&height<.478&&abs(x-this.shownX)>.435*this.petScale);
    const head=height>1.47;
    const d={id,layered,music,petOnly,answer,x,y,px:x,py:y,first:this.firstTap,dx:x-this.x,time:this.clock,side:foot||(x>this.shownX?1:-1),pad,head,
      laughAt:0,lastLaugh:-5,laughs:0,lastRub:0,
      turns:0,lastDir:0,turnX:x,speed:0,stroke:0,rhythm:0,cooAt:rand(1.75,3.8),
      groundStart:this.air<=0&&this.name!=='fall',distance:0,lastFx:this.clock,lastMove:this.clock,vy:0};
    d.cheek=cheekSide(this,x,y);
    d.horn=hornAt(this,x,y);
    if(d.horn>=0)d.head=true;
    d.hello=!layered&&d.groundStart&&!answer&&this.relationship.awaitingHello;
    d.favourite=petSpot(d)===this.relationship.favouriteSpot;
    this.firstTap=false;this.buzz(0);
    this.response=null;
    if(layered){
      this.response=d;this.animator.jiggle(.68);
    }else{
      this.touch=d;this.rubs=0;
      d.caught=previous.name==='playAsleep'&&previous.time>.488&&previous.time<3.321||
        previous.name==='hideSweet'&&previous.time>.453&&previous.time<4.824;
      if(answer)d.reply=replyTo(previous,d);
      else d.recognised=this.continuity.recognise(this.clock,d,previous);
      if(d.recognised==='again'){
        this.begin('tickling',{side:d.side});this.giggle(d,.95);
      }else if(d.recognised==='more'){
        this.begin('cuddle');this.sound.say('coo',.212,1.08);
      }else{
        this.begin('press',{side:d.side});
        if(d.recognised==='expect')this.giggle(d,.27);
      }
    }
    this.fx.spawn('twinkle',x,y,4,.55);
    if(!music)this.sound.pop(pad?1.38:.92,.082,.097,false);
  }
  get responding(){return !!this.response&&this.response.released===undefined}
  rub(d){
    if(d.layered){
      d.rubbing=true;
      // A slow caress purrs. Moving back and forth across the belly, or
      // scratching either foot, makes Crest wriggle and laugh right away.
      const brisk=!d.head&&d.distance>.46&&(d.turns>0||d.distance>.8&&d.speed>1.8);
      if(!d.ticklish&&(d.pad||brisk)){
        d.ticklish=true;this.sound.caress(false);
        this.giggle(d,clamp(.36+d.speed*.126));
      }else if(!d.ticklish)this.sound.caress(true);
      return;
    }
    if(d.pad||d.ticklish){
      this.begin('tickling',{side:d.side});
      if(this.clock>=d.laughAt)this.giggle(d,.32);
    }else this.begin('cuddle');
  }
  laugh(energy,volume=.32){
    const clip=this.laughter.choose(energy);
    this.sound.say(clip.name,volume*clip.gain,clip.pitch);
    return clip;
  }
  giggle(d,energy){
    d.lastLaugh=this.clock;d.lastRub=d.distance;
    const excitement=clamp(energy+.052*min(d.laughs,4));
    const laugh=d.laugh=this.laugh(excitement,.319+energy*.079);
    d.laughAt=this.clock+laugh.seconds+rand(.062,.21)+.063*(1-energy);
    d.laughs++;
    this.animator.jiggle(.62+energy*.38);
    this.fx.spawn('heart',this.shownX+d.side*.693*this.petScale,this.pathY+this.pose.air+1.462*this.petScale,1,.524);
  }
  // Measure reversals of the lifting finger in either direction. A single
  // lift, a slow swing or the small jitter of a stationary thumb is quiet.
  wiggle(d,x,y){
    const w=d.swing,now=this.clock,dx=x-w.x,dy=y-w.y;
    const distance=hypot(dx,dy);
    if(distance<.146)return;
    const elapsed=now-w.time,ux=dx/distance,uy=dy/distance;
    if(elapsed>.28)w.turns=0;
    else if(w.ux*ux+w.uy*uy<-.37){
      w.turns=now-w.last<.432?w.turns+1:1;
      w.last=now;
      if(w.turns>=2)this.delight(d,clamp(.24+.179*(w.turns-2)));
    }
    w.ux=ux;w.uy=uy;w.x=x;w.y=y;w.time=now;
  }
  delight(d,power){
    const w=d.swing;
    if(!w)return;
    w.joy=this.clock;
    w.power=max(power,w.power*.78);
    w.queued=true;
  }
  drag(x,y,id=0) {
    if(this.name==='butterfly'&&carryButterfly(this,x,y,id))return;
    if(this.name==='present'&&movePresent(this,x,y,id))return;
    if(this.mode==='bath'&&this.driver===id)return this.toyDrag(x,y);
    if(this.responding&&this.response.pinch&&movePinch(this,x,y,id))return;
    if(this.peek.move(x,y,id))return;
    if(this.jam?.pointers?.has(id)){
      if(this.jam.onKit(x,y))this.jam.input(x,y,true);
      return;
    }
    if(this.driver===id){
      this.look(x,y);
      if(this.gameActive)this.toyDrag(x,y);
      else this.jam?.input(x,y,true,true);
    }
    const d=this.responding&&this.response.id===id?this.response:this.touch;
    if(!d||d.id!==id)return;
    if(!d.shivering&&this.peek.sweep(d,x,y))return;
    this.look(x,y,false);
    const movement=hypot(d.px-x,d.py-y);
    d.distance+=min(.37,movement);
    if(abs(x-d.turnX)>.128){
      const dir=Math.sign(x-d.turnX);
      if(d.lastDir&&d.lastDir!==dir)d.turns++;
      d.turnX=x;d.lastDir=dir;
    }
    const dt=max(1/90,this.clock-d.lastMove);
    if(movement>.014) {
      d.vy=clamp((y-d.py)/dt,-7,7);
      d.lastMove=this.clock;
    }
    d.px=x;d.py=y;
    if(rubHorns(this,d,movement))return;
    const pad=this.foot(x,y);
    if(pad&&(d.layered||this.name!=='lift')&&movement>.004){
      if(!d.pad||d.side!==pad)d.favourite=(pad<0?'left':'right')===this.relationship.favouriteSpot;
      d.side=pad;d.pad=true;d.head=false;
      if(!d.layered&&this.name==='cuddle')this.rub(d);
    }
    if(!d.layered&&d.groundStart&&!d.head&&!d.pad&&!d.ticklish&&this.name==='cuddle'&&
       d.distance>.48&&d.turns>0&&d.distance>1.46*(this.clock-d.time)){
      d.ticklish=true;this.rub(d);
    }
    if(d.layered){
      if(d.distance>(d.pad?.066:.192)&&!d.ticklish)this.rub(d);
    }else if(this.name==='lift'&&d.swing)this.wiggle(d,x,y);
    else if(d.groundStart&&y-d.y>(d.pad?.687:.424)&&y-d.y>abs(x-d.x)*.58&&d.distance<2.48){
      d.wasAir=this.air;this.vy=0;
      d.swing={x,y,ux:0,uy:0,turns:0,time:this.clock,last:-1,joy:-5,power:0,queued:false};
      d.laughAt=max(this.clock+.234,d.laughAt);
      this.begin('lift');this.sound.say('peep',.272,.962);this.buzz();
    }else if(this.name==='press'&&d.distance>(d.pad?.066:.192))this.rub(d);
    if(d.rubbing||this.name==='cuddle'||this.name==='tickling'){
      if(!d.layered)this.rubs+=movement;
      d.stroke+=min(.385,movement);
      if(this.clock-d.lastFx>.112&&movement>.012){
        d.lastFx=this.clock;this.fx.spawn('heart',x,y+.06,1,.58);this.buzz(0);
      }
    }
  }
  // Learn on release, before the existing award saves the same interaction.
  // Cancelled touches, throws and controls must never train a greeting.
  rememberTouch(d,stroke=false){
    const spot=petSpot(d);
    if(d.hello&&this.relationship.greet(spot)&&spot===this.relationship.greeting){
      this.fx.spawn('heart',this.shownX+d.side*.68,1.66,2,.56);
    }
    if(stroke)this.relationship.stroking(spot);
  }
  finishStroke(d){
    this.rememberTouch(d,true);
    this.award(3,m=>m.cuddles++);
    const held=max(this.clock-d.time,.06),speed=d.distance/held;
    this.feelings.stroke({...d,held,speed});
    return speed;
  }
  up(x,y,cancel=false,id=0) {
    if(this.name==='butterfly'&&carryButterfly(this,x,y,id,true,cancel))return;
    if(this.name==='present'&&movePresent(this,x,y,id,true,cancel))return;
    if(this.mode==='bath'&&this.driver===id){
      this.driver=null;
      return this.toyUp(x,y,cancel);
    }
    if(this.responding&&this.response.pinch&&letGo(this,cancel,id))return;
    if(this.peek.up(id,cancel))return;
    if(this.jam?.pointers?.delete(id))return;
    if(this.driver===id){
      this.driver=null;
      if(this.gameActive)this.toyUp(x,y,cancel);
      else this.jam?.release(cancel);
    }
    const shiver=this.responding&&this.response.id===id?this.response:this.touch;
    if(shiver?.id===id&&shiver.shivering){
      if(this.response===shiver)this.response=null;else this.touch=null;
      if(cancel)this.tingle=null;
      else this.finishStroke(shiver);
      return;
    }
    if(this.responding&&this.response.id===id){
      const d=this.response;
      this.sound.caress(false);
      if(cancel){this.response=null;return}
      d.released=this.clock;
      if(d.rubbing){
        this.finishStroke(d);
        this.fx.spawn('heart',this.shownX,this.pose.air+this.pathY+1.53,2,.686);
      }else{
        this.feelings.notice(d.pad?'foot':d.head?'head':'boop');
        this.fx.spawn(d.pad?'star':'heart',d.x,d.y,2,.609);
        if(!d.music&&!this.performing&&!this.asleep&&this.clock>this.tastingUntil){
          if(d.pad)this.laugh(.36,.249);
          else this.sound.say(pick(d.head?['coo','lilt']:['ki','bi','pi']),.19,rand(.97,1.13));
        }
        // Keep the original quick-tap shortcuts without triggering them on rubs.
        if(!d.petOnly&&this.mode==='snacks')this.play.extra.remind();
        if(!d.petOnly&&this.mode==='bounce'&&this.play.phase==='rest'&&this.driver===null){
          this.play.extra.down(this.x);this.play.extra.up();
        }
      }
      return;
    }
    const d=this.touch;if(!d||d.id!==id)return;
    this.touch=null;
    if(this.name==='lift'){
      this.vy=this.clock-d.lastMove<.126&&!cancel?clamp(d.vy*.5,-3.2,3.8):0;
      this.vx*=.64;this.begin('fall');return;
    }
    if(cancel){this.begin('idle');return}
    if(this.name==='cuddle'||this.name==='tickling'){
      const speed=this.finishStroke(d);
      const tickled=d.pad||d.ticklish||!d.head&&this.rubs>.79&&(d.turns>=2||speed>1.65);
      const stroke=this.continuity.remember(this.clock,d,!!tickled);
      const strong=d.turns>=3&&speed>1.82;
      const recover=tickled&&(d.laughs>1||stroke.accepted||strong&&Math.random()<.81);
      const after=tickled&&!recover&&strong&&this.clock-d.lastMove<.4&&Math.random()<.56;
      const breath=d.laughs?max(.336,d.laughAt-this.clock+.015):1.056;
      this.begin(tickled?'tickle':'proud',{side:d.side,head:d.head,pad:d.pad,stroke,recover,
        chuckle:recover&&Math.random()<.54,breath,finishAt:recover?breath+1.15:undefined,
        after:after?pick(['lilt','chirrup']):null});
      this.fx.spawn('heart',this.x,1.58,4);this.buzz();return;
    }
    this.rememberTouch(d);
    this.taps.add(d,this.x,this.clock);
    const twice=!d.caught&&!d.answer&&this.taps.notes.length<3&&this.clock-(this.lastBoop||-5)<.37;
    this.lastBoop=this.clock;
    this.feelings.notice(d.pad?'foot':d.head?'head':'boop');
    this.begin(twice?'jump':'boop',{side:d.side,pad:d.pad,head:d.head,first:d.first,answer:d.answer,reply:d.reply,
      anticipated:!!d.laughs||(!this.calm&&this.taps.notes.length>=3),caught:d.caught});
    this.award(1);this.fx.spawn(d.pad?'star':'heart',x,y,2,.734);
  }
  shake(strength='strong'){
    // A jostle only matters while playing or holding Crest. Picking up the
    // phone must never interrupt a gesture, a call or a nap.
    if(this.onCall||this.peek.held)return;
    if(this.name==='lift'&&this.touch){
      this.delight(this.touch,strength==='light'?.429:.94);
    }else if(this.gameActive){
      this.play.shake();
    }else if(this.performing&&!this.touch&&!this.responding){
      this.jam.input(this.x,2);
    }
  }
  stroke(d,dt){
    d.speed=damp(d.speed,0,6.1,dt)+d.stroke*6.1;
    d.stroke=0;
    const energy=clamp(d.speed/4.7);
    d.rhythm+=(5.6+energy*16.5)*dt;
    if(d.pad||d.ticklish){
      if(this.clock>=d.laughAt&&this.clock-d.lastMove<.166&&d.distance-d.lastRub>.084)this.giggle(d,energy);
    }else this.sound.pet(energy,d.head,d.favourite);
    if(d.favourite&&!d.delighted&&this.clock-d.time>.398){
      d.delighted=true;
      this.fx.spawn('heart',d.px,d.py+.071,2,.63);
    }
    if(this.clock-d.lastFx>.647){
      this.fx.spawn('heart',d.px,d.py,1,.476);d.lastFx=this.clock;
    }
    const age=this.clock-d.time;
    if(!d.pad&&!d.ticklish&&age>=d.cooAt&&!this.performing){
      d.cooAt=age+rand(4.05,7.23);
      if(energy>.59)this.laugh(energy,.221);
      else this.sound.say(d.head?'love':pick(['brrp','coo','lilt']),.221,1+.11*energy);
      this.animator.jiggle(.434);
    }
  }
  handlePhysical(dt) {
    const d=this.touch,s=this.stage,r=this.response;
    if(r){
      if(r.pinch)strokeCheeks(r.pinch,dt);
      if(!this.responding){
        if(this.clock>max(r.released+.49,r.laughAt))this.response=null;
      }else if(r.pinch||r.shivering){
        this.look(r.px,r.py,false);
      }else{
        if(!r.rubbing&&!r.music&&this.clock-r.time>.282)this.rub(r);
        if(r.rubbing)this.stroke(r,dt);
      }
    }
    if(d){
      if(!d.shivering&&this.name==='press'&&this.clock-d.time>.282)this.rub(d);
      if(this.name==='lift'){
        const w=d.swing;
        if(w?.queued&&this.clock>=d.laughAt){
          // Give each peal room to finish. A second tickling finger can
          // share the lift without interrupting the same voice twice.
          if(this.clock-w.joy<.493&&!(this.response?.laughAt>this.clock)){
            this.giggle(d,w.power);
            this.buzz(0);
          }
          w.queued=false;
        }
        if(w&&this.clock-w.joy>1.17)w.power=0;
        const last=this.x;
        this.x=damp(this.x,s.safe(d.px-d.dx,1.55),19,dt);
        this.vx=damp(this.vx,(this.x-last)/dt,11,dt);
        this.air=damp(this.air,clamp(d.py-d.y+d.wasAir,.135,s.fly),19,dt);
        return;
      }else if(this.name==='cuddle'||this.name==='tickling')this.stroke(d,dt);
    }
    // Holding Crest up is the only gesture that can suspend gravity. A pat,
    // a cuddle, a snack or a new trick may change the animation mid-flight.
    if(this.air>0||this.name==='fall'){
      this.vy-=14.6*dt;
      if(this.name==='fall')this.x=s.safe(this.x+this.vx*dt,1.55);
      this.vx*=Math.exp(-2.2*dt);this.air+=dt*this.vy;
      if(this.air>s.fly){this.air=s.fly;this.vy=min(this.vy,0)}
      if(this.air<=0){
        const power=clamp(-this.vy/5.75);
        this.feelings.notice('land',power);
        this.air=this.vy=this.vx=0;
        if(this.name==='fall')this.begin('land',{power,check:power>.69&&!this.calm&&
          !this.responding&&this.continuity.chance('land',this.clock,.82,8)});
        else {
          this.animator.jiggle(.8*power);
          this.impact={time:this.clock,power};
        }
        this.fx.spawn('cloud',this.x,.038,8);this.sound.thump(power);this.buzz(2);
      }
    }
  }
  tinyHiccup(second=false){
    this.sound.clip('peep',second?.133:.195,second?rand(1.27,1.42):rand(.93,1.06));
    this.sound.pop(second?1.48:1.04,.042,.071,true);
    this.animator.jiggle(this.calm?.16:second?.48:.82);
    this.fx.spawn('twinkle',this.x+(second?.5:-.5),1.88,second?2:3,.61);
  }
  cues(a,old) {
    const {name:n,time:t}=a,at=v=>old<v&&t>=v,s=this.sound,m=this.memory,x=this.x;
    if(a.personal||a.check||a.recover){
      if(n==='butterfly')butterflyCues(this,a,old,at);
      if(n==='present')presentCues(this,a,old,at);
      fiveCues(this,a,at);
      reactionSounds(this,a,at);
      prankSounds(this,a,at);
      propSounds(this,a,at);
    }
    const burst=(type,y,count,z)=>this.fx.spawn(type,x,y,count,z);
    if(n==='hi'||n==='wave'){
      if(at(.31)&&n==='wave'&&!a.goodbye)s.say('hello',.43);
      if(at(.31)&&a.returning)s.say('back',.323,1.04);
      if(at(.574))this.fx.spawn('heart',x+a.side*.92,1.78,2,.661);
      if(at(1.22))this.fx.spawn('twinkle',x+a.side*1.04,1.54,4,.65);
    }
    if(n==='peekaboo') {
      if(at(.283))s.puff(.11,1123,.26);
      if(at(1.027)&&!a.shortCover)s.pop(1.23);
      if(at(2.066)){s.say('trill',.48,1.03);burst('star',1.64,6,1.16);this.buzz(2)}
      if(at(2.526))s.thump(.38);
    }
    if(n==='fetch'){
      if(at(.251))s.puff(.038,1520,.143);
      for(const q of [.523,.748,.964,1.192,2.24,2.539,2.789,3.051,3.318])
        if(at(q))s.step(q<1.46?.27:.538);
      if(at(1.734))s.clip('scuff',.269,1.24);
      if(at(1.932)){s.pop(1.213,.072,.126);this.fx.spawn('twinkle',a.side*(this.stage.half-.167),.91,4,.578)}
      if(at(3.564)){s.thump(.273);burst('cloud',.065,4,.64)}
    }
    if(n==='invite'&&at(.351)){
      const questions=['ask','wonder'].filter(word=>word!==this.lastQuestion);
      this.lastQuestion=pick(questions);
      s.say(this.lastQuestion,.295,a.favourite?rand(1.066,1.139):rand(.958,1.024));
      this.fx.spawn('twinkle',x+.701*a.side,2.417,3,.456);
    }
    if(n==='invite'&&a.favourite&&at(1.473))this.fx.spawn('heart',x-.862*a.side,1.675,1,.588);
    if(n==='solo'){
      const toy=soloPlay(a);
      if(toy.art==='ball'||toy.art==='star'){
        const taps=toy.art==='ball'?[.496,1.566,2.636,3.706,4.776]:[.475,1.888,3.301,4.714];
        for(const q of taps)if(at(q)){
          if(toy.art==='ball')s.ball(.422);else s.sparkle(.625);
          this.fx.spawn('twinkle',x+toy.x,toy.y,3,.32);
        }
      }else {
        if(at(.514)||at(2.919))s.puff(.073,964,.316);
        if(at(1.231))s.say('pu',.19,1.153);
        if(bubblePops.some(at)){
          s.bubble(rand(.215,.32));
          const bubble=companionToy(this);
          this.fx.spawn('film',bubble.x,bubble.y,1,bubble.size*.5);
          this.fx.spawn('twinkle',bubble.x,bubble.y,5,.641);
        }
      }
      if(at(4.91))this.laugh(.31,.157);
    }
    if(n==='phone')a.call.step(this,t,at);
    if(n==='chat')remarkCues(this,a,at);
    if(n==='hum')humCues(this,a,at);
    if(n==='sneeze'){
      if(at(.295)||at(.81))s.puff(.068,3120,.16);
      if(at(1.297))s.say('achoo',.48);
      if(at(1.404)){
        s.puff(.27,2310,.26);burst('cloud',1.007,9);this.buzz(2);
        this.animator.jiggle(1.44);
      }
      if(at(1.899))burst('twinkle',1.37,7,1);
    }
    if(n==='stretch'&&at(.639))s.say('yawn',.24,.94);
    // Let brief, playful sounds accompany the gesture. Idle movements stay
    // mostly silent, including when the pet is waiting for attention.
    const level=a.quiet?.39:1;
    if(n==='scratch'&&(at(.645)||at(.916)||at(1.184)||at(1.438)))s.clip('ruffle',.048,rand(1.36,1.63));
    if(n==='inspect'&&at(.665))s.say('mru',.112,1.076);
    if(n==='nodOff'&&at(1.578)){s.clip('peep',.138,1.16);this.animator.jiggle(.496)}
    if(n==='sniffle'){
      if(at(.208)||at(.432))s.puff(.047*level,2012,.109);
      if(at(.831))s.say('achoo',.34*level,1.173);
      if(at(.968)){
        s.puff(.21*level,2753,.202);burst('cloud',1.004,6,.758);
        this.animator.jiggle(.952);if(!a.quiet)this.buzz();
      }
      if(at(1.256))burst('twinkle',1.42,3,.731);
    }
    if(n==='toes'){
      if(at(.415))s.say(pick(['brrp','lilt']),.263*level,1.127);
      if(at(.433)||at(.741)||at(1.053))s.thump(.226*level);
    }
    if(n==='lick'&&(at(.243)||at(.789)))s.clip('nibble',.21*level,1.434);
    if(n==='kiss'){
      if(at(.484))s.say(pick(['coo','coo','lilt']),.291*level,1.062);
      if(at(.767)){
        s.pop(1.513,.093*level,.116);
        this.fx.spawn('kiss',x,1.077,1);
        burst('twinkle',1.25,4,.69);
      }
    }
    if(n==='hiccup'&&a.rushed){
      if(at(.273))this.tinyHiccup();
      if(at(.487))s.thump(.273);
      if(at(.806))this.tinyHiccup(true);
    }else if(n==='hiccup'){
      if(at(.307))s.say('peep',.269*level,.841);
      if(at(.438)){this.animator.jiggle(.918);burst('twinkle',1.79,4,.7)}
      if(at(.713))s.thump(.34*level);
    }
    if(n==='bashful'){
      if(at(.329))this.laugh(.21,.253*level);
      if(at(.565))burst('heart',1.58,2,.556);
    }
    if(n==='snuggle'){
      if(at(.602))s.say('love',.261*level,1.027-.082*a.comfort);
      if(at(1.185))this.fx.spawn('heart',x+.532*a.side,1.663,1,.42);
      if(a.comfort>.56&&at(1.861))this.fx.spawn('heart',x-.478*a.side,1.594,1,.39);
    }
    if(n==='yawn'){
      if(at(.468))s.say('yawn',.231,rand(.91,1.02));
      if(at(2.058)||at(3.019)){
        const first=t<2.8;
        s.clip('peep',first?.119:.064,first?1.19:.984);
        this.animator.jiggle(first?.42:.204);
      }
    }
    if(n==='nap'){
      if(at(.18))s.say('sleep',.19,.883);
      if(at(2.287))s.clip('ruffle',.092,.87);
      if(at(3.448))s.clip('ruffle',.048,.753);
      if(at(a.dreamAt+1.81))s.say('coo',.079,.841);
      if(at(a.dreamAt+2.32))this.fx.spawn('heart',x-a.side*.616,1.713,1,.43);
      const offering=a.goodnight&&goodnightCues(this,a,at);
      if(!offering&&t>1.279&&Math.floor((t-.147)*.856)!==Math.floor((old-.147)*.856))
        this.fx.spawn('z',x+a.side*.758,1.275+.26*ramp(2.568,4.145,t));
    }
    if(n==='nap'||n==='wake')sleepSounds(this,a,at);
    if(n==='beg'){
      if(at(.364))s.say('more',.275,1.045);
      if(at(.683)||at(1.634))burst('heart',1.51,2,.882);
    }
    if(n==='cheer'||n==='jump'||n==='spin'){
      if(at(.187)){
        if(n==='jump')this.laugh(.84,.361);
        else s.say(n==='spin'?'spin':'found',n==='spin'?.306:.385,n==='spin'?1.01:1.116);
      }
      if(n==='cheer'&&(at(.82)||at(1.461)))s.pop(rand(.81,1.296));
      if(n==='cheer'&&(at(.282)||at(.94)||at(1.626)))burst('paper',1.73,11,.846);
      if(n==='spin'&&at(.33))s.puff(.172,785,.433);
      if(n==='jump'&&at(.251))burst('twinkle',1.48,6,.952);
      if(at(n==='spin'?1.035:n==='cheer'?.584:.69)){s.thump(.675);this.buzz()}
    }
    if(n==='tickle'){
      if(at(.084)&&!a.pad&&!a.stroke?.laughs){
        const laugh=this.laugh(.732,.361);
        a.breath=.084+laugh.seconds+.151;
        if(a.recover)a.finishAt=a.breath+1.15;
      }
      if(a.after&&at(a.breath)){
        s.say(a.after,a.after==='peep'?.26:.232,rand(.971,1.062));
        this.animator.jiggle(.68);burst('twinkle',1.607,3,.54);
      }
      if(at(.519))burst('heart',1.354,2,.79);
    }
    if(n==='boop'&&!a.anticipated&&at(.132)){
      if(a.caught)this.laugh(.817,.319);
      else if(a.reply)replyVoice(this,a);
      else if(a.answer)s.say(pick(['chirrup','lilt','brrp']),.272,rand(1,1.135));
      else if(a.pad||a.first)s.say(a.pad?'ki':'hello',.345,a.first?1.013:1.101);
      else this.laugh(.39,.323);
    }
    if(n==='wink'&&at(.364))this.fx.spawn('twinkle',x+.554*(a.habit?a.side:-1),1.25,4,.455);
    if(n==='proud'&&at(.451)){this.laugh(.32,.273*level);burst('heart',1.701,2,.731)}
    if(this.performing)this.jam.step(t,t-old);
    if(n==='eat'){
      if(a.favourite&&at(.166))this.fx.spawn('twinkle',x-.807*a.side,1.566,2,.361);
      if(at(.473)||at(.762)||at(1.038)){
        this.bite(a.treat.kind,t<.62?0:t<.92?1:2,.59);
        this.buzz(0);
      }
      if(at(1.043)&&!a.counted){
        a.counted=true;
        this.feelings.notice('food');
        this.relationship.ate(a.treat.kind);
        // A new favourite takes effect on the bite that earns it. Only a
        // later serving can get that little look of recognition beforehand.
        a.favourite=a.treat.kind===this.relationship.favouriteTreat;
        this.award(3,m=>m.candies++);
        this.events.fed?.(a.treat.kind);
        this.announce(m.candies===1?tr('Yum! One treat eaten.'):tr('Yum! {0} treats eaten.',m.candies));
      }
      if(at(1.239)){
        a.reaction=this.enjoy(a.treat.kind);
        this.animator.jiggle(a.reaction==='bounce'?.78:.32);
        burst(!a.favourite&&a.reaction==='bounce'?'star':'heart',1.661,a.reaction==='savor'?2:3,.847);
      }
    }
  }
  spendEnergy(dt){
    if(this.asleep||this.name==='wake'||this.name==='yawn'||this.name==='phone')return;
    const play=this.play;
    let rate=1/this.feelings.energySpan;
    if(play&&!play.table){
      const moving=play.speed+min(1,abs(play.runner)*.28);
      rate+=moving*.015+min(1,this.air)*.009;
    }else if(this.performing)rate+=(this.dancing?.007:.003)+this.flourish*.008;
    else if(this.name==='tickling'||this.name==='jump'||this.name==='spin')rate+=.012;
    this.feelings.exert(dt*rate);
  }
  step(dt) {
    if(!dt)return;
    this.clock+=dt;
    if(this.hangup&&this.clock-this.hangup.at>.652)this.hangup=null;
    if(this.tingle&&this.clock-this.tingle.start>1.133)this.tingle=null;
    this.peek.hold();
    const panel=!!this.events.panel?.();
    const available=!panel&&!this.responding&&!this.events.controlsVisible?.();
    if(this.inviting&&available&&!this.asleep)this.introTime+=dt;
    if(!panel)this.spendEnergy(dt);
    // The sound-unlock hint may wait for a touch. The walk to the menu
    // is a single lesson, consumed even if a tap interrupts it halfway.
    if(this.memory.pawKnown)this.showPaw=false;
    if(this.showPaw&&available&&!this.gameActive&&!this.performing&&!this.asleep)this.pawWait+=dt;
    if(this.pawTime>=0||this.showPaw&&this.pawWait>=30){
      const previous=this.pawTime;
      if(this.name==='idle'&&!this.touch&&!this.air&&available&&!this.action.pending&&!this.feelings.tired){
        if(previous<0){
          this.rememberPaw();
          this.pawTime=0;
        }else this.pawTime=previous+dt;
        if(this.pawTime>=4.05)this.pawTime=-1;
        if(this.pawTime>=0){
          this.nextEmote=max(this.nextEmote,this.clock+.42);
          this.nextAsk=max(this.nextAsk,this.clock+.54);
          for(const cue of [.554,.918,3.392,3.794]){
            if(previous<cue&&this.pawTime>=cue&&!this.calm)this.sound.step(.295);
          }
        }
      }else this.pawTime=-1;
    }
    this.returnX=damp(this.returnX,0,9.3,dt);
    if(abs(this.returnX)<.0001)this.returnX=0;
    this.feelings.step(dt,!available||this.busy||this.performing||this.asleep||this.name==='phone'||this.name==='wake'||this.name==='yawn');
    const a=this.action,old=a.time;
    const mt=this.performing?this.sound.songTime():null;
    a.time=mt===null?old+dt:max(old,mt);
    this.peek.step(dt);
    for(const food of this.treats)food.time+=dt;
    this.fx.calm=this.calm;
    this.flourish=max(0,this.flourish-dt*2.7);
    // One reversible timeline for the sky, the pet's lighting and photos.
    // Stop exactly at the target, including the sensor's softer dusk.
    const lightTarget=this.asleep||this.mode==='flies'?1:this.dim;
    const change=dt/(this.calm?.72:2.08);
    this.night+=clamp(lightTarget-this.night,-change,change);
    this.tint=this.performing&&!this.calm?[.5+.5*cos(this.clock*4),.214,.75+.25*sin(this.clock*5)]:[0,0,0];
    const idleFor=this.clock-this.idleSince;
    // Let longer antics finish before the real yawn. Without a short
    // buffer a final toy chase could run several seconds into nap time.
    const timeToPlay=this.feelings.alone<this.feelings.napAfter-5.92;
    this.cues(a,old);
    this.handlePhysical(dt);
    if(a.name==='boop'&&a===this.action)this.taps.play(this,a,available);
    this.focus={weight:0};
    if(this.pointer?.until>this.clock&&!this.asleep){
      this.focus={x:clamp((this.pointer.x-this.x)*.814,-1,1),y:clamp((this.pointer.y-this.air-1.09)*.653,-1,1),weight:1};
    }
    if(this.gameActive)this.stepToys(dt);
    if(this.responding&&this.play?.table&&this.play.phase!=='eat'&&!this.play.extra?.dragged){
      this.play.watch(this.response.px,this.response.py,.76);
    }
    if(a.name==='approach'||a.name==='skip'){
      const v=a.progress=clamp(a.time/a.duration);
      const nextX=mix(a.init,a.treat.target,ramp(.104,.936,v)),dist=abs(nextX-this.x);
      this.x=nextX;this.speed=clamp(dist/dt*.461);
      const last=this.stride;this.stride+=dist*5.76;
      if(Math.floor(last/PI)!==Math.floor(this.stride/PI))this.sound.step(.427);
      if(a.name==='approach'){
        const food=this.candyPosition();
        this.focus={x:clamp(food.x-this.x,-1,1),y:clamp(food.y-1.352,-.56,.923),weight:1};
      }
      if(v>=1){
        if(a.name==='approach'){
          this.begin('eat',{treat:a.treat});
          this.sound.pop(.731,.111,.145,true);this.fx.spawn('twinkle',this.x,1.008,5,.532);
        }else this.begin('idle');
      }
    }else if(a.name==='nap'&&a.time>=a.duration){
      this.begin('wake',{auto:true,side:a.side});
    }else if(a.name==='yawn'&&a===this.action){
      if(!available||this.touch||this.air||this.treats.length)this.attend();
      else if(a.time>=lengths.yawn)this.begin('nap',{auto:true,side:a.side,offer:offerGoodnight(this,true)});
    }else if(a.name==='fetch'&&a.time>=lengths.fetch){
      this.begin('invite',{auto:true,wish:a.wish,side:a.side});
    }else if(a.name==='fiveHit'&&a===this.action&&a.time>=lengths.fiveHit){
      const other=fiveOffer(this,a);
      if(other)this.begin('highFive',other);
      else this.begin('idle');
    }else if(a.time>=(a.finishAt??lengths[a.name])&&a===this.action){
      if(a.name==='eat')this.treats.shift();
      if(this.treats.length)this.chase();
      else if(this.gameActive)this.begin('watch');
      else {
        const rushed=a.name==='eat'&&!panel&&this.tasting.rushed(this.clock);
        const next=!panel&&!rushed&&this.continuity.follow(this,a);
        if(next)this.begin(next,{auto:true,personal:true,side:a.side,stroke:a.stroke});
        else{
          const pending=rushed?'hiccup':!this.calm&&!a.auto&&!panel?this.feelings.pick(this.clock,false,this.relationship):null;
          this.begin('idle',{pending,rushed,gap:max(rand(.054,.263),this.tastingUntil-this.clock),side:a.side});
        }
      }
    }else if(a.name==='idle'&&a.pending&&a.time>=a.gap){
      const follow=a.pending;a.pending=null;
      if(!panel&&(!this.calm||a.rushed)&&!this.responding)this.begin(follow,{auto:true,side:a.side,rushed:a.rushed});
    }else if(a.name==='idle'&&available&&this.feelings.tired&&a===this.action&&
        !this.touch&&!this.air&&!this.treats.length&&!a.pending&&this.pawTime<0&&
        this.clock>=this.quietAfter&&idleFor>.6&&!this.gameActive){
      this.begin('yawn',{auto:true,side:this.x>.12?-1:1});
    }else if(a.name==='idle'&&a===this.action&&available&&!this.inviting&&!this.touch&&!this.air&&
        !this.gameActive&&!this.treats.length&&!a.pending&&this.pawTime<0&&!this.peek.waiting.size&&
        idleFor>.52&&this.clock>=this.nextPhone&&this.clock>=this.quietAfter&&
        this.feelings.alone>=this.feelings.phoneAt&&this.feelings.alone<this.feelings.napAfter-14&&
        this.feelings.fatigue<.74){
      this.begin('phone',{auto:true});
    }else if(a.name==='idle'&&!panel&&!this.responding&&!this.touch&&this.air===0&&this.pawTime<0&&idleFor>.345&&!this.events.controlsVisible?.()&&
        this.feelings.alone>12&&this.feelings.alone<this.feelings.napAfter-14&&this.clock>=this.nextAsk){
      this.askToPlay();
    }else if(a.name==='idle'&&!panel&&!this.responding&&!this.touch&&this.air===0&&this.pawTime<0&&idleFor>.496&&!this.events.controlsVisible?.()&&
       timeToPlay&&this.feelings.alone>=this.feelings.playtime&&!this.feelings.tired){
      const act=this.feelings.occupation();
      const side=abs(this.x)>.199?-Math.sign(this.x):pick([-1,1]);
      if(act)this.begin(act,{side,auto:true,prop:this.feelings.lastSolo});
    }else if(a.name==='idle'&&available&&!this.inviting&&!this.touch&&!this.air&&!a.pending&&this.pawTime<0&&
        timeToPlay&&this.clock>=this.nextChat&&idleFor>.739&&!this.feelings.tired&&!this.peek.waiting.size&&this.clock>this.tastingUntil+.75){
      this.nextChat=this.clock+rand(24,41);
      this.begin('chat',{side:this.x>.15?-1:this.x<-.15?1:pick([-1,1]),auto:true});
    }else if(a.name==='idle'&&a===this.action&&available&&timeToPlay&&this.clock>this.nextEmote&&!this.calm&&
        !this.inviting&&!this.touch&&!this.air&&!a.pending&&this.pawTime<0&&!this.peek.waiting.size){
      if(abs(this.x)>.253&&idleFor>3.32&&!this.events.railOpen?.()){
        this.facing=-Math.sign(this.x);
        this.begin('skip',{duration:.406+.351*abs(this.x),init:this.x,treat:{target:0}});
      }else{
        const tune=idleTune(this);
        const name=tune?'hum':this.feelings.pick(this.clock,true,this.relationship)||'look';
        const habit=name===this.relationship.habit;
        const side=habit?this.relationship.side:pick([-1,1]);
        this.begin(name,{side,auto:true,quiet:true,tune,habit});
      }
    }
    this.x=this.stage.safe(this.x);
    if(this.performing)this.x=damp(this.x,0,21,dt);
    if(this.name==='yawn'||this.asleep)this.x=damp(this.x,0,3.8,dt);
    // Leave room for both hands during a big gesture begun at the stage edge.
    if(this.events.railOpen?.()&&this.stage.h>this.stage.w&&this.name==='idle'&&!this.touch){
      this.x=damp(this.x,-min(this.stage.limit,.462),9,dt);
    }
    if(['stretch','wave','cheer','jump','dance','sing','peekaboo','spin','sneeze','wake','pat','sniffle','solo'].includes(this.name)||this.name==='boop'&&this.action.pad){
      this.x=damp(this.x,this.stage.safe(this.x,1.84),16,dt);
    }
    this.fx.step(dt);
    this.pose=this.animator.frame(this,dt);
    if(this.name==='present'||this.blossom)flowerPose(this);
    if(this.pose.guitar)this.jam?.played(this.pose);
    if(this.crumbs){
      const {x,y}=mouthPoint(this);
      this.fx.spawn('crumb',x,y,this.crumbs,.56);
      this.crumbs=0;
    }
  }


  startGame(mode){
    if(!games.includes(mode))return;
    this.attend();this.dropQueue();this.release();
    this.returnX=0;
    this.lastGame=mode;this.mode=mode;this.score=0;this.bubbles=[];this.ball=null;
    this.begin('watch');
    this.play=new Play(this,mode);this.buzz();
    this.memory[playmate(mode)]++;this.save();
  }
  endGame(celebrate=true){
    const offer=celebrate&&fiveOffer(this);
    if(this.gameActive&&this.play?.time>=2){
      this.relationship.activity(this.mode);
      this.save();
    }
    this.release();this.attend();this.feelings.notice('cheer');this.lastPlay=this.clock;
    this.mode='home';this.bubbles=[];this.ball=this.play=null;
    this.nextAsk=this.clock+rand(47,97);
    if(offer)this.begin('highFive',offer);
    else this.begin('idle');
    this.events.mode?.(this.mode,0);
  }
  bathTool(target,x,y,id){
    if(this.mode!=='bath'||!target||target==='blocked'||this.driver!==null||this.events.panel?.())return false;
    this.driver=id;
    this.play.extra.down(x,y,target);
    return true;
  }
  repeatEcho(){if(this.mode==='echo')this.play.startEcho(true)}
  toyDown(x,y){this.play.down(x,y)}
  toyDrag(x,y){this.play.drag(x,y)}
  toyUp(x,y,cancel){this.play.up(x,y,cancel)}
  tossTo(x,y){this.play?.toss(x,y)}
  stepToys(dt){this.play.tick(dt)}
}
