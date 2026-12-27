import {Chatter,inflect} from './chirp.js';
import {pick} from './math.js';
import {exchangesAtHome,Lines} from './tales.js';

// Each question turns up on "pu". The other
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
  ['ki lu ma pu',     'lu ma ma bi',      'delight'],
  ...exchangesAtHome
];

// The bag is shared by calls in a visit. Hang-ups discard a pending
// reply but the next call still starts a fresh topic.
export class Topics {
  questions=new Lines(exchanges.map(line=>line[0]));
  draw(random=Math.random){
    const text=this.questions.draw(random,this.first);
    this.first=text.split(' ')[0];
    return exchanges.findIndex(line=>line[0]===text);
  }
}

export class Conversation {
  aside=new Chatter({aside:true});
  pending=null;
  reaction='';
  constructor(topics){
    this.topics=topics;
    this.untilLaugh=pick([1,2,2,3]);
  }
  farewell(){
    // Echo the other end's last word with a soft, falling “lu”.
    const reply=!!this.bye;
    if(!reply)this.bye=pick(['bi lu','mi lu','li bi lu','mri lu']);
    const words=reply?pick(['lu bi lu','lu mru','lu li lu']):this.bye;
    const line=inflect(words,'notice');
    const last=line.parts.at(-1);
    last.pitch*=reply?.901:.955;
    last.gain*=.917;
    return {...line,role:'goodbye'};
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
    if(reaction==='aside')return this.aside.choose();
    this.pending=this.topics.draw();
    return {...inflect(exchanges[this.pending][0],'curious'),exchange:this.pending,role:'question'};
  }
}
