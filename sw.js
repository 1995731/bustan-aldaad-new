importScripts("./offline-list.js");
const prefix="bustan-"+self.registration.scope+"-";
const cacheName=prefix+version;
async function cacheLessons(){
  const cache=await caches.open(cacheName);
  const present=new Set((await cache.keys()).map(req=>req.url));
  const missing=files.map(path=>new URL(path,self.registration.scope).href).filter(url=>!present.has(url));
  for(let i=0;i<missing.length;i+=8){
    const batch=missing.slice(i,i+8);
    for(let attempt=0;;attempt++){
      try {
        await cache.addAll(batch.map(url=>new Request(url,{cache:"reload"})));
        break;
      } catch (err){
        if(attempt>=2 || err.name==="QuotaExceededError") throw err;
        await new Promise(resolve=>setTimeout(resolve,600*(attempt+1)));
      }
    }
    for(const client of await self.clients.matchAll({includeUncontrolled:true,type:"window"})){
      if(client.url.startsWith(self.registration.scope)) client.postMessage({
        type:"bustan-download",done:files.length-missing.length+i+batch.length,total:files.length
      });
    }
  }
}
self.addEventListener("install",event=>event.waitUntil(cacheLessons().then(()=>self.skipWaiting())));
self.addEventListener("message",event=>{
  if(event.data==="check-lessons" && event.ports[0]){
    event.waitUntil(cacheLessons().then(()=>event.ports[0].postMessage(true),
                                        ()=>event.ports[0].postMessage(false)));
  }
});
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  for(const id of await caches.keys()) if(id.startsWith(prefix)&&id!==cacheName) await caches.delete(id);
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET" || !req.url.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const url=new URL(req.url);
    if(url.pathname.endsWith("/"))url.pathname+="index.html";
    const cache=await caches.open(cacheName);
    const hit=await cache.match(url,{ignoreSearch:true});
    if(!hit)return fetch(req);
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range"));
    if(!range)return hit;
    const blob=await hit.blob(), start=Number(range[1]),end=Math.min(blob.size-1,Number(range[2]||blob.size-1));
    if(start>end)return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+blob.size}});
    return new Response(blob.slice(start,end+1),{status:206,headers:{
      "Content-Type":blob.type,"Content-Length":String(end-start+1),"Accept-Ranges":"bytes",
      "Content-Range":"bytes "+start+"-"+end+"/"+blob.size
    }});
  })());
});
