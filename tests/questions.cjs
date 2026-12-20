const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const base=process.env.BUSTAN_TEST_URL || "http://127.0.0.1:3030/";
const skills=["listening","reading","grammar","spelling","handwriting","expression"];
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
  try {
    const page=await b.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(6500);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const go=id=>page.goto(base+"sections.html#"+id);
    const reader=page.locator("#question-reader");
    const checkVoice=async selector=>{
      const control=page.locator(selector).first();
      const id=await control.getAttribute("data-clip");
      assert.match(id,/^ask-[0-9]+$/);
      await control.click();
      await page.waitForFunction(id=>{
        const audio=document.querySelector("#question-reader");
        return new URL(audio.src,location.href).pathname.endsWith(id+".mp3") && !audio.paused && audio.currentTime>0;
      },id);
      assert(await reader.isHidden());
      assert.equal(await page.locator("audio,video").evaluateAll(nodes=>nodes.filter(x=>!x.paused).length),1);
      await control.click();
      assert(await reader.evaluate(a=>a.paused));
    };
    for(const skill of skills){
      await go(skill);
      await checkVoice("#lesson-think .listen-question");
      await checkVoice(".film .listen-question");
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await go("diagnostic");
    for(const i of [0,1,2,3,4,5]){
      await page.locator(".assessment-menu li").nth(i).locator("button").click();
      await checkVoice(i===4?".printing-area legend .listen-question":".quiz h3 .listen-question");
      assert.equal(await page.locator(".quiz audio[controls],.printing-area audio[controls],.quiz input:checked").count(),0);
      if(i===0){
        await page.locator(".quiz .question-media button").click();
        await page.waitForFunction(()=>document.querySelector(".quiz audio").currentTime>0);
        await checkVoice(".quiz h3 .listen-question");
        assert(await page.locator(".quiz audio").evaluate(a=>a.paused));
      }
      if(i===2 && process.env.SCREEN) await page.locator(".quiz").screenshot({path:"/tmp/question-example.png"});
      await page.getByText("احفظ وارجع إلى المهارات",{exact:true}).click();
    }
    await go("diagnostic");
    await page.locator(".assessment-menu li").nth(3).locator("button").click();
    const quiz=page.locator(".quiz");
    for (let i=0;i<4;i++) {
      await quiz.locator('input[type="radio"]').first().check();
      await quiz.locator(":scope > .actions button").last().click();
    }
    await checkVoice(".quiz h3 .listen-question");
    assert.equal(await quiz.locator("audio[controls]").count(),0);
    assert.equal(await quiz.locator("audio").evaluate(a=>a.currentTime),0);
    await quiz.locator('input[type="text"]').fill("تجربة");
    await quiz.locator(":scope > .actions button").last().click();
    assert.match(await quiz.locator(".feedback").innerText(),/استمع/);
    await page.setViewportSize({width:1366,height:768});
    await go("game-word-baskets");
    await checkVoice(".harvest-panel .listen-question");
    await page.locator(".mona button").last().click();
    await page.locator(".harvest-panel .listen-question").click();
    assert(await reader.evaluate(a=>a.paused));
    assert.deepEqual(errors,[]);
    console.log("Verified all six stations, diagnostics, playback isolation, mute and stop.");
    if(process.env.CHECK_ALL){
      const count=await page.evaluate(async()=>{
        const scripts=await (await fetch("content/question-scripts.json")).json();
        const spoken=await (await fetch("content/question-fusha.json")).json();
        if(Object.keys(scripts).some(id=>!spoken[id]?.trim())) throw new Error("Missing Arabic script");
        const ctx=new OfflineAudioContext(1,1,16000);
        for(const id of Object.keys(scripts)){
          const response=await fetch("assets/audio/teacher/"+id+".mp3?v=fusha");
          if (!response.ok) throw new Error(id+" unavailable");
          const decoded=await ctx.decodeAudioData(await response.arrayBuffer());
          if (!(decoded.duration>0)) throw new Error(id+" invalid");
        }
        return Object.keys(scripts).length;
      });
      console.log("Decoded",count,"question clips");
    }
  } finally { await b.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
