import {clamp,ramp} from './math.js';

// Touch, food and play change several feelings at once. These fade independently,
// even while Crest does a trick. A pause is a chance to express one of them.
const fade={joy:8,trust:16,tickle:6,feet:5,snack:5,sleepy:10,surprise:5};
const playful=new Set(['wave','jump','dance','sing','cheer','peekaboo','spin','beg']);
export class Personality {
  constructor(random=Math.random) {
    this.random=random;this.recent=[];this.next=0;
    this.joy=.14;this.trust=.09;this.tickle=0;this.feet=0;
    this.snack=0;this.sleepy=0;this.surprise=0;
    this.alone=0;this.reunion=0;this.lastWishes=[];this.waiting={};
    this.playtime=32+this.random()*9;this.callTime=107+this.random()*9;this.calls=0;
    this.lastSolo='';
    this.fatigue=0;
    this.energySpan=345+65*this.random();
  }
  // A quiet garden takes several minutes to tire Crest. Count effort from
  // actual movement and achievements separately from elapsed foreground time.
  exert(amount){this.fatigue=clamp(this.fatigue+amount)}
  get tired(){return this.fatigue>=1}
  rest(){
    this.alone=this.reunion=this.calls=this.next=this.fatigue=0;
    this.playtime=32+this.random()*9;this.callTime=107+this.random()*9;
    this.energySpan=345+65*this.random();
    this.tickle=this.feet=this.snack=this.surprise=this.sleepy=0;
    this.joy=.18;
  }
  get bored(){return ramp(31,52,this.alone)}
  get lonely(){return ramp(95,133,this.alone)}
  away(seconds){this.alone=clamp(this.alone+seconds,0,180)}
  attend(){
    const warmth=this.lonely+.3*this.bored;
    if(this.alone>3){
      this.playtime=32+this.random()*9;this.callTime=107+this.random()*9;this.calls=0;
    }
    this.alone=0;
    if(warmth>.08){
      this.reunion=Math.max(this.reunion,clamp(warmth));
      this.add('joy',warmth*.83);this.add('trust',warmth*.5);
    }
    return warmth;
  }
  step(dt,occupied=false) {
    if(!occupied)this.away(dt);
    this.reunion=Math.max(0,this.reunion-dt*.644);
    for(const key in fade)this[key]*=Math.exp(-dt/fade[key]);
  }
  add(key,value){this[key]=clamp(this[key]+value)}
  occupation(){
    if(this.alone>=this.callTime&&this.calls<2){
      this.callTime=this.alone+44+this.random()*21;
      this.calls++;
      return 'call';
    }
    if(this.alone>=this.playtime&&this.alone<96){
      this.playtime=this.alone+12+this.random()*8;
      const options=['ball','bubbles','star'].filter(id=>id!==this.lastSolo);
      this.lastSolo=options[Math.floor(this.random()*options.length)];
      return 'solo';
    }
  }
  // A soft hold is soothing. Fast changes of direction are tickly, especially
  // on the belly. Foot, head and belly rubs all have different proportions.
  stroke({pad,head,distance,turns,held,speed}){
    const brisk=clamp(speed/4.5),stroke=clamp(distance/2.5),long=clamp(held/2.2);
    const fuzz=(.31*brisk+.42*stroke+.48*clamp(turns/4))*(head?.65:1);
    this.add('joy',.24+fuzz*.72);
    this.add('trust',.29+.48*long+(head?.32:.08));
    this.add('tickle',fuzz);
    this.add('feet',pad?.91:.116*stroke);
    this.add('sleepy',(.53*long+(head?.26:0))*(1-brisk));
    this.add('surprise',.18*brisk);
  }
  notice(event,strength=1){
    if(playful.has(event)){
      this.add('joy',.36*strength);
      this.add('surprise',.11*strength);
      this.add('feet',.18*strength);
    }else if(event==='food'){
      this.add('snack',.91);this.add('joy',.3);this.add('trust',.19);
    }else if(event==='foot'){
      this.add('feet',.9);this.add('tickle',.43);this.add('joy',.26);
    }else if(event==='head'){
      this.add('trust',.47);this.add('sleepy',.22);this.add('joy',.23);
    }else if(event==='wake'||event==='stretch'){
      this.add('sleepy',.76);this.add('trust',.27);
    }else if(event==='dress'){
      this.add('trust',.55);this.add('joy',.29);
    }else if(event==='land'){
      this.add('surprise',.77*strength);this.add('feet',.47*strength);
    }else if(event==='boop'){
      this.add('surprise',.42);this.add('tickle',.24);this.add('joy',.23);
    }else if(event==='sneeze'){
      this.tickle=0;this.add('surprise',.4);
    }
  }
  choose(weights){
    const entries=Object.entries(weights).filter(([key,w])=>w>0&&!this.recent.slice(0,2).includes(key));
    let chance=this.random()*entries.reduce((sum,[,w])=>sum+w,0);
    for(const [key,w] of entries)if((chance-=w)<0)return key;
  }
  wish(games,m,last){
    const scores={...m,ball:m.volley};
    const actions=['ball','bubbles','flies','bounce'];
    const favorites={};
    // Keep an old favorite in the mix, but don't leave any game out forever.
    for(const id of games)this.waiting[id]=(this.waiting[id]||0)+1;
    const oldest=Math.max(...games.map(id=>this.waiting[id]));
    for(const id of games){
      if(this.lastWishes.slice(0,2).includes(id))continue;
      if(oldest>games.length*1.6&&this.waiting[id]!==oldest)continue;
      const active=actions.includes(id);
      const fun=1+Math.min(1.64,Math.sqrt(scores[id]||0)*.43);
      const energy=active?this.joy+this.feet+this.bored:this.trust+this.sleepy+this.lonely;
      favorites[id]=fun*(1+energy)*(id===last?.21:1)*(.69+this.waiting[id]*.083);
    }
    const name=this.choose(favorites);
    this.waiting[name]=0;
    this.lastWishes=[name,...this.lastWishes.slice(0,1)];
    return name;
  }
  pick(now,idle=false){
    if(idle&&this.lonely>.271){
      const name=this.choose({wait:1.75,reach:2.68,search:1.52,look:.473});
      this.recent=[name,...this.recent.slice(0,2)];
      return name;
    }
    const {joy:j,trust:h,tickle:t,feet:f,snack:s,sleepy:y,surprise:a}=this;
    if(!idle&&(now<this.next||this.random()>Math.min(.88,.16+.3*j+.25*h+.34*t+.25*f+.51*s+.29*y+.26*a)))return;
    const weights={
      sniffle:.042+1.94*t*t+.175*a, // the build-up comes from motion, not a particular trick
      toes:.034+f*1.25+.147*j,
      snuggle:.021+h*.39+y*1.13,
      kiss:h*h*.93+j*h*.38,
      bashful:.042+j*.176+h*.47,
      hiccup:s*.742+a*a*.524,
      lick:s>.065?s*1.05:0
    };
    if(idle){
      const b=this.bored,l=this.lonely;
      Object.assign(weights,{look:.48,sway:.36*(1-b),wink:.24*(1-l),proud:.17*(1-b),
        fidget:b*(1.09-.86*l),search:b*(1.27-.42*l),reach:l*2.84,wait:l*1.65});
    }
    const name=this.choose(weights);
    if(!name)return;
    this.next=now+2.34+this.random()*1.23;
    this.recent=[name,...this.recent.slice(0,2)];
    if(name==='sniffle')this.tickle*=.05;
    if(name==='snuggle')this.sleepy*=.27;
    if(name==='toes')this.feet*=.15;
    if(name==='lick'||name==='hiccup')this.snack*=.12;
    this.joy*=.79;
    return name;
  }
}
