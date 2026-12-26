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

// A short code locates a host. Only the guest approved by the host receives
// the media invitation, with a fresh secret sent over the paired data channel.
export class GardenLink{
  constructor(onState,onData,localStream){
    this.onState=onState;this.onData=onData;this.localStream=localStream;
  }
  async start(code=''){
    this.host=!code;
    this.code=code||makeCode();
    this.wait('opening',18000);
    try{
      const {default:Peer}=await import('peerjs');
      if(this.closed)return;
      const options=typeof __TEST__!=='undefined'&&__TEST__&&window.__CREST_PEER_OPTIONS__||{secure:true};
      const peer=this.peer=new Peer(this.host?address(this.code):'crest-pal-'+makeCode(16),options);
      peer.on('error',e=>{
        if(this.closed||this.state==='live'&&['network','socket-error','socket-closed','disconnected'].includes(e.type))return;
        this.end(e.type==='peer-unavailable'?'missing':'failed');
      });
      peer.on('open',()=>{
        if(this.closed)return;
        if(this.host)this.wait('code',180000);
        else{
          this.wait('joining',20000);
          this.attach(peer.connect(address(code),{reliable:true,serialization:'json',metadata:{protocol}}));
        }
      });
      peer.on('connection',dc=>{
        if(this.state!=='code'||!this.host||this.data||!isGuest(dc.peer)||dc.metadata?.protocol!==protocol){
          dc.close();return;
        }
        this.wait('joining',18000);
        this.attach(dc);
      });
      peer.on('call',call=>{
        if(this.closed||this.host||this.media||this.state!=='sharing'||call.peer!==address(code)
            ||!this.secret||call.metadata?.secret!==this.secret){
          call.close();return;
        }
        try{this.listen(call);call.answer(this.localStream())}catch{this.end('failed')}
      });
      peer.on('disconnected',()=>{if(!this.closed&&this.state!=='live')this.end('failed')});
    }catch{this.end('failed')}
  }
  wait(state,ms,detail){
    clearTimeout(this.timer);
    this.state=state;
    if(ms)this.timer=setTimeout(()=>this.end(state==='code'||state==='knock'||state==='waiting'?'expired':'failed'),ms);
    this.onState(state,detail);
  }
  attach(dc){
    this.data=dc;
    dc.on('open',()=>{
      if(this.closed||this.host)return;
      this.wait('waiting',65000);
      this.send({event:'knock'});
    });
    dc.on('data',msg=>{
      if(!msg||this.closed||typeof msg.event!=='string')return;
      if(msg.event==='bye'){this.end(msg.declined?'declined':'ended',false);return}
      if(this.host&&this.state==='joining'&&msg.event==='knock'){
        this.secret=makeCode(20);
        this.send({event:'match',secret:this.secret});
        this.wait('knock',60000);
      }else if(!this.host&&this.state==='waiting'&&msg.event==='match'&&/^[A-Z2-9]{20}$/.test(msg.secret)){
        this.secret=msg.secret;
        this.wait('waiting',65000);
      }else if(!this.host&&this.state==='waiting'&&this.secret&&msg.event==='accept'){
        this.wait('sharing',22000);this.send({event:'ready'});
      }else if(this.host&&this.state==='sharing'&&msg.event==='ready'&&!this.media){
        try{this.listen(this.peer.call(dc.peer,this.localStream(),{metadata:{secret:this.secret}}))}
        catch{this.end('failed')}
      }else if(this.state==='live')this.onData(msg);
    });
    dc.on('close',()=>this.end('ended',false));
    dc.on('error',()=>this.end('failed',false));
  }
  allow(){
    if(!this.host||this.state!=='knock'||this.closed)return;
    this.wait('sharing',22000);this.send({event:'accept'});
  }
  listen(media){
    this.media=media;
    media.on('error',()=>this.end('failed'));
    media.on('close',()=>this.end('ended'));
    const connected=()=>{
      if(this.closed||this.state==='live'||!this.incoming?.getAudioTracks().length||
        !this.incoming.getVideoTracks().length||!['connected','completed'].includes(media.peerConnection?.iceConnectionState))return;
      this.wait('live',0,this.incoming);
      // ontrack can precede the answer and ICE candidates. Retire the
      // public code only once the media transport actually works.
      if(!this.closed)this.peer.disconnect();
    };
    media.on('iceStateChanged',connected);
    media.on('stream',stream=>{
      this.incoming=stream;connected();
    });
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
      if(tell&&this.data?.open)setTimeout(()=>peer.destroy(),130);
      else peer.destroy();
    }
    this.onState('closed',reason);
  }
}
