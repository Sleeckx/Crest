// PeerJS 1.5.5's two default TURN hostnames have no DNS addresses.
// Try a direct connection first. Only the second attempt contacts Metered.
const stun={urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']};
const host='staticauth.openrelay.metered.ca';
const routes=[
  'turn:'+host+':80?transport=udp',
  'turn:'+host+':443?transport=udp',
  'turn:'+host+':80?transport=tcp',
  'turn:'+host+':443?transport=tcp',
  'turns:'+host+':443?transport=tcp'
];

// Open Relay's published static-auth service (TURN REST credentials).
// https://www.metered.ca/tools/openrelay/ — Static Auth. This public
// value belongs to the free service. Never embed a private API key here.
export async function relayServer(){
  const encode=new TextEncoder();
  const username=(Math.floor(Date.now()/1000)+21600)+':'+crypto.randomUUID();
  const key=await crypto.subtle.importKey('raw',encode.encode('openrelayprojectsecret'),
    {name:'HMAC',hash:'SHA-1'},false,['sign']);
  const bytes=await crypto.subtle.sign('HMAC',key,encode.encode(username));
  return {urls:routes,username,credential:btoa(String.fromCharCode(...new Uint8Array(bytes)))};
}

export async function connectionOptions(){
  const test=typeof __TEST__!=='undefined'&&__TEST__&&window.__CREST_PEER_OPTIONS__;
  const direct=test?.config||{iceServers:[stun]};
  const relay=await relayServer();
  const retry={iceServers:[...direct.iceServers,relay]};
  if(test){
    if(test.relayURL){
      relay.urls=[test.relayURL];
      retry.iceTransportPolicy='relay';
    }else if(!test.productionRelay)retry.iceServers=direct.iceServers;
  }
  return {peer:{secure:true,...test,config:direct},direct,retry};
}
