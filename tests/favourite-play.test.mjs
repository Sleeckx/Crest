import test from 'node:test';
import assert from 'node:assert/strict';
import {garden,checkPose} from './garden-fixture.mjs';
import {games} from '../src/play.js';
import {treats,normalize} from '../src/memory.js';
import {Personality} from '../src/personality.js';
import {TreatReactions,treatVoices,phrases} from '../src/chirp.js';
import {companionToy} from '../src/companion.js';
import {mouthPoint} from '../src/mouth.js';
import {projectPoint} from '../src/rig.js';
import {seeded} from '../src/math.js';

function stationary(g,x){
  assert.equal(g.shownX,x);assert.equal(g.pathY,0);assert.equal(g.petScale,1);
  assert.equal(g.air,0);assert.equal(g.pose.air,0);
  checkPose(g.pose);
}
function tally(wish,favourite,last){
  const random=seeded(3814),p=new Personality(random),m=normalize();
  const recent=[],counts=new Map();
  for(let i=0;i<800;i++){
    const game=p.wish(games,m,last,favourite);
    assert.ok(games.includes(game)&&!recent.includes(game));
    recent.unshift(game);recent.length=Math.min(2,recent.length);
    counts.set(game,(counts.get(game)||0)+1);
    assert.ok(Math.max(...Object.values(p.waiting))<=15,'an activity was left out too long');
  }
  assert.equal(counts.size,games.length);
  return counts.get(wish);
}
for(const wish of games){
  test(wish+' is requested more when learned but takes turns with every game',()=>{
    const usual=tally(wish,null,null);
    assert.ok(tally(wish,wish,null)>usual*1.45);
    assert.ok(tally(wish,wish,wish)>usual*1.25);
  });
  test(wish+' stays visible and tappable through the favourite toy hug',()=>{
    for(const side of [-1,1])for(const calm of [false,true]){
      const {g,s,frame,events}=garden({hz:30,width:320,height:568,settings:{calm,hat:'phones'}});
      const x=g.x=-side*s.limit;
      g.relationship.played(wish);g.relationship.played(wish);
      const a=g.begin('invite',{wish,side,auto:true});
      assert.ok(a.favourite);
      let glance=false,grin=false,bright=false;
      for(let i=0;i<145;i++){
        frame();
        stationary(g,x);
        const toy=companionToy(g),p=g.pose;
        assert.equal(toy.game,wish);assert.ok(toy.held);
        assert.ok(toy.y>toy.size*.5&&Math.abs(toy.x)+toy.size*.5<s.half);
        assert.ok(toy.y+toy.size*.427<projectPoint(p,0,-.17,.927).y);
        if(a.time<.38&&p.gazeY<-.55)glance=true;
        if(a.time>.5&&a.time<1.17&&p.glint>1.3&&p.gazeY>.6)bright=true;
        if(a.time>1.5&&a.time<1.98&&p.open<.1&&p.arch>0&&p.mouth>.4)grin=true;
      }
      assert.ok(glance&&grin&&bright,'look down at toy, look up, smile');
      const heart=events.filter(([type,art])=>type==='fx'&&art==='heart');
      assert.equal(heart.length,1);
      const toy=companionToy(g);
      g.down(toy.x,toy.y);g.up(toy.x,toy.y);
      assert.equal(g.mode,wish);assert.equal(g.treats.length,0);
      assert.equal(g.memory.relationship.games.n,2,'accepting did not score a session');
    }
  });
}

test('the game request uses the scored favourite, with a brighter rising question and no repeated lines',()=>{
  const {g,events,step,until}=garden();
  // One session with several points still counts as a single vote.
  for(let i=0;i<2;i++){
    g.startGame('bubbles');
    for(const b of g.bubbles.slice(0,3))g.play.popBubble(b,false);
    g.endGame();assert.equal(g.relationship.favouriteGame,i?'bubbles':null);
  }
  // With this draw the extra weight puts Bubbles ahead of the other toys.
  g.feelings.random=()=>.2;
  g.askToPlay();assert.equal(g.name,'fetch');
  assert.equal(g.action.wish,'bubbles');
  until(()=>g.name==='invite');assert.ok(g.action.favourite);
  const x=g.shownX;
  step(.63);stationary(g,x);
  const ask=()=>events.filter(([type,name])=>type==='say'&&['ask','wonder'].includes(name));
  assert.equal(ask().length,1);assert.ok(ask()[0][3]>1.05);
  g.down(x,1.227);step(.44);
  assert.equal(g.name,'cuddle');assert.equal(g.gameActive,false);
  g.up(x,1.227);step(1.97);
  assert.equal(companionToy(g),null);
  assert.equal(ask().length,1,'no delayed question after a pet');
  g.begin('invite',{wish:'echo',auto:true});step(.61);
  const questions=ask();
  assert.equal(questions.length,2);assert.notEqual(questions[0][1],questions[1][1]);
  assert.ok(questions[1][3]<1.05);
  for(const [,name] of questions)assert.ok(phrases[name][2].endsWith('pu'));
  assert.equal(g.memory.relationship.games.n,2);
});
test('a reduced-motion favourite goes straight to the offer and can be declined instantly',()=>{
  const {g,events,step}=garden({settings:{calm:true}});
  g.relationship.played('ball');g.relationship.played('ball');
  g.feelings.random=()=>0;g.askToPlay();
  assert.equal(g.name,'invite');assert.ok(g.action.favourite);
  step(.13);g.attend();step(2);
  assert.equal(g.name,'idle');assert.equal(companionToy(g),null);
  assert.ok(!events.some(([k,v])=>k==='say'&&['ask','wonder'].includes(v)||k==='fx'&&v==='heart'));
});

for(const kind of treats){
  test(kind+' gets a more excited voice, with all five reactions and five fresh recordings between repeats',()=>{
    const mood={joy:.52,sleepy:.13,trust:.16},random=seeded(365);
    const tasting=new TreatReactions(),recent=[],calls=new Set();
    let stronger=0,usual=0;
    for(let i=0;i<300;i++){
      const n=random(),a=new TreatReactions().choose(kind,mood,()=>n,kind);
      const b=new TreatReactions().choose(kind,mood,()=>n);
      assert.ok(a.pitch>b.pitch+.05&&a.pitch<1.2);
      if(a.name==='favorite')stronger++;
      if(b.name==='favorite')usual++;
      const preferred=i%5?kind:treats[(treats.indexOf(kind)+1)%treats.length];
      const {style,name}=tasting.choose(kind,mood,random,preferred);
      if(kind!==preferred)assert.notEqual(name,'favorite');
      assert.notEqual(treatVoices[recent[0]]?.style,style);
      assert.ok(!recent.includes(name));calls.add(name);
      recent.unshift(name);recent.length=Math.min(5,recent.length);
    }
    assert.ok(stronger>1.65*usual);
    assert.deepEqual(calls,new Set(Object.keys(treatVoices)));
  });
  test(kind+' only earns anticipation after three completed meals',()=>{
    const {g,until,step,events}=garden();
    for(let i=1;i<=4;i++)g.drop(0,2.1,kind);
    for(let i=1;i<=4;i++){
      until(()=>g.name==='eat'&&g.memory.candies===i-1);
      const a=g.action;assert.equal(a.favourite,i>=4);
      step(.2);
      if(i===4)assert.ok(g.pose.glint>1.25&&g.pose.gazeY<-.58&&g.pose.open>1.12);
      else assert.ok(g.pose.glint<1.15);
      until(()=>a.counted);
      assert.equal(a.favourite,i>=3);assert.equal(g.memory.candies,i);
      assert.equal(g.relationship.favouriteTreat,i>=3?kind:null);
      until(()=>g.action!==a);
    }
    assert.equal(g.memory.relationship.meals.n,4);
    assert.equal(events.filter(([k,v])=>k==='say'&&treatVoices[v]).length,4);
    until(()=>g.name==='hiccup');assert.ok(g.action.rushed);
  });
}
for(const hz of [18,30,60,120]){
  test('favourite food stays on the lips with planted feet in every reaction at '+hz+' fps',()=>{
    for(const calm of [false,true])for(const style of ['savor','hug','bounce','giggle','lick']){
      const {g,until,frame}=garden({hz,settings:{calm,hat:'glasses'}});
      for(let i=0;i<3;i++)g.relationship.ate('sweet');
      const x=g.x=.21;
      g.tasting.choose=()=>({name:'yum',gain:.244,pitch:1.034,style});
      g.drop(x,2.41,'sweet');
      until(()=>g.name==='eat');
      const a=g.action;
      let bites=0,joy=false;
      while(a===g.action){
        const {time:t}=a;
        stationary(g,x);
        if(t>.54&&t<1.083){
          const mouth=mouthPoint(g),food=g.candyPosition();
          assert.equal(food.attach,1);assert.equal(food.mouth,1);
          assert.ok(Math.abs(mouth.x-x)<.241&&mouth.y>.63&&mouth.y<1.32);
          bites++;
        }
        if(t>1.35&&t<1.6){
          if(!calm&&g.pose.toes?.amount>.7)joy=true;
          if(calm)assert.ok(!g.pose.toes);
        }
        frame();
      }
      assert.ok(bites>=hz*.43&&joy!==calm);
      assert.equal(a.reaction,style);
      assert.equal(g.memory.candies,1);
    }
  });
}
test('a favourite snack can be tickled through, cancelled before the bite or interrupted after scoring',()=>{
  for(const when of [.32,1.074,1.481]){
    const {g,step,until,events}=garden();
    for(let i=0;i<3;i++)g.relationship.ate('donut');
    g.drop(0,2.1,'donut');until(()=>g.name==='eat');
    const a=g.action;
    g.down(0,.76,9);
    for(const x of [.267,-.267,.267,-.267]){g.drag(x,.76,9);step(.05)}
    assert.ok(g.responding&&g.response.ticklish&&g.response.laughs>0);
    g.up(0,.76,false,9);
    const stars=g.memory.stars;
    events.length=0;until(()=>a.time>=when);
    assert.equal(g.memory.stars-stars,when>1?3:0);
    assert.equal(g.action,a);g.act('wave');step(1.9);
    assert.equal(g.name,'wave');assert.equal(g.treats.length,0);
    assert.equal(g.memory.candies,Number(when>1));
    assert.equal(g.memory.relationship.meals.n,3+g.memory.candies);
    assert.equal(events.filter(([k,v])=>k==='say'&&treatVoices[v]).length,Number(when>1.239));
  }
});
test('favourite recognition never moves the lips during the three bites',()=>{
  const normal=garden(),special=garden();
  for(let n=0;n<3;n++)special.g.relationship.ate('sweet');
  for(const {g,until} of [normal,special]){
    g.drop(.061,2.1,'sweet');until(()=>g.name==='eat');
  }
  for(let i=0;i<65;i++){
    normal.frame();special.frame();
    if(i<26)continue;
    const a=mouthPoint(normal.g),b=mouthPoint(special.g);
    // Independent idle breaths add a small variation to head position.
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)*special.s.u<1);
    assert.equal(normal.g.candyPosition().mouth,special.g.candyPosition().mouth);
    assert.equal(normal.g.candyPosition().size,special.g.candyPosition().size);
  }
  normal.step(.21);special.step(.21);
  assert.ok(special.g.feelings.joy>normal.g.feelings.joy+.2);
  assert.ok(special.g.feelings.trust>normal.g.feelings.trust+.09);
});
test('in Cravings only a correct plate can finish learning the favourite',()=>{
  const {g,until}=garden();
  g.startGame('snacks');
  const {play}=g,{extra}=play;
  const choose=index=>{const {x,y}=extra.plate(index);g.down(x,y);g.up(x,y)};
  until(()=>play.phase==='guess');
  const goal=extra.goal,i=extra.food.indexOf(goal);
  for(let n=0;n<2;n++)g.relationship.ate(goal);
  choose((i+1)%3);assert.equal(g.relationship.favouriteTreat,null);
  until(()=>play.phase==='guess');
  assert.equal(extra.goal,goal);choose(i);
  until(()=>g.score===1);
  assert.equal(g.relationship.favouriteTreat,goal);
  assert.equal(g.memory.candies,1);
  assert.equal(g.memory.relationship.meals.n,3);
  assert.equal(g.tasting.recent.length,1);
});
