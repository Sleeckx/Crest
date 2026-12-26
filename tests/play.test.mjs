import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {Laughter,laughs} from '../src/chirp.js';
import {seeded} from '../src/math.js';
import {normalize} from '../src/memory.js';
import {Stage} from '../src/layout.js';
import {solveRig,footClearance,projectPoint,armRadius,pointOn} from '../src/rig.js';

function setup(width=390,height=746,hz=60){
  const events=[];
  const log=(kind,...args)=>events.push([kind,...args]);
  const audio=new Proxy({songTime:()=>null},{get:(target,key)=>target[key]||((...args)=>log(key,...args))});
  const effects={step(){},spawn:(...args)=>log('spawn',...args)};
  const stage=new Stage(width,height,110,239);
  const g=new Game(stage,normalize({hat:'bow'}),audio,effects,{buzz:s=>log('buzz',s)});
  const step=(seconds)=>{
    for(let i=0;i<Math.round(seconds*hz);i++)g.step(1/hz);
  };
  step(2.4);
  return {g,step,events};
}

function toss({g,step}){
  g.down(g.x,1.14);
  g.drag(g.x+.18,2.38);
  step(.32);
  assert.equal(g.name,'lift');assert.ok(g.air>.2);
  g.drag(g.x,2.85);
  g.up(g.x,2.85);
  assert.equal(g.name,'fall');assert.ok(g.air>.2);
}
for(const hz of [54,60,90,120]){
  test('petting during a toss keeps gravity at '+hz+' Hz',()=>{
    const fixture=setup(390,746,hz);
    const {g,step,events}=fixture;
    toss(fixture);step(.037);
    const height=g.air;
    g.down(g.x,1.14+g.air);
    g.drag(g.x+.36,1.83+g.air);
    assert.equal(g.name,'cuddle','an upward rub in flight must not relift');
    step(.157);
    assert.ok(g.air<height);
    assert.equal(g.name,'cuddle');
    g.drag(g.x-.3,1.49+g.air);
    step(.76);
    assert.equal(g.air,0);
    assert.equal(g.vy,0);assert.equal(g.vx,0);
    assert.equal(g.name,'cuddle','remain cuddly on the ground until released');
    assert.ok(g.touch);
    assert.ok(events.some(e=>e[0]==='setScene'&&e[1]==='purr'));
    assert.equal(events.filter(e=>e[0]==='thump').length,1);
    g.up(g.x,1.05);step(2);
    assert.equal(g.memory.cuddles,1);assert.ok(g.name==='idle'||g.action.auto);assert.equal(g.air,0);
  });
}
test('tap, long press, cancellation and snack never strand the pet off the ground',()=>{
  for(const kind of ['tap','hold','cancel','feed','dance','bubble','shake','lift-cancel']){
    const fixture=setup();const {g,step}=fixture;
    toss(fixture);step(.04);
    switch(kind){
      case 'tap':case 'hold':case 'cancel':
        g.down(g.x,g.air+1.01);
        if(kind!=='hold')g.up(g.x,g.air+1.01,kind==='cancel');
        break;
      case 'feed':g.drop(.37,2.66);break;
      case 'dance':g.act('dance');break;
      case 'bubble':g.startGame('bubbles');break;
      case 'shake':g.shake();break;
      case 'lift-cancel':g.down(g.x,g.air+1.01);g.drag(g.x+.35,g.air+1.04);g.up(g.x,g.air+1.01,true);break;
    }
    assert.ok(g.air>.1,kind+' should not teleport to the ground');
    // Observe the actual landing. In Bubbles, Crest can already be
    // airborne again chasing a new target at the end of the window.
    for(let i=0;i<72&&g.air>0;i++){
      const before=g.vy;
      step(1/60);
      if(g.air>0)assert.ok(g.vy<before,kind+' should keep falling');
    }
    assert.equal(g.air,0,kind);assert.equal(g.vy,0,kind);
  }
});
test('Stretch at either edge keeps paws clear of bow and feet planted',()=>{
  for(const dir of [-1,1]) {
    const {g}=setup();g.x=g.stage.limit*dir;g.act('stretch');
    for(let i=0;i<196;i++){
      g.tiltX=Math.sin(i/15);g.tiltY=dir;
      g.step(1/60);
      const p=solveRig(g.pose);
      for(const [k,arm] of p.arms.entries()){
        assert.ok(footClearance(p,arm,k,64)<.003,'arm through foot');
        const ledge=projectPoint(p,...arm.b);
        assert.ok(Math.abs(g.x+ledge.x)+armRadius(p,arm,1)<g.stage.half-.02,'paw outside screen');
        if(i>66&&i<127){
          assert.ok(Math.abs(arm.b[0])>1.3);
          assert.ok(p.stance>.98);
          assert.ok(p.feet[k][4]>1.15);
        }
      }
    }
  }
});

test('four queued treats produce four complete bites and no stranded snack',()=>{
  const {g,step,events}=setup();
  for(const [i,treat] of ['sweet','donut','cookie','berry','donut'].entries())g.drop(i%2?-1:1,2.4,treat);
  assert.equal(g.treats.length,4);step(15);
  assert.equal(g.memory.candies,4);
  assert.equal(g.treats.length,0);
  assert.equal(events.filter(e=>e[0]==='clip'&&e[2]===.59).length,12);
  assert.equal(g.memory.stars,12);
});
test('a new touch or a menu interrupts a follow-up cleanly',()=>{
  const {g,step}=setup();
  g.feelings.random=()=>.004;
  g.down(g.x,1.08);g.up(g.x,1.08);
  step(1.151);assert.ok(g.action.pending);
  g.act('stretch');step(.31);assert.equal(g.name,'stretch');
  g.events.panel=()=>true;step(5);assert.equal(g.name,'idle');
  assert.equal(!!g.action.pending,false);
  g.events.panel=()=>false;
  g.begin('kiss',{auto:true});step(.241);
  g.down(g.x,1.09);assert.equal(g.name,'press');
  step(.32);assert.equal(g.name,'cuddle');g.up(g.x,1.08);
});
test('all animated head tips and the raised paw respond to touch',()=>{
  const {g,step}=setup();
  g.act('stretch');step(1.32);
  const p=solveRig(g.pose);
  for(const side of [-1,0,1]){
    const h=side?.718:.741,ang=-side*.498+p.plumes[side+1];
    const q=projectPoint(p,side*.358-Math.sin(ang)*h,(side?.638:.756)+Math.cos(ang)*h,-.155);
    assert.ok(g.hit(g.x+q.x,q.y+p.air));
  }
  for(const arm of p.arms){
    const hand=projectPoint(p,...arm.b);
    assert.ok(g.hit(g.x+hand.x,hand.y+p.air));
  }
});
test('opening a long-absent save or resuming never ages the garden timers',()=>{
  const {g,step}=setup();
  const memory=normalize({lastSeen:Date.now()-86400000,candies:8,stars:33});
  const fresh=new Game(g.stage,memory,g.sound,g.fx);
  assert.equal(fresh.feelings.alone,0);
  assert.equal(fresh.name,'hi');
  assert.ok(fresh.feelings.reunion>0);
  g.resume(3600);
  step(.5);
  assert.equal(g.name,'hi');
  assert.equal(g.feelings.bored,0);
  assert.equal(g.pose.sad,0);
  g.feelings.away(85);g.begin('idle');
  step(.8);assert.ok(g.feelings.bored>.5);
  g.resume(45);assert.equal(g.feelings.alone,0);
  step(.1);assert.ok(g.feelings.alone<=.101);
  assert.equal(g.pose.sad,0);assert.equal(g.pose.tear,0);
  assert.ok(g.feelings.reunion>.5);
  g.startGame('ball');const b=g.ball;
  g.resume(300);assert.equal(g.ball,b);assert.equal(g.mode,'ball');
  g.endGame();g.act('dance',{song:'rock'});const jam=g.jam;
  g.resume(300);assert.equal(g.jam,jam);assert.equal(g.name,'dance');
  g.act('nap');g.resume(300);assert.equal(g.name,'nap');
});
test('idle time in the garden and gestures never deduct points',()=>{
  const {g,step}=setup();
  g.memory.stars=98;g.memory.candies=12;g.feelings.away(3600);
  step(3);assert.equal(g.feelings.tired,true);
  assert.equal(g.memory.stars,98);assert.equal(g.memory.candies,12);
  g.down(g.x,1.18);g.up(g.x,1.18);
  assert.equal(g.feelings.alone,0);
  assert.ok(g.feelings.reunion>.8);
  assert.equal(g.memory.stars,99);
});
test('a ball volley, bubble pops, and leaving play do not steal the next gesture',()=>{
  const {g,step}=setup();
  g.startGame('ball');g.tossTo(g.x,1.06);
  step(1.2);assert.ok(g.score>0);assert.equal(g.memory.volley,g.score);
  g.endGame();assert.equal(g.ball,null);
  g.startGame('bubbles');
  for(let i=0;i<10;i++){
    const b=g.bubbles[0];g.down(b.x,b.y);step(.091);
  }
  assert.equal(g.play.shared,10);assert.ok(g.score>=10);assert.equal(g.memory.bubbles,g.score);
  g.endGame();g.act('nap');step(2);assert.ok(g.asleep);
  g.down(0,1.18);step(.19);assert.equal(g.name,'wake');
  g.act('dance');step(6.52);assert.equal(g.memory.dances,1);
  g.act('dance');assert.equal(g.dancing,false);
});
for(const side of [-1,1]){
  test('a moving foot tickle laughs immediately without running a purr and rests between rubs '+side,()=>{
    const {g,step,events}=setup(360,780);
    const x=side*.884;
    g.down(x,.279);g.drag(x+.1,.271);
    assert.equal(g.name,'tickling');
    assert.ok(events.some(e=>e[0]==='say'&&Object.hasOwn(laughs,e[1])));
    const laughCount=()=>events.filter(e=>e[0]==='say'&&Object.hasOwn(laughs,e[1])).length;
    step(2.4);assert.equal(laughCount(),1);
    for(let i=0;i<21;i++){
      g.drag(x+.16*Math.cos(i*1.65),.23+.151*Math.sin(i));step(.093);
      const p=solveRig(g.pose);
      p.arms.forEach((a,i)=>assert.ok(footClearance(p,a,i,42)<.004));
    }
    assert.ok(laughCount()>2&&laughCount()<8);
    g.up(x,.27);assert.equal(g.name,'tickle');step(1.71);
    assert.equal(events.filter(e=>e[0]==='pet'||e[0]==='setScene'&&e[1]==='purr').length,0);
    assert.equal(g.memory.cuddles,1);
  });
}
test('laughs remember recent touches and keep the squealiest takes for bigger tickles',()=>{
  const laughter=new Laughter(),random=seeded(323);
  const used=new Set();
  for(let turn=0;turn<150;turn++){
    const energy=turn<50?.22:turn<100?.63:.94;
    const previous=laughter.recent.slice();
    const clip=laughter.choose(energy,random);
    assert.ok(!previous.includes(clip.name));
    if(energy<.4)assert.ok(clip.seconds<.7);
    if(energy<.77)assert.ok(!['warble','zip'].includes(clip.name));
    used.add(clip.name);
  }
  assert.deepEqual(used,new Set(Object.keys(laughs)));
});
test('separate foot touches vary and a lift still gives the original high peep',()=>{
  const {g,step,events}=setup(360,780);
  for(let i=0;i<5;i++){
    const x=(i%2?1:-1)*.86;
    g.down(x,.262);g.drag(x+.1,.262);step(.22);
    assert.ok(g.touch.laugh?.name);
    g.up(x,.262,true);step(.79);
  }
  const sounds=events.filter(e=>e[0]==='say'&&Object.hasOwn(laughs,e[1])).map(e=>e[1]);
  assert.equal(sounds.length,5);
  assert.equal(new Set(sounds.slice(-4)).size,4);
  g.down(0,1.05);g.drag(.04,1.85);step(.422);
  assert.ok(g.pose.mouth>.84&&g.pose.open<.1);
  assert.deepEqual(events.filter(e=>e[0]==='say').at(-1),['say','peep',.272,.962]);
  g.up(.04,1.85);step(1);
  assert.equal(g.air,0);
});
test('tap a foot for a high five, hold it for one giggle, then rub the head for a purr',()=>{
  const {g,step,events}=setup();
  g.down(.818,.219);g.up(.818,.219);
  assert.equal(g.name,'boop');assert.equal(g.action.pad,true);step(1.3);
  g.down(-.863,.23);step(.4);
  assert.equal(g.name,'tickling');g.up(-.863,.23,true);
  assert.equal(g.name,'idle');step(.2);
  g.down(0,1.763);step(.43);assert.equal(g.name,'cuddle');
  assert.ok(events.some(e=>e[0]==='pet'&&e[2]===true));
  g.drag(-.853,.231);step(.15);assert.equal(g.name,'tickling');
  assert.equal(events.filter(e=>e[0]==='setScene').at(-1)[1],'day');
});
test('tickling an airborne foot leaves the fall uninterrupted',()=>{
  const f=setup(412,919);const {g,step}=f;toss(f);step(.023);
  const x=g.x+.86,y=g.pose.air+.27;
  g.down(x,y);g.drag(x-.11,y+.014);step(.17);
  assert.equal(g.name,'tickling');step(1);assert.equal(g.air,0);
  assert.equal(g.vy,0);g.up(x,y);
});
for(const song of ['techno','rock','adios','pretender','drumset','dance']){
  test('perform solo, play back a rhythm, then let a fresh gesture interrupt '+song,()=>{
    const {g,step}=setup(360,740);
    g.act('dance',{song});
    step(6);assert.ok(g.jam.section>=1);assert.equal(g.jam.output,0);
    for(const x of [-1,.6,-.77]){
      g.down(x,.631);step(.216);g.up(x,.631);
    }
    assert.ok(g.jam.energy>.563);step(2.11);assert.equal(g.jam.output,3);
    if(['rock','adios','pretender'].includes(song))assert.ok(g.pose.guitar);
    if(song==='drumset')assert.equal(g.pose.hits.length,2);
    step(2);
    for(let i=0;i<780;i++){
      g.tiltX=Math.sin(i/41);g.tiltY=.85*Math.cos(i/73);
      g.step(1/60);
      const p=solveRig(g.pose);
      for(const [j,arm] of p.arms.entries()){
        const q=projectPoint(p,...arm.b);
        assert.ok(Number.isFinite(q.x)&&Number.isFinite(q.y));
        assert.ok(footClearance(p,arm,j,32)<.007,song);
      }
    }
    g.act('dance');assert.equal(g.jam,null);assert.equal(g.name,'proud');
  });
}

test('overhead gestures keep round, short paws even with headwear and a tilted phone',()=>{
  for(const hat of ['plain','bow','phones','star','glasses']){
    const {g}=setup(360,740);
    g.memory.hat=hat;
    for(const action of ['hi','wave','stretch','cheer','dance']){
      if(action==='hi')g.begin('hi',{home:true,side:1,auto:true});
      else g.act(action,{song:'techno'});
      for(let i=0;i<(action==='dance'?310:190);i++){
        g.tiltX=Math.sin(i/41);g.tiltY=.85*Math.cos(i/73);
        g.step(1/60);
        const p=solveRig(g.pose);
        for(const [j,arm] of p.arms.entries()){
          let length=0,from=projectPoint(p,...arm.a);
          for(let k=1;k<=8;k++){
            const to=projectPoint(p,...pointOn(arm,k/8));
            length+=Math.hypot(to.x-from.x,to.y-from.y);from=to;
          }
          assert.ok(length<.82,hat+' '+action+' arm length '+length);
          assert.ok(footClearance(p,arm,j,32)<.007);
        }
      }
    }
  }
});

for(const song of ['sing','groove','skip']){
  test('Crest sings '+song+' solo, listens, answers and resumes with the microphone',()=>{
    const {g,step,events}=setup(360,740,30);
    g.act('sing',{song});
    step(5.18);
    assert.ok(g.singing&&g.performing&&!g.dancing);
    assert.equal(g.jam.song,song);
    assert.equal(g.memory.dances,0);
    const notes=()=>events.filter(([id])=>id==='sing');
    assert.ok(notes().length>=3&&notes().length<=6);
    assert.ok(notes().some(n=>n[3]>=1.45));
    assert.ok(notes().every(n=>!n[5]));
    assert.ok(g.pose.mic&&!g.pose.guitar&&!g.pose.hits);
    events.length=0;
    for(let i=0;i<5;i++){
      const x=g.stage.half*(i-2)*.4;
      if(i)g.drag(x,2);
      else g.down(x,2);
      step(.17);
    }
    g.up(g.stage.half*.8,2);
    step(1.91);
    const answer=notes().filter(n=>n[5]);
    assert.deepEqual(answer.map(n=>n[1]),['mi','lu','ma','ki','pu','mi','lu','ma','ki','pu']);
    assert.equal(g.jam.output,5);
    assert.equal(g.jam.count,5);
    events.length=0;
    let wide=0,quiet=0;
    for(let i=0;i<615;i++){
      g.tiltX=Math.sin(i/41);g.tiltY=.85*Math.cos(i/73);
      g.step(1/30);
      const p=solveRig(g.pose);
      for(const [j,arm] of p.arms.entries()){
        assert.ok(footClearance(p,arm,j,32)<.007,song);
      }
      if(p.mouth>.67)wide++;
      if(p.mouth<.32)quiet++;
    }
    assert.ok(quiet>12&&wide>12);
    assert.ok(notes().length>=10&&notes().length<=19);
    assert.ok(notes().filter(n=>n[3]>=1).length>=5);
    assert.ok(notes().some(n=>n[6].length>=2));
    assert.ok(notes().every(n=>n[3]>.3&&n[3]<2.75&&n[4]>-.129&&n[4]<.116&&!n[5]));
    g.act('sing');
    assert.equal(g.jam,null);
    assert.equal(g.name,'proud');
  });
}
test('Sing and Dance have independent playlists, with one-tap skipping and no extra rewards',()=>{
  const {g,step}=setup();
  g.act('sing',{song:'techno'});
  assert.equal(g.jam.song,'sing');
  let score=g.memory.stars;
  g.changeSong(-1);
  assert.equal(g.jam.song,'skip');
  g.jam.input(-1,1);step(.2);g.jam.input(1,1);
  g.changeSong(1);
  assert.equal(g.jam.song,'sing');
  step(1.2);
  assert.equal(g.jam.output,0);
  assert.ok(g.singing&&!g.dancing);
  g.changeSong(1);
  assert.equal(g.jam.song,'groove');
  assert.equal(g.memory.stars,score);
  g.act('dance',{song:'skip'});
  assert.ok(g.dancing&&!g.singing);
  score=g.memory.stars;
  for(const name of ['dance','techno','drumset','rock','adios','pretender','dance']){
    assert.equal(g.jam.song,name);
    assert.equal(g.jam.singer,undefined);
    g.changeSong(1);
  }
  assert.equal(g.memory.stars,score);
  g.act('sing',{song:'skip'});
  g.startGame('bubbles');
  assert.ok(!g.performing&&g.gameActive);
});

test('holding a singing note reserves the solo and preserves the length in the reply',()=>{
  const {g,step,events}=setup(360,740,30);
  g.act('sing',{song:'sing'});step(1);
  events.length=0;
  g.down(0,1.35);step(2.06);
  assert.equal(g.jam.count,1);
  assert.ok(g.jam.held&&g.jam.singer.sustain>.99&&g.pose.mouth>.73);
  assert.equal(events.filter(e=>e[0]==='sing').length,1);
  g.drag(g.stage.half*.8,1.33);step(.114);
  assert.equal(g.jam.count,2);
  assert.ok(events.some(e=>e[0]==='releaseNote'&&e[1]>2));
  g.up(g.stage.half*.8,1.33);
  assert.ok(!g.jam.held);
  step(1.15);
  assert.equal(g.jam.output,1);
  step(2.5);
  assert.equal(g.jam.output,2);
  const hits=events.filter(e=>e[0]==='sing'&&e[5]);
  assert.deepEqual(hits.map(e=>e[1]),['ma','pu','ma','pu']);
  assert.ok(hits[2][3]>2&&hits[3][3]<.4);
  g.down(-1,1);step(.2);g.up(-1,1,true);step(1.8);
  assert.ok(!g.jam.held&&!g.jam.notes.length);
  assert.equal(g.jam.output,2);
});
