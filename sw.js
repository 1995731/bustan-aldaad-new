importScripts("./offline-list.js");
const prefix="bustan-"+self.registration.scope+"-";
const cacheName=prefix+version;
const assetURL=path=>new URL(path,self.registration.scope).href;
const oldNames=async()=> (await caches.keys()).filter(name=>name.startsWith(prefix)&&name!==cacheName);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// Update saved screens together, before the new worker serves any of them.
// Older lesson audio and videos remain available until a complete save succeeds.
self.addEventListener("install",event=>event.waitUntil((async()=>{
  if (self.registration.active) await refreshSavedScreens();
  await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));

const isQuestion=path=>/^assets\/audio\/teacher\/ask-\d+\.mp3$/.test(path);
async function valid(bytes,hash){
  const digest=await crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("")===hash;
}
async function recover(url,hash,previous) {
  for(const cache of previous) {
    const hit=await cache.match(url);
    if(!hit)continue;
    const bytes=await hit.clone().arrayBuffer();
    if(await valid(bytes,hash))return hit;
  }
}

async function refreshSavedScreens() {
  const previous=await Promise.all((await oldNames()).map(name=>caches.open(name)));
  if (!previous.length) return;
  const cache=await caches.open(cacheName);
  const screens=files.filter(path=>/\.(html|js|json|css)$/.test(path));
  for(let i=0;i<screens.length;i+=4) {
    await Promise.all(screens.slice(i,i+4).map(async path=>{
      const url=assetURL(path);
      const saved=await recover(url,hashes[path],[cache,...previous]);
      if(saved) await cache.put(url,saved);
      else await downloadOne(cache,url,path,0,true);
    }));
  }
}

async function downloadOne(cache,url,path,attempt,refresh=false) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),75000);
  try{
    const source=refresh || (attempt && isQuestion(path)) ? url+"?revision="+hashes[path] : url;
    const res=await fetch(source,{cache:"reload",signal:controller.signal});
    if(res.status!==200)throw new Error("HTTP "+res.status);
    // Wait for a complete response before writing it, including on slow links.
    const data=await res.blob();
    if(!data.size)throw new Error("empty");
    if((refresh || isQuestion(path)) && !await valid(await data.arrayBuffer(),hashes[path]))throw new Error("stale file");
    await cache.put(url,new Response(data,{headers:{"Content-Type":res.headers.get("Content-Type")||data.type}}));
  }finally{clearTimeout(timer);}
}

const listeners=new Set();
async function saveAll(){
  const cache=await caches.open(cacheName);
  const previous=await Promise.all((await oldNames()).map(name=>caches.open(name)));
  const present=new Set((await cache.keys()).map(req=>req.url));
  // A file with the right name may still contain an older recording.
  for(const path of files.filter(isQuestion)){
    const url=assetURL(path);
    if(present.has(url) && !(await recover(url,hashes[path],[cache]))){
      await cache.delete(url);
      present.delete(url);
    }
  }
  let missing=files.filter(path=>!present.has(assetURL(path)));
  let done=files.length-missing.length;
  let fatal;
  function progress(){
    for(const port of listeners)port.postMessage({type:"progress",done,total:files.length});
  }
  progress();
  // Independent writes survive a dropped connection, a closed tab or a retry.
  for(let attempt=0;attempt<3 && missing.length;attempt++){
    if(attempt)await delay(1000*attempt);
    const queue=missing;
    missing=[];
    let cursor=0;
    async function next(){
      while(cursor<queue.length && !fatal){
        const path=queue[cursor++];
        const url=assetURL(path);
        try{
          const prior=attempt===0 && previous.length && await recover(url,hashes[path],previous);
          if(prior)await cache.put(url,prior);
          else await downloadOne(cache,url,path,attempt);
          done++;
          progress();
        }catch(error){
          missing.push(path);
          if(error.name==="QuotaExceededError" || error.name==="SecurityError")fatal=error.name;
          else if(!self.navigator.onLine)fatal="offline";
        }
      }
    }
    await Promise.all(Array.from({length:attempt?2:4},next));
    if(fatal)break;
  }
  const saved=new Set((await cache.keys()).map(r=>r.url));
  const left=files.filter(path=>!saved.has(assetURL(path)));
  if(left.length)return {ok:false,reason:fatal||"network",left:left.length,total:files.length};
  for(const name of await oldNames())await caches.delete(name);
  return {ok:true,total:files.length,verified:files.filter(isQuestion).length};
}
let saving;
self.addEventListener("message",event=>{
  const port=event.ports[0];
  if(!port || !["check-lessons","save-lessons"].includes(event.data))return;
  listeners.add(port);
  const legacy=event.data==="check-lessons";
  if(legacy)listeners.delete(port);
  saving ??= saveAll().catch(err=>({ok:false,reason:err.name})).finally(()=>{saving=null;});
  event.waitUntil(saving.then(result=>{
    listeners.delete(port);
    port.postMessage(legacy?result.ok:result);
    port.close();
  }));
});
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET" || !req.url.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const url=new URL(req.url);
    if(url.pathname.endsWith("/"))url.pathname+="index.html";
    const cache=await caches.open(cacheName);
    let hit=await cache.match(url,{ignoreSearch:true});
    if(!hit)for(const name of await oldNames()){
      hit=await (await caches.open(name)).match(url,{ignoreSearch:true});
      if(hit)break;
    }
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
