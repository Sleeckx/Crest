import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {seeded} from '../src/math.js';
import {normalize} from '../src/memory.js';
import {phrases} from '../src/chirp.js';
import {chooseFriend,friends} from '../src/friends.js';
import {exchanges,Topics,Conversation} from '../src/conversation.js';
import {PhoneCall} from '../src/phone.js';

test('a different friend answers each time, including after reload and across shuffled rounds',()=>{
  const random=seeded(167),orders=new Set();
  const names=friends.map(f=>f.name);
  let memory=normalize(),last;
  assert.equal(new Set(names).size,6);
  assert.equal(new Set(friends.map(f=>f.pitch)).size,6);
  assert.equal(new Set(friends.map(f=>f.style)).size,6);
  for(let round=0;round<50;round++){
    const order=[];
    for(const _ of names){
      const guest=chooseFriend(memory,random);
      assert.notEqual(guest,last);
      last=guest;order.push(guest.name);
      memory=normalize(JSON.parse(JSON.stringify(memory)));
      assert.equal(memory.called,order.join(' '));
    }
    orders.add(order.join(' '));
    assert.deepEqual(order.sort(),names.slice().sort());
  }
  assert.ok(orders.size>30);
  assert.equal(normalize({called:{}}).called,'');
  assert.equal(normalize({called:'Pip Pip someone Luma'}).called,'Pip Luma');
});

test('all paired alien exchanges have playable syllables, a shared sound and a rising question',()=>{
  assert.equal(exchanges.length,33);
  assert.equal(new Set(exchanges.map(line=>line[0])).size,exchanges.length);
  assert.equal(new Set(exchanges.map(line=>line[1])).size,exchanges.length);
  const known=Object.values(phrases).map(line=>line[2]);
  for(const [question,answer,tone] of exchanges){
    assert.ok(!known.includes(question)&&!known.includes(answer));
    assert.ok(['notice','delight','secret'].includes(tone));
    assert.ok(question.endsWith(' pu')&&!answer.endsWith(' pu'));
    const stem=question.split(' ').slice(0,-1);
    assert.ok(answer.split(' ').some(word=>stem.includes(word)));
    for(const name of (question+' '+answer).split(' '))assert.ok(existsSync('public/sounds/'+name+'.mp3'));
  }
  const topics=new Topics(),random=seeded(9);
  let previous;
  for(let round=0;round<40;round++){
    const ids=new Set();
    for(let i=0;i<exchanges.length;i++){
      const index=topics.draw(random);
      assert.notEqual(index,previous);ids.add(index);previous=index;
    }
    assert.equal(ids.size,exchanges.length);
  }
});

test('each call answers its questions before a giggle or aside, with both friends asking',()=>{
  const topics=new Topics(),questions=new Set();
  for(const guest of friends){
    const call=new PhoneCall(-1,guest,topics);
    const game={
      sound:{say:line=>{spoken.push(line)}},fx:{spawn(){}},animator:{jiggle(){}},
      laughter:{choose:()=>({name:'giggle',pitch:1,gain:1})},shownX:0
    };
    const spoken=[];
    for(let t=0;t<208;t++){
      call.speak(game,call.next);
      assert.ok(Number.isFinite(call.next)&&call.length>0);
      assert.equal(call.guest,guest);
      const line=spoken.at(-1),prev=spoken.at(-2);
      assert.equal(line.remote,t%2===0);
      if(t===0)assert.ok(guest.hello.includes(line.parts.map(p=>p.name).join(' ')));
      if(line.role==='question'){
        questions.add(line.remote);
        assert.equal(line.parts.at(-1).name,'pu');
        assert.equal(line.parts.map(p=>p.name).join(' '),exchanges[line.exchange][0]);
      }
      if(prev?.role==='question'||line.role==='answer'){
        assert.equal(prev?.role,'question');assert.equal(line.role,'answer');
        assert.equal(line.exchange,prev.exchange);
        assert.equal(line.parts.map(p=>p.name).join(' '),exchanges[line.exchange][1]);
      }
      assert.ok(line.parts.every(p=>Number.isFinite(p.pitch+p.wide+p.gain+p.pause)));
    }
    assert.ok(spoken.some(line=>line.tone==='laugh'));
  }
  assert.equal(questions.size,2);
  const first=new Conversation(topics);
  first.next(0,friends[0]);first.next(2,friends[0]);
  const next=new Conversation(topics);
  assert.equal(next.next(0,friends[1]).role,undefined);
  assert.equal(next.pending,null);
});
