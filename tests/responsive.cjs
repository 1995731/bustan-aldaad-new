const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.BUSTAN_TEST_URL || "http://127.0.0.1:3030/";
const sizes = [[390,844],[844,390],[320,640],[768,1024],[1024,768],[1100,800],[1366,768],[1920,1080]];

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || "/usr/bin/chromium",args:["--no-sandbox"]});
  try {
    const page = await browser.newPage({hasTouch:true,isMobile:true});
    const errors = [];
    page.on("pageerror", error=>errors.push(error));
    page.setDefaultTimeout(9000);
    async function checkSize(name, width, height) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>document.fonts.ready);
      await page.evaluate(()=>window.scrollTo(0,0));
      const fit = await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && innerWidth===document.documentElement.clientWidth);
      assert.ok(fit,name+" horizontal overflow at "+width);
      if(process.env.SCREEN_DIR) await page.screenshot({path:process.env.SCREEN_DIR+"/"+name+"-"+width+".png"});
    }
    await page.goto(base);
    await page.locator(".cover-greeting").waitFor();
    await page.locator(".welcome-art").evaluate(image=>image.decode());
    for(const [width,height] of sizes) {
      await checkSize("home",width,height);
      for(const selector of [".cover-greeting",".cover-settings","#learner-name","#start-journey"]) {
        const hit = await page.locator(selector).evaluate(el=>{
          el.scrollIntoView({block:"nearest"});
          const r = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
        });
        assert.ok(hit,selector+" inaccessible at "+width);
      }
    }
    // An earlier lesson may have been saved with the volume slider at zero.
    await page.evaluate(()=>localStorage.setItem("bustan-progress-v1",JSON.stringify({version:2,muted:false,volume:0})));
    await page.goto(base+"sections.html?skill=reading#diagnostic");
    await page.getByRole("button",{name:"تشغيل الصوت",exact:true}).click();
    await page.locator(".quiz h3 .listen-question").click();
    await page.waitForFunction(()=>{
      const voice = document.querySelector("#question-reader");
      return voice.currentTime>0 && !voice.paused && voice.volume>0 && !voice.muted;
    });
    await page.locator(".quiz h3 .listen-question").click();
    const radio=page.locator(".quiz input[type=radio]").nth(1);
    for(const [width,height] of sizes) {
      await checkSize("question",width,height);
      const choices = await page.locator(".quiz .choices label").evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
      assert.equal(choices.length,3);
      if(width<600) assert.equal(new Set(choices).size,3);
      if(width>=1100) assert.equal(new Set(choices).size,1);
      const helper = await page.locator(".rafiq-float").boundingBox();
      const quiz = await page.locator(".quiz").boundingBox();
      assert.ok(helper.y >= quiz.y+quiz.height-1 || helper.x+helper.width<=quiz.x, "helper overlaps quiz at "+width);
      if(width===390) await radio.check();
      assert.ok(await radio.isChecked(),"answer lost at "+width);
    }
    await page.goto(base+"orchard.html#orchard");
    await page.locator(".station-link").last().waitFor();
    await page.locator(".station-art").evaluateAll(images=>Promise.all(images.map(img=>{img.loading="eager";return img.decode();})));
    for(const [width,height] of sizes) {
      await checkSize("stations",width,height);
      const cards=await page.locator(".station-card").evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
      assert.equal(cards.length,6);
      assert.equal(new Set(cards).size,width>=900?2:3);
    }
    assert.deepEqual(errors,[]);
    console.log("Passed cover controls, sound recovery, 8 viewport sizes, rotation, selected answer, helper and station layouts.");
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
