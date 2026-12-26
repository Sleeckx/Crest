import test from 'node:test';
import assert from 'node:assert/strict';
import {Relay,gates,flight,position,goal} from '../src/relay.js';
import {makeCode,readCode,joinBase} from '../src/link.js';
import {seeded} from '../src/math.js';

test('short codes are case insensitive, grouped and URL safe',()=>{
  const keys=new Set();
  for(let i=0;i<1000;i++){
    const code=makeCode();
    assert.match(code,/^[A-HJ-NP-Z2-9]{8}$/);
    assert.equal(readCode(code.slice(0,4).toLowerCase()+' - '+code.slice(4)),code);
    assert.equal(readCode(joinBase+code),code);
    keys.add(code);
  }
  assert.ok(keys.size>990);
  for(const s of ['ABOI1100','',undefined,[],12345,'ABC2345','ABCDEFGH9','https://example.org/#together=ABCD2345',joinBase+'AB2345HH?redirect=xx']){
    assert.equal(readCode(s),'');
  }
});
test('all trajectories stay in bounds and pass the chosen gate at halfway',()=>{
  const random=seeded(916);
  for(let i=0;i<256;i++){
    const stage=i%3,round={stage,start:.08+.84*random(),slow:i%2?.76:1,turn:i,catches:4*stage};
    const phase=random()*52;
    const rings=gates(round,phase);
    for(const g of rings){
      const shot=flight(round,g.x,phase);
      assert.equal(shot.gate.type,g.type);
      assert.ok(Math.abs(position(shot,0)-round.start)<1e-8);
      assert.equal(position(shot,.5),g.x);
      for(let j=0;j<=100;j++){
        const x=position(shot,j/100);
        assert.ok(x>=.07999&&x<=.92001);
      }
    }
  }
});
function pair(){
  const queue=[];
  let now=100;
  const players=[0,1].map(i=>new Relay(i,msg=>queue.push({to:1-i,msg})));
  function flush(){
    while(queue.length){
      const {to,msg}=queue.shift();
      const net=players[to];
      // Deliver each packet twice, with asymmetric delay and clock offset.
      net.receive(msg,now+to*31000+268);
      net.receive(msg,now+to*31000+563);
    }
  }
  const state=r=>[r.score,r.catches,r.energy,r.stage,r.done,r.streak,r.turn,r.choosing,r.used,r.boost,r.radius,r.slow];
  function pass(route,miss=false){
    now+=2300;
    const a=players.find(p=>p.throwing),b=players.find(p=>!p.throwing);
    assert.deepEqual(state(a),state(b));
    const at=now+a.me*31000;
    a.tick(at);
    const ring=gates(a,a.phase).find(g=>g.type===route);
    assert.ok(ring);
    a.move(ring.x,at);
    flush();
    assert.equal(b.launch(now+b.me*31000),false);
    assert.ok(a.launch(at));
    assert.equal(a.launch(at+5),false);
    flush();
    assert.deepEqual(a.shot,b.shot);
    const end=position(a.shot,1);
    const landing=b.launched+b.shot.duration;
    b.move(miss?(end<.5?.92:.08):end,landing-1);
    b.tick(landing-1);flush();
    assert.equal(a.turn,b.turn);
    b.tick(landing);now+=a.shot.duration+459;
    flush();
    assert.deepEqual(state(a),state(b));
    assert.equal(b.result.ok,!miss);
    assert.equal(b.result.perfect,!miss);
    assert.equal(a.throwing,false);
    assert.equal(b.throwing,true);
  }
  function choose(power){
    const who=players[0].choosing;
    assert.ok([0,1].includes(who));
    players[1-who].pick(power);
    assert.equal(players[0].choosing,who);
    players[who].pick(power);flush();
    assert.deepEqual(state(players[0]),state(players[1]));
  }
  return {players,pass,choose};
}
test('real turns survive unequal latency, repeated messages and both shared upgrades',()=>{
  const {players:[a,b],pass,choose}=pair();
  for(let i=0;i<4;i++)pass('star');
  assert.equal(a.stage,1);assert.equal(b.choosing,1);
  choose('basket');assert.ok(a.radius>.142);
  pass('gold',true);assert.equal(b.energy,2);
  pass('heart');assert.equal(a.energy,3);
  assert.equal(b.streak,1);
  const gold=a.score;pass('gold');assert.ok(a.score-gold>200);
  pass('heart');pass('gold');assert.equal(b.stage,2);assert.equal(b.choosing,0);
  choose('basket');assert.equal(a.choosing,0);
  choose('breeze');assert.ok(b.slow<1);
  for(let i=0;i<4;i++)pass(i%2?'heart':'gold');
  assert.equal(b.catches,goal);assert.equal(a.done,true);assert.equal(a.energy,3);
});
test('both phones lose the last heart and stop together',()=>{
  const {players:[a,b],pass}=pair();
  for(let i=0;i<3;i++)pass('star',true);
  assert.equal(b.done,true);assert.equal(a.score,0);
  assert.equal(b.energy,0);
  assert.ok(!a.launch(1e6)&&!b.launch(1e6));
});
test('a miss through empty sky, false scores, stale turns and bad coordinates cannot count',()=>{
  const r=new Relay(1,()=>{});
  for(const x of [NaN,Infinity,-2,'4',null,1.3]){
    r.receive({kind:'throw',turn:0,phase:0,x},20);
    assert.ok(!r.shot);
  }
  r.receive({kind:'throw',turn:5,phase:0,x:.08},30);
  r.receive({kind:'pick',turn:0,power:'shine'},40);
  r.receive({kind:'catch',turn:0,x:.08},50);
  assert.equal(r.boost,1);
  assert.ok(!r.shot&&!r.score&&!r.turn);
  r.receive({kind:'throw',turn:0,x:.08,phase:0},60);
  r.move(position(r.shot,1),700);
  r.tick(3000);
  assert.equal(r.energy,2);assert.equal(r.catches,0);assert.equal(r.score,0);
  r.receive({kind:'throw',turn:0,x:.5,phase:0},4000);
  assert.ok(!r.shot);
});
