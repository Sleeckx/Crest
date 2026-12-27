import {Conversation} from './conversation.js';
import {bell,clamp,cos,mix,pick,ramp,rand,rise,sin} from './math.js';

const checkInSeconds=20;

// Keep the exchange on the game's clock. Pausing Chrome pauses both sides
// of the conversation. There are no timers left behind after a hang-up.
export class PhoneCall {
  constructor(side,guest,topics,checkIn=false){
    this.guest=guest;
    this.side=side;
    this.conversation=new Conversation(topics);
    this.turn=0;
    this.next=1.84;
    this.started=0;
    this.length=0;
    this.speaker='';
    this.tone='curious';
    this.gesture='wave';
    this.level=0;
    this.checkIn=checkIn;
    this.farewells=0;
  }
  speak(game,t){
    const friend=this.turn%2===0;
    const opening=this.turn<2;
    // At a natural break reserve about three seconds for two goodbyes.
    // There's often still room for a chuckle, but a new question needs
    // enough time for a whole reply. Never cut a speaker off mid-line.
    const remaining=checkInSeconds-t,conversation=this.conversation;
    const parting=this.checkIn&&conversation.pending===null&&
      (this.farewells>0||remaining<(conversation.reaction?3.48:4.85));
    const line=parting?conversation.farewell():conversation.next(this.turn,this.guest);
    if(line.role==='goodbye')this.farewells++;
    const laugh=line.tone==='laugh';
    if(laugh){
      const clip=game.laughter.choose(.52);
      line.parts=[{name:clip.name,pitch:clip.pitch,wide:1.04,gain:clip.gain,pause:0}];
      game.animator.jiggle(.61);
      game.fx.spawn('heart',game.shownX-this.side*.88,1.64,1,.6);
    }
    const tone=line.tone;
    if(this.farewells){
      this.gesture=friend?'listen':'wave';
      game.fx.spawn('heart',game.shownX-this.side*.88,1.64,1,.54);
    }else if(friend){
      this.gesture=laugh?'giggle':tone==='secret'?'listen':tone==='curious'?'wonder':'nod';
    }else{
      this.gesture=opening?'wave':laugh?'giggle':tone==='curious'?'wonder':
        tone==='secret'?'whisper':pick(['wave','tell','tell','nod']);
    }
    this.speaker=friend?'friend':'crest';
    this.tone=tone;this.started=t;
    this.length=0;
    if(friend)line.spacing=this.guest.pause;
    for(const part of line.parts){
      // Keep the friend's register even through giggles and questions.
      if(friend){part.pitch*=this.guest.pitch;part.pause+=this.guest.pause}
      this.length+=(part.name==='pi'?.157:.366)/part.pitch+part.pause;
    }
    const question=line.role==='question';
    const breath=question?rand(.23,.48):opening?.31:friend?rand(.38,.77):rand(.56,1.08);
    const space=!question&&this.turn>5&&this.turn%7===0?rand(.85,1.74):0;
    const rest=parting?.365:breath+space;
    this.next=t+this.length+rest;
    this.turn++;
    const turn=this.turn;
    line.remote=friend;
    line.phone=true;
    const voice=game.sound.say(line,(friend?.188:laugh?.271:.245)*(tone==='secret'?.79:1));
    // The recorded syllables have different lengths. Let every phrase
    // finish, including the last syllable of an excited question.
    voice?.then?.(v=>{
      if(v&&game.action.call===this&&turn===this.turn){
        this.length=v.end-v.start;
        this.next=game.action.time+this.length+rest;
      }
    });
  }
  step(game,t,at){
    if(at(.279))game.sound.clip('ruffle',.074,1.2);
    if(at(.73)||at(1.13))game.sound.dial?.(t>1);
    if(t>=this.next){
      if(this.farewells===2){
        // Leave via the regular receiver animation. This is still idle
        // time, so don't simulate a player touch or reset the nap clock.
        game.begin('idle');
        return;
      }
      this.speak(game,t);
    }
    const speech=game.sound.mouth?.();
    const age=t-this.started;
    const envelope=rise(age,0,.068,this.length-.078,this.length);
    const level=Number.isFinite(speech?.level)?speech.level:
      envelope*(.42+.37*sin(17.2*age)+.14*sin(26.5*age));
    this.level=clamp(level);
    this.wide=speech?.wide||.86;
  }
}

// The same circle is used for painting the caller and tapping goodbye.
// Keep it off the horns in portrait and beside the pet on a short screen.
export function friendBubble(game){
  const closing=game.hangup,call=game.action.call??closing?.call;
  if(!call)return null;
  const s=game.stage,side=call.side;
  const age=closing?game.clock-closing.at:0;
  const time=closing?closing.time+age:game.action.time;
  const wide=s.w>s.h;
  const r=Math.min(wide?s.h*.15:s.w*.161,s.h*.097+(wide?15:0),91);
  const x=clamp(s.px(game.shownX)+side*(wide?1.37*s.u+r:Math.min(s.u*.83,s.w*.22)),r+14,s.w-r-14);
  const y=wide?s.py(1.896):s.py(2.78)-r*.92;
  const alpha=ramp(.655,1.08,time)*(1-ramp(.268,.642,age));
  return {x,y:clamp(y+(game.calm?0:Math.sin(time*2.9)*.042*r),r+13,s.h-r-14),
    r,side,alpha,time,call,age};
}

// The receiver leaves with the same paw that picked it up. This short
// follow-through runs alongside the reaction to the player's first touch.
export function lowerReceiver(q,state){
  const end=state.hangup;
  if(!end?.phone)return;
  const elapsed=state.clock-end.at;
  const {phone,grip}=end,i=phone.i;
  const w=ramp(0,.318,elapsed);
  if(w>=1||q.guitar||q.hits||q.mic)return;
  const drop=ramp(0,.286,elapsed);
  const target=[phone.side*1.037,-.353,.971];
  q.hands[i]=q.hands[i].map((v,j)=>mix(mix(grip[j],target[j],drop),v,ramp(.167,.318,elapsed)));
  q.paws[i]*=w;
  q.phone={...phone,angle:mix(phone.angle,1.48,drop),scale:phone.scale*(1-ramp(.096,.294,elapsed))};
}

export function phonePose(p,a,hand,smile,squeeze,calm,room){
  const {side,time:t,call:c}=a;
  const i=side===1?1:0,other=1-i;
  const fetch=ramp(.015,.39,t),up=ramp(.36,.95,t);
  const reveal=ramp(.202,.528,t);
  const pickup=rise(t,.01,.287,.46,.923);
  const listen=c.speaker==='friend',talk=c.speaker==='crest';
  const elapsed=t-c.started;
  const act=c.turn?rise(elapsed,.012,.248,c.length+.031,c.length+.324):0;
  const gesture=c.gesture;
  const nod=gesture==='nod'?act:0;
  const giggle=gesture==='giggle'?act:0;
  const wave=gesture==='wave'?act:0;
  const curious=gesture==='wonder'?act:0;
  const whisper=gesture==='whisper'?act:0;
  const tell=gesture==='tell'?act:0;
  const answered=bell(t,1.911,.21);
  const tilt=listen?act:0, motion=calm?.42:1;
  const bounce=sin(elapsed*15.32)*giggle;
  const beat=sin(8.7*elapsed)*nod;
  const ear=bell(t,.934,.152);
  p.turn=p.turn*.178+side*(.29*pickup-.126*up+.047*tilt+.026*sin(2.26*t));
  p.tilt=side*(.115*pickup-.071*up-.124*tilt+.127*curious+.042*wave+.036*sin(t*3.1));
  p.pitch=p.pitch*.13+.187*pickup-.073*up+.09*beat-.069*answered-.065*curious-.051*bounce+.12*whisper;
  p.bend=side*(.084*pickup+.046*tilt);
  p.gazeX=side*(.93*pickup+(listen?.624:.278)*up+.102*sin(2.41*t)-.697*tell);
  p.gazeY=-.912*pickup+up*(.182+.463*tilt+.411*curious+.083*cos(t*2.83));
  p.open+=.148*answered+.126*curious+.062*tilt;
  p.open*=1-rise(t,.363,.421,.463,.574);
  p.glint+=.308*answered+.154*tilt+.112*wave;
  p.mouth=mix(.207,.112+.781*c.level*Number(talk),act)+.346*answered+.061*sin(t*3.64);
  p.wide=mix(.926,c.wide||1,talk?act:0);
  p.blush+=.202*tilt+.227*whisper;
  if(c.farewells){
    const bye=rise(elapsed,.048,.282,c.length-.025,c.length+.283);
    p.blush+=.25*bye;
    p.open*=1-bye;
    p.mouth+=.157*bye;
  }
  squeeze(p,.079*pickup-.046*ear+.029*beat+.041*bounce-.034*answered);
  smile(p,Math.max(giggle,rise(t,1.92,2.088,2.236,2.435)),.62+.224*c.level);
  // A low pickup arcs out and back towards the cheek. The receiver is
  // attached to the solved paw, so even foot clearance moves it with the grip.
  const pad=p.hat==='phones'?.102:0;
  const out=1.111-(.259-pad)*up+.079*sin(Math.PI*up);
  hand(p,i,out,-.348+.344*up+.049*ear+.019*sin(t*3.19),
    .718+.336*up+.081*pickup,fetch,0,.093*up);
  p.phone={i,side,scale:reveal,angle:.954-.267*up+.044*ear+.019*sin(t*3.27)};
  // A free paw waves hello, counts a story out and covers a giggle.
  const flutter=sin(elapsed*14.1)*wave;
  hand(p,other,.381,-.329+.04*sin(3.72*t),.986,up*.86);
  // A call can start at the edge of the screen. Wave a little higher
  // beside the cheek there, keeping both the seat and the camera fixed.
  const tuck=1-ramp(1.35,1.71,room);
  hand(p,other,1.142-.209*tuck+.129*flutter*motion,.402+.139*tuck+.098*wave+.062*flutter*motion,.574,wave,1);
  hand(p,other,.954+.126*cos(9.8*elapsed)*motion,-.048+.173*sin(7.5*elapsed)*motion,.803,tell,.96);
  hand(p,other,.514,-.206,.983,curious,.14);
  hand(p,other,.173+.03*bounce,-.188+.048*bounce,1.068,Math.max(whisper,giggle));
  p.feet[other][3]+=(.14*sin(t*5.18)+.182*bounce)*up*motion;
  p.feet[other][1]+=.037*wave+.048*clamp(bounce)*motion;
}
