const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),crypto=require('crypto');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const c=await b.newContext({viewport:{width:390,height:844}}),p=await c.newPage(),base=process.env.BUSTAN_TEST_URL||'http://127.0.0.1:3030/';
  await p.goto(base+'save.html');
  await p.evaluate(async()=>{
   const old=await caches.open('bustan-'+new URL('./',location).href+'-old');
   await old.put('assets/audio/teacher/ask-001.mp3',new Response('obsolete'));
  });
  await p.click('#download-lessons');
  await p.getByText(/تم الحفظ/).waitFor({timeout:90000});
  await p.evaluate(async()=>{
   const key=(await caches.keys()).find(name=>name.startsWith('bustan-'));
   const current=await caches.open(key);
   await current.put('assets/audio/teacher/ask-002.mp3',new Response('wrong recording'));
  });
  await p.goto(base+'voices.html');
  await p.click('#download-lessons');
  await p.getByText(/تم التحقق/).waitFor({timeout:90000});
  await c.setOffline(true);
  await p.goto(base+'sections.html#diagnostic');
  await p.evaluate(async()=>{
    const {readQuestion}=await import('./js/question-voice.js');
    const scripts=await (await fetch('content/question-scripts.json')).json();
    document.body.append(readQuestion(scripts['ask-002']));
  });
  await p.locator('[data-clip="ask-002"]').last().click();
  await p.waitForFunction(()=>document.querySelector('#question-reader').currentTime>0);
  console.log('Offline button plays approved question');
  const result=await p.evaluate(async()=>{
   const ids=Object.keys(await (await fetch('content/question-scripts.json')).json());
   const out={};
   for(const id of ids){
    const data=await (await fetch('assets/audio/teacher/'+id+'.mp3?v=mona-msa-v2')).arrayBuffer();
    out[id]=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
   }
   return out;
  });
  assert.equal(Object.keys(result).length,200);
  for(const [id,hash] of Object.entries(result))assert.equal(hash,crypto.createHash('sha256').update(fs.readFileSync('assets/audio/teacher/'+id+'.mp3')).digest('hex'),id);
  console.log('All 200 offline hashes match, including replacement of stale audio');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
