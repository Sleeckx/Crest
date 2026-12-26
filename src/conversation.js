import {Chatter,inflect} from './chirp.js';
import {pick} from './math.js';

// Private to phone calls. Each question turns up on "pu". The other
// speaker picks up a sound from the question and resolves the phrase.
export const exchanges=[
  ['mi rri ma pu',    'rri ma ma lu',     'notice'],
  ['lu ki pi pu',     'ki pi pi bi',      'delight'],
  ['ma lu mru pu',    'mru lu lu',        'secret'],
  ['pi pi rri pu',    'rri bi pi ma bi',  'delight'],
  ['bi ma ki pu',     'ma ki rri lu',     'notice'],
  ['mru mi pu',       'mi mru bi',        'delight'],
  ['ki bi lu mi pu',  'lu mi pi mru',     'secret'],
  ['rri pi ma pu',    'pi ma mi lu',      'notice'],
  ['lu lu bi pu',     'bi lu lu ma bi',   'delight'],
  ['ma mi rri ki pu', 'rri ki mru',       'secret'],
  ['mi bi pu',        'bi mi ma mru',     'notice'],
  ['ki ma pi lu pu',  'pi lu rri bi',     'delight'],
  ['bi rri mru pu',   'rri mru mi lu',    'secret'],
  ['pi ki ki pu',     'ki ki bi',         'delight'],
  ['lu ma pu',        'ma lu rri mi lu',  'notice'],
  ['mru pi lu pu',    'pi lu ma mru',     'secret'],
  ['mi ki ma bi pu',  'ma bi ki mi bi',   'delight'],
  ['rri rri lu pu',   'rri lu ma lu',     'notice'],
  ['ma pi bi mi pu',  'bi mi lu mru',     'secret'],
  ['ki lu ma pu',     'lu ma ma bi',      'delight']
];

// The bag is shared by calls in a visit. Hang-ups discard a pending
// reply but the next call still starts a fresh topic.
export class Topics {
  bag=[];
  last=-1;
  draw(random=Math.random){
    if(!this.bag.length)this.bag=exchanges.map((_,i)=>i);
    const count=this.bag.length;
    let index=Math.floor(random()*count);
    if(this.bag[index]===this.last)index=(index+1+Math.floor(random()*(count-1)))%count;
    this.last=this.bag.splice(index,1)[0];
    return this.last;
  }
}

export class Conversation {
  aside=new Chatter();
  pending=null;
  reaction='';
  constructor(topics){
    this.topics=topics;
    this.untilLaugh=pick([1,2,2,3]);
  }
  next(turn,guest){
    if(turn===0)return inflect(pick(guest.hello),'delight');
    if(turn===1&&Math.random()<.48)return inflect(pick(['mi lu bi','mi ma','rri mi bi']),'delight');
    if(this.pending!==null){
      const id=this.pending;
      this.pending=null;
      const [,words,tone]=exchanges[id];
      // Short interjections change who asks next. An answer always comes
      // first, even if the friends are about to burst out laughing.
      if(--this.untilLaugh<=0||tone==='delight'&&Math.random()<.39){
        this.reaction='laugh';
        this.untilLaugh=pick([2,3,4,5]);
      }else if(Math.random()<.48)this.reaction='aside';
      return {...inflect(words,tone),exchange:id,role:'answer'};
    }
    const reaction=this.reaction;
    this.reaction='';
    if(reaction==='laugh')return {tone:'laugh',parts:[]};
    if(reaction==='aside'){
      const line=this.aside.choose();
      if(line.tone!=='curious')return line;
    }
    this.pending=this.topics.draw();
    return {...inflect(exchanges[this.pending][0],'curious'),exchange:this.pending,role:'question'};
  }
}
