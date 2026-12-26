// Crest. All gameplay, textures, fonts and sounds are in the HTML.
// Atomically cache one complete release, checking its bytes before activation.
const prefix = 'crest:' + self.registration.scope + '|';
const cacheName = prefix + '7e2619ba3a39ea10612d';
const revision = '5315713704eb1a4c279c';
const files = {
  "index.html": "sha256-4HN+shyXR+AK0qYkUmdu0wlCsg6vh4wKIfpmxaZATjE=",
  "manifest.webmanifest": "sha256-PU8vmMFw+FwRF50lobQcjNLD18wro1zZuz5StATkX1k=",
  "icon-192.png": "sha256-wiF1SDMsfCoVkit/lMq7uOhEYSPOG7sN0NXzUOB7L4Y=",
  "icon-512.png": "sha256-mSl6nlpUvyZUWJok0UfYrdwgKRko67uMtd7J0Ge6vOI=",
  "icon-maskable-512.png": "sha256-/L1CsW5lu2AcPpWmFgpFb1G1/G5uNxkthfs4rA2DGZY="
};
const root = self.registration.scope;
const index = new URL('index.html',root).href;
const urls = new Map(Object.entries(files).map(([name,integrity])=>[new URL(name,root).href,integrity]));
const requestFor = url => new Request(url, {cache:'reload',integrity:urls.get(url),credentials:'omit'});
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    try {
      await cache.addAll(Array.from(urls.keys(),requestFor));
    } catch (error) {
      // An interrupted download must never replace a complete release.
      await caches.delete(cacheName);
      throw error;
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const id of await caches.keys()) {
      if(id.startsWith(prefix) && id!==cacheName)await caches.delete(id);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type==='crest:check')event.source?.postMessage({type:'crest:release',revision});
});
// The site stays identical for every player. Only the local, controlled
// browser sees its portrait. The verified release cache stays unmodified.
const manifest=new URL('manifest.webmanifest',root).href;
async function personalized(response){
  try{
    const saved=await caches.match(new URL('user-icon.json',root).href,{cacheName:'crest-portrait:'+root});
    if(!saved)return response;
    const {small,large,mask,season}=await saved.json();
    if(season){
      const today=new Date();
      if(!(today>=new Date(season,11,6)&&today<new Date(season+1,0,7)))return response;
    }
    const files=[small,large,mask];
    if(!files.every((src,i)=>typeof src==='string'&&src.length<450000&&
      src.startsWith(i?'data:image/jpeg;base64,':'data:image/png;base64,')))return response;
    const data=await response.clone().json();
    data.icons=data.icons.map((icon,i)=>({...icon,src:files[i],type:i?'image/jpeg':'image/png'}));
    return new Response(JSON.stringify(data),{headers:{
      'Content-Type':'application/manifest+json','Cache-Control':'no-store'
    }});
  }catch{return response}
}
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url = new URL(event.request.url);
  url.search=url.hash='';
  const key=url.href===root ? index : url.href;
  if(!urls.has(key))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    let response=await cache.match(key);
    if(!response){
      response=await fetch(requestFor(key));
      if(response.ok){
        try { await cache.put(key,response.clone()) } catch {}
      }
    }
    return key===manifest?personalized(response):response;
  })());
});
