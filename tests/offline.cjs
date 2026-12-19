const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
 try{
 const ctx=await b.newContext({viewport:{width:390,height:844}});
 const p=await ctx.newPage();
 p.on("pageerror",e=>console.error(e.message));
 const base=process.env.BUSTAN_TEST_URL||"http://127.0.0.1:3030/";
 await p.goto(base+"about.html");
 await p.click("#download-lessons");
 await p.waitForFunction(()=>/تم الحفظ|تعذّر/.test(document.querySelector("#download-status").textContent));
 assert.match(await p.innerText("#download-status"),/تم الحفظ/);
 await ctx.setOffline(true);
 await p.goto(base+"sections.html#diagnostic");
 await p.waitForSelector(".assessment-menu");
 assert.equal(await p.locator(".assessment-menu li").count(),6);
 assert.equal(await p.evaluate(async()=> (await fetch("surah-al-nahl-05-14.mp3",{headers:{Range:"bytes=0-100"}})).status),206);
 await p.evaluate(async()=>{
 const {state,save}=await import("./js/progress.js");
 state.diagnostic={skills:{handwriting:100,grammar:100}};
 state.routes={handwriting:2,grammar:2};
 save();
 });
 await p.goto(base+"orchard.html");
 await p.goto(base+"sections.html#handwriting");
 await p.locator("#lesson-think .listen-question").click();
 await p.waitForFunction(()=>document.querySelector("#question-reader").currentTime>0);
 await p.getByRole("button",{name:"خطوات المحطة",exact:true}).click();
 await p.locator("#station-steps .steps button").nth(2).click();
 const canvas=p.locator("canvas");
 await canvas.scrollIntoViewIfNeeded();
 const rect=await canvas.boundingBox();
 await p.mouse.move(rect.x+40,rect.y+40);
 await p.mouse.down();
 await p.mouse.move(rect.x+100,rect.y+65,{steps:8});
 await p.mouse.up();
 await p.getByRole("button",{name:"احفظ النموذج"}).click();
 await p.goto(base+"sections.html#results");
 await p.locator('img[alt="نموذج ج"]').waitFor();
 await p.goto(base+"sections.html#listening");
 await p.waitForFunction(()=>document.querySelector("#lesson-listen .transcript")?.textContent.includes("رُوِيَ"));
 assert.match(await p.locator("#lesson-listen audio").getAttribute("src"),/listening-story.mp3/);
 await p.locator("#lesson-listen audio").evaluate(async a=>{await a.play();a.pause()});
 console.log("Mona recording with anonymous reading text passed");
 console.log("Offline diagnostic, range audio and handwriting report passed");
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
