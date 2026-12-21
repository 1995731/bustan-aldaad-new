const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1536,height:900}});
 page.setDefaultTimeout(7000);
 const base=process.env.BUSTAN_TEST_URL||'http://127.0.0.1:3030/';
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);
 assert.equal(await page.locator('#welcome-audio .mona').count(),0);
 await page.locator('#start-journey').click();
 await page.locator('#goal-cards li').first().waitFor();
 const replay=page.locator('.mona button').first(),mute=page.locator('.mona button').last();
 await replay.click();
 await page.waitForFunction(()=>document.querySelector('.mona audio').currentTime>0);
 await mute.click();
 assert(await page.locator('.mona audio').evaluate(a=>a.muted&&a.paused));
 await mute.click();
 for(const id of ['reading','grammar','listening','spelling','handwriting','expression']){
  await page.goto(base+'sections.html#'+id);
  const film=page.locator('.film video');
  await page.waitForFunction(id=>document.querySelector('video')?.src.endsWith(id+'.mp4'),id);
  await film.evaluate(async v=>{await v.play();v.currentTime=3;});
  await page.waitForFunction(()=>document.querySelector('video').currentTime>3.1);
  assert(await page.locator('.mona audio').evaluate(a=>a.paused));
  if(id==='reading'&&process.env.SCREEN)await page.screenshot({path:'/tmp/reading-check.png',fullPage:true});
  const choice=page.locator('.film button:not(.listen-question)');
  const files=[];
  for(const n of [0,1]){
   await choice.nth(n).click();
   files.push(await page.locator('.mona audio').evaluate(a=>a.src.split('/').pop().split('?')[0]));
  }
  assert.deepEqual(files.sort(),['feedback-correct.mp3','feedback-retry.mp3']);
  await replay.click();
  assert.match(await page.locator('.mona audio').getAttribute('src'),/guide-lesson/);
  console.log(id,'playback and feedback passed');
 }
 await page.getByRole('button',{name:'ابدأ التدريب',exact:true}).click();
 await page.locator('.quiz').waitFor();
 assert.equal(await page.locator('.assessment-menu').count(),0);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
