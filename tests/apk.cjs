const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await browser.newPage({acceptDownloads:true});
  await p.goto(process.env.BUSTAN_TEST_URL||'http://127.0.0.1:3030/');
  const button=p.locator('.apk-download');
  await button.waitFor();
  for(const width of [360,390,768,1366]){
   await p.setViewportSize({width,height:800});
   const box=await button.boundingBox();
   assert(box.x>=0 && box.x+box.width<=width && box.height>=44);
   assert.equal(await p.locator('#welcome-audio > :not(.apk-download)').count(),0);
   const cover=await p.locator('.welcome-cover').boundingBox();
   assert(Math.abs(box.y-cover.y-cover.height)<25);
  }
  const [download]=await Promise.all([p.waitForEvent('download'),button.click()]);
  assert.equal(download.suggestedFilename(),'Bustan-1.5.apk');
  assert(fs.readFileSync(await download.path()).equals(fs.readFileSync('downloads/Bustan-1.5.apk')));
  console.log('APK download matched the signed file, four widths passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
