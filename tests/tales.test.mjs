import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {seeded} from '../src/math.js';
import {Chatter,phrases,inflect,laughs} from '../src/chirp.js';
import {exchanges,Topics,Conversation} from '../src/conversation.js';
import {exchangesAtHome} from '../src/tales.js';
import {planRemark} from '../src/remarks.js';
import {friends} from '../src/friends.js';
import {garden,checkPose} from './garden-fixture.mjs';

const widths={li:.69,ku:.63,ba:1.04,mri:.79,pa:.93,ru:.63};
const names=Object.keys(widths);
const text=parts=>parts.map(p=>p.name).join(' ');
const received=Object.values(phrases).map(line=>line[2]);
const pool=c=>Object.values(c.lines).flatMap(lines=>lines.words);
const all=pool(new Chatter());

test('fifty new sentences are distinct in the garden and remain outside the phrasebook',()=>{
  assert.equal(new Set(all).size,66);
  const uses=Object.fromEntries(names.map(v=>[v,0]));
  let newCount=0;
  for(const sentence of all){
    assert.ok(!received.includes(sentence));
    const words=sentence.split(' '),added=words.filter(v=>names.includes(v));
    if(added.length)newCount++;
    assert.ok(added.length<=2);assert.ok(words.length===3||words.length===4);
    for(const word of added)uses[word]++;
  }
  assert.equal(newCount,50);
  for(const name of names)assert.ok(uses[name]>=6,name+' needs more than a token appearance');
  for(const sentence of received)assert.ok(!sentence.split(' ').some(id=>names.includes(id)));
});
test('all six extra vowel shapes have local audio and the intended lip width',()=>{
  const heard=new Set(),c=new Chatter();
  for(const [tone,lines] of Object.entries(c.lines))for(const sentence of lines.words){
    const {parts}=inflect(sentence,tone,seeded(10));
    for(const p of parts){
      assert.ok(existsSync('public/sounds/'+p.name+'.mp3'),p.name);
      if(!names.includes(p.name))continue;
      const gain=p.name==='mri'?1.1:p.name==='ru'?1.21:1;
      assert.equal(p.wide,widths[p.name]);assert.ok(p.gain>=.842*gain&&p.gain<=gain);
      heard.add(p.name);
    }
  }
  assert.equal(heard.size,6);
});
for(const aside of [false,true]){
  const mode=aside?'phone aside':'garden';
  test(mode+' cycles through all lines, including across round boundaries',()=>{
    for(const random of [seeded(940),()=>0,()=>.999999]){
      const c=new Chatter({aside}),total=pool(c).length,heard=new Set(),recent=[],tones=[];
      for(let i=0;i<total*16;i++){
        const turn=c.choose(random),line=text(turn.parts);
        assert.ok(!recent.slice(-8).includes(line),line);
        assert.ok(!tones.slice(aside?-1:-2).includes(turn.tone),turn.tone);
        if(aside)assert.notEqual(turn.tone,'curious');
        recent.push(line);tones.push(turn.tone);
        if(i<68)heard.add(line);
      }
      assert.equal(heard.size,total);
    }
  });
  test(mode+' varies stress and breathing while preserving each ending',()=>{
    const c=new Chatter({aside});
    let accentMoved=0;
    for(const [tone,lines] of Object.entries(c.lines))for(const sentence of lines.words){
      const samples=[()=>0,()=>.99999,seeded(954)].map(random=>inflect(sentence,tone,random).parts);
      const [early,late]=samples;
      if(early.findIndex(p=>p.pause>0)!==late.findIndex(p=>p.pause>0))accentMoved++;
      assert.notEqual(early[0].pitch,late[0].pitch);
      for(const parts of samples){
        assert.ok(parts.some(p=>p.pause>.03));
        assert.ok(parts.every(p=>p.pause>=-.02&&p.pause<.21&&p.wide>=.5&&p.wide<=1.06&&p.gain>.5&&p.gain<1.339));
        if(tone==='curious'){
          assert.equal(parts.at(-1).name,'pu');
          assert.ok(parts.at(-1).pitch>parts.at(-2).pitch);
          assert.ok(parts.at(-2).pause>.072);
        }else assert.notEqual(parts.at(-1).name,'pu');
      }
    }
    assert.ok(accentMoved>14);
  });
}
test('new questions share a sound with the answer and never overlap an unpaired aside',()=>{
  assert.equal(exchangesAtHome.length,13);
  const asides=pool(new Chatter({aside:true}));
  const lines=exchanges.flatMap(([q,a])=>[q,a]);
  assert.equal(new Set(lines).size,66);
  for(const [q,a,tone] of exchangesAtHome){
    assert.ok(all.includes(q)&&all.includes(a));
    const root=q.split(' ').slice(0,-1);
    assert.ok(a.split(' ').some(part=>root.includes(part)));
    assert.ok(['notice','delight','secret'].includes(tone));
  }
  for(const line of lines)assert.ok(!asides.includes(line),line);
});
test('a topic never repeats within four exchanges, even at a shuffle boundary',()=>{
  for(const random of [seeded(101),()=>0,()=>.999999]){
    const topics=new Topics(),last=[];
    for(let i=0;i<33*60;i++){
      const n=topics.draw(random);assert.ok(!last.includes(n)&&n>=0&&n<33);
      last.unshift(n);last.length=4;
    }
  }
});
test('all six friends can ask and answer the expanded lines without clipping the end',()=>{
  for(const guest of friends){
    const c=new Conversation(new Topics()),heard=new Set();
    let pending;
    for(let count=0;count<170;count++){
      const line=c.next(count,guest);
      if(line.role==='question'){pending=line.exchange;heard.add(pending)}
      else if(line.role==='answer'){assert.equal(line.exchange,pending);pending=undefined}
      else assert.equal(pending,undefined);
      for(const part of line.parts){
        const pitch=part.pitch*guest.pitch;
        assert.ok(pitch>.66&&pitch<1.9);assert.ok(part.pause+guest.pause<.3);
      }
    }
    assert.equal(heard.size,33);
  }
});
test('every line can play through expressive poses, with the player able to interrupt',()=>{
  const {g,step,events}=garden({hz:24,settings:{hat:'glasses'}});
  for(const [tone,lines] of Object.entries(g.chatter.lines))for(const sentence of lines.words){
    const a=g.begin('chat',{line:inflect(sentence,tone,seeded(45)),auto:true});
    step(.8);assert.equal(g.name,'chat');assert.ok(a.thought);
    checkPose(g.pose);
    g.down(0,1.08);assert.equal(g.name,'press');g.up(0,1.08,true);
    assert.equal(g.name,'idle');checkPose(g.pose);step(.22);
  }
  assert.equal(events.filter(([k,v])=>k==='say'&&v?.parts).length,66);
});
test('every excited opening still sounds different after an interrupted word',()=>{
  const starts=new Set(),{g}=garden();
  for(const words of g.chatter.lines.delight.words){
    const opening=words.split(' ').slice(0,2).join(' ');
    assert.ok(!starts.has(opening));starts.add(opening);
    for(const giggle of [true,false]){
      g.chatter.joke=!giggle;
      const a={line:inflect(words,'delight',seeded(38))};
      planRemark(g,a,seeded(19));const p=a.line.parts;
      assert.equal(text(p.slice(0,2)),opening);
      if(giggle){assert.ok(laughs[p.at(-1).name]&&p.at(-1).laugh);assert.equal(p.length,4)}
      else{
        assert.equal(p[1].name,p[2].name);assert.equal(p[2].name,p[3].name);
        assert.notEqual(p[3].name,p[4].name);assert.equal(p.length,5);
      }
    }
  }
  assert.equal(starts.size,16);
});
