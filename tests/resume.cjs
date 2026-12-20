const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  const page=await ctx.newPage();
  const base=process.env.BUSTAN_TEST_URL||'http://127.0.0.1:3030/';
  let failing=true;
  const requests=[];
  await ctx.route('**/*',route=>{
   const url=route.request().url();
   if(route.request().serviceWorker() && url.endsWith('.mp3')){
    requests.push(url);
    if(failing && url.endsWith('/achievements.mp3'))return route.fulfill({status:503});
   }
   return route.continue();
  });
  await page.goto(base+'save.html');
  await page.click('#download-lessons');
  await page.getByText(/لم يكتمل الحفظ/).waitFor({timeout:90000});
  assert.match(await page.innerText('#download-status'),/المتبقّي ١ من/);
  failing=false;
  requests.length=0;
  await page.click('#download-lessons');
  await page.getByText(/تم الحفظ/).waitFor();
  assert.deepEqual(requests,[base+'assets/audio/teacher/achievements.mp3']);
  await ctx.setOffline(true);
  assert.equal(await page.evaluate(async()=> (await fetch('./assets/audio/teacher/achievements.mp3')).status),200);
  console.log('503 recovery and offline playback file passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
