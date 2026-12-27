import {Lines,vocabulary} from './tales.js';

// Crest speaks in little animal calls. Each repeated sound has a meaning.
// 'pu' always goes up at the end of a question. Doubling a call adds emphasis.
export const phrases={
  home:['Mi-lu-pu?', 'Can I live on your phone?', 'mi lu pu', 'heart'],
  hello:['Mi-bi!','Hello, friend!','mi bi','pose-wave'],
  ask:['Rri-pu?','Play with me?','rri pu','ball'],
  wonder:['Mi rri-pu?','Can we play together?','mi rri pu','bubbles'],
  yum:['Ma-ma!','So yummy!','ma ma','berry'],
  thanks:['Lu-bi!','Thank you!','lu bi','heart'],
  favorite:['Ki-ma!','My favorite!','ki ma','donut'],
  more:['Ma-pu?','Another treat?','ma pu','sweet'],
  found:['Ki-bi!','I did it!','ki bi','star'],
  duet:['Rri-ki-bi!','We did it together!','rri ki bi','drum'],
  love:['Mru-lu','I love you','mru lu','heart'],
  back:['Mi-mi-lu!','You’re back!','mi mi lu','paw'],
  sleep:['Lu-lu…','Good night','lu lu','nap'],
  again:['Ki-pu?','Again?','ki pu','tricks']
};
const shapes={mi:.67,ma:1.04,pi:.76,lu:.61,pu:.58,mu:.64,ki:.87,bi:1.01,rri:.94,mru:.67,
  li:.69,ku:.63,ba:1.04,mri:.79,pa:.93,ru:.63};
const gains={pi:1.2,bi:1.27,rri:1.09,mru:1.208,lu:.95,pu:.936,ma:.867,mri:1.1,ru:1.21};
// The scheduler uses sample lengths and the audio clock, not frame timers.
export function pronounce(word,variation,rate=1){
  const [,,str]=phrases[word],parts=str.split(' ');
  const soft=['sleep','love'].includes(word);
  return parts.map((name,i)=>{
    const last=i===parts.length-1;
    const emphasis=1+.088*Math.sin(i*2.15+variation);
    const pitch=(name==='pu'?1.01:last&&soft?.87:last&&name==='ma'?1.073:1.027)*rate*emphasis;
    const pause=word==='sleep'?.064:word==='wonder'&&!i?.047:soft?.018:-.009;
    return {name,pitch,pause,gain:(gains[name]||1)*(last?1:.91),wide:shapes[name]};
  });
}

// Outside the phrasebook. Each contour has its own cadence, gaze and
// ending. The recorded "pu" bends upward, while "lu" and "mru" fall.
const chatter={
  curious:{lines:['ki lu pi pu','ma rri pu','pi mi lu pu','ma ki pi pu'],pitch:[.98,.96,1.08,1.114],rest:.091},
  notice:{lines:['rri mi ma lu','mi ki mru','ma bi ki lu','ki rri ma mru'],pitch:[1.076,1.111,1,.947],rest:.044},
  secret:{lines:['mru pi lu','lu rri pi mru','pi ma mru','lu mi pi lu'],pitch:[.959,1.032,.961,.922],rest:.152},
  delight:{lines:['pi pi ma bi','ki mi ki bi','rri pi mi bi','ma pi ki bi'],pitch:[.985,1.125,1.155,1.06],rest:.072}
};
export class Chatter {
  recent=[];
  tones=[];
  constructor({aside=false}={}){
    this.lines={};
    for(const [tone,notes] of Object.entries(chatter)){
      if(!aside||tone!=='curious')this.lines[tone]=new Lines(vocabulary(notes.lines,tone,aside));
    }
  }
  choose(random=Math.random){
    if(!this.tones.length)this.tones=Object.keys(this.lines);
    const choices=this.tones.filter(t=>!this.recent.includes(t));
    const tone=choices[Math.floor(random()*choices.length)];
    this.tones.splice(this.tones.indexOf(tone),1);
    this.recent=Object.keys(this.lines).length>3?[tone,...this.recent.slice(0,1)]:[tone];
    const line=this.lines[tone].draw(random,this.first);
    this.first=line.split(' ')[0];
    return inflect(line,tone,random);
  }
}

// Calls share the inflections and mouth shapes of garden chatter. Longer
// sentences keep the penultimate syllable and the final rise distinct.
export function inflect(line,tone,random=Math.random){
  const {pitch,rest}=chatter[tone],names=line.split(' '),tempo=.969+.079*random();
  // Sometimes the important word comes late. A little breath and lifted
  // pitch on that syllable keep the same sentence from sounding identical.
  const stress=random()<.46&&names.length>3?2:1;
  const pause=tone==='curious'?names.length-2:stress-1;
  const parts=names.map((name,i)=>{
    const last=i===names.length-1,accent=last||i===stress;
    const lift=!last&&accent?1.034:!last&&i===0&&stress===2?.973:1;
    const pace=tempo*pitch[last?3:Math.min(i,2)]*(.979+.042*random())*lift;
    return {name,pitch:pace,wide:shapes[name],gain:(gains[name]||1)*(accent?1:.843),
      pause:i===pause?rest*(.84+.42*random()):-.016};
  });
  if(tone==='curious'&&parts.length>1)parts.at(-1).pitch=Math.max(parts.at(-1).pitch,parts.at(-2).pitch+.019);
  return {tone,parts};
}

// Short laughs use different performances. Keep related edits from sounding
// back to back, even across a pair of separate touches.
export const laughs={
  teehee:     {seconds:.422,gain:1,   style:'shy'},
  giggle:     {seconds:.49, gain:1,   style:'bounce'},
  titter:     {seconds:.591,gain:1,   style:'shy'},
  chuckle:    {seconds:.47, gain:.98, style:'bounce'},
  squeal:     {seconds:.629,gain:.98, style:'kick'},
  bubblelaugh:{seconds:1.063,gain:.86,style:'kick'},
  giddy:      {seconds:.76, gain:1,   style:'bounce'},
  zip:        {seconds:.851,gain:.81, style:'kick'},
  warble:     {seconds:1.158,gain:.79,style:'kick'}
};
const gentle=['giggle','teehee','chuckle','titter','squeal'];
const playful=['teehee','squeal','giddy','bubblelaugh','titter','giggle'];
const thrilled=['squeal','zip','giddy','warble','titter','bubblelaugh'];

export class Laughter {
  recent=[];
  choose(energy,random=Math.random){
    const pool=energy<.47?gentle:energy<.77?playful:thrilled;
    const fresh=pool.filter(x=>!this.recent.includes(x));
    const previous=laughs[this.recent[0]];
    const contrast=fresh.filter(x=>laughs[x].style!==previous?.style);
    const candidates=contrast.length?contrast:fresh;
    const name=candidates[Math.floor(random()*candidates.length)];
    this.recent.unshift(name);
    this.recent.length=Math.min(3,this.recent.length);
    const clip=laughs[name];
    const pitch=.938+.108*random()+energy*(clip.style==='kick'?.064:.115);
    return {name,pitch,style:clip.style,gain:clip.gain,seconds:clip.seconds/pitch};
  }
}

// Treat reactions use distinct recordings, meanings and gestures. Keep the
// two hums and the two peals of laughter apart even in a long candy queue.
export const treatVoices={
  yum:      {style:'lick',gain:.296},
  mmm:      {style:'savor',gain:.266},
  chirrup:  {style:'bounce',gain:.297},
  thanks:   {style:'hug',gain:.286},
  teehee:   {style:'giggle',gain:.265},
  favorite: {style:'bounce',gain:.278},
  savor:    {style:'savor',gain:.245},
  love:     {style:'hug',gain:.273},
  lilt:     {style:'lick',gain:.27},
  chuckle:  {style:'giggle',gain:.267}
};
const tasting={
  sweet:['chirrup','favorite','teehee'],
  berry:['yum','mmm','lilt'],
  donut:['savor','love','chuckle'],
  cookie:['thanks','favorite','mmm']
};
const bites={
  sweet:['bite','crunch','nibble'],
  berry:['nibble','nibble','bite'],
  donut:['bite','nibble','nibble'],
  cookie:['crunch','bite','crunch']
};
export class TreatReactions {
  recent=[];
  greeting='';
  // Time completed snacks, never taps or individual bites. Stay primed
  // through a fourth queued treat, then wait for a break before repeating.
  lastMeal=-Infinity;
  streak=0;
  nextHiccup=0;
  swallow(now){
    this.streak=now-this.lastMeal<3.65?this.streak+1:1;
    this.lastMeal=now;
  }
  rushed(now){
    if(this.streak<3||now<this.nextHiccup||now-this.lastMeal>2)return false;
    this.nextHiccup=now+12;
    this.streak=0;
    return true;
  }
  resetPace(){this.lastMeal=-Infinity;this.streak=0}
  spot(random=Math.random){
    const choices=['ki','mi','rri','pi'].filter(name=>name!==this.greeting);
    this.greeting=choices[Math.floor(random()*choices.length)];
    return this.greeting;
  }
  bite(kind,i,random=Math.random){
    const name=bites[kind][i];
    const pitch=(kind==='berry'?1.158:kind==='cookie'?.963:1.04)+.043*i+.156*(random()-.5);
    return {name,pitch};
  }
  choose(kind,mood,random=Math.random,preferred=null){
    const favourite=preferred===kind;
    const previous=treatVoices[this.recent[0]];
    const choices=Object.keys(treatVoices).filter(k=>!this.recent.includes(k)
      &&(k!=='favorite'||!preferred||favourite)
      &&treatVoices[k].style!==previous?.style);
    const pool=choices.slice();
    for(const k of choices){
      const style=treatVoices[k].style;
      if(tasting[kind].includes(k))pool.push(k);
      // Ki-ma! is the phrase for a favourite. Only boost a fresh recording,
      // keeping the same five-snack gap even through a whole queue of it.
      if(favourite&&k==='favorite')for(let i=0;i<9;i++)pool.push(k);
      if(favourite&&(k==='love'||k==='teehee'))pool.push(k,k);
      if(mood.joy>.63&&(style==='giggle'||style==='bounce'))pool.push(k);
      if((mood.trust>.67||mood.sleepy>.38)&&(style==='savor'||style==='hug'))pool.push(k);
    }
    const name=pool[Math.floor(random()*pool.length)];
    this.recent.unshift(name);
    this.recent.length=Math.min(5,this.recent.length);
    const {style,gain}=treatVoices[name];
    const pitch=.974+.092*random()+.055*mood.joy+(favourite?.069:0);
    return {name,style,gain,pitch};
  }
}
