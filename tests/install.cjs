const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const ctx=await chromium.launchPersistentContext("",{viewport:{width:390,height:844},executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
 try{

  let p=await ctx.newPage();
  const base=process.env.BUSTAN_TEST_URL||"http://127.0.0.1:3030/";
  await p.goto(base+"app.html");
  const cdp=await ctx.newCDPSession(p);
  const manifest=await cdp.send("Page.getAppManifest");
  assert.equal(manifest.errors.length,0);
  assert.equal(JSON.parse(manifest.data).display,"standalone");
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(process.env.SCREEN)await p.screenshot({path:"/tmp/install-phone.png",fullPage:true});
  await p.setViewportSize({width:980,height:1640});
  assert(await p.locator(".install-card").evaluate(card=>getComputedStyle(card).display==="block"));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await p.evaluate(()=>{
    window.dispatchEvent(new Event("appinstalled"));
    window.dispatchEvent(new Event("beforeinstallprompt"));
  });
  assert(await p.locator("#install-button").isHidden());
  await p.click("#download-lessons");
  await p.waitForFunction(()=>/جاهز بدون إنترنت|لم يكتمل/.test(document.querySelector("#download-status").textContent),null,{timeout:90000});
  assert.match(await p.innerText("#download-status"),/جاهز بدون إنترنت/);
  const errors=await cdp.send("Page.getInstallabilityErrors");
  console.log("Installability",errors);
  assert.equal(errors.installabilityErrors.length,0);
  if(process.env.SCREEN){
    await p.screenshot({path:"/tmp/wide-phone.png",fullPage:true});
    await p.setViewportSize({width:1366,height:800});
    await p.screenshot({path:"/tmp/install-pc.png",fullPage:true});
  }
  await p.close();
  await ctx.setOffline(true);
  await ctx.addInitScript(()=>Object.defineProperty(navigator,"standalone",{value:true}));
  p=await ctx.newPage();
  p.setDefaultTimeout(12000);
  await p.goto(base+"index.html");
  await p.waitForFunction(()=>document.querySelector("#standalone-status")?.textContent.includes("جاهز"));
  await p.locator("#start-journey").click();
  await p.waitForURL("**/orchard.html#goals");
  assert.equal(await p.locator("#goal-cards li").count(),6);
  for(const skill of ["reading","spelling","grammar","handwriting","expression","listening"]){
    await p.goto(base+"sections.html#"+skill);
    await p.waitForFunction(id=>document.querySelector(".lesson-hero")?.dataset.lesson===id,skill);
    await p.locator(".film video").evaluate(async v=>{await v.play();v.currentTime=3;});
    await p.waitForFunction(()=>document.querySelector("video").currentTime>3.1);
    await p.locator("#lesson-think .listen-question").click();
    await p.waitForFunction(()=>document.querySelector("#question-reader").currentTime>0);
  }
  await p.goto(base+"sections.html#games");
  await p.locator(".game-card").first().waitFor();
  assert.equal(await p.locator(".game-card").count(),9);
  await p.goto(base+"app.html");
  await p.click("#download-lessons");
  await p.waitForFunction(()=>document.querySelector("#download-status").textContent.includes("جاهز"));
  console.log("Offline relaunch, six films, six spoken questions, games and recheck passed");
 }finally{await ctx.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
