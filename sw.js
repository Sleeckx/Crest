// Crest. All gameplay, textures, fonts and sounds are in the HTML.
// Atomically cache one complete release, checking its bytes before activation.
const prefix = 'crest:' + self.registration.scope + '|';
const cacheName = prefix + '159f723dd2edae55c583';
const revision = 'd629587d9c2841e164a7';
const files = {
  "index.html": "sha256-zg1kuKlm/m5Fzzn156x/+XDyNewKfvqrsxQ7AuMB6MM=",
  "manifest.webmanifest": "sha256-jjzkQM7/VNXrY0WjBqwYLxdDpskZ+t9kQ6/O83tXztU=",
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
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url = new URL(event.request.url);
  url.search=url.hash='';
  const key=url.href===root ? index : url.href;
  if(!urls.has(key))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const response=await cache.match(key);
    if(response)return response;
    const fresh=await fetch(requestFor(key));
    if (fresh.ok) {
      try { await cache.put(key,fresh.clone()) } catch {}
    }
    return fresh;
  })());
});
