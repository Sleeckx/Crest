import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {Stage} from '../src/layout.js';
import {games} from '../src/play.js';
import {normalize} from '../src/memory.js';
import {footClearance,projectPoint,solveRig} from '../src/rig.js';
import {seeded} from '../src/math.js';
import {companionToy} from '../src/companion.js';
import {friendBubble} from '../src/phone.js';

const phones=[[320,568],[360,740],[390,746],[412,919],[430,916]];
function create(mode,w=390,h=746,hz=60){
  const events=[];
  const s=new Stage(w,h,97,54);
  const a=new Proxy({songTime:()=>null},{get:(target,k)=>target[k]||((...args)=>events.push([k,...args]))});
  const g=new Game(s,normalize({hat:'bow'}),a,{step(){},spawn(){}},{
    mode:mode=>{if(mode!==s.mode)s.fit(w,h,mode==='home'?97:67,mode==='home'?54:mode==='echo'?58:45,mode)}
  });
  const frame=()=>g.step(1/hz);
  const step=n=>{for(let i=0;i<Math.round(n*hz);i++)frame()};
  function until(fn,max=10){
    for(let i=0;i<hz*max&&!fn();i++)frame();
    assert.ok(fn(),mode+' in '+g.play?.phase+' at '+g.clock);
  }
  const tap=(x,y)=>{g.down(x,y);g.up(x,y)};
  const slot=i=>tap((i-1)*s.spread,s.tableY);
  if(mode)g.startGame(mode);
  return {g,s,p:g.play,extra:g.play?.extra,until,frame,step,events,tap,slot};
}

test('Crest gets up, chases, jumps, hugs the ball, returns it and waits',()=>{
  for(const [w,h] of phones){
    const {g,s,p,step,frame,tap}=create('ball',w,h);
    let far=0,left=0,right=0,maxStand=0;
    for(let i=0;i<390;i++){
      frame();far=Math.max(far,g.air);left=Math.min(left,g.x);right=Math.max(right,g.x);
      maxStand=Math.max(maxStand,p.stance);
    }
    assert.ok(left<-.61&&right>.61);assert.ok(far>.39);assert.ok(maxStand>.8);
    assert.ok(g.ball.held);assert.equal(g.score,2);assert.equal(p.owned,2);
    step(8);assert.equal(g.score,2);assert.equal(g.air,0);
    tap(-s.half+.11,s.ceiling-.51);step(6.7);assert.equal(g.score,4);
    g.down(g.ball.x,g.ball.y);g.drag(1,2.38);g.up(1,2.38,true);step(4);assert.ok(g.score>4);
  }
});
test('bubbles are shared and autonomous scoring pauses when the player is away',()=>{
  for(const [w,h] of phones){
    const {g,p,until,step,tap}=create('bubbles',w,h);
    until(()=>p.owned===4,24);step(9.185);assert.equal(g.score,4);
    let b=g.bubbles[0];tap(b.x,b.y);assert.equal(p.shared,1);
    until(()=>p.owned>4,12);assert.ok(g.score>=6);assert.ok(g.bubbles.length<=12);
  }
});
test('a high firefly can be reached on either extreme edge of each phone',()=>{
  for(const [w,h] of phones)for(const d of [-1,1]){
    const {g,s,p,until,tap}=create('flies',w,h);
    g.x=-d*(s.half-1.6);
    const x=d*(s.half-.39),y=Math.min(4.29,s.ceiling-1.42);
    p.bugs=[{x,y,base:y,age:1,phase:0}];tap(x,y);
    until(()=>p.owned>0,1.8);
    assert.equal(g.memory.flies,1);assert.ok(g.air>0);
    g.endGame();until(()=>g.air===0,2);assert.equal(g.name,'idle');
  }
});
test('cup identity survives ten full shuffles, mistakes and replays',()=>{
  const {p,until,g,slot}=create('cups');
  for(let i=0;i<11;i++){
    until(()=>p.phase==='peek');
    let winner=p.star;
    for(const [a,b] of p.moves)winner=a===winner?b:b===winner?a:winner;
    until(()=>p.phase==='guess');
    assert.equal(p.winner,winner);assert.equal(p.cups().find(c=>c.id===p.star).i,winner);
    slot(i===0?(winner+1)%3:winner);assert.equal(g.score,i);
    slot(winner);assert.equal(g.score,i);
  }
  assert.equal(g.memory.cups,10);
});
test('drums listen, demonstrate, repeat a miss and grow the pattern',()=>{
  const {g,p,slot,until,events}=create('echo');
  until(()=>p.phase==='guess');const target=p.pattern.slice();
  assert.deepEqual(events.filter(e=>e[0]==='drum').map(e=>e[1]),target);
  slot((target[0]+1)%3);assert.equal(p.phase,'retry');assert.equal(g.score,0);
  until(()=>p.phase==='guess');assert.deepEqual(p.pattern,target);
  g.repeatEcho();until(()=>p.phase==='guess');assert.deepEqual(p.pattern,target);
  for(let i=0;i<6;i++) {
    for(const k of p.pattern)slot(k);
    assert.equal(p.phase,'cheer');assert.equal(g.score,i+1);
    until(()=>p.phase==='guess');
  }
  assert.equal(g.memory.echo,6);
});
test('trampoline supports sustained volleys, missing, and restarting',()=>{
  for(const [w,h] of phones){
    const {g,s,p,extra,frame,step,tap}=create('bounce',w,h);
    g.down(0,0);
    for(let i=0;i<1200;i++){
      g.drag(g.x,0);frame();
      assert.ok(g.air<=s.fly+.015);
    }
    assert.ok(g.memory.bounce>=8,g.memory.bounce+' at '+w);assert.equal(p.phase==='rest',false);
    g.up(g.x,0);const orig=g.score;for(let i=0;i<216&&p.phase!=='rest';i++){extra.target=-Math.sign(g.x)*1.8;frame()}
    assert.equal(p.phase,'rest');assert.equal(g.air,0);step(2);
    tap(0,0);step(.95);assert.ok(g.air>0&&g.score>=orig);
  }
});
test('Cravings accepts a drag or tap, pauses for a hint and counts bites once',()=>{
  const {p,g,until,extra,slot,step}=create('snacks');
  until(()=>p.phase==='guess');const want=extra.goal;
  slot((extra.food.indexOf(want)+1)%3);assert.equal(p.phase,'retry');assert.equal(g.score,0);
  until(()=>p.phase==='guess');assert.equal(extra.goal,want);
  const n=extra.food.indexOf(want);const a=extra.plate(n);
  g.down(a.x,a.y);g.drag(0,1.1);g.up(0,1.1,true);assert.equal(p.phase,'guess');
  g.down(a.x,a.y);g.drag(0,1.12);g.up(0,1.12);
  step(.95);assert.equal(g.memory.candies,1);assert.equal(g.memory.snacks,1);
  for(let k=0;k<11;k++){
    until(()=>p.phase==='guess');slot(extra.food.indexOf(extra.goal));
    assert.equal(p.phase,'eat');step(.89);
    assert.equal(g.memory.candies,k+2);assert.equal(g.score,k+2);
  }
  assert.equal(extra.order.length,3);
});
test('cards flip, give a hint about a seen card, and collect each pair once',()=>{
  for(const [w,h] of phones){
    const {s,p,g,extra,until,tap,step}=create('pairs',w,h);
    const select=c=>{const{ x,y,size }=extra.pos(c.i);
      assert.ok(s.py(y)+size*s.u*.55<s.h-s.bottom);
      tap(x,y)};
    const first=extra.cards[0],other=extra.cards.find(c=>c.id!==first.id);
    select(first);select(first);assert.equal(extra.chosen.length,1);select(other);
    until(()=>p.phase==='guess');step(.37);assert.equal(g.score,0);
    select(extra.cards.find(c=>c.id===first.id&&c!==first));step(2.89);
    assert.equal(extra.hint,first);select(first);until(()=>g.score===1);
    for(const id of extra.deck.filter(id=>id!==first.id)){
      for(const c of extra.cards.filter(c=>c.id===id))select(c);
      step(.66);
    }
    assert.ok(extra.cards.every(c=>c.found));assert.equal(p.phase,'clear');assert.equal(g.score,4);
    until(()=>p.phase==='guess');assert.ok(extra.cards.every(c=>!c.found));
  }
});
test('requests use the idle window, respect an open panel, and vary their games',()=>{
  const {g,step,until}=create();
  g.events.panel=()=>true;step(43);assert.equal(g.name,'idle');
  g.events.panel=()=>false;
  g.feelings.random=seeded(10);
  const wishes=[];
  for(let i=0;i<30;i++){
    g.nextAsk=0;g.feelings.away(19);g.begin('idle');until(()=>g.name==='invite',5);
    const wish=g.action.wish;
    assert.ok(games.includes(wish));assert.ok(!wishes.slice(-2).includes(wish));wishes.push(wish);
    if(i===2){g.down(g.x,1.14);assert.equal(g.name,'press');g.up(g.x,1.14)}
    else {g.startGame(wish);assert.equal(g.mode,wish);g.endGame();assert.ok(g.nextAsk>g.clock+40)}
  }
  assert.equal(new Set(wishes).size,games.length);
  until(()=>g.name==='phone',80);assert.ok(g.action.auto);
  const checkIn=g.action.call;
  until(()=>!g.onCall,26);
  assert.equal(checkIn.farewells,2);
  assert.equal(g.hangup.call,checkIn);
  until(()=>g.asleep,122);assert.equal(g.feelings.alone,0);
});
test('Crest and the friend take turns for as long as the player wants, even across a pause',()=>{
  const {g,step,events}=create(null,360,740,24);
  g.act('phone');const call=g.action.call;
  assert.ok(call);
  step(56);const turn=call.turn;
  assert.ok(turn>16);
  g.resume(780);
  assert.equal(g.action.call,call);assert.equal(call.turn,turn);
  step(320);assert.equal(g.action.call,call);assert.ok(call.turn>turn+80);
  const lines=events.filter(([type,line])=>type==='say'&&line.phone).map(e=>e[1]);
  assert.equal(lines.length,call.turn);
  assert.ok(lines.every((line,i)=>line.remote===(i%2===0)&&line.parts.length>0));
  assert.ok(lines.some(line=>line.tone==='laugh'));
  assert.ok(new Set(lines.map(line=>line.tone)).size>=4);
  assert.equal(events.filter(([k])=>k==='dial').length,2);
  assert.ok(!events.some(([k])=>k==='hangUp'));
  assert.equal(g.asleep,false);
  g.down(g.shownX,1.14,1);step(.36);
  assert.equal(g.name,'cuddle');g.up(g.shownX,1.14,false,1);
  assert.ok(g.hangup);step(.47);
  assert.ok(!g.hangup&&!g.pose.phone&&!friendBubble(g));
  assert.equal(events.filter(([k])=>k==='hangUp').length,1);
  assert.equal(events.filter(([k,v])=>k==='say'&&v.phone).length,lines.length);
});

test('a call waits for the garden and a foot tickle both hangs up and starts a giggle',()=>{
  const {g,step,events,until}=create();
  g.events.controlsVisible=()=>true;
  step(68);assert.notEqual(g.name,'phone');
  g.events.controlsVisible=()=>false;
  until(()=>g.name==='phone',78);assert.ok(g.action.auto);
  step(4);
  const [dx,dy]=solveRig(g.pose).feet[0];
  const x=g.shownX+dx*g.petScale,y=g.pathY+dy*g.petScale;
  g.down(x,y);step(.36);
  assert.equal(g.name,'tickling');assert.ok(g.touch.laughs>0);
  assert.equal(events.filter(([k])=>k==='hangUp').length,1);
  g.up(x,y);step(1);
  assert.ok(!g.hangup&&!g.pose.phone);
  assert.ok(g.nextPhone>g.clock+120);
});

test('the red phone, tapping the friend, changing activity and interrupting the ring each hang up once',()=>{
  for(const end of ['button','friend','dance','ring']){
    const {g,s,tap,step,events}=create();g.act('phone');step(end==='ring'?.87:2.1);
    const bubble=friendBubble(g);
    if(end==='friend'){
      const {x,y}=s.point(bubble.x,bubble.y);tap(x,y);
    }else if(end==='dance')g.act('dance');
    else {g.hangUp();g.hangUp()}
    assert.equal(g.name,end==='dance'?'dance':'wave');
    assert.ok(g.hangup);step(.13);
    assert.ok(friendBubble(g)?.age>0);step(1);
    assert.ok(!g.hangup&&!g.pose.phone&&!friendBubble(g));
    assert.equal(events.filter(([k])=>k==='hangUp').length,1);
    assert.equal(events.filter(([k,v])=>k==='say'&&v.phone).length,end==='ring'?0:1);
  }
});

test('the receiver stays on its paw with room for both feet and the caller stays on screen',()=>{
  for(const [w,h] of [[320,568],[390,844],[640,320],[844,390]]){
    for(const side of [-1,1]){
      const {g,s,frame}=create(null,w,h,30);
      s.fit(w,h,w>h?35:90,54);
      g.memory.hat=side===1?'phones':'glasses';
      g.act('phone',{side});
      for(let j=0;j<390;j++){
        frame();const p=solveRig(g.pose),b=friendBubble(g);
        assert.ok(b.x>b.r&&b.y>b.r&&b.x+b.r<s.w&&b.y+b.r<s.h);
        if(j>24){
          assert.equal(p.phone.i,side===1?1:0);
          const grip=p.arms[p.phone.i].b;
          assert.ok(grip[0]*side>.69&&grip[2]>.93);
          assert.equal(p.phone.scale,1);
          assert.ok(footClearance(p,p.arms[p.phone.i],p.phone.i)<.006);
        }
      }
    }
  }
});

test('all games handle touch cancellation, arm and foot clearance, and mid-flight exit',()=>{
  for(const mode of games){
    const {g,s,frame,step}=create(mode,320,568,54);
    const r=seeded(521);
    for(let i=0;i<627;i++){
      if(i%34===0){
        const x=(r()*2-1)*s.half,y=r()*s.ceiling;
        g.down(x,y);g.drag(x-.54,y+.42);g.up(x,y,true);
      }
      frame();const p=solveRig(g.pose);
      for(const [j,arm] of p.arms.entries()){
        const q=projectPoint(p,...arm.b);
        assert.ok(Number.isFinite(q.x)&&Number.isFinite(q.y),mode);
        assert.ok(footClearance(p,arm,j)<.006,mode+' '+i);
      }
    }
    g.endGame();step(1.41);assert.equal(g.air,0);assert.equal(g.gameActive,false);
  }
});

test('a five-minute visit has self-play, peaceful naps and no cries, penalties or rewards',()=>{
  const {g,frame,events,step,until}=create();
  // A visit in the cooldown between phone calls still has the nap cycle.
  g.nextPhone=Infinity;
  const history=[];
  for(let i=0;i<60*300;i++){
    frame();
    if(history.at(-1)?.name!==g.name)history.push({name:g.name,at:g.clock,prop:g.action.prop});
    assert.ok(Number.isFinite(g.shownX));
    assert.equal(g.pose.sad,0);assert.equal(g.pose.tear,0);
  }
  const solos=history.filter(a=>a.name==='solo');
  assert.ok(solos.length>=2);
  for(let i=1;i<solos.length;i++)assert.notEqual(solos[i].prop,solos[i-1].prop);
  const ask=history.find(a=>a.name==='fetch'),invite=history.find(a=>a.name==='invite');
  assert.ok(ask.at>12&&invite.at-ask.at>3.7);
  const naps=history.filter(a=>a.name==='nap');
  assert.equal(naps.length,2);
  assert.ok(naps[0].at>96&&naps[0].at<118);
  assert.equal(history.filter(a=>a.name==='wake').length,2);
  assert.ok(!history.some(a=>['call','reach','wait'].includes(a.name)));
  assert.ok(!events.some(([k,v])=>k==='say'&&['missing','call','whimper'].includes(v)));
  assert.ok(events.some(e=>e[0]==='say'&&['ask','wonder'].includes(e[1])));
  assert.equal(g.memory.stars,0);assert.equal(g.memory.candies,0);
  // A random toy run can put Crest off screen at exactly five minutes.
  until(()=>g.name==='idle',20);
  g.down(g.x,1.121);step(.58);
  assert.equal(g.feelings.alone,0);
  assert.equal(g.name,'cuddle');g.up(g.x,1.124);assert.equal(g.memory.cuddles,1);
});

test('the toy always matches the request. Holding it never hides the smile',()=>{
  for(const wish of games){
    for(const dir of [-1,1]){
      const {g,s,frame,tap}=create(null,360,760);
      g.x=dir*.254;
      g.begin('fetch',{from:g.x,side:dir,wish,auto:true});
      let out=false;
      for(let i=0;i<402;i++){
        frame();
        if(Math.abs(g.shownX)>s.half+1.14)out=true;
        if(i>170){
          const o=companionToy(g);
          assert.equal(o.game,wish);assert.ok(o.size>.55);
          const mouth=projectPoint(g.pose,0,-.17,.927);
          assert.ok(o.y-g.pose.air+.427*o.size<mouth.y);
          if(g.name==='invite'){
            assert.ok(Math.abs(g.shownX)<.01);
            assert.ok(s.py(o.y-.5*o.size)<s.floor+1);
          }
        }
      }
      assert.ok(out);const o=companionToy(g);tap(o.x,o.y);
      assert.equal(g.mode,wish);
    }
  }
});

test('fetching and independent play are interruptible without trapping the pet at an edge',()=>{
  for(const time of [.4,.934,1.72,2.38,2.917,3.8,4.76]){
    const {g,s,step}=create();
    g.askToPlay();step(time);const old=g.shownX;
    g.attend();assert.ok(Math.abs(g.shownX-old)<.00001);
    step(1.47);assert.ok(Math.abs(g.shownX)<s.limit);
    assert.equal(g.air,0);assert.equal(g.name,'idle');
  }
  for(const prop of ['ball','star','bubbles']){
    const {g,step,tap}=create();g.begin('solo',{prop,side:1});step(1.524);
    const toy=companionToy(g);
    tap(toy.x,toy.y);assert.equal(g.mode,toy.game);
  }
});

test('Crest steps closer, leads the menu gesture with a glance and walks back on each phone',()=>{
  for(const [w,h] of phones){
    const {g,s,frame,events}=create(null,w,h);
    g.pawWait=30;g.showPaw=true;g.begin('idle');g.nextEmote=g.nextAsk=100;
    let nearest=0;
    for(let i=0;i<254;i++){
      frame();
      const p=solveRig(g.pose);
      nearest=Math.min(nearest,g.pathY);
      for(const [j,arm] of p.arms.entries()){
        const pt=projectPoint(p,...arm.b);
        const x=g.shownX+pt.x*g.petScale,y=g.pathY+pt.y*g.petScale;
        assert.ok(Math.abs(x)+.18*g.petScale<s.half,'paw stays inside the phone');
        assert.ok(footClearance(p,arm,j)<.006);
        assert.ok(g.hit(x,y));
      }
      if(i===65){
        assert.ok(p.gazeY<-.8&&p.gazeX>.6);
        assert.ok(p.hands[1][0]<.46);
      }
      if(i===103)assert.ok(g.petScale>1.1&&p.hands[1][0]>1);
    }
    assert.ok(nearest<-.4);
    assert.equal(g.petScale,1);assert.equal(g.pathY,0);
    assert.equal(events.filter(a=>a[0]==='step').length,4);
  }
});
test('touching a projected foot or lifting interrupts a step without suspending gravity',()=>{
  for(const time of [.5,.96,1.52,2.088,3.35]){
    const {g,step}=create(null,360,760);
    g.pawWait=30;g.showPaw=true;g.begin('idle');step(time);
    const ft=solveRig(g.pose).feet[0],x=g.shownX+ft[0]*g.petScale,y=g.pathY+ft[1]*g.petScale;
    assert.equal(g.foot(x,y),-1);
    g.down(x,y);assert.ok(g.touch?.pad);
    g.drag(x+.09,y);step(.08);assert.equal(g.name,'tickling');
    g.drag(x,y+1.013);step(.28);assert.equal(g.name,'lift');assert.ok(g.air>.73);
    g.up(x,y+1.013);step(1.46);assert.equal(g.air,0);assert.equal(g.name,'idle');
  }
});

test('playing hard brings on a short nap after the last jump, never during the game',()=>{
  for(const hz of [24,60,120]){
    const {g,step,frame,until,events}=create('bounce',360,748,hz);
    g.down(0,0);
    for(let i=0;i<hz*27;i++){g.drag(g.x,0);frame();assert.equal(g.name,'watch')}
    assert.ok(g.feelings.tired);assert.ok(g.score>9);
    const stars=g.memory.stars;
    g.up(g.x,0);g.endGame();step(2);
    assert.ok(!g.asleep&&g.air===0);
    until(()=>g.name==='yawn',9);until(()=>g.asleep,4);
    assert.equal(g.action.dream,'trampoline');
    assert.equal(g.action.auto,true);
    const start=g.clock;
    step(10);
    assert.equal(g.feelings.fatigue,0);assert.equal(g.feelings.alone,0);
    assert.equal(g.feelings.reunion,0);
    assert.equal(g.pose.tear,0);assert.equal(g.pose.sad,0);assert.equal(g.pose.open,0);
    until(()=>g.name==='wake',16);
    assert.ok(g.clock-start>=17&&g.clock-start<=24.05);
    assert.ok(g.nextAsk-g.clock>=22);
    assert.deepEqual(events.filter(([k,v])=>k==='say'&&['yawn','sleep','coo'].includes(v)).slice(-3).map(e=>e[1]),['yawn','sleep','coo']);
    until(()=>g.name==='idle',3);
    assert.ok(g.pose.smile>.8&&g.feelings.bored===0);
    assert.equal(g.memory.stars,stars);assert.equal(g.memory.tricks.length,0);
  }
  const quiet=create('pairs');quiet.step(27);
  assert.ok(quiet.g.feelings.fatigue<.12);quiet.g.endGame();
  quiet.step(12);assert.ok(!quiet.g.asleep&&!quiet.g.feelings.tired);
});
test('Crest nods off, springs awake twice and gives up, even when a blink was due',()=>{
  for(const hz of [24,60,120])for(const calm of [false,true]){
    const {g,step,until,events}=create(null,320,568,hz);
    g.memory.calm=calm;g.begin('yawn',{auto:true,side:-1});
    const at=v=>until(()=>g.action.time>=v);
    at(1.89);assert.equal(g.pose.open,0);const nod=g.pose.height;
    g.animator.nextBlink=g.clock+.19;
    at(2.16);assert.ok(g.pose.open>1.04&&g.pose.height>nod+.11);
    assert.ok(g.pose.hands.every(h=>h[1]>-.18));
    at(2.85);assert.equal(g.pose.open,0);
    at(3.08);assert.ok(g.pose.open>.91&&g.pose.open<1);
    at(3.64);assert.ok(g.pose.height<.94&&g.pose.open===0);
    step(.35);assert.ok(g.asleep&&g.pose.open===0);
    assert.equal(events.filter(([k,v])=>k==='clip'&&v==='peep').length,2);
  }
});
test('Crest hugs a favourite based on game choices, remembers it and lets go on waking',()=>{
  const {g,step}=create();
  for(const [mode,toy] of [['pairs','bunny'],['bounce','bunny'],['bubbles','bunny'],['flies','duck'],['echo','duck'],['ball','bear']]){
    g.startGame(mode);g.endGame();g.memory=normalize({...g.memory});
    g.act('nap');step(1.5);assert.equal(g.pose.plush,0);
    step(1);const picking=solveRig(g.pose);
    assert.ok(Math.abs(picking.friend.x)>.93);
    step(2.85);assert.equal(g.pose.toy,toy);assert.equal(g.pose.plush,1);
    const p=solveRig(g.pose);
    assert.ok(Math.abs(p.tilt)<.2&&Math.abs(p.friend.x)<.25);
    for(const {b} of p.arms){
      const q=projectPoint(p,...b);
      const gap=Math.hypot(q.x-p.friend.x,q.y-p.friend.y,q.z-p.friend.z);
      assert.ok(gap<.515&&gap>.22,'toy within the crook of the paw, '+gap);
    }
    g.act('nap');step(.23);assert.ok(g.pose.plush===1&&g.pose.collect<1);
    assert.equal(g.pose.toy,toy);step(.4);assert.equal(g.pose.plush,0);
    step(1.7);
  }
});
test('both heels stay planted on their own side through the reach, cuddle and dream',()=>{
  for(const calm of [false,true])for(const side of [-1,1])for(const auto of [false,true]){
    const {g,frame}=create();
    g.memory.calm=calm;
    const a=g.begin('nap',{side,auto});
    a.dreamAt=5;
    let hugged=false;
    for(let i=0;i<60*11;i++){
      frame();
      if(a.time<1.48)continue;
      const p=solveRig(g.pose);
      assert.ok(Math.abs(p.tilt)<.27,'too much lean at '+a.time);
      for(const [j,[x,y]] of p.feet.entries()){
        assert.ok(Math.abs(x-(j?1:-1)*.84)<.14,'foot slid at '+a.time);
        assert.ok(Math.abs(y-p.footShape[j].height)<.009,'foot lifted at '+a.time);
      }
      if(a.time<3.5)continue;
      assert.ok(Math.abs(p.tilt)<.2&&p.plush===1&&p.collect===1);
      assert.ok(p.friend.y>.308&&p.friend.y<.59,'plush should sit in the lap');
      if(a.time>5&&p.snug>.65)hugged=true;
    }
    assert.ok(hugged,'dream hug');
  }
});
test('menu, snack, lift, song, game and leaving the app defer dozing off',()=>{
  const {g,step,until}=create();g.feelings.exert(1);
  let rail=true,panel=false;
  g.events.controlsVisible=()=>rail;g.events.panel=()=>panel;
  step(10);assert.ok(!g.asleep);
  rail=false;panel=true;step(15);assert.ok(!g.asleep);
  panel=false;
  until(()=>g.name==='yawn',10);
  g.drop(0,2.4);step(2.4);assert.ok(!g.asleep&&g.memory.candies===1);
  until(()=>g.name==='yawn',11);
  g.down(g.x,1.12);g.drag(g.x,2.48);step(5);
  assert.equal(g.name,'lift');g.up(g.x,2.48);step(1);
  g.act('sing');step(8);assert.ok(g.singing);
  g.act('dance');step(12);assert.ok(g.dancing);
  g.startGame('ball');step(11);assert.ok(g.gameActive&&!g.asleep);
  g.endGame();until(()=>g.name==='yawn',11);g.resume(3500);
  step(4);assert.ok(!g.asleep&&g.name!=='yawn');
  until(()=>g.asleep,11);
  g.down(0,1.23);assert.equal(g.name,'wake');
  assert.equal(g.feelings.fatigue,0);step(6);
  assert.ok(!g.asleep&&!g.feelings.tired);
});
test('voluntary sleep resets both clocks and keeps the selected wake-up gesture',()=>{
  const {g,step}=create();
  g.feelings.away(180);g.feelings.exert(1);
  g.act('nap');step(77);
  assert.equal(g.name,'nap');
  assert.equal(g.feelings.fatigue,0);assert.equal(g.feelings.alone,0);
  assert.equal(g.pose.tear,0);assert.equal(g.pose.sad,0);
  g.act('nap');assert.equal(g.feelings.alone,0);step(2.51);
  assert.ok(g.feelings.alone<.81);assert.equal(g.feelings.bored,0);
  assert.ok(g.feelings.fatigue<.02);assert.ok(g.nextAsk>g.clock+19);
  const energy=g.feelings.fatigue;g.resume(36000);
  assert.equal(g.feelings.fatigue,energy);
});
test('a tap during sunset reverses the sky and Crest’s lighting from the same frame',()=>{
  for(const hz of [30,60,120]){
    const {g,frame,step}=create(undefined,360,740,hz);
    g.act('nap');
    const light=[g.night];
    for(let i=0;i<hz;i++){
      frame();
      assert.equal(g.night,g.pose.night);
      assert.ok(g.night>light.at(-1));
      light.push(g.night);
    }
    assert.ok(g.night>.4&&g.night<.6);
    g.down(0,1.23);g.up(0,1.23);
    assert.equal(g.name,'wake');
    for(let i=hz-1;i>=0;i--){
      frame();
      assert.ok(Math.abs(g.night-light[i])<1e-8);
      assert.equal(g.pose.night,g.night);
    }
    step(.25);
    assert.equal(g.night,0);
  }
});
test('Fireflies and naps reach full night and return to the room light',()=>{
  for(const calm of [false,true]){
    const {g,step}=create();
    g.memory.calm=calm;
    const duration=calm?.8:2.2;
    g.dim=.69;
    step(duration);assert.equal(g.night,.69);
    g.startGame('flies');step(duration);assert.equal(g.night,1);
    g.endGame();step(duration);assert.equal(g.night,.69);
    g.act('nap');step(duration);assert.equal(g.night,1);
    g.dim=0;step(duration);assert.equal(g.night,1);
    g.act('nap');step(duration);assert.equal(g.night,0);
  }
});
test('a long quiet visit ends with a peaceful rest, then a fresh idle cycle',()=>{
  const {g,step,until}=create(undefined,390,746,30);
  g.nextPhone=Infinity;
  g.feelings.energySpan=355;
  step(89);assert.ok(g.feelings.bored&&!g.feelings.tired);
  until(()=>g.asleep,30);step(1.3);
  assert.equal(g.feelings.alone,0);assert.equal(g.feelings.tired,false);
  assert.equal(g.pose.sad,0);assert.equal(g.pose.tear,0);assert.equal(g.pose.drips,null);
  until(()=>g.name==='wake',26);step(14);
  assert.ok(!g.feelings.bored&&!g.feelings.tired);
  assert.equal(g.memory.stars,0);assert.equal(g.memory.candies,0);
});

test('Crest notices its reflection and either player can pop the bubble once',()=>{
  for(const [w,h] of phones)for(const byPet of [true,false]){
    const {g,s,p,until,step,frame,tap}=create('bubbles',w,h,30);
    until(()=>p.mirror?.reflection>.87,10);
    const bubble=p.mirror,score=g.score,own=p.owned,shared=p.shared;
    assert.ok(bubble.r>.58&&Math.abs(bubble.x)+bubble.r<=s.half);
    assert.ok(g.pose.gazeX*bubble.dir>.66);
    until(()=>p.mirror.age>1.47,1);
    assert.equal(p.bubbleAt(bubble.x,bubble.y),bubble);
    if(!byPet)tap(bubble.x,bubble.y);
    else until(()=>!p.mirror,2);
    assert.ok(!p.mirror&&!g.bubbles.includes(bubble));
    assert.equal(g.score,score+1);assert.equal(p.owned,own+Number(byPet));
    assert.equal(p.shared,shared+Number(!byPet));
    p.popBubble(bubble,false);frame();assert.equal(g.score,score+1);
    g.endGame();step(.4);assert.equal(g.bubbles.length,0);
  }
  const {g,s,step,tap}=create();
  g.begin('solo',{prop:'bubbles',side:-1});
  step(1.63);const toy=companionToy(g);
  assert.ok(toy.reflection>.97&&Math.abs(toy.x)+toy.size*.5<s.half);
  tap(toy.x,toy.y);assert.equal(g.mode,'bubbles');
});

test('the menu lesson cannot repeat on idle, after a nap or after a first touch',()=>{
  for(const handsOff of [true,false]){
    const {g,step,frame,events}=create();
    g.begin('idle');g.nextEmote=g.nextAsk=100;
    g.showPaw=g.inviting=true;
    let blocked=true;
    g.events.controlsVisible=()=>blocked;
    step(10);assert.equal(g.pawWait,0);
    blocked=false;
    step(29.95);assert.equal(g.pawTime,-1);assert.equal(g.memory.pawKnown,false);
    g.feelings.playtime=32;
    step(.8);assert.ok(g.pawTime>0);assert.ok(g.memory.pawKnown);
    if(!handsOff){
      g.inviting=false;
      g.down(g.shownX,1.1);frame();g.up(g.shownX,1.1);
    }
    step(4.2);assert.equal(g.pawTime,-1);
    g.feelings.attend();
    const count=events.filter(([k])=>k==='step').length;
    g.act('nap');step(2);g.act('nap');step(1.9);
    g.showPaw=true;g.inviting=true;g.nextEmote=g.nextAsk=1e6;
    for(let i=0;i<60*23;i++){frame();assert.equal(g.pawTime,-1)}
    assert.equal(events.filter(([k])=>k==='step').length,count);
  }
});
