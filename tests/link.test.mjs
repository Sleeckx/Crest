import test from 'node:test';
import {EventEmitter} from 'node:events';
import assert from 'node:assert/strict';
import {GardenLink} from '../src/link.js';
import {connectionOptions} from '../src/ice.js';

const guest='crest-pal-ABCDEF23456789GH';
function channel(peer=guest,retry=false){
  const c=new EventEmitter();
  Object.assign(c,{
    peer,open:false,metadata:{protocol:'together-1',retry},sent:[],
    peerConnection:{setConfiguration(options){this.config=options},iceConnectionState:'checking'},
    close(){this.open=false;this.closed=true;this.emit('close')},
    send(msg){this.sent.push(msg)}
  });
  return c;
}
function setup(t,host){
  const history=[],captures=[];
  const link=new GardenLink((...args)=>history.push(args),()=>{},()=>{
    const stream={getAudioTracks:()=>[{}],getVideoTracks:()=>[{}]};
    captures.push(stream);
    return stream;
  });
  link.host=host;
  link.code='ABCD2345';
  link.options={direct:{iceServers:[]},retry:{iceServers:[{}]}};
  link.peer={options:{},connect:(id,meta)=>channel(id,meta.metadata.retry),call:()=>channel(),
    disconnect(){this.disconnected=true},destroy(){this.destroyed=true}};
  if(host){link.expires=Date.now()+180000;link.showCode()}
  else link.dial(false);
  t.after(()=>link.end('cancel',false));
  return {link,history,captures};
}

test('direct calls skip TURN and each retry gets short-lived Open Relay credentials',async()=>{
  const a=await connectionOptions(),b=await connectionOptions();
  assert.equal(a.peer.config,a.direct);
  assert.ok(a.direct.iceServers.flatMap(s=>s.urls).every(s=>s.startsWith('stun:')));
  const relay=a.retry.iceServers.at(-1);
  assert.ok(relay.urls.every(url=>url.includes('staticauth.openrelay.metered.ca:')));
  assert.ok(relay.urls.some(url=>url.endsWith('transport=udp')));
  assert.ok(relay.urls.some(url=>url.startsWith('turn:')&&url.endsWith('transport=tcp')));
  assert.ok(relay.urls.some(url=>url.startsWith('turns:')&&url.endsWith(':443?transport=tcp')));
  const ttl=Number(relay.username.split(':')[0])-Date.now()/1000;
  assert.ok(ttl>0&&ttl<=21600);
  assert.notEqual(relay.username,b.retry.iceServers.at(-1).username);
  assert.equal(atob(relay.credential).length,20);
});

test('one guest retries once, ignores the superseded connection and reports a route failure',t=>{
  const {link,history,captures}=setup(t,false);
  const old=link.data;
  link.timeout();
  assert.ok(old.closed);
  assert.equal(link.peer.options.config,link.options.retry);
  assert.equal(link.data.metadata.retry,true);
  old.emit('open');old.emit('error',new Error('stale'));old.emit('data',{event:'bye'});
  assert.equal(link.state,'joining');
  link.timeout();
  assert.deepEqual(history,[['joining','direct'],['joining','relay'],['closed','route']]);
  assert.ok(link.peer.destroyed);
  assert.equal(captures.length,0);
});

test('host only accepts the current guest’s retry, keeps the code and respects its original expiry',t=>{
  const {link,history,captures}=setup(t,true);
  const expires=link.expires;
  const direct=channel(),retry=channel(guest,true),stranger=channel(guest.replace('GH','AA'),true);
  link.incomingData(direct);
  link.incomingData(stranger);
  assert.ok(stranger.closed);
  assert.equal(link.data,direct);
  link.incomingData(retry);
  assert.ok(direct.closed);
  assert.equal(retry.peerConnection.config,link.options.retry);
  direct.emit('data',{event:'knock'});
  assert.equal(link.state,'joining');
  link.timeout();
  assert.deepEqual(history.at(-1),['code','retry']);
  assert.ok(retry.closed);
  assert.equal(link.peer.options.config,link.options.direct);
  assert.equal(link.code,'ABCD2345');
  assert.equal(link.expires,expires);
  link.expires=Date.now()-1;
  link.incomingData(channel());
  assert.deepEqual(history.at(-1),['closed','expired']);
  assert.equal(captures.length,0);
});

test('host approval is required and media retry preserves the game stream until both sides are ready',t=>{
  const {link,captures}=setup(t,true);
  const dc=channel();dc.open=true;
  link.incomingData(dc);
  dc.emit('data',{event:'knock',retryMedia:true});
  dc.emit('data',{event:'ready'});
  const replacement=channel(guest,true);
  link.incomingData(replacement);
  assert.ok(replacement.closed);
  assert.equal(link.state,'knock');
  assert.equal(captures.length,0);
  link.allow();
  dc.emit('data',{event:'ready'});
  const old=link.media;
  link.timeout();
  assert.ok(old.closed);
  assert.equal(link.state,'sharing');
  assert.deepEqual(dc.sent.at(-1),{event:'retryMedia'});
  dc.emit('data',{event:'ready',retry:true});
  assert.equal(captures.length,1);
  old.emit('stream',captures[0]);
  assert.equal(link.incoming,null);
  link.media.emit('stream',captures[0]);
  link.media.peerConnection.iceConnectionState='connected';
  link.media.emit('iceStateChanged');
  assert.deepEqual(dc.sent.at(-1),{event:'streaming',retry:true});
  dc.emit('data',{event:'streaming',retry:false});
  assert.equal(link.state,'sharing');
  assert.ok(!link.peer.disconnected);
  dc.emit('data',{event:'streaming',retry:true});
  assert.equal(link.state,'live');
  assert.ok(link.peer.disconnected);
});

test('duplicate media error and close cannot cancel the guest’s pending retry',t=>{
  const {link}=setup(t,false);
  const dc=link.data;dc.open=true;dc.emit('open');
  dc.emit('data',{event:'match',secret:'A'.repeat(20),retryMedia:true});
  dc.emit('data',{event:'accept'});
  const old=channel();
  link.listen(old);
  old.emit('error',new Error('first path failed'));
  old.emit('close');
  assert.equal(link.state,'sharing');
  assert.equal(dc.sent.filter(m=>m.event==='retryMedia').length,1);
  assert.ok(!link.closed);
  dc.emit('data',{event:'retryMedia'});
  assert.equal(link.peer.options.config,link.options.retry);
  assert.deepEqual(dc.sent.at(-1),{event:'ready',retry:true});
});

test('a cancelled join cannot reopen on a late event',t=>{
  const {link,history}=setup(t,false),dc=link.data;
  link.end('cancel',false);
  dc.emit('open');dc.emit('data',{event:'accept'});link.timeout();
  assert.deepEqual(history,[['joining','direct'],['closed','cancel']]);
  assert.equal(link.data,null);
  assert.ok(link.peer.destroyed);
});
