import {PI,TAU,sin,cos,abs,min,max,clamp,mix,ease,ramp,rise,bell,damp,rand,Spring} from "./math.js";
import {guitarTarget,localGuitar,beatIntro} from './jam.js';
import {phonePose,lowerReceiver} from './phone.js';
import {remarkPose,replyPose} from './remarks.js';
import {humPose} from './humming.js';
import {trip,soloPlay} from './companion.js';
import {firstBite,lastBite} from './mouth.js';
import {bellyPoint} from './rig.js';
import {restingHeight} from './feet.js';
import {sneezePop} from './bath.js';
import {duckTap} from './duck.js';
import {Mannerisms,mannerPose,mannerLengths} from './mannerisms.js';
import {prankLengths,prankPose} from './mischief.js';
import {sleepingMotion,wakingMotion} from './dreams.js';
import {offerPlush} from './goodnight.js';
import {propLengths,propPose} from './prank-props.js';
import {fiveLengths,fivePose} from './high-five.js';
import {butterflyLength,butterflyPose} from './butterfly.js';
import {presentLength,presentPose} from './present.js';
const sides=[-1,1];
const freePaws=new Set(['idle','hi','kiss','snuggle','wink','inspect','sway','scratch','fidget','cuddle','press','boop','tickling','tickle','proud','leanIn','nodOff','yawn','nap','wake','highFive','fiveHit','present','butterfly']);
export const apparentSize=pose=>1+.115*pose.near;
export function neutral() {
  return {
    near:0,belowFrames:0,height:1,width:1,bodyY:.977,turn:0,tilt:0,pitch:0,
    open:1,arch:1,wink:0,gazeX:0,gazeY:0,converge:0,glint:1,blush:.62,pinch:0,cheek:0,puff:0,
    mouth:.51,smile:1,wide:1,tongue:0,pout:0,sad:0,tear:0,air:0,stance:0,spin:0,
    plumes:[0,0,0],bend:0,feet:sides.map(s=>[s*.858,.258,.679,-s*.28,0]),
    hands:sides.map(s=>[s*.285,-.391,.823]),elbows:[0,0],
    paws:[0,0],plush:0,collect:0,snug:0,slip:0,scoop:0,resting:0,night:0,beat:0,tint:[0,0,0],hat:'plain'
  };
}


// Times are local to each beat, independent of display refresh rate.
export const lengths = {
  ...mannerLengths,
  ...prankLengths,
  ...propLengths,
  ...fiveLengths,
  butterfly:butterflyLength,
  present:presentLength,
  hi:2.08,wave:2.05,stretch:3.26,cheer:2.3,beg:2.67,peekaboo:2.97,sneeze:2.63,
  spin:1.55,jump:1.06,boop:1.14,tickle:1.65,press:Infinity,cuddle:Infinity,tickling:Infinity,
  lift:Infinity,fall:Infinity,land:1.04,approach:Infinity,eat:1.83,
  dance:Infinity,sing:Infinity,yawn:3.85,nap:Infinity,wake:2.43,pat:.84,watch:Infinity,
  wink:1.31,look:2.36,sway:2.73,proud:1.67,skip:Infinity,
  encore:4.51,leanIn:2.84,holdLaugh:2.31,flustered:2.62,sidetracked:2.964,
  sniffle:1.68,lick:1.67,bashful:2.36,kiss:1.85,hiccup:1.45,snuggle:2.89,toes:2.21,
  fidget:3.34,search:4.71,phone:Infinity,chat:3.693,fetch:3.878,invite:8.6,solo:5.774
};

function arc(t,start,duration) {
  const x=clamp((t-start)/duration);
  return x*(1-x)*4;
}
function hand(p,i,x,y,z,w=1,pad=0,elbow=0) {
  const dest=[sides[i]*x,y,z];
  p.hands[i]=p.hands[i].map((v,k)=>mix(v,dest[k],w));
  p.paws[i]=mix(p.paws[i],pad,w);
  p.elbows[i]=mix(p.elbows[i],elbow,w);
}
function pair(p,x,y,z,w=1,pad=0,elbow=0) {
  for(let i=0;i<2;i++)hand(p,i,x,y,z,w,pad,elbow);
}
function squeeze(p,amt) {
  p.height-=amt;p.width+=amt*.65;p.bodyY-=amt*.84;
}
function smile(p,w=1,open=.58) {
  p.open*=1-w;p.arch=1;p.blush+=w*.41;
  p.mouth=mix(p.mouth,open,w);p.wide+=w*.12;p.cheek+=.015*w;
}
// Layer touch over whatever the paws and feet are doing. A brief press
// still gets a full beat of eye contact even between two rendered frames.
function affection(p,state,biting){
  const d=state.response;
  if(!d||d.shivering)return;
  const age=state.clock-d.time,after=max(0,state.clock-(d.released??state.clock));
  if(d.pinch){
    const w=d.pinch.power,letGo=d.released!==undefined;
    const bounce=letGo?bell(after,.128,.09)*d.pinch.peak:0;
    const giggle=letGo?rise(after,.011,.106,.287,.478):0;
    const wiggle=sin(age*16)*w;
    p.pinch=w;p.open*=1-ramp(.32,.68,w);
    p.glint+=.233*w;p.arch=1;p.blush+=.62*w+.281*giggle;
    p.cheek+=.052*w;
    if(!biting&&!state.singing){
      const o=ramp(.197,.813,w);
      p.mouth=mix(p.mouth,.236+.031*wiggle,o);p.wide=mix(p.wide,.461,o);
      p.smile=mix(p.smile,.118,o);
      if(giggle>0)smile(p,giggle,.807);
    }
    const free=!biting&&!state.performing&&state.name==='idle';
    if(free){
      pair(p,.347,-.262+.049*wiggle,.922,w);
      p.tilt+=.04*wiggle;
      p.pitch-=.069*w;
      squeeze(p,.092*bounce-.048*w);
      p.air+=.071*bounce;
    }
    return;
  }
  const tail=1-ramp(.056,.474,after);
  const giggle=d.laugh?1-ramp(d.laugh.seconds*.61,d.laugh.seconds+.084,state.clock-d.lastLaugh):0;
  const energy=clamp(d.speed/4.7);
  const held=d.rubbing?1:1-ramp(.183,.465,age);
  const w=ramp(0,.095,age)*max(held*tail,giggle);
  if(w<=0)return;
  const tender=d.head&&!d.ticklish,joy=max(giggle,energy*.73);
  const rhythm=d.rhythm+after*14;
  const bounce=sin(rhythm*1.28),rock=sin(rhythm*.68);
  const busy=state.performing||biting||p.stance>.43||state.name==='lift';
  const move=w*(busy?.39:1);
  const close=w*(tender?.99:.74+.26*joy);
  if(d.favourite&&d.rubbing){
    p.blush+=.28*w;
    p.cheek+=.022*w;
  }
  p.open*=1-close;
  p.arch=mix(p.arch,tender?-1:1,w);
  p.blush+=w*(.38+.311*joy);
  p.cheek+=.024*w;
  p.glint+=.22*w;
  if(!biting&&!state.singing){
    p.smile=mix(p.smile,1,w);
    p.mouth=mix(p.mouth,tender?.166:.53+joy*(.257+.183*bounce),w);
    p.wide+=w*.117;
  }
  p.tilt+=move*(d.side*(tender?-.117:.076)+.097*rock*joy);
  p.turn+=d.side*move*.07;
  p.pitch-=move*(.061+.042*joy);
  squeeze(p,move*(.046+.044*bounce*joy));
  if(!busy&&state.play?.table&&!p.striking&&!state.play.extra?.dragged){
    const free=move*(1-state.play.applause)*(1-(state.play.extra?.hint?.glow||0));
    pair(p,.258+.096*joy,-.279+.048*bounce*joy,.966,free*.83);
    for(let i=0;i<2;i++){
      const kick=(1+rock*sides[i])*.5*free*joy;
      p.feet[i][1]+=.092*kick;
      p.feet[i][3]+=sides[i]*.269*kick;
    }
  }
}
function surprise(p,w) {
  p.smile=mix(p.smile,.07,w);p.mouth=mix(p.mouth,.53,w);
  p.wide=mix(p.wide,.51,w);p.open=mix(p.open,1.116,w);
}
function splashPose(p,b,calm){
  const t=b.time,rock=sin(t*3.153);
  const splash=b.splash,dry=b.dry,wet=b.wet,wash=b.scrub;
  p.submerged=true;
  const wriggle=sin(28*t)*dry*(calm?.176:1);
  const quack=rise(t-b.duck.quack,0,.187,.624,1.219);
  const pride=rise(t-b.lastStyle,0,.286,.851,1.443);
  const scrub=sin(t*17)*wash;
  p.turn*=.462;p.tilt*=.616;
  p.tilt+=.028*rock+.045*scrub+.128*wriggle-b.bend*.192+.162*pride;
  p.turn+=.177*wriggle+.069*scrub;
  p.pitch+=.152*wet+.044*wash-.077*pride;
  p.blush+=.207*wash+.246*pride;
  p.bodyY+=.031*rock+.061*splash-.043*wet;
  p.bend+=.04*rock+.069*wriggle;
  p.mouth+=.119*quack+.126*b.bob+.042*rock;
  p.open+=.116*pride;
  p.glint+=.277*pride;
  p.gazeY=mix(p.gazeY,.797,pride);
  smile(p,max(wet,splash,dry),.564+.204*wriggle+.13*splash);
  for(let i=0;i<2;i++){
    const s=sides[i],stroke=sin(t*15+i*PI)*splash;
    hand(p,i,.757+.109*stroke,-.454+.127*stroke+.041*rock,.667,.725);
    hand(p,i,.463,-.217+.028*scrub,.944,wet);
    hand(p,i,1.051,.174+.11*s*wriggle,.596,dry,.94);
    hand(p,i,.568,-.129+.023*rock,.923,pride*.874);
    if(b.duck.x*s>0&&!b.duck.paddle)hand(p,i,.89,-.304+.065*rock,.701,quack);
  }
  squeeze(p,.029*splash+.021*wash+.073*wet-.051*pride+.037*wriggle);
  if(b.duck.paddle)paddleDuck(p,b.duck,t,calm);
  // A fresh splash gets a tight little squint, then a quick blink as
  // the last drops fall. Keep the two reactions independent of the tools.
  const after=t-b.waterOff;
  const blink=b.shower?1:max(1-ramp(.084,.258,after),bell(after,.381,.066));
  const guard=b.squint?1:0;
  if(guard||blink>.01){
    const shield=max(guard,blink);
    p.open*=1-shield;
    p.arch=mix(p.arch,1,shield);
    p.cheek+=.032*shield;
    p.blush+=.285*shield;
    p.mouth=mix(p.mouth,.238,guard*(1-wet));
    pair(p,.402,-.121,.952,guard*.576);
  }
  if(b.sniff>=0&&b.sniff<1.6){
    const d=b.sniff,side=b.sniffSide;
    const twitch=bell(d,.179,.086)+.76*bell(d,.417,.073);
    const inhale=rise(d,.277,.634,.719,.865);
    const pop=bell(d,sneezePop,.078),settle=bell(d,1.164,.132);
    const surprise=rise(d,.097,.424,.731,.871);
    const burst=rise(d,.759,.869,1.013,1.236);
    const motion=calm?.35:1;
    p.tilt+=side*(.064*twitch+.087*inhale-.12*pop+.037*settle)*motion;
    p.pitch+=(-.154*inhale+.189*pop-.061*settle)*motion;
    squeeze(p,(.027*twitch-.071*inhale+.146*pop-.04*settle)*motion);
    p.open*=1-max(burst,twitch*.759);
    p.gazeY-=.59*surprise;
    p.smile=mix(p.smile,.096,surprise);p.wide=mix(p.wide,.528,surprise);
    p.mouth=mix(p.mouth,.469,surprise);
    pair(p,.29,-.168,.967,inhale);
    pair(p,1.027,-.023,.637,burst,.86);
    smile(p,burst,.834);
    p.blush+=.278*settle;
  }
}

// Follow the toy first with the eyes, then with the shoulders and paw.
// Only follow through a short way after contact so the duck can escape.
function paddleDuck(p,duck,time,calm){
  const a=duck.paddle,side=a.side,i=side>0?1:0;
  const t=(a.cancelled||time)-a.start;
  const w=a.cancelled?1-ramp(0,.162,time-a.cancelled):1;
  const peek=w*rise(t,0,.266,.685,1.218);
  const raise=w*rise(t,.117,.448,.492,.718);
  const reach=w*rise(t,.215,.639,.911,1.247);
  const delight=w*rise(t,.969,1.226,1.513,1.91);
  const dip=w*bell(t,duckTap,.115);
  const follow=ramp(duckTap,duckTap+.252,t);
  const small=calm?.53:1;
  const from=a.x??duck.x,across=ramp(.077,1.121,abs(from));
  p.turn+=side*.148*peek*small*across;
  p.bend+=side*.104*peek*small*across;
  p.tilt+=side*(.044*raise-.069*dip-.048*peek)*small*across;
  p.pitch+=.012*peek+.016*dip;
  p.blush+=.211*peek;
  p.glint+=.252*peek;
  p.open+=.116*peek;
  p.gazeY=mix(p.gazeY,-.836,peek);
  p.mouth=mix(p.mouth,.217,peek);
  p.wide-=.331*raise;p.smile-=.511*raise;
  squeeze(p,small*(.011*dip-.046*raise+.029*delight*sin(16*t)));
  hand(p,1-i,.373,-.253,.938,peek);
  hand(p,i,1.021,.096+.116*raise,.65,raise,.76);
  if(reach>0){
    const x=side*clamp(side*from+.079+(.32-.21*across)*raise-.289*follow,.128,1.323);
    const y=(a.y??duck.y)+.283+(.117+.22*across)*raise+.081*follow;
    p.paddle={i,x,y,z:1.074-.374*ramp(.478,1.321,abs(x)),reach};
  }
  smile(p,delight,.658+.112*sin(t*16));
  pair(p,.273,-.224+.044*sin(t*13),.946,delight*.847);
}

function hornShiver(p,state,biting){
  const a=state.tingle,t=state.clock-a.start;
  const startle=rise(t,0,.088,.181,.307),enjoy=rise(t,.168,.34,.745,1.103);
  const ripple=rise(t,.133,.206,.388,.831);
  const small=state.calm?.21:1;
  const flutter=sin(t*39.2)*ripple*small;
  const free=state.name==='idle'&&!biting;
  const movement=(free?1:.366)*small;
  p.glint+=.324*startle;
  if(a.favourite)p.blush+=.296*enjoy;
  p.gazeY=mix(p.gazeY,.93,startle);
  p.gazeX=mix(p.gazeX,a.side*.41,startle);
  if(!biting&&!state.singing){
    surprise(p,startle);
    smile(p,enjoy,.512+.186*flutter+.209*bell(t,.444,.133));
  }else{
    p.open*=1-enjoy;p.blush+=.384*enjoy;
  }
  p.tilt+=movement*(.047*flutter+.133*a.side*enjoy);
  p.pitch-=movement*(.091*startle+.078*enjoy);
  if(free){
    squeeze(p,(-.072*startle+.038*flutter+.053*enjoy)*small);
    pair(p,.478,-.17+.027*flutter,.99,enjoy);
    for(let i=0;i<2;i++)p.feet[i][3]+=sides[i]*.125*flutter;
  }
}
// The first hic lifts both feet. Crest tries to muffle the smaller one
// in a paw, then relaxes into a sheepish smile.
function doubleHiccup(p,t,side,calm){
  const first=bell(t,.316,.073),again=bell(t,.848,.057);
  const hop=arc(t,.241,.247)+.57*arc(t,.784,.185);
  const breath=bell(t,.17,.091)+.68*bell(t,.721,.097);
  const land=bell(t,.507,.064)+.65*bell(t,.984,.058);
  const move=calm?.35:1;
  squeeze(p,move*(.084*breath-.124*first-.09*again+.096*land));
  p.air+=.141*hop*move;
  p.tilt+=move*side*(.053*breath-.123*first+.115*again);
  p.pitch-=move*(.174*first+.126*again);
  surprise(p,max(rise(t,.131,.243,.421,.538),rise(t,.692,.795,.912,1.014)));
  const check=rise(t,.357,.491,.674,.808);
  p.gazeY=mix(p.gazeY,-.914,check);p.pitch+=.091*move*check;
  p.gazeX=mix(p.gazeX,0,rise(t,.162,.301,.964,1.17));
  p.glint+=.294*first+.21*again;p.puff+=.274*breath;
  hand(p,side>0?1:0,.142,-.139,1.046,rise(t,.452,.68,1.021,1.345));
  hand(p,side>0?0:1,.46,-.39,.93,rise(t,.03,.21,1.09,1.41));
  smile(p,rise(t,.96,1.064,1.189,1.421),.324);
  p.blush+=.51*rise(t,.314,.56,1.135,1.451);
}
// Looking at a mirror, Crest tries a head tilt, a tiny wave and a poke.
function admire(p,t,side,weight,poke=ramp(.722,.965,t)*weight){
  const wish=rise(t,.08,.23,.33,.458)*weight;
  const wave=rise(t,.27,.39,.62,.789)*weight;
  p.turn=mix(p.turn,.298*side,weight);
  p.tilt+=side*(.183*sin(t*9.34-.924)-.093*poke)*weight;
  p.glint+=.217*weight;p.blush+=.316*wave;
  p.gazeX=mix(p.gazeX,side*.95,weight);p.gazeY=mix(p.gazeY,.59,weight);
  p.pitch=mix(p.pitch,-.079,weight);
  surprise(p,wish);
  smile(p,.976*bell(t,.568,.068)*weight,.747);
  hand(p,side>0?1:0,1.063,.138+.137*sin(t*27.3),.562,wave,1);
  hand(p,side>0?1:0,1.083,.414,.522,poke,.89);
  p.bodyY+=.111*poke;
  p.bend+=side*.094*poke;
}

function relish(p,style,t,side) {
  if(!style||t<0||t>.568)return;
  const w=rise(t,0,.123,.336,.562),wiggle=sin(26*t);
  p.blush+=w*.22;
  if(style==='savor'){
    smile(p,w,.103);
    p.pitch-=w*.085;p.tilt+=side*.094*w;
    squeeze(p,.054*w);
    pair(p,.232,-.344,.954,w);
  }else if(style==='hug'){
    p.tilt+=.163*w*side;p.glint+=.251*w;
    pair(p,.204,-.228,.985,w,.5);
    p.open+=.111*w;
  }else if(style==='bounce'){
    const hop=arc(t,.096,.326);
    p.air+=.126*hop;
    squeeze(p,.073*bell(t,.072,.054)-.037*hop+.063*bell(t,.444,.057));
    pair(p,.93,.068,.59,w,.96);
    smile(p,w*.92,.756);
  }else if(style==='giggle'){
    smile(p,w,.57+.194*wiggle);
    p.tilt+=side*.094*wiggle*w;
    squeeze(p,(.038+.037*wiggle)*w);
    pair(p,.362,-.174+.042*wiggle,.973,w);
  }else{
    p.tongue=.709*bell(t,.146,.094);
    p.tilt+=side*.095*w;
    p.wink=w;
  }
}
function stand(p,w,phase=0,speed=0) {
  p.stance=w;
  // Rise onto the planted foot. Shift the hips toward it while the other toe rolls up.
  p.bodyY+=w*(.307+abs(sin(phase))*.146*speed);
  p.width-=.047*w;p.height+=.019*w;
  p.tilt+=sin(phase)*w*.116*speed;
  p.bend-=sin(phase)*w*.027*speed;
  for(let i=0;i<2;i++){
    const s=sides[i],swing=cos(phase)*s*speed,step=max(0,sin(phase)*s)*speed;
    const dest=[s*(.454+.042*speed)+.069*swing,.224+.098*step,.172+.162*swing+.09*step,-.102*s+.17*swing,1.22-.311*step];
    p.feet[i]=p.feet[i].map((v,k)=>mix(v,dest[k],w));
  }
}

function victory(p,t,isSpin=false,one=false) {
  let jump=0,squash=0,tuck=0;
  const beats=one?[[.18,.524,.574]]:isSpin?[[.246,.788,.551]]:[[.18,.417,.33],[.77,.494,.53],[1.45,.49,.436]];
  for(const [a,d,h] of beats){
    jump+=arc(t,a,d)*h;
    // Unfold the feet across the landing, including a little follow-through
    // during the first squash, instead of snapping into a sit at touchdown.
    tuck+=rise(t,a-.039,a+.157,a+d-.132,a+d+.061);
    squash+=bell(t,a-.069,.085)*.135+bell(t,a+d+.039,.077)*.175-bell(t,a+.055,.087)*.074;
  }
  p.air+=jump;squeeze(p,squash);
  stand(p,clamp(tuck));
  const w=ramp(0,.27,jump);
  pair(p,1.079+.08*w,.46,.39,w,1,.053);
  p.tilt+=sin(t*11)*.13*w;
  smile(p,clamp(w*1.76),.93);
  if(isSpin) {
    p.spin=TAU*ramp(.19,1.06,t);
    p.tilt+=.18*bell(t,1.2,.227);
    p.turn-=.28*bell(t,.124,.1);
  }
  p.beat=jump;
}

function choreography(p,t,flourish){
  // Four alternating phrases, 120 bpm, one new phrase every eight beats.
  const beat=t*2, bar=beat%32,k=bar%8;
  const step=sin(beat*PI),sync=cos(beat*TAU),lift=sin(beat*PI-1.11);
  const energy=rise(k,0,.4,7.44,8);
  const move=Math.floor(bar/8);
  p.beat=.5+.5*sync;
  stand(p,1,beat*PI+.2,.88);
  p.tilt+=step*.17;p.bend+=step*.092;
  squeeze(p,.056*sync);
  p.turn+=.18*lift;p.pitch+=sync*.053;
  p.open=1;p.mouth=.59+.18*sin(beat*PI*2-.6);
  p.gazeX=step*.65;
  if(move===0 || move===2) {
    for(let i=0;i<2;i++){
      const s=sides[i];
      hand(p,i,1.142+.089*lift*s,.044+.44*lift*s,.42+.14*sin(beat*PI)*s,1,.81+.18*s*lift);
    }
    if(move===2) {
      p.air+=.225*(1-sync)*.5;
      p.turn+=sin(t*TAU)*.37;
    }
  } else if(move===1){
    const sw=sin(beat*PI*.5);
    pair(p,.715+.37*abs(sw),-.19+.34*abs(sw),.718,1,.95);
    p.turn+=.396*sw;
    p.bend+=.14*sw;
    smile(p,rise(k,2.1,2.18,2.52,2.6),.82);
  } else {
    pair(p,.203+.86*(1-sync)*.5,-.172+.239*(1-sync),.945-.317*(1-sync),1,.098);
    p.air+=.36*max(0,sin(beat*PI));
  }
  const delight=max(bell(k,1.54,.56),bell(k,5.45,.66));
  smile(p,ramp(.22,.82,delight),.94);
  if(k>5.85) {
    const turn=ramp(6.08,7.71,k);
    p.spin=TAU*turn;
    p.air+=.37*sin(turn*PI);
    p.tilt*=energy;
    p.pitch+=.11*sin(turn*PI);
  }
  if(flourish>0) {
    p.air+=.26*flourish;
    smile(p,flourish,.98);
    pair(p,1.15,.49,.43,flourish,1);
  }
}

// Use the final pose to place the guitar after blending, touch and sway.
function holdGuitar(p){
  const a=p.guitar;
  const [chestX,chestY]=bellyPoint(p,0,-.16,.89);
  // Let the instrument rock with Crest, leaving room above the neck for
  // a big grin and under the lower bout for the planted foot.
  a.x+=.85*chestX-.102+.12*p.tilt;
  const lowest=.549,neckTop=chestY-.236,offset=chestX-a.x;
  a.angle=min(a.angle+.45*p.tilt,Math.atan2(neckTop-lowest,offset));
  a.y=max(lowest,min(a.y+.57*(chestY-.994),neckTop-offset*Math.tan(a.angle)));
  p.targets=a.wrists.map(v=>localGuitar(a,...v));
}

function jamPose(p,state,t){
  const j=state.jam;
  if(!j){choreography(p,t,0);return}
  const {song,beat:b,side,energy,joy,echo,flair}=j;
  const delighted=max(joy,echo,flair*.75),pop=max(state.flourish,echo);
  const dance=sin(PI*b),bounce=cos(TAU*b);
  const grin=max(.92*bell(b%8,3.519,.405),bell(b%16,12.41,.481),delighted);
  if(song==='dance'||song==='techno'){
    choreography(p,b*.5,.68*pop);
    if(song==='techno'){
      const point=rise(b%8,1.446,1.784,4.379,4.892);
      const left=Math.floor(b/8)%2;
      hand(p,left,1.076,.36+.128*dance,.588,point,.99,.011);
      hand(p,1-left,.267,-.261,.915,point);
      p.turn+=dance*point*.22;p.bend+=point*.087*dance;
      p.air+=.086*point*(1-bounce);
    }
    p.air+=.093*flair*(1-bounce);
    p.tilt+=pop*side*.101;
  }else if(j.guitar){
    const a=guitarTarget(b,j.pluck,j.chart),riff=a.solo;
    a.paint=song==='pretender'?'sky':song==='adios'?'lilac':'berry';
    const drive=j.intensity,quiet=1-drive;
    const windup=quiet&&j.chart?rise(b%j.chart.beats,j.chart.lead-3.1,j.chart.lead-2.27,j.chart.lead-1.42,j.chart.lead):0;
    a.angle-=quiet*.047;
    // Watch the chord changes. On a long phrase Crest closes both eyes,
    // lifts the chin, then finds the fretboard again before the next bar.
    const rock=sin(b*PI*.5-.38);
    const nod=mix(.312*cos(PI*b-.285),cos(TAU*(b-.094)),drive);
    const feel=rise(b%16,6.69,7.88,10.32,11.86)*(.51+.49*drive);
    const lift=max(feel*.74,riff);
    const shut=max(rise(b%16,7.27,7.81,9.43,10.04),ramp(.69,.931,riff),windup);
    const crowd=ramp(.036,.542,max(joy,echo)),focus=1-crowd;
    const glance=rise(b%8,4.41,5.08,5.75,6.59);
    stand(p,1,b*PI,.119+.147*drive);
    p.feet[0][0]-=.111;p.feet[1][0]+=.09;
    p.air+=.112*j.rockBounce*max(0,1-bounce);
    p.tilt=(.022+.056*drive)*dance+.143*lift+(.04+.037*quiet)*rock-.072*j.rockBounce-.087*windup;
    p.turn=.123*focus*(1-lift)-.068*lift+.063*rock;
    p.bend=(.013+.036*drive)*dance+(.018+.028*quiet)*rock;
    p.pitch=.092*nod+.085*focus-.235*lift+.096*windup;
    p.gazeX=focus*mix(.72+.18*(a.fret-1.11),-.397,glance)*(1-lift);
    p.gazeY=focus*mix(-.795+.079*nod,.36,lift);
    p.open=(1-.064*focus)*(1-shut*focus);
    p.arch=mix(-.89,1,crowd);
    p.glint*=1-.076*focus;
    squeeze(p,.035*nod+.017*energy);
    p.guitar=a;
    // Get the elbows clear first, then bring the guitar up between the paws.
    const entrance=j.chart?j.arrival/.285:b/.665;
    a.reach=ramp(0,.474,entrance);
    p.instrumentScale=ramp(.474,1,entrance);
    p.smile=mix(.36+.389*lift+.058*rock,1,crowd);
    p.wide=mix(.715+.086*lift,1,crowd);
    p.mouth=mix(.024+.017*nod+.089*lift,.68,crowd);
    p.blush+=.118*lift+.17*crowd;
  }else{
    stand(p,.984,b*PI,.196);
    p.bodyY+=.042;p.turn=.113*dance;p.tilt=.069*dance-.089*side*pop;
    p.pitch=.062*bounce-.063*flair;
    squeeze(p,.038*bounce-.063*pop);
    p.gazeX=.217*dance+(j.aim-2)*.233*pop;p.gazeY=-.438+.631*delighted;
    const {hits,pulse,ring}=j.drummer.frame(t);
    p.hits=hits;p.kitPulse=pulse;p.ring=ring;
    p.targets=hits.map(h=>h.grip);
    p.feet[1][4]+=.227*pulse[2];
    p.mouth=.478+.177*dance+.18*grin;
    p.instrumentScale=beatIntro(b);
  }
  p.beat=clamp(.5+.5*bounce);
  const reaction=j.guitar?max(joy,echo):grin;
  if(reaction>.013)smile(p,ramp(.054,.714,reaction),j.guitar?.763:.951);
  p.blush+=.338*energy+.199*pop;p.glint+=.177*energy;
  p.mouth+=.119*energy;p.tongue=.43*(j.guitar?reaction:delighted);
  if(song!=='drumset')p.gazeX=mix(p.gazeX,side*.723,pop*.721);
}

function singPose(p,state){
  const j=state.jam,s=j.singer,b=j.beat;
  const pop=j.song==='sing',swing=j.song==='skip';
  const w=ramp(0,.61,b),pulse=cos(b*TAU),sway=sin(b*PI*.5);
  const dance=sin(PI*b),voice=s.open,lift=clamp((s.pitch+5)/14);
  const solo=rise(b%16,7.44,8.31,13.71,15.85);
  const delight=max(j.joy,.68*j.echo,j.flair);
  const belt=voice*(.33+.67*lift);
  const vibrato=sin(b*32/j.tempo)*voice;
  const sustain=s.sustain;
  // Milu Pop and Star Swing are standing numbers. Keep the feet under
  // the belly throughout each phrase. Space Funk gets a seated toe tap.
  stand(p,w*(swing?.954:pop?.91+.09*solo:.086),b*PI,(swing?.647:.33)*w);
  squeeze(p,w*((swing?.045:.062)*pulse-.049*belt+.024*s.breath));
  p.tilt+=w*(sway*(swing?.114:.152)+.058*dance+.042*delight+.023*vibrato);
  p.turn+=w*(sway*.135+.095*j.side*delight);
  p.pitch-=w*(.117*belt+.043*voice-.038*pulse+.063*sustain);
  p.bend+=w*sway*(swing?.113:.078);
  p.beat=voice;
  p.gazeY=mix(p.gazeY,voice*(lift-.43),.64);
  p.gazeX=mix(p.gazeX,.34*sway+j.side*.48*delight,w);
  p.blush+=.21*w+.172*delight;p.glint+=.31*delight;
  p.open*=1-rise(b%8,1.37,1.68,2.77,3.124)*(.9+.1*solo);
  p.open*=1-.96*rise(b%16,12.91,13.18,13.823,14.07);
  p.mouth=mix(.232,.796+.14*lift,voice)+.056*delight+.026*vibrato*sustain;
  p.open*=1-sustain*ramp(.478,.841,lift);
  p.wide=mix(.98,s.width,voice);
  p.smile=mix(.969,s.width,voice);
  const accent=bell(b%4,2.006,.348),hop=arc(b%8,6.85,.873);
  if(pop||swing)p.air+=hop*w*(.156+.121*delight);
  p.feet[1][1]+=w*(1-p.stance)*.11*max(0,dance);
  // Tuck the microphone under the left cheek. A short right-paw flourish
  // answers a high note and the player's last touch.
  hand(p,0,.49+.061*(1-voice),-.501+.049*voice-.019*pulse,1.082,w,0,-.013);
  const wave=clamp(.24+.451*accent+.521*delight+.61*solo+.42*sustain);
  hand(p,1,.432+.673*wave,-.31+.616*wave+.061*dance,.98-.359*wave,w,ramp(.33,.86,wave),-.006);
  p.mic={scale:w,angle:-.367-.076*voice-.064*sway,style:j.song};
}

// A learned hello starts with the usual wave. On the way down, Crest
// offers a familiar spot, then looks back up to see if you noticed.
function familiarHello(p,a){
  const {time:t,side,greeting:spot}=a;
  const w=rise(t,.686,1.184,1.661,1.98);
  if(!w)return;
  const glance=rise(t,.577,.889,1.232,1.594);
  p.glint+=.382*w;p.blush+=.29*w;
  p.turn*=1-.88*w;p.tilt*=1-.93*w;
  p.mouth=mix(p.mouth,.319+.211*bell(t,1.595,.158),w);
  if(spot==='left'||spot==='right'){
    const pad=spot==='left'?0:1,sign=sides[pad],wiggle=sin((t-1.153)*16.2);
    p.gazeX=mix(p.gazeX,sign*.71,glance);
    p.gazeY=mix(p.gazeY,-.82,glance);
    p.feet[pad][1]+=w*(.162+.037*wiggle);
    p.feet[pad][3]+=w*sign*(.19+.23*wiggle);
    p.toes={i:pad,phase:t*15,amount:w};
    p.tilt+=sign*.098*w;
    pair(p,.314,-.214,.98,w);
  }else if(spot==='belly'){
    const pat=bell(t,1.209,.106)+.9*bell(t,1.56,.096);
    pair(p,.481-.215*pat,-.384+.077*pat,.958,w,.22);
    p.gazeY=mix(p.gazeY,-.924,glance);
    squeeze(p,.039*pat-.027*w);
  }else if(spot==='cheek'){
    p.turn-=side*.313*w;p.tilt+=side*.156*w;
    p.cheek+=.061*w;p.blush+=.18*w;
    hand(p,side>0?1:0,.571,-.228,.932,w,.54);
    hand(p,side>0?0:1,.272,-.396,.925,w);
    p.gazeX=mix(p.gazeX,side*.664,glance);
  }else{
    const dip=bell(t,1.289,.203);
    p.gazeY=mix(p.gazeY,.942,glance);
    p.pitch+=.214*dip;
    p.tilt+=side*.099*w;
    squeeze(p,.069*dip);
    pair(p,.253,-.363,.932,w);
    smile(p,.99*dip,.218);
  }
}

function beckon(p,state) {
  const local=state.introTime%10.8;
  const time=state.pawTime;
  const look=state.inviting&&time<0?rise(local,1.917,2.369,3.241,3.71):0;
  if(look>.001){
    const bop=bell(local,2.599,.151)+bell(local,3.278,.145);
    p.gazeY-=.212*look;p.open+=.114*look;p.glint+=.237*look;
    p.tilt+=.147*look+.047*bop;
    p.mouth=mix(p.mouth,.314+.424*bop,look);
    p.wide-=look*(.269-.256*bop);p.smile-=.391*look;
    squeeze(p,.084*bop-.047*look);
    pair(p,.221,-.29+.066*bop,.979,look);
  }
  if(!(time>=0&&time<=4.05))return;
  // Two short steps bring Crest closer along the garden path. The feet roll
  // under the body to walk, then out again for the little seated wave.
  const forward=ramp(.22,.91,time),back=ramp(3.025,3.8,time);
  const out=rise(time,.026,.29,.813,1.176),returning=rise(time,2.77,3.064,3.722,4.047);
  const walk=out+returning;
  if(walk>.001){
    const stride=(forward+back)*TAU;
    stand(p,walk,stride,.88*walk);
    if(returning>0)for(const foot of p.feet)foot[2]-=.398*cos(stride)*Math.sign(foot[0])*walk;
    for(let i=0;i<2;i++){
      const swing=cos(stride)*sides[i]*(out-returning);
      hand(p,i,.755-.055*swing,-.382-.082*swing,.659+.214*swing,walk);
    }
    const land=bell(time,1.147,.124)+bell(time,3.936,.107);
    squeeze(p,.092*land+.041*bell(time,.102,.069));
    p.bend+=.055*walk*sin(stride);
    p.turn+=.074*walk*cos(stride);
    p.mouth+=.157*walk;
    p.glint+=.133*walk;
  }
  const t=time-.772;
  if(t<0||t>2.5)return;
  // Eyes first, then the shoulder. Trace one small arc with the paw,
  // glance back for a response, and settle with the other paw on the tummy.
  const glance=rise(t,.015,.29,1.14,1.57),lean=rise(t,.16,.68,1.18,1.91);
  const reach=rise(t,.32,.82,1.12,1.81);
  const lift=bell(t,.56,.181),dip=bell(t,.966,.151),curl=bell(t,1.297,.143);
  const settle=bell(t,1.82,.217),check=rise(t,1.19,1.68,2.14,2.57);
  const room=clamp((state.stage.half-state.x-1.37)/.48);
  p.gazeX=mix(p.gazeX,.64,glance);p.gazeY=mix(p.gazeY,-.87,glance);
  p.turn=mix(p.turn,.139,lean);p.pitch=mix(p.pitch,.09,lean);
  p.tilt=mix(p.tilt,-.105-.031*dip,lean)+.103*check;
  p.bend+=(.047*room-.023)*lean-.034*settle;
  p.open+=.069*check;p.glint+=.19*check;
  p.mouth+=.119*lean+.207*check-.094*lift;
  p.blush+=.157*check;
  // Roll the near foot away just before the wrist comes past it.
  p.feet[1][3]-=.177*lean;
  p.feet[1][0]-=.067*lean;
  p.feet[0][3]+=.071*settle;
  hand(p,0,.26,-.317+.055*lean,.931,lean);
  hand(p,1,.969+.132*room+.04*dip-.045*curl,
    -.124+.196*lift-.083*dip+.117*curl,.697+.111*curl,reach,1,-.019);
  p.hands[1][1]+=.039*lift+.051*settle;
  p.hands[1][2]+=.091*lift+.092*settle;
  squeeze(p,.049*bell(t,.328,.135)-.036*lift+.029*dip+.031*settle);
  if(t>1.46)smile(p,rise(t,1.48,1.708,1.926,2.142),.769);
}

// Reach around one hip and gather the toy under the chin.
function tuckIn(p,a,dream,cuddle,twitch){
  const t=a.time,side=a.side,near=side===1?1:0;
  const find=rise(t,1.48,2.117,2.346,3.257);
  const reach=rise(t,1.575,2.141,2.527,3.426);
  const pull=ramp(2.396,3.142,t),hug=ramp(2.761,3.396,t);
  const settle=ramp(3.21,4.35,t);
  const nod=bell(t,3.519,.28)+.51*bell(t,4.559,.334);
  const squeezeIn=clamp(.77*nod+.93*cuddle);
  const exhale=.5+.5*dream;
  p.resting=ramp(1.48,1.94,t);
  p.toy=a.toy;p.toySide=side;p.plush=ramp(1.573,1.964,t);
  p.collect=ramp(1.875,3.482,t);p.snug=squeezeIn;
  // A soft chin dip follows the paws. Keep the weight between the heels
  // as the cheek comes to rest above the toy, even during a dream hug.
  p.tilt=mix(p.tilt,-side*.231,find);
  p.tilt=mix(p.tilt,-side*(.097+.014*dream+.048*cuddle),pull)-side*.054*nod;
  // Keep the sleeping head angle until the turn toward the toy begins.
  // Fade it out only on the approach, so it cannot return during the hug.
  p.turn=p.turn*(1-ramp(1.48,2.117,t))+side*(.378*find+.045*pull+.026*nod+.024*cuddle);
  p.pitch=mix(p.pitch,.016+.015*exhale,pull)+.062*find+.048*nod+.02*cuddle;
  p.bend=side*(.115*find+.021*pull);
  squeeze(p,.049*find-.043*reach-.118*pull+.019*nod+.008*cuddle);
  p.blush+=.317*squeezeIn+.138*settle;
  p.cheek+=.023*squeezeIn;
  p.arch=mix(p.arch,1,ramp(.31,.79,nod));
  p.mouth+=.106*nod;
  // The first paw scoops from the side. The other one joins late.
  const draw=ramp(2.273,2.966,t);
  hand(p,near,1.101+.124*draw,-.318+.282*draw,.128+.737*draw,reach,0,.048);
  // Lead the reach up and over the toes. Otherwise the foot contact
  // solver lifts the paw, then releases it as soon as it clears the heel.
  p.hands[near][1]+=.205*rise(t,1.587,1.789,1.826,2.112);
  if(p.hat==='glasses'){
    // Swing around the lens before reaching back to the toy.
    const paw=p.hands[near];
    paw[0]=mix(paw[0],side*1.14,rise(t,1.48,1.852,2.16,2.4));
    paw[1]+=.103*rise(t,1.53,1.746,1.92,2.122);
  }
  hand(p,1-near,.511,-.243,.904,find);
  hand(p,near,.362-.061*squeezeIn,-.459-.003*exhale,1.179+.034*squeezeIn,pull,0,.078);
  hand(p,1-near,.346-.037*squeezeIn,-.519+.034*exhale,1.204,hug,0,.049);
  // Relax the toes in place. A little dream twitch turns just one pad.
  for(let i=0;i<2;i++){
    const f=p.feet[i];
    f[3]=mix(f[3],-sides[i]*.32+(i===near?side*.088*twitch:0),pull);
  }
}
const scalarKeys=['belowFrames','pinch','puff','plush','collect','snug','slip','scoop','resting','stance','height','width','bodyY','turn','tilt','pitch','open','arch','wink','gazeX','gazeY','converge','glint','blush','cheek','mouth','smile','pout','sad','tear','wide','tongue','air','spin','bend','beat'];
export function blend(a,b,t){
  if(t>=1)return b;
  const out={...b,toy:b.toy||a.toy,toySide:b.toySide||a.toySide};
  for(const k of scalarKeys)out[k]=mix(a[k],b[k],t);
  // Whole turns are visually identical. Never rewind through a completed spin.
  out.spin=a.spin+((b.spin-a.spin+PI+4*TAU)%TAU-PI)*t;
  for(const k of ['paws','elbows'])out[k]=a[k].map((v,i)=>mix(v,b[k][i],t));
  for(const k of ['hands','feet'])out[k]=a[k].map((group,i)=>group.map((v,j)=>mix(v,b[k][i][j],t)));
  return out;
}

export class Animator {
  constructor() {
    this.current=neutral();this.from=this.current;
    this.previousId=-1;this.blink=-1;this.nextBlink=rand(1.75,3.8);
    this.xLook=new Spring();this.yLook=new Spring();
    this.manners=new Mannerisms();
    this.fringe=[new Spring(),new Spring(),new Spring()];
    this.bored=0;
  }
  jiggle(power=1) {
    this.fringe.forEach((s,i)=>s.v+=power*(i-1.32)*3.76);
  }
  frame(state,dt) {
    const {clock:t0,action:a,calm}=state;
    const {name,time:t,side,id}=a;
    const mood=state.feelings;
    this.bored=damp(this.bored,mood?.bored||0,4.87,dt);
    const lively=a.home||name==='phone'||name==='chat'||name==='solo'||name==='fetch'||name==='invite';
    const bored=lively?this.bored*.127:this.bored,reunion=mood?.reunion||0;
    const gaze=state.focus;
    const focusWeight=gaze?.weight||0;
    const slow=(calm?.4:1)*(1-.19*bored);
    const sway=sin(t0*2.08+.54)*slow;
    const p=neutral();
    const glance=sin(t0*1.21)*.17+sin(t0*.63)*.28+sin(t0*.85)*.31*bored;
    const lookX=this.xLook.step(mix(glance,gaze?.x||0,focusWeight),dt,25,.89);
    const lookY=this.yLook.step(mix(.13*cos(t0*1.37)-.13*bored,gaze?.y||0,focusWeight),dt,24,.92);
    this.manners.step(state,lookX,lookY,dt);
    const {headX,headY}=this.manners,breath=this.manners.breath*slow;
    p.gazeX=lookX;p.gazeY=lookY;
    p.glint=1+sin(t0*4.82)*.054+sin(t0*3.3)*.035;
    p.turn=headX*.235;
    p.pitch=-headY*.16+breath*.017;
    p.tilt=sway*.043-.063*headX;
    p.mouth=.475+.052*sin(t0*2.48+.38);
    p.hat=state.hat;p.look=state.memory;
    squeeze(p,-.021*breath);
    // Feelings change the resting pose, even between little gestures.
    if(bored>.002) {
      squeeze(p,.033*bored);
      p.tilt+=.091*bored*sin(t0*.63);
      p.mouth=mix(p.mouth,.297+.083*breath,bored);
      p.wide-=.079*bored;
    }
    if(reunion>.01){
      p.glint+=.36*reunion;p.blush+=.47*reunion;
      p.tilt+=.076*reunion*sin(t0*9.38);
      p.open+=.08*reunion;
      p.mouth=mix(p.mouth,.835,reunion);
    }
    for(let i=0;i<2;i++){
      p.hands[i][1]+=.024*cos(this.manners.phase+1.48+i*.36)*slow;
      p.feet[i][3]+=.071*sin(t0*2.6+i*1.5)*slow;
    }
    if(t0>this.nextBlink) {
      this.blink=t0;
      this.nextBlink=t0+(Math.random()<.13?.324:rand(2,5.1));
    }
    const blink=rise(t0-this.blink,0,.067,.099,.206);
    const duration=a.finishAt??lengths[name]??Infinity;
    p.belowFrames=Number(p.hat==='glasses'&&freePaws.has(name)&&state.pawTime<0);
    const base=calm||t>duration-.19?structuredPose(p):null;
    switch(name) {
      case 'idle':
        this.manners.shift(p,state);
        break;
      case 'scratch':case 'inspect':case 'nodOff':
        mannerPose(p,a,hand,pair,smile,squeeze,surprise);
        break;
      case 'playAsleep':case 'selfTickle':case 'copyTaps':
        prankPose(p,a,hand,pair,smile,squeeze,surprise);
        break;
      case 'hideSweet':case 'perchToy':
        propPose(p,a,hand,pair,smile,squeeze,surprise);
        break;
      case 'butterfly':
        butterflyPose(p,a,state,pair,smile,squeeze,surprise);
        break;
      case 'present':
        presentPose(p,a,hand,smile,squeeze,surprise);
        break;
      case 'highFive':case 'fiveHit':
        fivePose(p,a,calm,hand,smile,squeeze,arc);
        break;
      case 'fetch': {
        const {walk,stride,leaving,returning,stand:w,carry}=trip(t);
        const scan=rise(t,.021,.206,.413,.59);
        const recoil=bell(t,.244,.118),sit=bell(t,3.588,.134);
        p.turn=side*(.333*scan+.534*leaving-.237*returning);
        p.gazeX=side*(scan+.894*leaving-.616*returning);
        p.gazeY=-.115*scan+.046*leaving+.092*returning;
        p.tilt=side*(-.053*leaving+.063*returning+.134*scan);
        p.bend+=side*(.093*leaving-.096*returning);
        p.pitch+=.081*leaving-.047*returning;
        p.mouth=.164+.412*walk+.367*carry;
        p.blush+=.179*walk;
        stand(p,w,stride,walk);
        squeeze(p,.129*recoil+.102*sit+.028*walk*cos(2*stride));
        for(let i=0;i<2;i++){
          const pump=cos(stride)*sides[i]*side;
          hand(p,i,.872+.117*pump,-.371+.165*pump,.493+.256*pump,leaving);
        }
        pair(p,.33,-.486+.034*sin(stride*2)*walk,.949,carry);
        p.open+=.069*carry;
        p.feet[side<0?1:0][3]+=.19*scan*side;
        break;
      }
      case 'invite': {
        const w=rise(t,.094,.544,7.77,8.52),glance=rise(t,.08,.381,1.143,1.61)+rise(t,3.644,4.1,4.56,5.04);
        const ask=bell(t,.944,.276)+bell(t,2.734,.298)+bell(t,5.507,.321);
        const talk=.492*bell(t,.472,.094)+.816*bell(t,.869,.187);
        p.tilt+=side*(.139*w+.11*ask+.044*sin(t*4.3)*w);
        p.turn+=side*.098*glance;p.pitch-=.16*glance+.05*w;
        p.open+=.132*w;p.glint+=.304*w;p.blush+=.2*w;
        p.gazeY=mix(p.gazeY,.886,glance);p.gazeX=mix(p.gazeX,.283*side,glance);
        p.mouth=mix(p.mouth,.217+.649*talk+.027*sin(t*4.426),w);
        p.wide-=.178*w+.319*talk;p.smile-=.612*talk;
        squeeze(p,.048*w-.081*ask);
        pair(p,.339,-.528+.065*ask,.927,1-ramp(7.829,8.482,t),0,.013);
        p.feet.forEach((f,i)=>f[3]+=.141*sides[i]*w*sin(t*4.9));
        if(a.favourite){
          // Check what's in the paws, look up to ask, then hug it. The toy
          // follows the same pair of paws for drawing and hit testing.
          const check=rise(t,.018,.178,.296,.608)+rise(t,3.54,3.813,4.063,4.334);
          const hug=rise(t,1.176,1.546,1.912,2.273)+rise(t,4.119,4.445,4.638,4.974);
          const jig=calm?0:sin(t*16.7)*rise(t,.356,.649,1.147,1.462);
          p.gazeY=mix(p.gazeY,-.819,check);
          p.gazeX*=1-.88*check;
          p.pitch+=.147*check;
          p.glint+=.19*w*(1-hug);p.blush+=.208*w;
          p.tilt+=side*(.139*hug+.027*jig);
          squeeze(p,.039*hug-.032*check+.015*jig);
          pair(p,.295,-.421,.949,hug);
          smile(p,hug,.557);
          for(let i=0;i<2;i++)p.feet[i][3]+=sides[i]*.165*jig;
        }
        break;
      }
      case 'solo':{
        const o=soloPlay(a),i=side===1?1:0;
        const ready=rise(t,0,.254,4.883,5.382);
        const yoyo=sin(t*7.1);
        const track=o.watch??ready;
        p.gazeX=mix(p.gazeX,clamp(o.x*.871,-1,1),track);
        p.gazeY=mix(p.gazeY,clamp((o.y-1.11)*.994,-1,1),track);
        p.pitch-=.126*p.gazeY*ready;
        p.tilt+=side*.078*ready*yoyo;
        p.turn+=.133*p.gazeX*ready;p.blush+=.246*ready;
        if(o.art==='ball'){
          const k=o.kick;
          p.tilt+=side*(.107*ready+.086*k);
          p.feet[i][1]+=.182*k;p.feet[i][3]+=side*.341*k;
          p.feet[i][0]+=side*.081*k;
          p.feet[1-i][3]+=.156*yoyo;
          hand(p,i,.644,-.223,.861,ready);
          hand(p,1-i,.312,-.286,.87,ready);
          p.mouth+=.289*ready*k;
          squeeze(p,.046*k-.031*ready);
        }else if(o.art==='bubble'){
          const k=o.reach;
          const paw=o.side>0?1:0;
          p.turn+=.046*k*o.side;p.tilt-=.045*k*o.side;
          p.mouth=mix(p.mouth,.459,o.blow);p.wide-=.594*o.blow;p.smile-=.931*o.blow;
          const pop=bell(o.age,.154,.147);
          p.puff+=.259*o.blow;
          squeeze(p,.042*o.blow-.039*k+.067*pop);
          p.bodyY+=(o.second?.094:.02)*k;
          if(!o.second)admire(p,clamp((t-.993)/1.266),o.side,o.admire,0);
          // Keep the tap on the rim through either side of the idle sway.
          const aim=.88*k;
          p.turn=mix(p.turn,o.side*.165,aim);
          p.tilt=mix(p.tilt,-o.side*.039,aim);
          p.pitch=mix(p.pitch,-.104,aim);
          // Lead the tap with the elbow. Leave the paw close to the rim
          // for a beat, then curl it down as the reflection dissolves.
          const arc=sin(PI*k);
          hand(p,paw,1.024+.115*arc,o.second?.301:.203,.604+.135*arc,k,.96,.052);
          p.tilt+=o.side*.078*pop;
          smile(p,pop,.76);
        }else{
          const k=o.catch;
          p.tilt+=side*(.126*ready-.272*k);
          hand(p,i,1.003,-.054+.072*k,.806,ready,.98);
          hand(p,1-i,.296,-.202,.92,ready,.13);
          p.mouth+=.17*k;
          squeeze(p,.064*k);
        }
        smile(p,rise(t,4.881,5.057,5.224,5.591),.842);
        break;
      }
      case 'phone':
        phonePose(p,a,hand,smile,squeeze,calm,state.stage.half+side*state.shownX);
        break;
      case 'chat':
        remarkPose(p,a,state,hand,pair,smile,squeeze,surprise);
        break;
      case 'hum':
        humPose(p,a,hand,smile,squeeze);
        break;
      case 'watch':{
        const play=state.play;if(!play)break;
        const {stance,runner,speed,stride,extend,aim,lift,joy,joyTime,applause,bonk,wiggle}=play;
        const side=play.side,i=side===1?1:0;
        const hop=clamp(state.air*2);
        const lean=clamp(runner*.204,-1,1);
        const pulse=sin(joyTime*14.77);
        stand(p,stance,stride,speed);
        p.turn+=.251*lean;
        p.bend+=.092*lean;
        p.tilt-=.111*lean;
        p.pitch+=.045*speed;
        p.mouth+=.102*speed;
        for(let j=0;j<2;j++){
          const pump=cos(stride)*speed*sides[j];
          hand(p,j,.903+.118*pump,-.353+.139*pump,.612+.162*pump,stance,.28);
          p.feet[j][1]+=hop*(.078+.079*sides[j]*sin(t*12));
          p.feet[j][3]+=hop*.262*sides[j];
        }
        pair(p,1.079,.229,.59,hop*.83,1);
        if(applause>.012){
          const cheer=clamp(applause*1.63);
          squeeze(p,.087*cheer*pulse);
          p.tilt+=.122*cheer*sin(joyTime*9.67);
          if(play.table)p.air+=.245*arc(joyTime,.102,.41);
          pair(p,1.105,.438+.104*pulse,.576,cheer,.98);
        }
        if(extend>0){
          let up=clamp(lift-.069*stance,-.558,.531);
          p.bodyY+=max(0,lift-.535)*extend*.73;
          if(aim<.724&&up>.04)up=mix(up,-.24,ramp(.723,.36,aim));
          const out=max(aim,.185);
          const behind=1-ramp(.46,1.266,out);
          hand(p,i,out,up,.46+.621*behind,extend,1,.028);
          hand(p,1-i,.41,-.242,.936,extend*.526);
          p.tilt-=side*.112*extend;
          p.bend+=side*.091*extend;
          p.turn*=1-.535*extend;
        }
        if(state.ball?.held){
          const side=state.ball.side;
          const catchWeight=ramp(0,.154,play.time-state.ball.catchTime);
          p.hands[i]=p.hands[i].map((v,k)=>mix(v,[side*.826,-.17,.865][k],catchWeight));
          hand(p,1-i,.188,-.178,1.041,catchWeight);
          p.turn+=side*.149*catchWeight;
          p.paws[i]*=1-catchWeight;
        }
        if(joy>0) {
          p.glint+=.236*joy;p.blush+=.453*joy;
          smile(p,rise(joyTime,.027,.154,.401,.573),.918);
          p.mouth+=.129*joy;
        }
        if(wiggle>0){p.tilt+=sin(t*9.251)*wiggle*.161;surprise(p,wiggle*.81)}
        if(play.mirror){
          const {age,dir,reflection}=play.mirror;
          admire(p,clamp((age-.491)/2.02),dir,reflection);
        }
        if(play.mode==='echo'&&bonk>0){
          const dir=play.strike-1,reach=sin(PI*(1-bonk)**.561);
          p.striking=reach;
          p.tilt-=dir*reach*.17;p.bend+=.166*dir*reach;
          p.pitch+=.106*reach;
          squeeze(p,.079*reach);
          hand(p,i,dir===0?.178:1.04,-.706+.056*bonk,dir===0?1.005:.75,reach);
          if(!dir)hand(p,1-i,.188,-.647,1.02,reach);
          p.mouth+=.269*reach;
        }
        if(play.mode==='cups'&&play.phase==='shuffle'){
          p.turn+=.19*lookX;p.tilt-=.083*lookX;
          pair(p,.24,-.253,.951,.782);
          surprise(p,.68);
        }
        if(play.mode==='pairs'){
          const hint=play.extra.hint,w=hint?.glow||0;
          if(w>.01){
            const dir=hint.i%4<2?-1:1;
            p.tilt-=w*dir*.214;
            p.pitch+=.14*w;
            hand(p,dir>0?1:0,1.08,-.52+.099*sin(t*9),.814,w,.817);
          }
        }
        if(play.mode==='snacks'){
          if(play.reaction)relish(p,play.reaction,play.joyTime,play.side);
          if(play.phase==='cheer'&&play.extra.rushed)doubleHiccup(p,play.phaseTime*1.38-.213,side,calm);
          const t=play.phaseTime;
          if(play.phase==='show'){
            const ask=rise(t,0,.276,play.extra.showTime-.26,play.extra.showTime);
            p.tilt+=.111*ask;p.glint+=.183*ask;
            pair(p,.21,-.196+.043*sin(t*9),.996,ask,.84);
          }
          if(play.phase==='eat'){
            const bite=bell(t,firstBite+.028,.075)+bell(t,lastBite,.083);
            const ready=rise(t,0,.224,lastBite,.928);
            const nibble=rise(t,.259,firstBite,lastBite,.918);
            pair(p,.317,-.257,.967,ready);
            p.mouth=mix(p.mouth,.996-.896*bite,ready);
            p.wide+=.117*ready;
            squeeze(p,.061*bite);
            p.open*=1-nibble;p.pitch+=.091*nibble;p.blush+=nibble*.182;
          }else if(play.extra.dragged){
            pair(p,.351,-.127,.954,.739,.55);p.mouth=.91;
          }
        }
        if(play.mode==='bath')splashPose(p,play.extra,calm);
        if(play.mode==='bounce'&&play.phase==='up'){
          const w=clamp(state.air*.89);
          const wind=clamp(state.vy*.127,-1,1);
          p.tilt+=wind*w*.143;
          p.pitch-=wind*w*.062;
          p.mouth+=.27*w;
          squeeze(p,-.054*w*wind);
          for(let j=0;j<2;j++)p.feet[j][3]+=w*sides[j]*.35*sin(t*8.46);
        }
        break;
      }
      case 'hi':
      case 'wave': {
        const w=rise(t,.086,.416,1.61,1.94);
        const j=side<0?0:1,ph=sin((t-.358)*TAU*2.446);
        p.tilt+=side*(.164*w-.086*bell(t,.136,.112));p.turn-=side*.126*w;
        p.bend-=side*.055*w;
        hand(p,j,1.131+.101*ph,.314-.067*ph,.482,w,1,-.015);
        hand(p,1-j,.252,-.316,.926,w);
        squeeze(p,.09*bell(t,.151,.117)-.032*w+.025*ph*w);
        p.mouth+=.301*w;p.blush+=.23*w;
        p.feet[j][1]+=.087*w*(.59+.4*ph);
        if(name==='hi'&&!a.home){
          const welcome=w*a.comfort;
          p.glint+=.233*welcome;p.blush+=.211*welcome;
          hand(p,1-j,.19,-.273+.028*ph,.985,welcome);
        }
        if(a.greeting)familiarHello(p,a);
        if(a.home){
          // A little hop, point up at the button, then tuck both paws under
          // the chin. Keep the raised paw outside the silhouette of the face.
          const hop=arc(t,.215,.37),point=rise(t,.255,.5,.92,1.22);
          const please=rise(t,.91,1.24,1.77,2.01);
          p.air+=.107*hop;
          squeeze(p,.049*bell(t,.616,.093)-.027*hop);
          p.gazeY+=.9*point;p.pitch-=.126*point;
          p.bodyY+=.075*point;
          p.tilt+=side*(.064*point-.24*please);
          hand(p,j,1.096,.451+.044*ph,.54,point,1,.012);
          pair(p,.229,-.288+.041*sin(14*t),.974,please,.37,.018);
          p.glint+=.43*point+.56*please;p.open+=.081*please;
          p.blush+=.21*please;
          p.mouth+=.102*ph*w-.208*please;p.wide-=.152*please;
        }
        break;
      }
      case 'wink':{
        const eye=a.habit?side:-1;
        const wink=rise(t,.21,.286,.68,.754);
        p.wink=-eye*wink;p.tilt-=eye*.16*bell(t,.528,.34);
        p.tongue=.58*bell(t,.55,.213);p.mouth+=.12*wink;
        if(a.habit)hand(p,side>0?1:0,.51,-.22,.959,rise(t,.129,.361,.627,.973));
        break;
      }
      case 'look':
        p.gazeX=mix(p.gazeX,side*.87,rise(t,0,.177,1.26,1.694));
        p.tilt+=side*.222*rise(t,.125,.578,1.74,2.26);
        surprise(p,.83*rise(t,.1,.51,1.13,1.58));p.turn+=side*.194*rise(t,.156,.634,1.34,2.099);
        hand(p,side>0?1:0,.454,-.2,.852,rise(t,.38,.82,1.9,2.31));
        break;
      case 'sway':{
        const q=sin(t*5.2)*rise(t,.05,.38,2.159,2.63)*(a.habit?side:1);
        p.tilt+=.142*q;
        p.feet[0][1]+=.13*max(0,q);p.feet[1][1]+=.13*max(0,-q);
        if(a.habit)pair(p,.212,-.268+.036*q,.96,rise(t,.209,.548,1.968,2.406));
        smile(p,rise(t,.4,.7,1.95,2.33),.17);p.bend+=.058*q;
        break;
      }
      case 'boop':
      case 'pat':{
        if(a.reply){replyPose(p,a,hand,pair,smile,squeeze);break}
        const w=bell(t,.121,.121),b=bell(t,.416,.25);
        squeeze(p,.118*w-.041*b);
        p.tilt+=side*(.089*w-.143*b);
        p.blush+=.4*b;
        if(a.caught){
          const reveal=rise(t,.097,.241,.668,.928);
          surprise(p,w);pair(p,1.011,.089,.605,reveal,1);
          smile(p,reveal,.813+.106*sin(t*24));
          p.tilt+=.083*side*sin(t*19)*reveal;
        }else if(name==='pat'||a.pad) {
          hand(p,side<0?0:1,1.107,.197,.62,rise(t,0,.181,.39,.79),1);
          smile(p,rise(t,.11,.17,.354,.424),.82);
        }else {
          surprise(p,w);smile(p,ramp(.136,.72,b),.76);
          pair(p,.418,-.288,.88,b);
        }
        break;
      }
      case 'tickling':{
        const d=state.touch,elapsed=t0-(d?.lastLaugh??t0);
        const clip=d?.laugh,duration=clip?.seconds||.49;
        const laugh=1-ramp(duration*.58,duration+.09,elapsed),rhythm=d?.rhythm||0;
        const emphasis=rise(elapsed,.014,.135,duration*.67,duration+.085);
        const shy=clip?.style==='shy'?emphasis:0;
        const big=clip?.style==='kick'?emphasis:0;
        const excited=clamp((d?.speed||0)/4.21);
        const wiggle=.114+.886*max(laugh,excited);
        const kick=sin(rhythm*.821+.44+big*1.2),jig=sin(rhythm*1.35);
        const side=d?.side||1;
        p.tilt+=.131*side*wiggle+.062*wiggle*kick-.077*lookX;
        p.turn+=side*(.102*wiggle+.055*shy);p.pitch-=.096*wiggle+.094*big;
        p.tilt+=side*(.062*shy-.072*big);
        p.bodyY+=.031*big;
        p.bend+=.036*kick*wiggle;
        squeeze(p,.027+wiggle*(.042+.043*jig));
        smile(p,.017+.983*ramp(.092,.42,wiggle),.289+wiggle*(.49+.192*jig));
        pair(p,.292+.032*kick,-.261+.05*jig*wiggle,.973);
        hand(p,side>0?1:0,.237,-.096+.024*jig,1.022,shy);
        pair(p,.526+.033*kick,-.29+.052*jig,.928,big);
        for(let i=0;i<2;i++){
          const own=side===sides[i],lift=.5+.5*kick*(own?1:-1);
          p.feet[i][1]+=wiggle*(own?.097+.105*lift:.092*lift)+big*.092*lift;
          p.feet[i][0]+=sides[i]*wiggle*.06*lift;
          p.feet[i][3]+=sides[i]*wiggle*(.187*kick+.113);
        }
        p.tongue=.26*wiggle;p.blush+=.47*wiggle+.113*shy;
        if(d?.favourite){
          p.blush+=.252*wiggle;
          if(d.pad)p.toes={i:side>0?1:0,phase:rhythm,amount:wiggle};
        }
        break;
      }
      case 'tickle':case 'cuddle':case 'press':{
        const w=name==='tickle'?rise(t,0,.162,1.19,1.531):1;
        const rub=name==='cuddle'?clamp((state.touch?.speed||0)/4.7):1;
        const s=name==='press'?.4:name==='cuddle'?.21+.79*rub:a.recover?1-ramp(a.breath-.17,a.breath+.21,t):1;
        const tender=state.touch?.head&&name==='cuddle'?1:0;
        const playful=state.touch?.pad?1:0;
        const cycle=state.touch?.rhythm??t*22;
        const jig=sin(cycle)*s*(1-.66*tender);
        squeeze(p,.074+.028*jig);
        p.turn+=.09*lookX;
        p.tilt+=-.123*lookX+s*.075*sin(cycle*.5);
        smile(p,w,.19+s*(.48+.241*sin(cycle)));
        pair(p,.437+.045*sin(cycle*.7),-.246+.033*jig,.877,w);
        if(name==='cuddle')p.arch=2*ramp(.125,.63,rub)-1;
        if(name==='tickle'&&a.after){
          const puff=bell(t,a.breath+.167,.183);
          p.open=mix(p.open,1,puff);p.glint+=.55*puff;
          p.mouth=mix(p.mouth,.573,puff);p.wide-=.379*puff;
          p.tilt+=side*.15*puff;p.bodyY+=.061*puff;
          pair(p,.226,-.254,.964,puff);
        }
        p.feet[0][1]+=.072*(1+jig)*s;
        p.feet[1][1]+=.072*(1-jig)*s;
        p.blush+=s*.51;
        if(tender){
          p.turn+=.122*lookX;p.tilt-=.14*lookX;p.pitch-=.107;
          p.mouth=.171+.081*breath;p.arch=-1;
          pair(p,.194,-.261,.95,.8);
        }
        if(name==='cuddle'&&state.touch?.favourite){
          const melt=ramp(.055,.432,t),nestle=.5+.5*sin(t*5.7);
          p.blush+=.321*melt;p.cheek+=.026*melt;
          p.tilt-=state.touch.side*melt*(.084+.054*nestle);
          p.mouth=mix(p.mouth,.178+.082*nestle,melt);
          pair(p,.194,-.187-.071*nestle,.983,melt);
        }
        if(playful){
          const index=state.touch.side>0?1:0;
          p.feet[index][1]+=.124*(.61+.39*sin(t0*15.1));
          p.feet[index][3]+=.205*cos(t0*11.83);
        }
        if(a.recover){
          const d=t-max(.37,a.breath);
          const breathe=bell(d,.094,.184)+.51*bell(d,.62,.161);
          const catchUp=rise(d,-.16,.045,.66,1.08);
          const snicker=a.chuckle?rise(d,.28,.36,.594,.85):0;
          p.puff=clamp(breathe);
          p.open=mix(p.open,.82-.78*snicker,catchUp);
          p.glint+=.19*catchUp;p.tilt+=side*.091*catchUp;
          p.mouth=mix(p.mouth,.152+.09*breathe+.442*snicker,catchUp);
          p.wide=mix(p.wide,1-.48*breathe,catchUp);
          p.smile=mix(p.smile,.28,p.puff*.8);
          p.pitch+=.087*breathe-.046*snicker;
          pair(p,.242,-.226,.962,catchUp);
          squeeze(p,-.066*catchUp+.058*breathe);
        }
        break;
      }
      case 'encore':{
        const i=side<0?0:1,dip=rise(t,.11,.375,.652,.965);
        const ask=rise(t,.52,.971,3.54,4.267),wait=rise(t,.833,1.32,3.258,4.08);
        const wiggle=sin((t-1.785)*15.8)*rise(t,1.785,1.942,2.447,2.711);
        const withdraw=bell(t,3.872,.249);
        p.gazeX=mix(p.gazeX,side*.89*dip,max(ask,dip));p.gazeY=mix(p.gazeY,-.935*dip,max(ask,dip));
        p.turn=side*(.142*dip+.028*ask);p.pitch+=.166*dip-.067*wait;
        p.tilt+=side*(.117*dip+.148*wait-.093*withdraw);
        p.bend-=side*.098*ask;
        squeeze(p,.049*dip-.022*wait+.041*withdraw);
        p.open+=.111*wait;p.glint+=.334*wait;p.blush+=.346*ask;
        p.mouth=mix(p.mouth,.262,wait);p.wide-=.082*wait;
        const f=p.feet[i];
        f[0]-=side*.205*ask;f[1]+=.204*ask+.04*wiggle;
        f[2]+=.302*ask;f[3]+=side*(.246*ask+.235*wiggle);f[4]-=.16*ask;
        hand(p,i,.443,-.112,.962,ask);
        hand(p,1-i,.234,-.254,.969,ask);
        smile(p,withdraw,.61);
        break;
      }
      case 'leanIn':{
        const toward=rise(t,.055,.627,1.907,2.798);
        const snuggle=bell(t,.81,.285)+.73*bell(t,1.572,.272);
        const where=clamp((a.stroke?.x??state.x)-state.x,-.82,.82);
        const high=clamp((a.stroke?.y??1.32)-1.12,-.52,.62);
        p.gazeX=mix(p.gazeX,where,toward);
        p.gazeY=mix(p.gazeY,high,toward);
        // Ask with the cheek and paws, keeping the resting scale and
        // floor anchor under the player's finger through the next purr.
        p.turn+=where*.225*toward;p.bend+=where*.103*toward;
        p.tilt-=side*(.178*toward+.054*snuggle);
        p.pitch-=(.095+high*.16)*toward;
        squeeze(p,.062*snuggle-.04*toward);
        pair(p,.21,-.254,.98,toward);
        p.arch=-1;smile(p,clamp(snuggle*1.52),.127);
        p.glint+=.244*toward;p.blush+=.25*toward;
        break;
      }
      case 'holdLaugh':{
        const hold=rise(t,.038,.378,.913,1.08),jig=hold*sin(39*t);
        const burst=rise(t,.923,1.116,1.671,2.226);
        p.puff=hold;p.blush+=.53*hold;
        p.turn+=.058*hold*side;p.tilt+=.028*jig+.143*side*burst;
        p.pitch+=.066*hold-.145*burst;
        p.open*=1-.76*hold;p.mouth=mix(p.mouth,.038,hold);p.wide-=.286*hold;
        p.glint+=.167*hold;
        squeeze(p,-.076*hold+.015*jig+.106*bell(t,.97,.094)+.074*bell(t,1.48,.078));
        pair(p,.457,-.097+.02*jig,1.008,hold);
        pair(p,.941,.018,.661,burst,.93);
        p.air+=.162*arc(t,1.03,.433);
        smile(p,burst,.843);
        break;
      }
      case 'sidetracked':{
        // A little "I know!" bounce, then he's forgotten what he was
        // about to say. Look back at the player before the sheepish giggle.
        const up=bell(t,.297,.159),stall=rise(t,.462,.719,1.647,2.025);
        const glance=rise(t,.421,.563,1.176,1.536);
        p.air+=.107*arc(t,.173,.314);
        squeeze(p,-.054*up+.079*bell(t,.513,.091)+.039*stall);
        hand(p,side>0?1:0,1.055,.282-.182*stall,.593,clamp(up+stall+.617*bell(t,.479,.173)),.941);
        p.gazeX=mix(p.gazeX,side*.92*glance,stall);
        p.gazeY=mix(p.gazeY,.451*glance,stall);p.turn+=side*.191*glance;
        p.tilt+=side*(.097*up-.154*stall+.132*bell(t,2.31,.284));
        surprise(p,stall);p.blush+=.453*bell(t,2.1,.454);
        smile(p,rise(t,1.961,2.143,2.524,2.863),.698);
        break;
      }
      case 'flustered':{
        const hide=rise(t,.153,.553,1.856,2.358);
        const peek=rise(t,.819,1.137,1.485,1.83);
        const i=side<0?0:1;
        p.blush+=.62*hide;p.tilt+=side*(.067*hide-.186*peek);
        p.turn*=1-.84*hide;p.gazeX*=1-hide;p.gazeY+=.22*peek;
        p.mouth=mix(p.mouth,.091+.21*peek,hide);p.open*=1-hide*(1-peek);
        if(peek>.01)p.coveredEye=1-i;
        squeeze(p,.102*hide-.046*peek);
        pair(p,.362,.165,p.hat==='glasses'?1.318:1.109,hide);
        hand(p,i,.587,-.127,.976,peek);
        smile(p,bell(t,2.24,.198),.532);break;
      }
      case 'proud': {
        smile(p,rise(t,.11,.29,.88,1.13),.71);
        p.tilt+=.174*bell(t,.73,.45);
        p.turn+=sin(t*5.46)*.26;p.tongue=.31*bell(t,1.03,.22);
        break;
      }
      case 'peekaboo':{
        const cover=rise(t,.132,.57,1.971,2.17);
        const held=a.hiddenFor||0;
        const peek=rise(t,.897,1.068,1.425,1.613)+
          rise(held%1.907,.475,.704,1.037,1.263)*(1-ramp(1.7,1.962,t));
        const left=(a.side<0)!==!!(Math.ceil(held/1.907)%2);
        const dir=left?1:-1;
        const reveal=rise(t,1.992,2.245,2.45,2.87);
        p.tilt+=a.side*(.092*cover-.096*reveal)+.231*dir*peek;p.turn*=.19;
        p.pitch*=.35;p.gazeX=mix(p.gazeX,.23*dir*peek,cover);p.gazeY*=1-.76*cover;
        squeeze(p,.091*cover+.124*bell(t,1.92,.17)-.044*reveal+.083*bell(t,2.531,.081));
        p.air+=.273*arc(t,2.04,.47);
        p.open=1-cover*(1-peek);
        p.wink=0;
        if(peek>0)p.coveredEye=left?1:0;
        p.mouth=.12+peek*.27+reveal*.788;
        p.blush+=reveal*.55;
        pair(p,.373,.171,p.hat==="glasses"?1.318:1.101,cover,0,.01);
        hand(p,left?0:1,.68,-.148,.977,peek);
        p.glint+=.217*peek;
        p.blush+=.196*peek;
        pair(p,1.161,.33,.567,reveal,1);
        break;
      }
      case 'sniffle':{
        // Two minute almost-sneezes, a held breath, then a soft recoil.
        const nose=bell(t,.269,.093)+.74*bell(t,.517,.076);
        const inhale=rise(t,.381,.746,.821,.986),pop=bell(t,.973,.077);
        const settle=bell(t,1.224,.134);
        p.tilt+=side*(.051*nose+.129*inhale-.151*pop+.085*settle);
        p.pitch+=-.198*inhale+.277*pop-.101*settle;
        squeeze(p,.038*nose-.088*inhale+.18*pop-.035*settle);
        p.gazeY-=.51*nose;
        p.open*=1-ramp(.126,1.03,nose);
        surprise(p,.93*rise(t,.173,.474,.882,1.027));
        smile(p,rise(t,.797,.918,1.144,1.269),.761);
        p.air+=.099*arc(t,1.007,.281);
        pair(p,.248,-.205,.976,rise(t,.024,.319,.839,1.018));
        pair(p,1.026,-.058,.624,rise(t,.841,1.027,1.114,1.479),.78);
        p.blush+=.317*settle;
        break;
      }
      case 'bashful':{
        const hide=rise(t,.074,.56,1.529,2.104),rock=sin((t-.124)*5.834);
        p.tilt+=side*(.131*hide+.067*rock*hide);
        p.pitch+=.087*hide;p.turn+=.137*side*hide;
        squeeze(p,.08*hide+.026*hide*rock);
        p.gazeX-=side*hide*.81;p.gazeY-=.19*hide;
        p.blush+=.73*hide;
        smile(p,rise(t,.427,.58,1.209,1.416),.27);
        p.open+=.09*bell(t,1.64,.26);
        p.mouth-=.147*hide;p.wide-=.18*hide;
        pair(p,.406,-.194+.019*rock,1.017,hide);
        p.feet[side<0?1:0][3]+=.22*hide*rock;
        break;
      }
      case 'kiss':{
        const inhale=rise(t,.049,.427,.637,.806),send=rise(t,.591,.847,.995,1.547);
        squeeze(p,.108*inhale-.065*send+.042*bell(t,1.104,.097));
        p.tilt+=side*(.116*inhale-.129*send);
        p.pitch-=.153*send;p.blush+=.45*send;
        surprise(p,inhale);
        smile(p,rise(t,.323,.445,.936,1.226),.785);
        p.mouth=mix(p.mouth,.25,inhale);
        p.wide=mix(p.wide,.463,inhale);
        pair(p,.177,-.138,1.025,inhale);
        pair(p,.936,.072,.77,send,1);
        p.glint+=.339*send*a.comfort;
        p.blush+=.212*send*a.comfort;
        break;
      }
      case 'hiccup':{
        if(a.rushed){doubleHiccup(p,t,side,calm);break}
        const inbreath=bell(t,.256,.139),hic=bell(t,.448,.081),hop=arc(t,.346,.349);
        squeeze(p,.089*inbreath-.113*hic+.097*bell(t,.735,.077));
        p.air+=.156*hop;
        const startle=rise(t,.22,.39,.641,.817),check=rise(t,.543,.72,.935,1.118);
        surprise(p,startle);
        p.gazeY=mix(p.gazeY,.311*startle-.937*check,clamp(startle+check));
        p.gazeX=mix(p.gazeX,.147*side*check,clamp(startle+check));
        p.glint+=.376*startle;p.puff+=.311*inbreath;
        p.tilt+=side*(.115*inbreath-.132*hop+.148*bell(t,1.039,.166));
        p.pitch+=.126*check-.137*hic;
        pair(p,1.042,.125,.659,hop,1);
        hand(p,side>0?1:0,.173,-.108,1.035,rise(t,.648,.862,1.078,1.328));
        smile(p,rise(t,.957,1.055,1.149,1.281),.376);
        p.blush+=.445*bell(t,.958,.252);
        break;
      }
      case 'lick':{
        const lick=rise(t,.076,.288,.493,.639)+.77*rise(t,.681,.795,.931,1.084);
        const w=rise(t,.029,.25,1.113,1.479);
        p.tongue=lick;p.glint+=.172*w;
        p.mouth=mix(p.mouth,.271+.247*lick,w);
        p.wide-=.12*w;p.blush+=.245*w;
        p.tilt+=side*(.21*lick-.061*w);p.pitch-=.078*lick;
        smile(p,rise(t,.481,.675,1.045,1.221),.46);
        hand(p,side<0?0:1,.476,-.276,.924,w);
        squeeze(p,.041*lick);
        break;
      }
      case 'snuggle':{
        const len=lengths[name];
        const w=rise(t,.054,.777,len-.856,len-.14),nuzzle=sin(t*6.367)*w;
        p.tilt+=side*w*(.28+.033*nuzzle);p.turn+=side*.091*w;
        squeeze(p,.081*w+.016*nuzzle);
        pair(p,.25,-.268,.969,w);
        hand(p,side>0?1:0,.464,-.11+.021*nuzzle,.921,w);
        p.arch=-1;smile(p,rise(t,.216,.447,1.968,2.457),.108+.046*nuzzle);
        p.pitch-=.05*w;
        p.feet[side>0?0:1][3]+=.148*nuzzle;
        const hug=rise(t,1.152,1.469,1.824,2.36)*a.comfort;
        hand(p,side>0?0:1,.243,-.236,.998,hug);
        p.tilt+=.059*side*hug;p.blush+=.382*hug;
        p.cheek+=.024*hug;squeeze(p,.037*hug);
        if(p.hat==='glasses')p.tilt*=1-.37*w;
        break;
      }
      case 'toes':case 'fidget':{
        const slow=name==='fidget',w=rise(t,.045,.413,lengths[name]-.568,lengths[name]-.13);
        const rhythm=sin(t*(slow?5.39:10.472))*side;
        if(!slow||a.habit)p.toes={i:side>0?1:0,amount:w,phase:t*(slow?11:16)};
        for(let i=0;i<2;i++){
          const r=rhythm*sides[i];
          p.feet[i][1]+=w*max(0,r)*(slow?.083:.176);
          p.feet[i][3]+=w*(r*.225+sides[i]*.139);
          p.feet[i][4]-=w*max(0,r)*.152;
        }
        p.gazeX=mix(p.gazeX,rhythm*.677,w);
        p.gazeY=mix(p.gazeY,-.922,w);p.pitch+=.125*w;
        p.tilt+=w*rhythm*.113;
        pair(p,.316,-.301,.921,w);
        if(!slow)smile(p,rise(t,.542,.731,1.282,1.488),.819);
        break;
      }
      case 'search':{
        const left=rise(t,.139,.719,1.639,2.263),right=rise(t,1.881,2.499,3.699,4.312);
        const q=side*(left-right);
        p.gazeX=mix(p.gazeX,q,.906);
        p.gazeY+=.36*right;p.turn+=q*.412;p.tilt-=q*.174;
        p.pitch-=.069*right;
        p.open*=1-rise(t,1.707,1.79,1.871,1.996);
        p.glint+=.109*right;
        hand(p,side<0?1:0,.394,-.242,.922,left);
        hand(p,side<0?0:1,.394,-.224,.933,right);
        break;
      }
      case 'sneeze':{
        const wind=rise(t,.234,.726,1.164,1.327);
        const tickle=bell(t,.342,.223)+bell(t,.899,.177);
        const burst=bell(t,1.445,.1),recover=bell(t,1.709,.145);
        p.pitch+=-.27*wind+.372*burst-.1*recover;
        p.tilt+=.14*wind+.027*tickle*sin(t*39)-.11*burst;
        squeeze(p,-.132*wind+.253*burst-.082*recover);
        p.air+=.13*arc(t,1.44,.35);
        pair(p,.389,-.27,.85,wind);
        pair(p,1.176,-.068,.469,rise(t,1.289,1.415,1.608,1.907));
        surprise(p,max(wind,burst));
        p.open*=1-max(.54*tickle,rise(t,1.139,1.264,1.671,1.922));
        p.mouth+=.35*burst;
        smile(p,bell(t,2.168,.18),.35);
        break;
      }
      case 'stretch': {
        const w=rise(t,.331,1.137,2.164,2.931);
        const sidebend=sin((t-.79)*PI*1.23);
        p.tilt+=sidebend*.211*w;
        stand(p,w);squeeze(p,.133*bell(t,.24,.14)-.137*w+.075*bell(t,2.97,.115));
        p.pitch-=.089*w;
        // Sweep the paws out before reaching up, clear of the cheeks and bow.
        const reach=rise(t,.208,.74,2.42,3.027);
        pair(p,1.322,.476*w-.259*(1-w),.472,reach,1,.01);
        p.turn*=1-.76*reach;
        p.tilt*=1-.183*w;
        p.arch=-1;p.open*=1-rise(t,.079,.35,2.35,2.8);
        p.smile-=.79*w;p.wide-=.331*w;p.mouth+=.321*w;
        break;
      }
      case 'beg':{
        const w=rise(t,.052,.404,2.13,2.502),hop=abs(sin((t-.224)*6.8));
        p.tilt+=.122*sin(t*5.24)*w;
        p.pitch-=.11*w;p.open+=.157*w;p.glint+=.33*w;
        stand(p,.771*w);squeeze(p,(.047-.117*hop)*w);
        p.mouth+=w*(.193*hop-.159);
        p.wide-=.179*w;
        pair(p,.224,-.22+.106*hop,.977,w,.95,.014);
        p.feet.forEach((f,i)=>f[3]+=.171*sides[i]*w*hop);
        break;
      }
      case 'cheer':case 'spin':case 'jump':
        victory(p,t,name==='spin',name==='jump');
        break;
      case 'sing':
        singPose(p,state);
        break;
      case 'dance':
        jamPose(p,state,t);
        break;
      case 'approach':case 'skip':{
        const w=ramp(0,.242,t);
        stand(p,w,state.stride,state.speed);
        p.turn+=state.facing*.28*state.speed;
        p.pitch+=state.speed*.09;
        for(let i=0;i<2;i++){
          const pump=cos(state.stride)*sides[i]*state.speed;
          hand(p,i,.849+.089*pump,-.45+.112*pump,.527+.274*pump,w);
        }
        if(name==='approach'){
          const ready=ramp(.36,.79,a.progress);
          pair(p,.274,-.182,.941,ready,.88);
          p.mouth+=.212*ready;
          squeeze(p,.074*ready);
          p.turn*=1-.8*ready;
        }
        break;
      }
      case 'eat':{
        const lift=rise(t,.152,.492,.9,1.343);
        stand(p,1-ramp(.104,.389,t));
        const munch=rise(t,.409,.532,1.074,1.25);
        const chew=sin((t-.462)*TAU*3.42)*munch;
        squeeze(p,.133*bell(t,.092,.116)+.04*chew);
        pair(p,.263-.071*lift,-.199+.121*lift-.024*chew,.967+.068*lift,1-ramp(1.001,1.496,t));
        p.mouth=clamp(.507+.246*lift-.443*chew);
        p.pitch+=.142*(1-lift)-.127*lift+.06*chew;
        p.wide+=.085*munch;
        p.open=1-rise(t,.34,.503,1.131,1.357);
        p.tilt+=.068*chew+.118*bell(t,1.442,.184);
        p.blush+=.428*munch;
        relish(p,a.reaction,t-1.239,side);
        p.glint+=.17*bell(t,1.52,.265);
        if(a.favourite){
          // Recognise the treat before the first bite. Keep the entire
          // chew and the lip target intact, then shiver with pleasure.
          const eager=rise(t,0,.138,.26,.416),joy=rise(t,1.09,1.314,1.562,1.823);
          const wiggle=calm?0:joy*sin((t-1.1)*25);
          p.gazeY=mix(p.gazeY,-.711,eager);p.gazeX*=1-eager;
          p.open+=.216*eager;p.glint+=.393*eager+.222*joy;
          p.blush+=.365*eager+.369*joy;
          p.mouth+=.226*eager;p.wide+=.118*joy;
          p.tilt+=side*(.091*eager+.05*wiggle);
          // Even a bouncy reaction settles into the feet instead of
          // jumping away from the next waiting snack.
          squeeze(p,-.04*eager+.026*wiggle-.309*p.air);
          p.air=0;
          for(let i=0;i<2;i++)p.feet[i][3]+=sides[i]*(.135*eager+.19*wiggle);
          if(!calm&&joy)p.toes={i:side>0?1:0,phase:t*19,amount:joy};
        }
        break;
      }
      case 'lift':case 'fall':{
        const v=clamp(state.vx/5,-1,1);
        p.tilt+=v*.29+sin(t0*4.72)*.092;p.turn*=.5;
        p.bodyY+=.103;p.height+=.06;p.width-=.048;
        for(let i=0;i<2;i++){
          const kick=sin(t0*11.37)*sides[i];
          p.feet[i]=[sides[i]*(.603+.077*kick)-.178*v,.199+kick*.097,.38+.126*kick,-sides[i]*.152,-.321*kick];
          hand(p,i,1.111,.012+.192*kick,.408,1,1);
        }
        surprise(p,name==='fall'?.938:bell(t,.242,.158));
        p.mouth+=.146;
        if(name==='lift'){
          const thrill=rise(t,.186,.333,.535,.861);
          p.glint+=.372*thrill;p.blush+=.295*thrill;
          smile(p,thrill,.956);
          p.pitch-=.081*thrill;
          pair(p,1.102,.317+.055*sin(t*24),.476,thrill,1);
          const d=state.touch,age=t0-d?.lastLaugh;
          if(d?.swing&&d.laugh&&age<d.laugh.seconds+.224){
            const w=rise(age,0,.096,d.laugh.seconds*.83,d.laugh.seconds+.224);
            const strong=d.swing.power,beat=age*(18+strong*8);
            const shimmy=sin(beat),kick=sin(beat*.518);
            smile(p,w,.807+.17*shimmy);
            p.pitch-=(.122+.036*shimmy)*w;p.tilt+=.076*kick*w;
            p.glint+=.33*w;
            squeeze(p,(.031+.046*shimmy)*w);
            for(let i=0;i<2;i++){
              const side=sides[i];
              const flap=side*kick;
              hand(p,i,.986+.152*flap,.268+.208*flap,.504,w,1);
              p.feet[i][1]+=(.081+.092*flap)*w;
              p.feet[i][3]+=w*(.326*flap-.131*side);
            }
          }
        }
        break;
      }
      case 'land': {
        squeeze(p,(.14+.09*(a.power||0))*bell(t,.069,.086)-.049*bell(t,.236,.093));
        p.air+=.092*arc(t,.144,.319);
        if(a.check){
          const check=rise(t,.083,.268,.46,.61);
          surprise(p,check);p.gazeX*=1-check;p.gazeY*=1-check;
          p.turn*=1-check;p.tilt+=side*.126*check;p.glint+=.36*check;
          smile(p,rise(t,.537,.666,.832,1.033),.753);
        }else smile(p,rise(t,0,.046,.446,.72),.744);
        pair(p,.752,-.327,.687,1-ramp(.095,.46,t));
        break;
      }
      case 'yawn':{
        // A yawn, two increasingly hopeless attempts to prop up heavy
        // eyelids, then a soft slump. The eyes lead each recovery.
        const nod=bell(t,.34,.188),inhale=rise(t,.387,.929,1.385,1.934);
        const rub=rise(t,.038,.381,.552,.984);
        const dip=bell(t,1.927,.175),jolt=bell(t,2.185,.146);
        const brace=rise(t,1.928,2.226,2.586,3.54);
        const droop=bell(t,2.881,.214),tryAgain=bell(t,3.092,.106);
        const awake=rise(t,1.923,2.084,2.438,2.839),peek=rise(t,2.924,3.051,3.138,3.412);
        const sink=ramp(3.128,3.693,t),flop=bell(t,3.52,.146);
        p.tilt=side*(.143*nod-.107*inhale+.111*dip-.052*jolt-.158*droop+.053*tryAgain);
        p.tilt+=.155*sink+.061*flop;
        p.pitch=.149*nod-.217*inhale+.269*dip-.138*jolt+.224*droop-.07*tryAgain+.18*flop-.034*sink;
        p.turn=side*(.155*inhale+.086*droop)-.12*sink;
        p.gazeY=-.41+.585*awake+.26*peek;p.gazeX*=.235;
        p.open=(1-rise(t,.062,.27,.374,.575))*(1-ramp(.574,.9,t))+awake*(1+.192*jolt)+.967*peek;
        p.arch=-1;p.glint+=.107+.225*awake;p.blush+=.297*inhale+.245*brace;
        p.smile=.76-.716*inhale-.643*jolt-.521*tryAgain+.231*sink;
        p.wide=.923-.371*inhale-.358*jolt-.175*tryAgain;
        p.mouth=.074+.902*inhale+.082*nod+.38*jolt+.211*tryAgain;
        squeeze(p,.087*nod-.113*inhale+.121*dip-.088*jolt+.087*droop-.043*tryAgain+.15*sink+.045*flop);
        const near=side<0?0:1;
        hand(p,near,.493,.033+.038*sin(24*t),1.142,rub);
        hand(p,near,.181,-.268+.026*sin(7*t),1.133,inhale);
        hand(p,1-near,.928,-.131,.644,inhale,.406);
        pair(p,.556,-.123+.091*jolt-.046*droop+.087*tryAgain,.958,brace);
        pair(p,.254,-.439,.81,sink);
        hand(p,0,.389,-.231,.953,.692*sink);
        p.feet[0][3]+=.143*sink;
        for(let i=0;i<2;i++)p.feet[i][3]+=sides[i]*(.312*jolt+.171*tryAgain-.152*inhale);
        break;
      }
      case 'nap':case 'wake':{
        const sleeping=name==='nap';
        const rest=sleeping?(a.auto?1:ramp(.069,1.39,t)):1-ramp(.1,1.194,t);
        const dream=sin(t0*2.62);
        const yawn=sleeping?(a.auto?0:bell(t,.445,.255)):bell(t,.57,.272);
        const dreamTime=t-(a.dreamAt||0);
        const cuddle=sleeping?rise(dreamTime,.609,1.722,2.597,3.825):0;
        const twitch=sleeping?(bell(dreamTime,1.715,.117)+bell(dreamTime,2.058,.1)):0;
        squeeze(p,.156*rest+.029*dream*rest-.119*yawn);
        p.turn=mix(p.turn,-.12,rest);
        p.tilt=mix(p.tilt,.146+.023*dream,rest);
        p.pitch=mix(p.pitch,-.034,rest)-.086*yawn;
        pair(p,.254,-.439,.81,rest);
        if(sleeping){
          p.arch=-1;p.open=a.auto?0:1-ramp(.104,.556,t);
          p.mouth=mix(.07+.076*dream,.921,yawn);
          p.wide-=.327*yawn;p.smile-=.842*yawn;
          if(!a.auto){
            // Even when tucked in by the player, steal one last look up.
            const peek=rise(t,.676,.855,1.021,1.359);
            p.open+=peek;p.gazeY+=.384*peek;p.pitch-=.107*peek;
            p.tilt-=.134*peek;squeeze(p,-.054*peek);
          }
          p.tilt+=.039*cuddle;p.blush+=.28*cuddle;
          p.arch=mix(-1,1,cuddle);p.mouth+=.226*cuddle;
          p.smile+=.12*cuddle;
          hand(p,0,.389,-.231+.027*dream,.953,.692*rest);
          hand(p,1,.231,-.298,.976,cuddle);
          p.feet[1][3]+=.104*twitch;
          p.feet[0][3]+=.143*rest;
          if(t>1.48){
            tuckIn(p,a,dream,cuddle,twitch);
            sleepingMotion(p,a,calm,squeeze);
          }
        }else{
          wakingMotion(p,a,hand,pair,squeeze);
        }
        break;
      }
    }
    if(p.belowFrames&&(name==='nodOff'||name==='yawn')){
      p.pitch-=.73*max(0,p.pitch);
      p.tilt*=.64;
    }
    if(name==='idle'||(name==='hi'&&!a.home&&state.inviting))beckon(p,state);
    const biting=name==='eat'&&t<1.09||state.mode==='snacks'&&state.play.phase==='eat'&&state.play.phaseTime<lastBite;
    affection(p,state,biting);
    if(state.tingle)hornShiver(p,state,biting);
    const speech=biting||name==='phone'?null:state.sound?.mouth?.();
    if(speech?.laugh&&name==='nap'){
      // Even at the peak of the laugh it's still more of a sleepy grin.
      p.mouth=mix(p.mouth,.13+.435*speech.level,.68);
    }else if(speech?.laugh&&(a.personal||name==='chat'||state.response&&name!=='sing'||['tickling','tickle','cuddle','boop','bashful','proud','jump','eat','watch','lift','fall','land','press'].includes(name))){
      // Match the little rests between peals, including a laugh that carries
      // over from a moving finger into the release animation.
      p.mouth=mix(p.mouth,.222+.741*speech.level,.86);
      p.wide+=.062*speech.level;
      p.bodyY+=.029*speech.level;
      p.blush+=.063*speech.level;
    }else if(Number.isFinite(speech?.level)&&!speech.laugh&&name!=='sing'&&name!=='tickling'&&name!=='tickle'&&name!=='cuddle'&&name!=='press'){
      p.mouth=mix(p.mouth,.102+.759*speech.level,.878);
      p.wide=mix(p.wide,speech.wide,.651);
      p.smile=mix(p.smile,.951*speech.wide,.524);
      p.bodyY+=.028*speech.level;
    }
    if(name!=='yawn'&&name!=='nap'&&name!=='wake'&&name!=='nodOff'&&!state.tingle)p.open*=1-blink;
    // Sample a bit of the outgoing pose to keep interrupts continuous.
    const transition=name==='land'?.042:name==='eat'?.09:name==='fall'?.076:name==='cuddle'||name==='tickling'?.086:name==='nap'?.34:name==='wake'?.594:.156;
    if(this.previousId!==id){this.previousId=id;this.from=this.current;this.leaving=this.lastName}
    this.lastName=name;
    let q=name!=='yawn'&&t>duration-.19?blend(base,p,1-ramp(duration-.19,duration,t)):p;
    const arriving=ramp(0,transition,state.jam?.arrival??t);
    // The previous pose is already reduced. Blend toward the reduced
    // bedtime pose, or the end of the yawn gets scaled down a second time.
    const settling=calm&&(name==='nap'||name==='yawn'||name==='wake'||name==='nodOff'||name==='idle'&&this.leaving==='nodOff');
    if(!settling)q=blend(this.from,q,arriving);
    const air=q.air;
    if(calm) {
      const resting=q.resting;
      q=blend(base,q,.79);q.spin=0;q.air=air*.31;q.tilt*=.53+.304*resting;q.turn*=.68;q.bend*=.5;
      q.open=p.open;q.wink=p.wink;q.arch=p.arch;
      if(name==='highFive'||name==='fiveHit')q.paws=p.paws;
      if(name==='nap'||name==='wake'){
        q.plush/=.79;q.collect/=.79;q.resting/=.79;
      }else q.hands=p.hands;
      if(settling)q=blend(this.from,q,arriving);
    }
    if(name==='wake'&&t<transition&&this.from.plush){
      // Set the toy down behind the hip before the waking stretch.
      q.plush=this.from.plush*(1-ramp(.469,transition,t));
      q.collect=this.from.collect*(1-ramp(.075,.52,t));
      if(this.from.offer){
        const keep=1-ramp(0,.224,t);
        q.offer=this.from.offer*keep;q.offerY=this.from.offerY*keep;
      }
      const reach=this.from.collect*rise(t,.161,.378,.42,.558);
      const i=this.from.toySide>0?1:0;
      hand(q,i,1.091,-.31,.29,reach);
      if(q.hat==='glasses'){
        const arc=rise(t,.05,.22,.511,.587)*ramp(.3,.79,this.from.plush);
        const x=abs(q.hands[i][0]);
        q.hands[i][0]=sides[i]*mix(x,max(.997,x),arc);
      }
    }
    if(q.hat==='glasses'&&q.plush){
      // Make room for the elbows over the feet as the toy comes
      // under the chin. Retrace the arc before setting it down.
      const lift=rise(q.collect,.47,.763,.886,1)*(name==='wake'?ramp(0,.14,t):1);
      squeeze(q,(q.height-1.06)*lift);
      q.tilt*=1-.82*lift;q.pitch*=1-.76*lift;q.turn*=1-.82*lift;
    }
    if(name==='nap'&&a.goodnight)offerPlush(q,a,calm,squeeze);
    if(q.resting>0)q.bodyY=mix(q.bodyY,restingHeight(q),q.resting);
    if(state.impact) {
      const elapsed=t0-state.impact.time;
      if(elapsed<.52){
        const k=state.impact.power*(calm?.4:1);
        squeeze(q,(.121*bell(elapsed,.078,.068)-.037*bell(elapsed,.226,.103))*k);
        q.air+=.042*arc(elapsed,.133,.252)*k;
      }
    }
    const follow=(q.tilt-this.current.tilt)*-3.68+(q.height-this.current.height)*.67;
    for(let i=0;i<3;i++){
      const target=follow+(i-1)*(q.height-1)*.43+.03*sin(t0*3.245+i*.518)*slow;
      let wiggle=i===this.manners.horn?this.manners.flick:0;
      if(name==='hi'&&a.greeting==='horn'){
        const time=t-i*.084;
        wiggle+=.187*rise(time,.86,1.08,1.334,1.602)*sin(20.3*time);
      }
      if(state.tingle){
        const d=abs(i-state.tingle.horn),wave=t0-state.tingle.start-.055*d;
        wiggle=rise(wave,0,.089,.336,.766)*sin(wave*33.1)*(calm?.043:.174)/(1+d);
      }
      q.plumes[i]=clamp(this.fringe[i].step(target,dt,15+i*2,.375)+wiggle,-.478,.478);
    }
    // Only the once-per-save paw lesson can move the garden anchor.
    // Resolve this AFTER blending: a touch that interrupts those footsteps
    // must not inherit their scale or travel during the next action.
    const lesson=state.pawTime;
    q.near=name==='idle'&&lesson>=0&&lesson<4.05
      ?(ramp(.22,.91,lesson)-ramp(3.025,3.8,lesson))*(calm?.166:1):0;
    const localAir=q.air;q.air+=state.air;
    if(q.hits&&q.air>0){
      // The kit stays on the floor when a song starts during a jump.
      q.instrumentScale*=1-ramp(.016,.262,q.air);
      q.targets=q.hits.map(({grip:[x,y,z]})=>[x,y-q.air,z]);
    }
    if(state.hangup)lowerReceiver(q,state);
    if(q.guitar)holdGuitar(q);
    q.drips=null;
    q.night=state.night;
    q.tint=state.tint;
    this.current={...q,air:localAir};return q;
  }
}

function structuredPose(p){
  return {...p,hands:p.hands.map(v=>v.slice()),feet:p.feet.map(v=>v.slice()),paws:p.paws.slice(),elbows:p.elbows.slice()};
}
