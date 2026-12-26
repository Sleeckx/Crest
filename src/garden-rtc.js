// One native connection carries both the garden tracks and reliable game
// events. Its offer, answer and trickled ICE candidates go inside the encrypted
// invitation packets. The STUN service only helps Chrome learn network addresses.
const rtcConfig=()=>typeof __TEST__!=='undefined'&&__TEST__&&window.__CREST_RTC_OPTIONS__||
  {iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']}]};
const valid=(o,host)=>o?.type===(host?'answer':'offer')&&typeof o.sdp==='string'&&
  o.sdp.length<12500&&o.sdp.startsWith('v=0')&&o.sdp.split('\nm=').length===4;

export class GardenRTC{
  constructor(link){
    this.link=link;
    this.pc=new RTCPeerConnection(rtcConfig());
    this.tracks=new MediaStream();
    this.candidates=[];this.remote=0;
    this.host=link.host;
    const pc=this.pc;
    pc.onconnectionstatechange=()=>{
      if(['failed','closed'].includes(pc.connectionState))this.fail();
      else if(pc.connectionState==='disconnected'){
        clearTimeout(this.lost);
        this.lost=setTimeout(()=>{if(pc.connectionState==='disconnected')this.fail()},1800);
      }else this.check();
    };
    pc.ontrack=({track})=>{
      if(this.closed)return;
      if(this.tracks.getTracks().some(t=>t.kind===track.kind)){this.fail();return}
      this.tracks.addTrack(track);
      track.onunmute=()=>this.check();
      track.onended=()=>this.fail();
      this.check();
    };
    pc.onicecandidate=({candidate})=>{
      if(candidate&&this.candidates.length<16&&candidate.candidate.length<=512)
        this.candidates.push([candidate.candidate,candidate.sdpMid]);
    };
    for(const track of link.local.getTracks())pc.addTrack(track,link.local);
    if(this.host){
      this.attach(pc.createDataChannel('garden',{ordered:true}));
      this.describe().catch(()=>this.fail());
    }else pc.ondatachannel=({channel})=>this.attach(channel);
  }
  async describe(){
    const pc=this.pc;
    await pc.setLocalDescription();
    if(this.closed)return;
    const {type,sdp}=pc.localDescription;
    this.description={type,sdp};
  }
  write(){
    if(!this.description)return null;
    const info={description:this.description,candidates:this.candidates};
    return JSON.stringify(info).length<14500?info:null;
  }
  async read(info){
    if(this.closed||!info||!valid(info.description,this.host)||!Array.isArray(info.candidates))return;
    try{
      const pc=this.pc;
      if(!pc.remoteDescription){
        if(this.host&&!this.description)return;
        await pc.setRemoteDescription(info.description);
        if(this.closed)return;
        if(!this.host)await this.describe();
      }
      while(!this.closed&&this.remote<Math.min(info.candidates.length,16)){
        const [candidate,sdpMid]=info.candidates[this.remote++];
        if(typeof candidate!=='string'||candidate.length>512||!candidate.startsWith('candidate:')||
           typeof sdpMid!=='string'||sdpMid.length>12)continue;
        // An unsupported interface should not discard other working routes.
        try{await pc.addIceCandidate({candidate,sdpMid})}catch{}
      }
    }catch{this.fail()}
  }
  attach(c){
    if(this.closed||this.channel||c.label!=='garden'){c.close();return}
    this.channel=c;
    c.onopen=()=>this.check();
    c.onerror=c.onclose=()=>this.fail();
    c.onmessage=({data})=>{
      if(this.closed||typeof data!=='string'||data.length>16000)return;
      try{
        const msg=JSON.parse(data);
        if(msg.ready===true){
          this.partner=true;this.check();
        }else if(this.ready&&msg.batch){
          this.link.receive(msg.batch);
          if(msg.batch.list?.length)this.send({batch:{list:[],ack:this.link.orders.heard}});
        }else if(this.ready&&msg.end===true)this.link.end('ended',false);
      }catch{this.fail()}
    };
    this.check();
  }
  check(){
    if(this.closed||this.ready||this.channel?.readyState!=='open'||this.pc.connectionState!=='connected')return;
    const tracks=this.tracks.getTracks();
    if(tracks.length!==2||tracks.some(t=>t.muted||t.readyState!=='live'))return;
    if(!this.told){this.told=true;this.send({ready:true})}
    if(this.partner&&!this.closed){
      this.ready=true;
      this.link.directLive(this);
    }
  }
  send(msg){
    if(this.closed||this.channel?.readyState!=='open')return;
    try{
      if(this.channel.bufferedAmount>128000)throw Error('Connection stalled');
      this.channel.send(JSON.stringify(msg));
    }catch{this.fail()}
  }
  fail(){if(!this.closed)this.link.useRelay()}
  close(){
    if(this.closed)return;
    this.closed=true;
    clearTimeout(this.lost);
    this.channel?.close();
    this.pc.close();
    for(const t of this.tracks.getTracks())t.stop();
  }
}
