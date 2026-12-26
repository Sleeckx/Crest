// Messages that affect the outcome travel in order and repeat until confirmed.
// A moving basket, by contrast, only needs its most recent position.
const encoder=new TextEncoder(),decoder=new TextDecoder();
const bytes=(x)=>new Uint8Array(x);
const hex=data=>Array.from(bytes(data),n=>n.toString(16).padStart(2,'0')).join('');
const pack=data=>btoa(String.fromCharCode(...bytes(data))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const unpack=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const algo={name:'ECDH',namedCurve:'P-256'};
const checkLetters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const keyTag='Crest Together v1 ';

// Each invitation has a fresh key pair on each phone. Neither private keys nor
// the four-character check ever leave those phones. All session keys are ephemeral.
export async function identity(code,host){
  const pair=await crypto.subtle.generateKey(algo,false,['deriveBits']);
  const room=hex(await crypto.subtle.digest('SHA-256',encoder.encode(keyTag+code)));
  const key=pack(await crypto.subtle.exportKey('raw',pair.publicKey));
  const token=hex(crypto.getRandomValues(bytes(32)));
  const side=host?'h':'g';
  return {room,token,side,key,async agree(partner){
    if(typeof partner!=='string'||partner===key||!/^B[\w-]{86}$/.test(partner))throw Error('Invalid garden key');
    const remote=await crypto.subtle.importKey('raw',unpack(partner),algo,false,[]);
    const secret=await crypto.subtle.deriveBits({name:'ECDH',public:remote},pair.privateKey,256);
    const base=await crypto.subtle.importKey('raw',secret,'HKDF',false,['deriveKey','deriveBits']);
    const salt=encoder.encode(room+(host?key+partner:partner+key));
    const domain=tag=>({name:'HKDF',hash:'SHA-256',salt,info:encoder.encode(keyTag+tag)});
    const aes=(dir,use)=>crypto.subtle.deriveKey(domain(dir),base,{name:'AES-GCM',length:256},false,[use]);
    const [outgoing,incoming,sas]=await Promise.all([
      aes(side,'encrypt'),aes(host?'g':'h','decrypt'),crypto.subtle.deriveBits(domain('check'),base,32)
    ]);
    const check=Array.from(bytes(sas),n=>checkLetters[n&31]).join('');
    const params=(seq,iv)=>{
      const additionalData=bytes(4);
      new DataView(additionalData.buffer).setUint32(0,seq);
      return {name:'AES-GCM',iv,additionalData};
    };
    return {check,
      async seal(seq,data){
        const iv=crypto.getRandomValues(bytes(12));
        const cipher=await crypto.subtle.encrypt(params(seq,iv),outgoing,data);
        const packet=bytes(12+cipher.byteLength);
        packet.set(iv);packet.set(bytes(cipher),12);
        return packet;
      },
      async open(seq,data){
        return bytes(await crypto.subtle.decrypt(params(seq,data.subarray(0,12)),incoming,data.subarray(12)));
      }
    };
  }};
}

export class Orders{
  next=0;heard=0;pending=[];
  send(msg){
    if(msg.event==='heartbeat')return;
    if(msg.event==='relay'&&msg.kind==='move')this.move=msg;
    else{
      this.move=null;
      this.pending.push([++this.next,msg]);
      if(this.pending.length>64)throw Error('Other garden unavailable');
    }
  }
  write(){
    const move=this.move;
    this.move=null;
    return {ack:this.heard,list:this.pending.slice(0,12),move};
  }
  read({ack,list,move},deliver){
    if(!Number.isSafeInteger(ack)||ack<0||ack>this.next||!Array.isArray(list)||list.length>12)throw Error('Invalid garden messages');
    this.pending=this.pending.filter(([n])=>n>ack);
    for(const [id,msg] of list){
      if(id===this.heard+1&&msg&&typeof msg.event==='string'){
        this.heard=id;deliver(msg);
      }
    }
    if(move?.event==='relay'&&move.kind==='move')deliver(move);
  }
}

// A binary envelope avoids base64 for the encoded VP8 pictures and Opus sound.
export function encodePacket(messages,audio,video){
  const size=frame=>frame.data.length;
  const header=encoder.encode(JSON.stringify([messages,audio.map(f=>[f.id,size(f)]),
    video.map(f=>[f.id,size(f),f.key?1:0,f.time])]));
  if(header.length>16384)throw Error('Garden header too large');
  const chunks=[...audio,...video];
  const result=bytes(chunks.reduce((n,f)=>n+size(f),header.length+2));
  if(result.length>65536-28)throw Error('Garden packet too large');
  new DataView(result.buffer).setUint16(0,header.length);
  result.set(header,2);
  let p=header.length+2;
  for(const f of chunks){result.set(f.data,p);p+=size(f)}
  return result;
}

export function decodePacket(packet){
  if(packet.length<2||packet.length>65536)throw Error('Invalid garden packet');
  const length=(packet[0]<<8)|packet[1];
  if(length>16384||length+2>packet.length)throw Error('Invalid garden header');
  let p=2+length;
  const [messages,audio,video]=JSON.parse(decoder.decode(packet.subarray(2,p)));
  if(!messages||!Array.isArray(audio)||!Array.isArray(video)||audio.length>50||video.length>24)throw Error('Invalid garden frames');
  const chunk=([id,n,key,time])=>{
    if(!Number.isSafeInteger(id)||id<1||!Number.isSafeInteger(n)||n<1||p+n>packet.length)throw Error('Invalid frame size');
    const data=packet.subarray(p,p+n);p+=n;
    return {id,data,key:key===1,time};
  };
  const result={messages,audio:audio.map(chunk),video:video.map(chunk)};
  if(p!==packet.length)throw Error('Unexpected garden data');
  return result;
}
