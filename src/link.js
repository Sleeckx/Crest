import {connectionOptions} from './ice.js';

// Only explicit invitations use the rendezvous service. No IDs are persisted.
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const joinBase='https://sleeckx.github.io/Crest/#together=';
export function makeCode(length=8){
  return Array.from(crypto.getRandomValues(new Uint8Array(length)),n=>alphabet[n&31]).join('');
}
export function readCode(value){
  if(typeof value!=='string')return '';
  const text=value.trim();
  const code=(text.startsWith(joinBase)?text.slice(joinBase.length):text).toUpperCase().replace(/[\s-]/g,'');
  return code.length===8&&[...code].every(c=>alphabet.includes(c))?code:'';
}
const address=code=>'crest-garden-'+code;
const protocol='together-1';
const isGuest=id=>/^crest-pal-[A-Z2-9]{16}$/.test(id);
const inviteTime=180000,directTime=4800,relayTime=24000;

// The host keeps the original QR code until approval or expiry. The guest
// owns the retry timer so two phones never try to redial simultaneously.
export class GardenLink{
  constructor(onState,onData,localStream){
    this.onState=onState;this.onData=onData;this.localStream=localStream;
  }
  async start(code=''){
    this.host=!code;
    this.code=code||makeCode();
    this.wait('opening',18000);
    try{
      const [{default:Peer},options]=await Promise.all([import('peerjs'),connectionOptions()]);
      if(this.closed)return;
      this.options=options;
      const peer=this.peer=new Peer(this.host?address(this.code):'crest-pal-'+makeCode(16),options.peer);
      peer.on('error',e=>{
        if(this.closed||this.state==='live')return;
        if(e.type==='peer-unavailable'){
          if(!this.host)this.end('missing');
          else if(this.state==='joining')this.showCode('retry');
          return;
        }
        // A single ICE candidate may be unusable (e.g. IPv6 or mDNS).
        // Let ICE try the remaining candidates until the stage deadline.
        if(e.type==='webrtc')return;
        this.end('signal');
      });
      peer.on('open',()=>{
        if(this.closed)return;
        if(this.host){
          this.expires=Date.now()+inviteTime;
          this.showCode();
        }else this.dial(false);
      });
      peer.on('connection',dc=>this.incomingData(dc));
      peer.on('call',call=>{
        if(this.closed||this.host||this.media||this.state!=='sharing'||call.peer!==address(code)
            ||!this.secret||call.metadata?.secret!==this.secret||!!call.metadata.retry!==this.retryMedia){
          call.close();return;
        }
        try{this.listen(call);call.answer(this.outgoing())}catch{this.end('media')}
      });
      peer.on('disconnected',()=>{if(!this.closed&&this.state!=='live')this.end('signal')});
    }catch{this.end('signal')}
  }
  wait(state,ms,detail){
    clearTimeout(this.timer);
    this.state=state;
    if(ms)this.timer=setTimeout(()=>this.timeout(),ms);
    this.onState(state,detail);
  }
  timeout(){
    if(this.closed)return;
    if(this.state==='joining'){this.joinFailed();return}
    if(this.state==='sharing'){this.mediaFailed();return}
    this.end(this.state==='opening'?'signal':'expired');
  }
  showCode(detail){
    const time=this.expires-Date.now();
    if(time<=0){this.end('expired');return}
    this.releaseData();
    this.route(false);
    this.secret=null;
    this.wait('code',time,detail);
  }
  releaseData(){
    const dc=this.data;
    this.data=null;
    dc?.close();
  }
  route(retry){
    this.relay=retry;
    this.peer.options.config=retry?this.options.retry:this.options.direct;
  }
  dial(retry){
    this.releaseData();
    this.route(retry);
    this.wait('joining',retry?relayTime:directTime,retry?'relay':'direct');
    try{
      this.attach(this.peer.connect(address(this.code),{
        reliable:true,serialization:'json',metadata:{protocol,retry}
      }));
    }catch{this.joinFailed()}
  }
  incomingData(dc){
    const retry=dc.metadata?.retry===true;
    const redial=this.state==='joining'&&this.data?.peer===dc.peer&&retry&&!this.relay;
    if(this.closed||!this.host||(!redial&&this.state!=='code')||!isGuest(dc.peer)||dc.metadata?.protocol!==protocol){
      dc.close();return;
    }
    if(Date.now()>=this.expires){dc.close();this.end('expired');return}
    this.releaseData();
    this.route(retry);
    // PeerJS constructs an incoming PC before emitting 'connection'. Change
    // this specific PC too, before its asynchronous answer gathers candidates.
    try{dc.peerConnection.setConfiguration(this.peer.options.config)}
    catch{dc.close();this.showCode('retry');return}
    this.wait('joining',(retry?relayTime:directTime)+2600,retry?'relay':'direct');
    this.attach(dc);
  }
  joinFailed(){
    if(this.host)this.showCode('retry');
    else if(!this.relay)this.dial(true);
    else this.end('route');
  }
  attach(dc){
    this.data=dc;
    const current=()=>!this.closed&&this.data===dc;
    dc.on('open',()=>{
      if(!current()||this.host)return;
      this.wait('waiting',65000);
      this.send({event:'knock',retryMedia:true});
    });
    dc.on('data',msg=>{
      if(!current()||!msg||typeof msg.event!=='string')return;
      if(msg.event==='bye'){this.end(msg.declined?'declined':'ended',false);return}
      if(this.host&&this.state==='joining'&&msg.event==='knock'){
        this.secret=makeCode(20);
        this.canRetry=msg.retryMedia===true;
        this.send({event:'match',secret:this.secret,retryMedia:true});
        this.wait('knock',60000);
      }else if(!this.host&&this.state==='waiting'&&msg.event==='match'&&/^[A-Z2-9]{20}$/.test(msg.secret)){
        this.secret=msg.secret;
        this.canRetry=msg.retryMedia===true;
        this.wait('waiting',65000);
      }else if(!this.host&&this.state==='waiting'&&this.secret&&msg.event==='accept'){
        this.share(false);
      }else if(this.state==='sharing'){
        if(msg.event==='retryMedia'&&this.canRetry&&!this.relay)this.share(true);
        else if(this.host&&msg.event==='ready'&&!!msg.retry===this.retryMedia&&!this.media){
          try{this.listen(this.peer.call(dc.peer,this.outgoing(),{metadata:{secret:this.secret,retry:this.retryMedia}}))}
          catch{this.end('media')}
        }else if(msg.event==='streaming'&&!!msg.retry===this.retryMedia){
          this.remoteReady=true;
          this.connected();
        }
      }else if(this.state==='live')this.onData(msg);
    });
    const lost=()=>{
      if(!current())return;
      if(this.state==='joining')this.joinFailed();
      else this.end('ended',false);
    };
    dc.on('close',lost);
    dc.on('error',lost);
  }
  allow(){
    if(!this.host||this.state!=='knock'||this.closed)return;
    this.send({event:'accept'});this.share(false);
  }
  outgoing(){return this.local??=this.localStream()}
  share(retry){
    if(this.closed)return;
    this.requested=false;
    this.retryMedia=retry;
    this.releaseMedia();
    if(retry)this.route(true);
    this.wait('sharing',this.relay||!this.canRetry?relayTime:8000,this.relay?'relay':'direct');
    if(this.host){
      if(retry)this.send({event:'retryMedia'});
    }else this.send({event:'ready',retry});
  }
  mediaFailed(){
    if(this.closed)return;
    if(this.state==='sharing'&&this.canRetry&&!this.relay){
      if(this.host)this.share(true);
      else{
        // The host creates the replacement call. Keep the approved data
        // channel and the same game-only tracks during the handover.
        if(!this.requested){
          this.requested=true;
          this.releaseMedia();
          this.wait('sharing',6000,'relay');
          this.send({event:'retryMedia'});return;
        }
        this.end('media');
      }
    }else this.end('media');
  }
  releaseMedia(){
    const old=this.media;
    this.media=null;this.incoming=null;this.remoteReady=this.localReady=false;
    old?.close();
  }
  listen(media){
    this.media=media;
    const current=()=>!this.closed&&this.media===media;
    const fail=()=>{if(current())this.mediaFailed()};
    media.on('error',fail);media.on('close',fail);
    media.on('iceStateChanged',()=>{if(current())this.connected()});
    media.on('stream',stream=>{
      if(!current())return;
      this.incoming=stream;this.connected();
    });
  }
  connected(){
    if(this.closed||this.state!=='sharing'||!this.incoming?.getAudioTracks().length||
        !this.incoming.getVideoTracks().length||!['connected','completed'].includes(this.media?.peerConnection?.iceConnectionState))return;
    // Keep signalling until both ends have media, including late TURN
    // candidates. Older builds don't acknowledge this step.
    if(this.canRetry&&!this.localReady){
      this.localReady=true;
      this.send({event:'streaming',retry:this.retryMedia});
    }
    if(this.closed||this.canRetry&&!this.remoteReady)return;
    this.wait('live',0,this.incoming);
    if(!this.closed)this.peer.disconnect();
  }
  send(data){
    if(!this.data?.open||this.closed)return;
    try{this.data.send(data)}catch{this.end('failed',false)}
  }
  end(reason='ended',tell=true){
    if(this.closed)return;
    this.closed=true;
    clearTimeout(this.timer);
    if(tell&&this.data?.open){
      try{this.data.send({event:'bye',declined:reason==='declined'})}catch{}
    }
    const peer=this.peer;
    // Give the final packet a chance to flush. The owner stops its tracks
    // synchronously in onState, even if the remote device disappears.
    if(peer){
      const retire=()=>{this.releaseMedia();this.releaseData();peer.destroy()};
      if(tell&&this.data?.open)setTimeout(retire,130);
      else retire();
    }
    this.onState('closed',reason);
  }
}
