import {abs,bell,clamp,max,mix,rise,sin} from './math.js';

export const prankLengths={playAsleep:4.48,selfTickle:3.74,copyTaps:2.41};

// Listen to touch starts, not releases. The differences in how long a finger
// stays down are usually much bigger than the timing of the taps themselves.
export class TapRhythm {
  notes=[];
  clear(){this.notes.length=0}
  add(d,x,now){
    const hits=this.notes,previous=hits.at(-1);
    if(now-d.time>.255||d.distance>.166||!d.groundStart||d.answer||d.caught){
      this.clear();return;
    }
    if(previous&&(d.time-previous.time<.116||d.time-previous.time>.769))this.clear();
    const side=abs(d.x-x)>.19?d.side:hits.length?-previous.side:d.side;
    hits.push({side,time:d.time});
    if(hits.length>6)hits.shift();
  }
  play(g,a,free){
    const hits=this.notes;
    if(!free||g.calm||g.air||g.peek.waiting.size){this.clear();return}
    if(hits.length<3||g.touch||a.time<.781)return;
    const beats=hits.map(({side,time})=>({side,time:.337+(time-hits[0].time)}));
    g.begin('copyTaps',{auto:true,beats,side:beats[0].side,finishAt:beats.at(-1).time+1.069});
  }
}

export function prankSounds(g,a,at){
  const s=g.sound;
  if(a.name==='playAsleep'){
    if(at(.791)||at(2.137))s.puff(.036,804,.248);
    if(at(1.43))s.clip('ruffle',.042,1.29);
    if(at(3.355))g.laugh(.47,.198);
  }else if(a.name==='selfTickle'){
    if(at(.438))s.say('mru',.094,1.013);
    if(at(.867)||at(1.209)||at(1.56))s.clip('ruffle',.083,1.52);
    if(at(1.851))g.laugh(.75,.245);
    if(at(2.483))s.thump(.229);
    if(at(2.98))s.puff(.039,1080,.173);
  }else if(a.name==='copyTaps'&&a.beats){
    for(const beat of a.beats)if(at(beat.time)){
      s.pop(beat.side>0?1.32:1.04,.104,.093,true);
      g.animator.jiggle(.241);
    }
    if(at(a.beats.at(-1).time+.299))s.say('pi',.214,1.124);
  }
}

// Falling asleep is an act. A suspiciously neat sniff, an eye on the
// player, then an even longer peek before the giggle gives him away.
export function prankPose(p,a,hand,pair,smile,squeeze,surprise){
  const {name,side,time:t}=a,i=side>0?1:0;
  if(name==='playAsleep'){
    const settle=rise(t,.191,.703,3.239,3.596);
    const snooze=rise(t,.303,.588,3.183,3.366);
    const sniff=bell(t,.819,.219)+.83*bell(t,2.214,.157);
    const peek=rise(t,1.379,1.486,1.754,1.827)+rise(t,2.493,2.652,3.083,3.214);
    const laugh=rise(t,3.279,3.459,3.865,4.24),jig=sin(24*t)*laugh;
    p.tilt=mix(p.tilt,side*(.139-.106*peek),settle)+side*(.079*laugh+.033*jig);
    p.pitch=mix(p.pitch,.083-.071*peek,settle)-.06*laugh;
    p.gazeX=mix(p.gazeX,-side*.266*peek,settle);
    p.gazeY=mix(p.gazeY,.128*peek,settle);
    p.turn=mix(p.turn,side*.084*(1-peek),settle);
    squeeze(p,.089*settle-.047*sniff-.063*bell(t,3.443,.153)+.029*jig);
    pair(p,.211,-.301,.929,settle);
    p.mouth=mix(p.mouth,.059+.122*sniff+.142*peek,snooze);
    p.wide-=.379*snooze;p.puff=.191*sniff;
    p.open=mix(p.open,peek,snooze);
    if(peek>0)p.coveredEye=1-i;
    p.glint+=.259*peek;
    p.blush+=.208*peek;
    pair(p,.928,-.028+.046*jig,.717,laugh,1);
    smile(p,laugh,.722+.113*jig);
    p.arch=1-2*snooze;
  }else if(name==='selfTickle'){
    const study=rise(t,.113,.315,1.652,1.917);
    const lift=rise(t,.289,.73,2.081,2.47);
    const pat=rise(t,.62,.885,1.736,1.876);
    const scratch=sin((t-.86)*18.33)*pat;
    const spring=bell(t,1.931,.142),giggle=rise(t,1.834,1.979,2.507,2.819);
    const jig=sin((t-1.833)*25.3)*giggle;
    const out=bell(t,3.04,.218);
    p.gazeX=mix(p.gazeX,side*.882,study);
    p.gazeY=mix(p.gazeY,-.919,study);
    p.turn=mix(p.turn,side*.071,study);
    p.pitch=mix(p.pitch,.017,study)-.112*spring;
    p.tilt=mix(p.tilt,side*(.081*study+.212*spring+.048*jig),clamp(study+giggle));
    p.bend-=side*.063*lift;
    p.bodyY+=.062*lift;
    const f=p.feet[i];
    f[0]-=side*.109*lift;
    f[1]+=.083*lift+.085*spring+.012*scratch;
    f[2]+=.127*lift;f[3]+=side*(.274*lift-.173*scratch+.369*jig);
    f[4]-=.206*lift;
    p.toes={i,phase:t*19.7,amount:clamp(pat+giggle)};
    hand(p,i,.755,-.191,.908,lift);
    hand(p,i,.557+.077*scratch,-.367+.038*scratch,1.276,pat);
    hand(p,1-i,.234,-.263,.981,lift);
    hand(p,i,1.053,.125+.056*jig,.628,giggle,.951);
    hand(p,1-i,.531,-.246+.052*jig,.932,giggle);
    surprise(p,.42*study+.861*spring);
    const suppress=rise(t,1.1,1.462,1.71,1.876);
    p.puff=.629*suppress+.312*out;
    p.mouth=mix(p.mouth,.042,clamp(suppress+out));
    p.blush+=.221*suppress;
    squeeze(p,-.067*spring+.046*jig+.065*out);
    smile(p,giggle,.811+.134*jig);
  }else if(name==='copyTaps'&&a.beats){
    // Each hit has its own wind-up and recoil. Max, rather than sum, keeps
    // short repeated notes from driving a paw through the belly.
    const end=a.beats.at(-1).time;
    const focus=rise(t,0,.199,end+.078,end+.298);
    let wave=0,accent=0;
    for(let j=0;j<2;j++){
      let down=0,up=0;
      for(const beat of a.beats){
        if((beat.side>0)!==!!j)continue;
        const age=t-beat.time;
        down=max(down,bell(age,0,.053));
        up=max(up,bell(age,-.115,.067));
      }
      hand(p,j,.56+.114*up-.288*down,-.197+.122*up-.095*down,1.074+.058*up-.078*down,focus,.31+.641*up);
      wave+=(j?1:-1)*(up-down);accent=max(accent,down);
    }
    p.gazeX=mix(p.gazeX,wave*.513,focus);
    p.gazeY=mix(p.gazeY,-.711,focus);
    p.pitch+=.058*focus;
    p.tilt+=.057*wave;
    p.mouth=mix(p.mouth,.221+.182*accent,focus);
    squeeze(p,.046*accent);
    const proud=rise(t-end,.131,.289,.571,.918);
    pair(p,1.032,.063,.527,proud,1);
    smile(p,proud,.741);
    p.tilt+=side*.119*proud;
  }
}
