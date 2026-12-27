// A little vocabulary for spontaneous turns. Callers echo part of the
// question in their reply. The same lines can stand alone in the garden.
export const exchangesAtHome=[
  ['li mi rri pu',   'mri rri mi lu',   'notice'],
  ['ki ba pi pu',   'ba pi ki bi',      'delight'],
  ['mri ku pu',     'ku mi mru',        'secret'],
  ['ru ma ki pu',   'ru ki ma lu',      'notice'],
  ['pa pi li pu',   'pi li ma bi',      'delight'],
  ['mi ku ba pu',   'ba mi lu mru',     'secret'],
  ['mru li pu',     'li mru ru lu',     'notice'],
  ['ba rri pu',     'rri ba pa bi',     'delight'],
  ['lu pa ru pu',   'pa lu li mru',     'secret'],
  ['ki mri ma pu',  'ki ru mri lu',     'notice'],
  ['ku bi ki pu',   'ku pa pi bi',      'delight'],
  ['lu ru pi pu',   'ru pi mi lu',      'secret'],
  ['mi pa ma pu',   'mi pa ki mru',     'notice']
];

// Asides belong to either friend, separate from the pairs above so a
// just-answered question can't be immediately repeated as an aside.
const extra={
  curious:[],
  notice:[
    'pa mi li lu','mri ki bi mru','ku ma pi lu','bi li lu',
    'pi ba mi mru','ki pa ba lu','rri ku mru','li lu mri lu'
  ],
  secret:[
    'li pi mru','mru pa li lu','mi ru mru','ku lu pi mru',
    'ma li ku lu','ru mi mru','ba pi ru lu','mri lu mru'
  ],
  delight:[
    'li ki pi bi','mi pa rri bi','ki li ba bi','pa ki pi bi',
    'mri pi li bi','ma ku mi bi','bi pa ki bi','ru ki rri bi'
  ]
};

export function vocabulary(base,tone,aside){
  const words=[...base,...extra[tone]];
  if(!aside)for(const [question,answer,reply] of exchangesAtHome){
    if(tone==='curious')words.push(question);
    if(tone===reply)words.push(answer);
  }
  return words;
}

// Give each sound a turn. At the end of a shuffled round, avoid starting
// the next one with one of the last few lines from the previous round.
export class Lines {
  constructor(words){
    this.words=words;
    this.bag=[];
    this.recent=[];
  }
  draw(random,first){
    if(!this.bag.length)this.bag=this.words.slice();
    const available=this.bag.filter(v=>!this.recent.includes(v));
    const fresh=first?available.filter(v=>!v.startsWith(first+' ')):available;
    const pool=fresh.length?fresh:available;
    const word=pool[Math.floor(random()*pool.length)];
    this.bag.splice(this.bag.indexOf(word),1);
    this.recent=[word,...this.recent.slice(0,Math.min(3,this.words.length-2))];
    return word;
  }
}
