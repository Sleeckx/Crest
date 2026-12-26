import test from 'node:test';
import assert from 'node:assert/strict';
import {GardenLink} from '../src/site-link.js';
import {decodePacket,identity} from '../src/garden-packet.js';

const linkFactory=()=>{
  const history=[],captures=[],events=[];
  const link=new GardenLink((...args)=>history.push(args),m=>events.push(m),()=>{
    captures.push(true);throw Error('capture should not run');
  });
  // This suite drives the invitation state machine without network calls.
  link.discard=decline=>history.push(['cleanup',decline]);
  return {link,history,captures,events};
};

test('a guest must be accepted before either garden or device starts sharing',async()=>{
  const {link,captures,history}=linkFactory();
  const host=await identity('ABCD2345',true);
  link.attempt=async op=>{assert.equal(op,'join');return {state:1,key:host.key}};
  link.poll=()=>{};
  await link.start('ABCD2345');
  assert.equal(link.state,'waiting');
  assert.equal(link.secret,(await host.agree(link.identity.key)).check);
  await link.allow();
  assert.equal(captures.length,0);
  assert.equal(history.at(-1)[0],'waiting');
  link.end('cancel');
});

test('host holds a three-minute code, binds approval to the accepted guest and honours decline',async()=>{
  const {link,captures,history}=linkFactory();
  const now=Date.now();
  link.poll=()=>{};
  link.attempt=async (op,{key})=>{assert.equal(op,'open');assert.equal(key,link.identity.key);return {state:0}};
  await link.start();
  assert.match(link.code,/^[A-HJ-NP-Z2-9]{8}$/);
  assert.ok(link.expires>=now+180000&&link.expires<=Date.now()+180000);
  assert.equal(link.state,'code');
  await link.allow();
  assert.equal(captures.length,0);
  const guest=await identity(link.code,false);
  await link.match(guest.key);
  assert.equal(link.state,'knock');
  assert.equal(link.secret,(await guest.agree(link.identity.key)).check);
  link.end('declined');
  assert.deepEqual(history.slice(-2),[['cleanup',true],['closed','declined']]);
  assert.equal(captures.length,0);
});

test('only the checked key can be approved, and double taps cannot start a second call',async()=>{
  const {link}=linkFactory();
  const guest=await identity('ABCD2345',false);
  link.host=true;link.identity=await identity('ABCD2345',true);
  await link.match(guest.key);
  let count=0;
  link.attempt=async(op,body)=>{
    count++;
    assert.equal(op,'allow');assert.equal(body.key,guest.key);
  };
  link.begin=()=>{link.wait('live',0)};
  await Promise.all([link.allow(),link.allow()]);
  assert.equal(count,1);
  assert.equal(link.state,'live');
  link.end();
});

test('an expired or unavailable code never opens a stream',async()=>{
  for(const [status,reason] of [[404,'missing'],[503,'signal']]){
    const {link,captures,history}=linkFactory();
    link.attempt=async()=>{throw {status}};
    await link.start('ABCD2345');
    assert.equal(link.closed,true);
    assert.deepEqual(history.at(-1),['closed',reason]);
    assert.deepEqual(captures,[]);
  }
});

test('healthy direct calls upload no game actions or frames, and refresh a private lease only',()=>{
  const {link,events}=linkFactory();
  const sent=[];
  const rtc=link.rtc={tracks:'stream',send:m=>sent.push(m),close(){}};
  link.directLive(rtc);
  link.send({event:'invite',id:'ABCD2345'});
  assert.equal(sent[0].batch.list[0][1].event,'invite');
  assert.deepEqual(decodePacket(link.batch()),{messages:{direct:true},audio:[],video:[]});
  link.receive({ack:1,list:[[1,{event:'yes',id:'ABCD2345'}]]});
  assert.equal(events.at(-1).event,'yes');
  assert.equal(link.orders.pending.length,0);
  link.end();
  assert.deepEqual(sent.at(-1),{end:true});
});

test('late approvals, streams and duplicate hangups cannot revive a closed call',async()=>{
  const {link,history,captures}=linkFactory();
  const rtc=link.rtc={tracks:'stream',close(){}};
  link.end('cancel');
  link.directLive(rtc);link.useRelay();link.begin();link.end();
  assert.deepEqual(captures,[]);
  assert.equal(history.filter(([state])=>state==='live').length,0);
  assert.equal(history.filter(([state])=>state==='closed').length,1);
});
