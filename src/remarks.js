import {inflect} from './chirp.js';
import {Lines} from './tales.js';
import {bell,clamp,max,mix,ramp,rise,sin} from './math.js';

// Reuse the same little language as the phone calls, without adding a
// translation, caption or new command. Every thought has a natural exit.
const endings=['ki ma rri bi','ma pi ki ma','rri mi ki bi','mi rri ma bi',
  'pa ki ku bi','ru bi li ma','li mi rri bi','ba pi pa bi','ku li ki ma','mri ki pi bi'];
export function planRemark(g,a,random=Math.random){
  const line=a.line??=g.chatter.choose(random);
  const parts=line.parts;
  const {tone}=line;
  if(tone==='curious'){
    a.thought='question';
    a.listenAt=1.97;
    a.finishAt=a.listenAt+2.69;
  }else if(tone==='secret'){
    a.thought='whisper';
    a.line={...line,whisper:true};
    a.finishAt=3.72;
  }else if(tone==='notice'){
    a.thought='story';
    // Echo a word from the introduction when Crest gets to the exciting bit.
    g.chatter.endings??=new Lines(endings);
    const ending=g.chatter.endings.draw(random,parts[0].name);
    a.ending=inflect(parts[0].name+' '+ending,'delight',random);
    a.ending.parts[0].pause=.139;
    // Let the player answer the first observation. If they wait through
    // the expectant pause, Crest takes a breath to tell the rest.
    a.climax=3.038;
    a.finishAt=a.climax+2.726;
  }else{
    // Getting the giggles and getting tongue-tied are both excited replies.
    // Once we have heard one, leave it out of the next excited turn.
    a.finishAt=3.693;
    const laugh=g.chatter.joke===undefined?random()<.58:!g.chatter.joke;
    g.chatter.joke=laugh;
    if(laugh){
      a.thought='giggles';
      const clip=g.laughter.choose(.4,random);
      const start=parts.slice(0,3);
      start[2]={...start[2],pause:-.041};
      a.line={...line,parts:[...start,{...clip,wide:1.04,pause:0,laugh:true}]};
      a.laughAt=1.316;a.laughLength=clip.seconds;
    }else{
      a.thought='stumble';
      // First try, a small catch, then the same syllable with conviction.
      const [first,word]=parts;
      a.line={...line,parts:[first,
        {...word,pitch:1.21,gain:word.gain*.76,pause:.054},
        {...word,pitch:.963,gain:word.gain*.66,pause:.24},
        {...word,pitch:1.131,pause:-.016},parts.at(-1)]};
      a.retryAt=1.644;
    }
  }
}

function speak(g,a,line,volume){
  const voice=g.sound.say(line,volume);
  // A low frame rate, lazy audio decode and different syllable lengths
  // must not move the gestures onto the wrong word. Never edit a new turn.
  voice?.then?.(v=>{
    if(!v||g.action!==a||!v.notes?.length)return;
    const start=a.time;
    const at=i=>start+v.notes[i].time-v.start;
    const end=start+v.end-v.start;
    if(a.thought==='question'){
      a.listenAt=end+.061;
      a.finishAt=a.listenAt+2.69;
    }else if(a.thought==='story'){
      if(line===a.ending)a.finishAt=end+1.013;
      else{
        a.climax=max(a.climax,end+.571);
        a.finishAt=a.climax+2.726;
      }
    }else if(a.thought==='giggles'){
      a.laughAt=at(3);
      a.laughLength=end-a.laughAt;
    }else if(a.thought==='stumble')a.retryAt=at(3);
  });
}

export function remarkCues(g,a,at){
  const {thought}=a;
  if(thought==='whisper'&&at(.322))g.sound.puff(.038,2160,.228);
  if(at(.475))speak(g,a,a.line,thought==='whisper'?.178:.268);
  if(thought==='story'&&at(a.climax-.372))g.sound.puff(.038,1470,.197);
  if(thought==='story'&&at(a.climax))speak(g,a,a.ending,.283);
  if(thought==='giggles'&&at(a.laughAt)){
    g.animator.jiggle(.536);
    g.fx.spawn('heart',g.shownX+a.side*.812,1.52,1,.547);
  }
  if(thought==='stumble'&&at(a.retryAt))g.animator.jiggle(.381);
}

// A question is followed by a quiet beat to listen. Touch always works,
// including while speaking. Only the listening window gets a special reply.
export function replyTo(a,d){
  if(a.thought==='question'&&a.time>=a.listenAt&&a.time<a.finishAt-.45)
    return d.pad?'foot':d.head?'head':'belly';
}
export function replyVoice(g,a){
  if(a.reply==='foot')g.laugh(.57,.262);
  else if(a.reply==='head')g.sound.say('love',.217,.971);
  else g.sound.say(Math.random()<.5?'chirrup':'lilt',.286,1.094);
}

export function replyPose(p,a,hand,pair,smile,squeeze){
  const {reply,side,time:t}=a,i=side>0?1:0;
  const pop=bell(t,.196,.146),w=rise(t,.057,.231,.661,1.037);
  p.gazeX*=1-w;p.gazeY*=1-w;
  if(reply==='foot'){
    const jig=sin(t*22.2);
    p.tilt+=side*(.157+.036*jig)*w;
    p.feet[i][1]+=(.096+.064*jig)*w;
    p.feet[i][3]+=side*.194*jig*w;
    squeeze(p,.049*jig*w);
    hand(p,1-i,.246,-.21,.97,w);
    hand(p,i,.986,.062+.087*jig,.629,w,.79);
    smile(p,w,.793);
  }else if(reply==='head'){
    p.tilt+=side*.145*w;p.pitch-=.094*w;
    squeeze(p,.059*pop-.02*w);
    pair(p,.237,-.229,.945,w);
    smile(p,w,.201);p.arch=-1;p.blush+=.279*w;
  }else{
    const nod=pop+.837*bell(t,.534,.112);
    p.pitch+=.169*nod-.046*w;p.glint+=.4*w;
    squeeze(p,.079*nod-.035*w);
    pair(p,.884,-.054,.615,w,.446);
    smile(p,rise(t,.362,.456,.621,.784),.719);
  }
}

export function remarkPose(p,a,state,hand,pair,smile,squeeze,surprise){
  const {thought,side,time:t,finishAt:end}=a,i=side===1?1:0;
  const hushed=thought==='whisper',asking=thought==='question',story=thought==='story';
  const focus=rise(t,.012,.305,end-.668,end-.067);
  const glance=rise(t,.008,.241,story?1.006:.294,story?1.318:.513);
  const nod=bell(t,.269,.148)+bell(t,hushed?1.482:1.123,.213)*(asking?-.62:.856);
  p.gazeX=mix(p.gazeX,side*glance*(story?.98:.509),focus);
  p.gazeY=mix(p.gazeY,(hushed?-.427:.714)*glance+.087,focus);
  p.turn=mix(p.turn,side*.248*glance,focus);
  p.tilt=mix(p.tilt,side*((hushed?.162:asking?.087:.054)-.098*glance),focus);
  p.pitch=mix(p.pitch,-.106*glance+.085*nod,focus);
  p.glint+=.224*focus;p.open+=.092*focus;
  p.open*=1-rise(t,.3,.358,.401,.478)*(story?.26:1);
  p.mouth=mix(p.mouth,hushed?.072:asking?.214:.281,focus);
  p.wide-=.104*focus;p.blush+=(hushed?.289:.118)*focus;
  squeeze(p,.039*nod);
  if(hushed){
    // Cup the mouth from the side. Keep the centre clear so the player
    // can still see the syllables when Crest wears the round glasses.
    const close=rise(t,.104,.836,2.46,3.636);
    // Let the face lean in above the planted feet. A change to "near"
    // here would move the entire pet and its contact shadow.
    p.turn-=side*.093*close;
    p.pitch+=(state.calm?.062:.149)*close;
    p.bend+=side*.058*close;
    hand(p,i,.354,p.hat==='glasses'?-.26:-.173,.999,close,0,.033);
    hand(p,1-i,.398,-.329,.911,close);
    smile(p,rise(t,2.175,2.327,2.561,2.826),.122);
  }else if(asking){
    const held=rise(t,a.listenAt-.13,a.listenAt+.329,end-.826,end-.206);
    const raise=rise(t,.772,1.36,a.listenAt+.54,end-.556);
    p.tilt+=side*.181*held;
    p.pitch-=.102*held;p.open+=.126*held;p.glint+=.324*held;
    p.mouth=mix(p.mouth,.104,held);
    squeeze(p,-.026*held);
    hand(p,i,.751,-.182+.05*held,.887,raise,.961);
    hand(p,1-i,.258,-.282,.946,held);
    smile(p,rise(t,end-.936,end-.762,end-.57,end-.326),.352);
  }else if(story){
    const sweep=rise(t,.427,.936,1.698,2.173);
    const u=t-a.climax,open=rise(u,-.232,.211,.608,1.049);
    const inhale=rise(u,-.865,-.337,-.101,.184);
    const big=rise(u,.571,1.171,end-a.climax-.859,end-a.climax-.254);
    const spring=bell(u,.676,.172);
    const sway=sin(u*6.082);
    hand(p,i,.879,-.099+.123*sweep,.684,sweep,.73);
    hand(p,1-i,.275,-.277,.922,sweep);
    pair(p,.215,-.263,.981,inhale);
    p.pitch-=.073*inhale;p.glint+=.259*inhale;p.open+=.081*inhale;
    pair(p,.693,-.201,.923,open,.67);
    // At the edge, show the nearer paw to the player instead of reaching
    // around the headphones. Keep the wide sweep on the other side.
    const {shownX,stage}=state;
    for(let j=0;j<2;j++){
      const room=stage.half-(j?1:-1)*shownX;
      const tuck=1-ramp(1.48,1.81,room);
      hand(p,j,mix(1.082+.052*sway,.862+.027*sway,tuck),
        mix(.339+.069*sway,.187+.027*sway,tuck),.541+.265*tuck,big,1);
    }
    p.gazeY+=.476*open+.124*big;p.pitch+=.115*spring-.086*big;
    p.turn+=side*.083*sweep;p.tilt+=side*(.088*sweep-.147*open+.075*big*sway);
    squeeze(p,.087*spring-.059*big-.051*inhale);
    surprise(p,.72*open);
    smile(p,rise(t,end-1.09,end-.818,end-.597,end-.38),.804);
  }else if(thought==='giggles'){
    const u=t-a.laughAt;
    const tick=rise(u,-.165,.043,a.laughLength,a.laughLength+.279);
    const jig=sin(u*25)*tick;
    p.tilt+=side*(.154*tick+.037*jig);squeeze(p,.062*tick+.038*jig);
    pair(p,.256,-.207+.027*jig,.978,tick);
    p.feet[i][3]+=.173*jig;
    smile(p,clamp(tick*1.12),.706+.107*jig);
  }else if(thought==='stumble'){
    const u=t-a.retryAt,think=rise(u,-.953,-.621,-.186,.066);
    const gotIt=bell(u,.097,.161);
    p.gazeX+=side*.839*think;p.gazeY+=.66*think;
    p.tilt+=side*(.16*think-.098*gotIt);p.pitch-=.125*think;
    hand(p,i,.375,p.hat==='glasses'?-.26:-.161,.971,think);
    squeeze(p,.045*think-.067*gotIt);
    surprise(p,.736*think);
    smile(p,rise(u,.366,.542,.733,.959),.764);
  }
}
