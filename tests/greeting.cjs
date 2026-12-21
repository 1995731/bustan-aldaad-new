const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.BUSTAN_TEST_URL || "http://127.0.0.1:3030/";

async function check(allowAutoplay) {
  const policy = allowAutoplay ? "no-user-gesture-required" : "document-user-activation-required";
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--autoplay-policy=" + policy]
  });
  try {
    const viewport = allowAutoplay ? {width:1366,height:800} : {width:390,height:844};
    const page = await browser.newPage({viewport, hasTouch:!allowAutoplay});
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", e=>errors.push(e.message));
    const speaker = page.locator(".cover-greeting");
    const playing = () => page.waitForFunction(()=>{
      const voice = document.querySelector(".welcome-cover audio");
      return voice && !voice.paused && !voice.muted && voice.volume>0 && voice.currentTime>0;
    });
    const stopped = () => page.waitForFunction(()=>{
      const voice = document.querySelector(".welcome-cover audio");
      return voice.paused && !document.querySelector(".cover-greeting.playing");
    });
    await page.goto(base);
    await speaker.waitFor();
    assert.equal(await page.locator(".welcome-cover audio[controls], .mona").count(), 0);
    assert.match(await page.locator(".welcome-cover audio").getAttribute("src"), /\/guide-start\.mp3/);
    if (process.env.SCREEN) await page.screenshot({path:"/tmp/cover-"+viewport.width+".png"});
    if (!allowAutoplay) {
      await stopped();
      await page.locator(".welcome-art").tap({position:{x:150,y:130}});
    }
    await playing();
    await page.getByRole("button", {name:"إيقاف الترحيب"}).click();
    await stopped();
    await page.locator("#learner-name").click();
    await stopped();
    await page.getByRole("button", {name:"استمع إلى الترحيب"}).click();
    await playing();
    await page.locator("[data-settings]").click();
    await page.locator("#settings-sound").uncheck();
    await stopped();
    await page.reload();
    await stopped();
    await page.locator("#learner-name").click();
    await stopped();
    await page.getByRole("button", {name:"تشغيل الصوت والاستماع إلى الترحيب"}).click();
    await playing();
    await page.locator("#start-journey").click();
    await page.waitForURL("**/orchard.html#goals");
    assert.equal(await page.locator(".cover-greeting").count(), 0);
    assert.deepEqual(errors, []);
    console.log(policy, "greeting, stop, replay, saved mute and navigation passed");
  } finally {
    await browser.close();
  }
}
(async()=>{ await check(false); await check(true); })().catch(e=>{console.error(e);process.exitCode=1;});
