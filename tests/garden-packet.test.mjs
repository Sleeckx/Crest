import test from 'node:test';
import assert from 'node:assert/strict';
import {identity,Orders,encodePacket,decodePacket} from '../src/garden-packet.js';
import {GardenLink} from '../src/site-link.js';

test('room matches on the two devices, each has its own token, keys are fresh and the check agrees',async()=>{
  const [a,b,c]=await Promise.all([identity('ABCD2345',true),identity('ABCD2345',false),identity('ABCD2345',false)]);
  assert.equal(a.room,b.room);
  assert.notEqual(a.token,b.token);
  assert.notEqual(b.key,c.key);
  const x=await a.agree(b.key),y=await b.agree(a.key),z=await c.agree(a.key);
  assert.match(x.check,/^[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(x.check,y.check);
  const data=crypto.getRandomValues(new Uint8Array(1024));
  const packet=await x.seal(8,data);
  assert.deepEqual(await y.open(8,packet),data);
  assert.deepEqual(await x.open(8,await y.seal(8,data)),data);
  await assert.rejects(z.open(8,packet));
  await assert.rejects(x.open(8,packet));
  await assert.rejects(y.open(9,packet));
  await assert.rejects(x.open(8,new Uint8Array(52)));
  await assert.rejects(a.agree(a.key));
});

test('lost and duplicate garden updates preserve throw, catch and upgrade order',()=>{
  const x=new Orders(),y=new Orders(),result=[];
  const data=kind=>({event:'relay',kind,id:'ABCD2345'});
  x.send(data('throw'));
  x.write(); // missed
  x.send(data('catch'));
  const r=x.write();
  y.read(r,m=>result.push(m.kind));y.read(r,m=>result.push(m.kind));
  x.send(data('pick'));
  const s=x.write();
  y.read(s,m=>result.push(m.kind));
  assert.deepEqual(result,['throw','catch','pick']);
  x.read(y.write(),()=>assert.fail());
  assert.equal(x.pending.length,0);
  for(let i=0;i<250;i++)x.send({...data('move'),x:i});
  const m=x.write();assert.equal(m.move.x,249);assert.equal(m.list.length,0);
  assert.equal(x.write().move,null);
  assert.throws(()=>x.read({ack:100,list:[]},()=>{}));
});

test('garden envelope handles binary data, silent frames and short, oversized or trailing records',()=>{
  const messages={ack:8,seen:3,list:[[9,{event:'yes',id:'Q234ABCD'}]]};
  const audio=[{data:new Uint8Array([0,5,255]),id:5}];
  const video=[{data:new Uint8Array(8192).fill(128),id:3,key:true,time:1666777}];
  const data=encodePacket(messages,audio,video);
  const d=decodePacket(data);
  assert.deepEqual(d.messages,messages);
  assert.deepEqual(d.video,video);
  assert.deepEqual(d.audio[0].data,audio[0].data);
  assert.deepEqual(decodePacket(encodePacket(messages,[],[])),{messages,audio:[],video:[]});
  assert.throws(()=>decodePacket(data.subarray(0,data.length-1)));
  assert.throws(()=>decodePacket(new Uint8Array([...data,1])));
  assert.throws(()=>encodePacket({},[],[{id:1,data:new Uint8Array(65536)}]));
});

test('cancelled approval never captures media, even after a late success',async()=>{
  let done,opens=0;
  const states=[];
  const link=new GardenLink(s=>states.push(s),()=>{},()=>opens++);
  link.host=true;link.state='knock';link.partner='guest key';
  link.attempt=()=>new Promise(resolve=>{done=resolve});
  const pending=link.allow();
  link.end('cancel');done({state:2});await pending;
  assert.equal(opens,0);
  assert.deepEqual(states,['sharing','closed']);
});
