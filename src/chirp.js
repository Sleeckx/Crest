// Crest speaks in little animal calls. Each repeated sound has a meaning.
// 'pu' always goes up at the end of a question. Doubling a call adds emphasis.
export const phrases={
  home:['Mi-lu-pu?', 'Can I live on your phone?', 'mi lu pu', 'heart'],
  update:['Mi-ki-pu?', 'I found an update! Try it with me?', 'mi ki pu', 'tricks'],
  hello:['Mi-bi!','Hello, friend!','mi bi','pose-wave'],
  ask:['Rri-pu?','Play with me?','rri pu','ball'],
  wonder:['Mi rri-pu?','Can we play together?','mi rri pu','bubbles'],
  yum:['Ma-ma!','So yummy!','ma ma','berry'],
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
