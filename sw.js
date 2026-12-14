importScripts("./offline-list.js");
const prefix="bustan-"+self.registration.scope+"-";
const cacheName=prefix+version;
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  for(let i=0;i<files.length;i+=8) await cache.addAll(files.slice(i,i+8).map(path=>new Request(new URL(path,self.registration.scope),{cache:"reload"})));
  await self.skipWaiting();
})()));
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
