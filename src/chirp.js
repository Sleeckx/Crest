// Crest speaks in little animal calls. Each repeated sound has a meaning.
// 'pu' always goes up at the end of a question. Doubling a call adds emphasis.
export const phrases={
  home:['Mi-lu-pu?', 'Can I live on your phone?', 'mi lu pu', 'heart'],
  update:['Mi-ki-pu?', 'I found an update! Try it with me?', 'mi ki pu', 'tricks'],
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
  missing:['Mi… mu…','I miss you','mi mu','pose-beg'],
  sleep:['Lu-lu…','Good night','lu lu','nap'],
  again:['Ki-pu?','Again?','ki pu','tricks']
};
const shapes={mi:.67,ma:1.04,pi:.76,lu:.61,pu:.58,mu:.64,ki:.87,bi:1.01,rri:.94,mru:.67};
const gains={pi:1.2,bi:1.27,rri:1.09,mru:1.208,lu:.95,pu:.936,ma:.867};
// The scheduler uses sample lengths and the audio clock, not frame timers.
export function pronounce(word,variation,rate=1){
  const [,,str]=phrases[word],parts=str.split(' ');
  const soft=['sleep','love','missing'].includes(word);
  return parts.map((name,i)=>{
    const last=i===parts.length-1;
    const emphasis=1+.088*Math.sin(i*2.15+variation);
    const pitch=(name==='pu'?1.01:last&&soft?.87:last&&name==='ma'?1.073:1.027)*rate*emphasis;
    const pause=word==='missing'?.157:word==='sleep'?.064:word==='wonder'&&!i?.047:soft?.018:-.009;
    return {name,pitch,pause,gain:(gains[name]||1)*(last?1:.91),wide:shapes[name]};
  });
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
  choose(kind,mood,random=Math.random){
    const previous=treatVoices[this.recent[0]];
    const choices=Object.keys(treatVoices).filter(k=>!this.recent.includes(k)
      &&treatVoices[k].style!==previous?.style);
    const pool=choices.slice();
    for(const k of choices){
      const style=treatVoices[k].style;
      if(tasting[kind].includes(k))pool.push(k);
      if(mood.joy>.63&&(style==='giggle'||style==='bounce'))pool.push(k);
      if((mood.trust>.67||mood.sleepy>.38)&&(style==='savor'||style==='hug'))pool.push(k);
    }
    const name=pool[Math.floor(random()*pool.length)];
    this.recent.unshift(name);
    this.recent.length=Math.min(5,this.recent.length);
    const {style,gain}=treatVoices[name];
    const pitch=.974+.092*random()+.055*mood.joy;
    return {name,style,gain,pitch};
  }
}
