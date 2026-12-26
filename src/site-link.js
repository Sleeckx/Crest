import {makeCode} from './link.js';
import {identity,Orders,encodePacket,decodePacket} from './garden-packet.js';
import {GardenCodec} from './garden-codec.js';
import {GardenRTC} from './garden-rtc.js';

const endpoint='https://crest-together.sharplatch9.chatgpt.site/v1/';
const config={method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const fatal=r=>[400,403,404,409,410,413,415].includes(r?.status);
const apiError=status=>Object.assign(Error('Together service unavailable'),{status});

// A private token per phone controls its own mailbox. No room ID, token or
// garden data is included in a URL, a cookie, a saved game or a service cache.
export class GardenLink{
  constructor(onState,onData,localStream,audio){
    this.onState=onState;this.onData=onData;this.localStream=localStream;this.audio=audio;
    this.orders=new Orders();this.cancel=new AbortController();
    this.sent=this.received=0;
  }
  async request(op,extra={},packet){
    const {room,token,side}=this.identity;
    const message=JSON.stringify({room,token,side,...extra});
    const body=packet?new Blob([message+'\n',packet],{type:'application/octet-stream'}):message;
    const timeout=AbortSignal.timeout(packet?3600:5400);
    const signal=AbortSignal.any([timeout,this.cancel.signal]);
    const r=await fetch(endpoint+op,{...config,body,signal});
    if(!r.ok)throw apiError(r.status);
    if(packet)return r.bytes();
    return r.status===204?null:r.json();
  }
  async attempt(op,data){
    for(let i=0;!this.closed;i++){
      try{return await this.request(op,data)}catch(e){
        if(fatal(e)||i===2||this.closed)throw e;
        await sleep(e.status===429?1600:300*(i+1));
      }
    }
  }
  wait(state,timeout,detail){
    if(this.closed)return;
    clearTimeout(this.timer);
    this.state=state;
    if(timeout)this.timer=setTimeout(()=>this.end(state==='sharing'?'media':state==='opening'?'signal':'expired'),timeout);
    this.onState(state,detail);
  }
  async start(code=''){
    const host=!code;
    code=code||makeCode();
    this.wait('opening',20000);
    this.host=host;this.code=code;this.expires=Date.now()+180000;
    try{
      this.identity=await identity(code,host);
      if(this.closed)return;
      if(!host)this.wait('joining',20000);
      const response=await this.attempt(host?'open':'join',{key:this.identity.key});
      if(this.closed){this.discard();return}
      if(host){
        this.wait('code',Math.max(1,this.expires-Date.now()));
        return this.poll();
      }
      await this.match(response.key);
      if(!this.closed)return this.poll();
    }catch(e){if(!this.closed)this.end(e.status===404?'missing':'signal')}
  }
  async poll(){
    try{
      while(!this.closed&&(this.state==='code'||this.state==='waiting')){
        await sleep(this.host?1050:545);
        if(this.closed)return;
        const answer=await this.attempt('wait');
        if(this.closed)return;
        if(answer.state===3){this.end('declined');return}
        if(this.host&&answer.state===1){await this.match(answer.key);return}
        if(!this.host&&answer.state===2){
          if(answer.key!==this.partner)throw Error('Host changed');
          this.begin();return;
        }
      }
    }catch(e){if(!this.closed)this.end(e.status===410?'expired':'signal')}
  }
  async match(key){
    this.partner=key;
    this.keys=await this.identity.agree(key);
    this.secret=this.keys.check;
    this.wait(this.host?'knock':'waiting',this.host?60000:65000);
  }
  async allow(){
    if(!this.host||this.state!=='knock'||!this.partner||this.closed)return;
    this.wait('sharing',19000,'direct');
    try{
      await this.attempt('allow',{key:this.partner});
      if(!this.closed)this.begin();
    }catch{this.end('failed')}
  }
  begin(){
    if(this.closed||this.local)return;
    this.wait('sharing',22000,'direct');
    try{this.local=this.localStream()}catch{this.end('media');return}
    this.fresh=performance.now();
    try{
      this.rtc=new GardenRTC(this);
      this.probe=setTimeout(()=>this.useRelay(),4600);
    }catch{this.useRelay()}
    this.pump();
  }
  directLive(rtc){
    if(this.closed||this.rtc!==rtc||this.relay)return;
    clearTimeout(this.probe);
    this.direct=true;
    this.wait('live',0,rtc.tracks);
    this.wake();
  }
  useRelay(){
    if(this.closed||this.relay||!this.local)return;
    this.direct=false;this.relay=true;
    clearTimeout(this.probe);
    this.rtc?.close();this.rtc=null;
    this.fresh=performance.now();
    if(this.state!=='live')this.wait('sharing',17000,'site');
    try{this.codec=new GardenCodec(this.local,this.audio.ctx,()=>this.end('media'))}
    catch{this.end('media');return}
    this.wake();
  }
  wake(){
    if(this.resume){clearTimeout(this.rest);this.resume();this.resume=null}
  }
  send(data){
    if(this.closed||this.state!=='live')return;
    try{
      this.orders.send(data);
      if(this.direct)this.rtc.send({batch:this.orders.write()});
    }catch{this.end('failed')}
  }
  receive(messages){
    if(this.closed)return;
    this.onData({event:'heartbeat'});
    this.orders.read(messages,m=>{if(!this.closed)this.onData(m)});
  }
  batch(){
    if(this.relay){
      const batch=this.codec.collect(this.orders.write());
      batch.messages.relay=true;
      return encodePacket(batch.messages,batch.audio,batch.video);
    }
    // A direct session only refreshes the room lease. No garden, sound or
    // game event is uploaded to Sites once the phones connect directly.
    return encodePacket(this.direct?{direct:true}:{rtc:this.rtc.write()},[],[]);
  }
  async incoming(content){
    const m=content.messages;
    if(m.relay===true){
      this.useRelay();
      if(this.closed)return;
      this.codec.read(content);
      if(!this.playing){
        this.playing=true;
        this.wait('live',0,this.codec.incoming);
      }
      this.receive(m);
    }else if(!this.relay&&!this.direct&&m.rtc){
      await this.rtc.read(m.rtc);
    }
  }
  async pump(){
    while(!this.closed){
      const start=performance.now();
      if(!this.direct&&start-this.fresh>16000){this.end('failed');return}
      let interval=215;
      try{
        const seq=++this.sent;
        const packet=await this.keys.seal(seq,this.batch());
        if(this.closed)return;
        const response=await this.request('swap',{seq},packet);
        if(this.closed)return;
        if(response.length>=32){
          const n=new DataView(response.buffer,response.byteOffset).getUint32(0);
          if(n>this.received){
            const content=decodePacket(await this.keys.open(n,response.subarray(4)));
            if(this.closed)return;
            this.received=n;this.fresh=performance.now();
            await this.incoming(content);
          }
        }
      }catch(e){
        if(this.closed)return;
        // A temporary Site outage should never interrupt a healthy direct call.
        if(!this.direct){
          if(fatal(e)){this.end(e.status===410?'ended':'failed');return}
          if(e.name!=='TimeoutError'&&e.name!=='TypeError'&&e.status!==429&&!(e.status>=500)){
            this.end('failed');return;
          }
        }
        interval=e.status===429?420:500;
      }
      if(this.closed)return;
      if(this.direct)interval=7500;
      await new Promise(resolve=>{
        this.resume=resolve;
        this.rest=setTimeout(resolve,Math.max(12,interval-(performance.now()-start)));
      });
      this.resume=null;
    }
  }
  discard(declined=false){
    if(!this.identity)return;
    const {room,token,side}=this.identity;
    fetch(endpoint+(declined?'decline':'end'),{...config,keepalive:true,
      body:JSON.stringify({room,token,side})}).catch(()=>{});
  }
  end(reason='ended',tell=true){
    if(this.closed)return;
    this.closed=true;
    clearTimeout(this.timer);clearTimeout(this.probe);this.wake();
    this.cancel.abort();
    if(tell&&this.direct)this.rtc.send({end:true});
    this.rtc?.close();
    this.codec?.close();
    if(tell)this.discard(reason==='declined'&&this.host);
    this.onState('closed',reason);
  }
}
