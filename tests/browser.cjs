const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = process.env.BUSTAN_TEST_URL || "http://127.0.0.1:3030/";
const skillIds = ["listening","reading","grammar","spelling","handwriting","expression"];
const stationNames = ["شجرة الحكايات","شجرة القراءة","حديقة النحو","واحة الإملاء","مرسم الخط","زهور التعبير"];
const storageKey = "bustan-progress-v1";

async function run() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || "/usr/bin/chromium",args:["--no-sandbox"]});
  try {
    const context = await browser.newContext({acceptDownloads:true,viewport:{width:1280,height:900},reducedMotion:"reduce"});
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror",error=>errors.push(error.message));
    const open = path => page.goto(base+path);
    const saved = () => page.evaluate(key=>JSON.parse(localStorage.getItem(key)),storageKey);
    const quiz = page.locator(".quiz");
    const next = () => quiz.locator(":scope > .actions button").last().click();
    const position = i => page.locator(".assessment-menu > li").nth(i);
    const finish = () => quiz.getByRole("button",{name:"تَسْلِيمُ الْإِجَابَاتِ"}).click();
    async function checkExpressionAudio(){
      const sources=await page.locator(".scene-content audio").evaluateAll(nodes=>nodes.map(n=>n.src).filter(src=>src.includes("/expression")));
      assert.equal(sources.length,1);
      assert.match(sources[0],/expression-guidance\.mp3/);
    }
    const chooseStep = async index => {
      const steps = page.locator("#station-steps");
      assert.equal(await steps.isVisible(),false);
      await page.getByRole("button",{name:"خطوات المحطة",exact:true}).click();
      await steps.locator(".steps button").nth(index).click();
    };

    async function playToEnd(locator) {
      await locator.evaluate(async audio => {
        await audio.play();
        if (!Number.isFinite(audio.duration) || !(audio.duration>0)) throw new Error("Audio has no duration");
        audio.pause();
        // Trigger the completion transition after real playback without waiting through every clip.
        audio.dispatchEvent(new Event("ended"));
      });
    }

    async function answer(item, correct=true) {
      if (item.audio) await playToEnd(quiz.locator(":scope > .voice-panel audio").last());
      if (item.type === "choice") {
        const target = quiz.locator(".target");
        const control = item.correct + Number(!correct);
        const index = control % item.answers.length;
        if (await target.count()) await target.nth(index).click();
        else await quiz.locator('input[type="radio"]').nth(index).check();
      }
      if (item.type === "fill") await quiz.locator('input[type="text"]').fill(correct ? item.correct[0] : "جواب مختلف");
      if (item.type === "match") {
        for (const [i,pair] of item.pairs.entries()) await quiz.locator("select").nth(i).selectOption(pair[1]);
      }
      if (item.type === "order") {
        for (const i of correct ? item.correct : [...item.correct].reverse()) await quiz.locator(".choices button").nth(i).click();
      }
    }

    async function formal(items, pass = items.length) {
      for (const [i,item] of items.entries()) {
        await answer(item,i<pass);
        await next();
      }
      await finish();
    }

    async function rateHandwriting(required, pass = required) {
      const rubric = page.locator(".rubric");
      assert.equal(await rubric.locator("fieldset").count(),required);
      for (let i=0;i<required;i++) await rubric.locator("select[name^='task-']").nth(i).selectOption(i<pass ? "1" : "0");
      await rubric.locator("input[type=checkbox]").check();
      if(required===6){
        await rubric.locator(".teacher-code").fill("1111");
        await rubric.locator("button[type=submit]").click();
        await rubric.getByText(/الرمز غير صحيح/).waitFor();
        assert.ok(!(await saved()).mastery.handwriting);
      }
      await rubric.locator(".teacher-code").fill("5839");
      await rubric.getByRole("button",{name:"احفظ تقدير المعلم"}).click();
      await rubric.waitFor({state:"detached"});
    }
    async function ratePerformance() {
      const rubric=page.locator(".rubric");
      for (const select of await rubric.locator("select").all()) await select.selectOption("3");
      await rubric.locator("input[type=checkbox]").check();
      await rubric.locator(".teacher-code").fill("5839");
      await rubric.locator(".teacher-code").fill("9999");
      await rubric.locator("button[type=submit]").click();
      await rubric.getByText(/الرمز غير صحيح/).waitFor();
      await rubric.locator(".teacher-code").fill("5839");
      await rubric.getByRole("button",{name:"حِفْظُ تَقْوِيمِ الْمُعَلِّمِ"}).click();
      await rubric.locator(".pin-status:empty").waitFor({state:"attached"});
    }

    const fallbackPage = await browser.newPage({viewport:{width:390,height:844}});
    await fallbackPage.route(url=>url.pathname.endsWith("/js/stations.js"), route=>route.abort());
    await fallbackPage.goto(base+"orchard.html");
    const stationLinks = fallbackPage.locator("#station-links a");
    assert.deepEqual(await stationLinks.allTextContents(),stationNames);
    assert.deepEqual(await stationLinks.evaluateAll(links=>links.map(link=>link.hash.slice(1))),skillIds);
    await stationLinks.first().click();
    await fallbackPage.waitForURL("**/sections.html#listening");
    await fallbackPage.close();

    await open("");
    assert.equal(await page.getByText("الاسم اختياري",{exact:true}).count(),0);
    await page.locator(".welcome-art").evaluate(async image=>await image.decode());
    assert.deepEqual(await page.locator(".welcome-art").evaluate(image=>[image.naturalWidth,image.naturalHeight]),[1751,2336]);
    assert.equal(await page.locator(".station-link").count(),0);
    assert.equal(await page.locator('a[href="teacher-guide.html"]').count(),0);
    await page.locator("#start-journey").click();
    await page.waitForURL("**/orchard.html#goals");
    await open("about.html");
    await page.getByRole("link",{name:"دليل المعلم"}).click();
    await page.waitForURL("**/teacher-guide.html");
    await open("");
    await page.locator("[data-settings]").click();
    await page.getByLabel("داكن",{exact:true}).check();
    assert.equal(await page.locator("html").getAttribute("data-theme"),"dark");
    await page.getByLabel("فاتح",{exact:true}).check();
    await page.locator("#settings-sound").uncheck();
    assert.equal((await saved()).muted,true);
    await page.locator("#settings-sound").check();
    await page.getByRole("button",{name:"تم",exact:true}).click();
    await page.locator("#learner-name").fill("قارئ الضاد");
    await page.locator("#start-journey").click();
    await page.waitForURL("**/orchard.html#goals");
    await page.getByRole("heading",{name:"ماذا سأتعلم؟",exact:true}).waitFor();
    await page.getByRole("link",{name:"المحطات التعليمية",exact:true}).click();
    await page.locator(".station-link").first().waitFor();
    assert.equal(await page.locator("#station-links").isVisible(),false);
    assert.equal(await page.locator(".station-link").count(),6);
    assert.deepEqual(await page.locator(".station-card h3").allTextContents(),stationNames);
    assert.deepEqual(await page.locator(".station-link").evaluateAll(links=>links.map(link=>link.hash.slice(1))),skillIds);
    assert.deepEqual(await page.locator(".station-progress progress").evaluateAll(bars=>bars.map(bar=>bar.value)),[0,0,0,0,0,0]);
    const photos = await page.locator(".station-art").evaluateAll(async images=>{
      await Promise.all(images.map(image=>{image.loading="eager";return image.decode();}));
      return images.map(image=>[image.naturalWidth,image.naturalHeight]);
    });
    assert.deepEqual(photos,[[740,796],...[1,2,3,4,5].map(()=>[600,1000])]);
    assert.equal(await page.locator(".garden-map, .map-greeting").count(),0);
    assert.equal(await page.getByText("استمع إلى الترحيب",{exact:true}).count(),0);
    assert.equal(await page.getByRole("heading",{name:"ماذا سأتعلم؟",exact:true}).count(),0);
    assert.equal((await saved()).profile.name,"قارئ الضاد");
    const {forms,games,bookCloze} = await page.evaluate(async()=>{
      const assessment = await import("./content/assessment.js");
      const activities = await import("./content/activities.js");
      return {forms:assessment.forms,games:activities.games,bookCloze:activities.bookCloze};
    });
    for(const questions of Object.values(forms.diagnostic)){
      assert.equal(questions.length,6);
      assert.ok(questions.every(q=>q.subskill && (q.type!=="choice" || q.answers.length>=3)));
    }
    await open("sections.html#story");
    await page.getByRole("button",{name:"تابع الحكاية"}).click();
    await page.getByRole("link",{name:"تخطّ الحكاية"}).click();
    await page.getByRole("heading",{name:"اكتشف قدراتك"}).waitFor();
    await open("teacher-guide.html");
    for(const input of await page.locator("#teacher-setup input").all()) await input.fill("5839");
    await page.getByRole("button",{name:"حفظ الرمز"}).click();
    await page.getByText(/تم إعداد رمز/).waitFor();
    await open("sections.html#diagnostic");
    await position(0).getByRole("button").click();
    assert.equal(await quiz.locator(".transcript").count(),0);
    assert.match(await quiz.locator("audio").getAttribute("src"),/listening-check.mp3/);
    await answer(forms.diagnostic.listening[0]);
    await next();
    assert.match(await quiz.locator(".feedback").innerText(),/استمع إلى التسجيل/);
    await playToEnd(quiz.locator("audio"));
    await formal(forms.diagnostic.listening,1);
    await page.getByRole("button",{name:"مهارة أخرى"}).click();

    for (const [i,id] of skillIds.entries()) {
      if (!i) continue;
      await position(i).getByRole("button").click();
      if (id==="handwriting") await rateHandwriting(6,4);
      else if (id==="grammar") {
        await answer(forms.diagnostic.grammar[0]);
        await next();
        await page.reload();
        await position(i).getByRole("button",{name:"تابع المحاولة"}).click();
        await formal(forms.diagnostic.grammar.slice(1));
      } else await formal(forms.diagnostic[id],id==="reading" ? 3 : 6);
      await page.getByRole("button",{name:"مهارة أخرى"}).click();
    }
    assert.deepEqual((await saved()).routes,{listening:0,reading:1,grammar:2,spelling:2,handwriting:1,expression:2});
    assert.equal((await saved()).diagnostic.skills.grammar,100);

    console.log("Verified six diagnostic routes and resumption");
    const before = await saved();
    assert.ok(!Object.values(before.mastery).some(Boolean),"diagnosis alone awards no fruit");
    for (const route of [0,1,2]) {
      await page.evaluate(({storageKey,before,skillIds,route})=>{
        localStorage.setItem(storageKey,JSON.stringify({...before,routes:Object.fromEntries(skillIds.map(id=>[id,route]))}));
      },{storageKey,before,skillIds,route});
      await page.reload();
      for (const id of skillIds) {
        await open("sections.html#"+id);
        if(route===0){
          const goal=await page.evaluate(async id=>(await import("./content/activities.js")).skills[id].goal,id);
          if(id==="handwriting"){
            assert.equal(await page.locator(".printing-area audio").count(),0);
            assert.match(await page.locator("#lesson-listen audio").getAttribute("src"),/handwriting\.mp3/);
          }
          if(id==="expression") await checkExpressionAudio();
          const header=await page.locator(".lesson-hero").innerText();
          assert.ok(!header.includes(goal) && !header.includes("من حياتي"));
          const goals=page.locator(".card").filter({has:page.getByRole("heading",{name:"ماذا ستتعلم؟",exact:true})}).last();
          assert.ok((await goals.innerText()).includes(goal));
          assert.match(await goals.innerText(),/من حياتي/);
        }
        await chooseStep(2);
        if (id==="reading" && route===0) assert.match(await page.locator(".lesson-example").last().innerText(),/مَوَاخِرُ/);
        if (id==="handwriting") assert.equal(await page.locator("canvas").count(),1);
        else assert.ok(Number(await quiz.locator("progress").getAttribute("max"))>=2);
        if(route===2){
          await chooseStep(3);
          const answerBox=page.getByLabel("إجابتي عن التحدي");
          const compare=page.getByRole("button",{name:"قارن بالنموذج"});
          assert.ok(await compare.isDisabled());
          await answerBox.fill("إجابة تجريبية");
          await compare.click();
          assert.ok(await compare.locator("xpath=following-sibling::p").isVisible());
        }
      }
    }
    await page.evaluate(({storageKey,before})=>localStorage.setItem(storageKey,JSON.stringify(before)),{storageKey,before});
    await page.reload();
    await open("sections.html#listening");
    await chooseStep(2);
    await page.locator(".rafiq-float summary").click();
    await page.locator("#rafiq-question").fill("ما الإجابة؟");
    await page.getByRole("button",{name:"أرسل",exact:true}).click();
    assert.match(await page.locator(".rafiq-reply").innerText(),/جرّب أولًا/);
    await page.locator(".rafiq-reply audio").evaluate(async audio=>{ await audio.play(); audio.pause(); });
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".rafiq-float").getAttribute("open"),null);
    await chooseStep(4);
    await playToEnd(quiz.locator("audio"));
    await formal(forms.formative.listening,2);
    assert.equal((await saved()).practice.listening,40);
    assert.ok((await saved()).errors.listening.includes("تفاصيل مسموعة"));
    await page.getByRole("button",{name:"عالج موضع الصعوبة"}).click();
    assert.match(await page.locator(".lesson-board").innerText(),/موضع التدريب/);
    await chooseStep(4);
    await playToEnd(quiz.locator("audio"));
    await formal(forms.review.listening);
    assert.equal((await saved()).routes.listening,2);
    assert.ok((await saved()).mastery.listening);

    for (const id of skillIds.slice(1)) {
      await open("sections.html#"+id);
      if (id==="reading") {
        await chooseStep(1);
        assert.equal(await page.locator(".quran-text span").count(),10);
        await page.getByLabel("تلاوة سورة النحل — إسلام صبحي").evaluate(async audio=>{await audio.play();audio.pause();});
      }
      if (id==="expression") {
        await chooseStep(3);
        await page.getByLabel("عنواني المقترح").fill("رحمة بالحيوان");
        for (const [i,value] of bookCloze.order.entries()) await page.locator(".book-cloze select").nth(i).selectOption(String(value));
        await page.getByRole("button",{name:"تحقّق من الفراغات"}).click();
        assert.match(await page.locator(".book-cloze .feedback").innerText(),/٩ من ٩/);
        await checkExpressionAudio();
        await page.getByLabel("عنوان قصتي").fill("العصفور");
        await page.getByLabel("مسودتي").fill("رأيت عصفورًا. سقيتُ عصفورًا. تركتُه يشرب بأمان.");
      }
      await chooseStep(4);
      if (id==="handwriting") await rateHandwriting(5);
      else await formal(forms.formative[id]);
      if (id==="reading" || id==="expression") await ratePerformance();
      assert.ok((await saved()).mastery[id],id+" has no fruit");
    }

    console.log("Verified guided treatment and formative mastery");
    await open("sections.html#certificate");
    await page.getByText("بعد إتقان المهارات الست",{exact:false}).waitFor();
    for(const route of ["assessment","assessment-skills"]){
      await open("sections.html#"+route);
      await page.locator(".post-hero h1").waitFor();
      assert.equal(await page.locator(".post-hero audio, .post-hero .voice-panel").count(),0);
      assert.equal(await page.locator(".assessment-menu > li").count(),6);
      for(const width of [390,1280]){
        await page.setViewportSize({width,height:900});
        const art=page.locator(".post-hero .scene-picture > img").first();
        await art.evaluate(img=>img.decode());
        assert.ok((await art.boundingBox()).height > (width===390 ? 180 : 265));
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      }
    }
    for (const [i,id] of skillIds.entries()) {
      await position(i).getByRole("button").click();
      if (id==="handwriting") await rateHandwriting(5);
      else {
        if (id==="listening") await playToEnd(quiz.locator("audio"));
        await formal(forms.assessment[id]);
      }
      await page.getByRole("button",{name:"مهارة أخرى"}).click();
    }
    await open("sections.html#certificate");
    await page.locator(".certificate").waitFor();
    assert.match(await page.locator(".certificate").innerText(),/قارئ الضاد/);
    assert.deepEqual(await page.locator(".certificate .credits p").allTextContents(),[
      "إعداد الطالبة: فاطمة نعيم قبلان","إشراف الأستاذ الدكتور: مجدي عقل",
    ]);
    assert.equal((await page.pdf({format:"A4"})).subarray(0,4).toString(),"%PDF");

    console.log("Verified six post-tests and printable certificate");
    const {vocabulary, ...choiceGames} = games;
    for (const [id, game] of Object.entries(choiceGames)) {
      await open("sections.html#game-"+id);
      const choices = page.locator(".harvest-choices button");
      for (const [index,item] of game.questions.entries()) {
        await page.getByRole("heading",{name:item.prompt,exact:true}).waitFor();
        if (item.type === "order") {
          const bank = page.locator(".sentence-bank");
          assert.deepEqual(await bank.locator("button").allTextContents(),item.answers);
          for (const position of item.correct) {
            await bank.getByRole("button",{name:item.answers[position],exact:true}).click();
          }
          assert.deepEqual(await page.locator(".sentence-answer button").allTextContents(),
            item.correct.map(position=>item.answers[position]));
        } else {
          assert.deepEqual(await choices.locator(":scope > span:last-child").allTextContents(),item.answers);
        }
        if (item.audio) {
          await page.getByRole("button",{name:"استمع إلى الكلمة",exact:true}).click();
          await page.waitForFunction(() => document.querySelector(".harvest-listen audio")?.ended,
            null, {timeout:5000});
        }
        const answer = choices.nth(item.correct);
        if (item.word && index === 0) {
          await page.locator(".basket-word").dragTo(answer);
          assert.equal(await answer.getAttribute("aria-pressed"),"true");
        } else if (item.type === "choice") {
          await answer.click();
        }
        await page.getByRole("button",{name:"تحقّق من إجابتي",exact:true}).click();
        assert.equal(await page.locator(".harvest-feedback").innerText(),item.feedback);
        await page.getByRole("button",{name:index === game.questions.length-1 ? /عرض النتيجة/ : /تابع/}).click();
      }
      await page.getByRole("heading",{name:"جمعت ثمرة!",exact:true}).waitFor();
      assert.equal(await page.locator(".harvest-result strong").innerText(),"١٠٠٪");
      assert.equal((await saved()).games[id+"-0"],3);
      await page.getByRole("link",{name:"كل الألعاب",exact:true}).click();
      await page.getByRole("article",{name:game.title}).getByText("ثمرة مجمّعة").waitFor();
    }

    await open("sections.html#game-vocabulary");
    for (const [round,{pairs}] of vocabulary.questions.entries()) {
      const wordButtons = page.locator(".matching-words button");
      const meaningButtons = page.locator(".matching-meanings button");
      await wordButtons.first().waitFor();
      assert.deepEqual(await wordButtons.allTextContents(),pairs.map(([word])=>word));
      assert.deepEqual(await meaningButtons.allTextContents(),vocabulary.meaningOrder.map(index=>pairs[index][1]));
      for (const [index,[word,meaning]] of pairs.entries()) {
        await page.locator(".matching-words").getByRole("button",{name:word,exact:true}).click();
        if (round === 0 && index === 0) {
          await meaningButtons.first().click();
          assert.match(await page.locator(".matching-feedback").innerText(),/يمكنك تجربة معنى آخر/);
          assert.equal(await page.locator(".matching-progress progress").getAttribute("value"),"0");
        }
        await page.locator(".matching-meanings").getByRole("button",{name:meaning,exact:true}).click();
      }
    }
    await page.getByRole("heading",{name:"جمعت ثمرة!",exact:true}).waitFor();
    assert.equal(await page.locator(".harvest-result strong").innerText(),"١٠ مطابقات");
    assert.equal((await saved()).games["vocabulary-0"],2);
    await page.getByRole("button",{name:"العب مجددًا",exact:true}).click();
    assert.equal(await page.locator(".matching-progress progress").getAttribute("value"),"0");

    await open("sections.html#game-draw");
    const canvas = page.locator("canvas");
    await page.getByRole("heading",{name:"لوحة الخط",exact:true}).waitFor();
    assert.equal(await page.locator(".drawing-forms button").count(),8);
    await page.locator(".drawing-forms").getByRole("button",{name:"ح",exact:true}).click();
    assert.equal(await page.locator(".drawing-sample strong").innerText(),"ح");
    await page.getByRole("button",{name:"حرّك النموذج",exact:true}).click();
    assert.equal(await page.locator(".drawing-trace").evaluate(path=>path.getAnimations().length),1);
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x+40,box.y+40);
    await page.mouse.down();
    await page.mouse.move(box.x+100,box.y+60,{steps:10});
    await page.mouse.up();
    await page.getByRole("button",{name:"احفظ المقارنة",exact:true}).click();
    assert.match(await page.locator(".drawing-status").innerText(),/اختر معيارًا واحدًا/);
    await page.locator(".drawing-checks input").first().check();
    await page.getByRole("button",{name:"احفظ المقارنة",exact:true}).click();
    assert.deepEqual((await saved()).selfChecks.drawingGame,[true,false,false]);
    await page.reload();
    assert.equal(await page.locator(".drawing-checks input").first().isChecked(),true);

    await open("sections.html#results");
    assert.match(await page.locator(".report").innerText(),/\+٨٣ نقطة مئوية/);
    const download = page.waitForEvent("download");
    await page.getByRole("button",{name:"تصدير النتائج"}).click();
    assert.equal((await download).suggestedFilename(),"bustan-progress.json");
    const media=await page.evaluate(async()=>{
      const {voices,teacherAudioPath,audioPath}=await import("./js/widgets.js");
      const ctx=new OfflineAudioContext(1,1,16000);
      const durations=[];
      for(const url of [...Object.keys(voices).map(teacherAudioPath),audioPath]){
        const data=await (await fetch(url)).arrayBuffer();
        durations.push((await ctx.decodeAudioData(data)).duration);
      }
      return durations;
    });
    console.log("Decoded",media.length,"audio files");
    assert.equal(media.length,77);
    assert.ok(media.every(n=>Number.isFinite(n) && n>0));
    for (const width of [320,390,768,1280]) {
      await page.setViewportSize({width,height:880});
      for (const path of ["","orchard.html","orchard.html#goals",...skillIds.map(id=>"sections.html#"+id),"sections.html#diagnostic","sections.html#results","teacher-guide.html","about.html","references.html"]) {
        assert.equal((await open(path))?.status() ?? 200,200);
        await page.locator("h1:visible").waitFor();
        assert.equal(await page.locator("html").getAttribute("dir"),"rtl");
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,path+" overflows at "+width);
        if (skillIds.includes(path.split("#")[1]) && path.startsWith("sections.html")) {
          const art = page.locator(".lesson-hero .scene-picture img");
          assert.equal(await page.locator(".station-heading-meta img, .station-scene").count(),0);
          assert.ok(await page.locator(".lesson-kicker").isVisible());
          await art.evaluate(image=>image.decode());
          assert.ok(await art.evaluate(image=>{
            const style = getComputedStyle(image);
            const {width,height} = image.getBoundingClientRect();
            const proportionalHeight = width * image.naturalHeight / image.naturalWidth;
            return width >= 140 && style.objectFit === "contain" &&
              Math.abs(height - proportionalHeight) < 1;
          }),path+" shows the full lesson image at "+width);
          assert.ok(await page.locator(".lesson-hero h1").evaluate(title=>
            parseFloat(getComputedStyle(title).fontSize) >= 32));
        }
        if (path === "orchard.html") {
          await page.locator(".station-cover").last().waitFor({state:"attached"});
          const covers = await page.locator(".station-cover").evaluateAll(elements=>elements.map(element=>{
            const frame = element.getBoundingClientRect();
            const image = element.firstElementChild;
            const art = image.getBoundingClientRect();
            return {x:frame.x,y:frame.y,width:frame.width,height:frame.height,
              contained:Math.abs(frame.width-art.width)<1 && Math.abs(frame.height-art.height)<=1 &&
                getComputedStyle(image).objectFit==="contain"};
          }));
          assert.ok(covers.every(cover=>cover.contained && cover.height===covers[0].height &&
            Math.abs(cover.width-covers[0].width)<1),"uniform, uncropped artwork at "+width);
          const columns = width >= 900 ? 3 : 2;
          assert.equal(covers[0].y,covers[columns-1].y);
          assert.ok(covers[0].x>covers[1].x && covers[columns].y>covers[0].y,"responsive RTL columns at "+width);
          assert.deepEqual(await page.locator(".station-progress progress").evaluateAll(bars=>bars.map(bar=>bar.value)),[100,100,100,100,100,100]);
          assert.equal(await page.locator("#goals").isVisible(),false);
          await page.getByRole("link",{name:"الأهداف",exact:true}).click();
          await page.getByRole("heading",{name:"ماذا سأتعلم؟",exact:true}).waitFor();
          assert.equal(await page.locator("#orchard").isVisible(),false);
          await page.goBack();
          await page.locator("#orchard").waitFor();
        }
        if (path === "orchard.html#goals") {
          await page.locator("#goal-cards li").last().waitFor();
          assert.equal(await page.locator("#goal-cards li").count(),6);
          assert.equal(await page.locator("#orchard").isVisible(),false);
          await page.getByRole("heading",{name:"خريطة البستان المصورة",exact:true}).waitFor();
          await page.locator(".orchard-map-image").scrollIntoViewIfNeeded();
          await page.locator(".orchard-map-image").evaluate(async image=>{ await image.decode(); });
          const markers = page.locator(".map-marker");
          assert.deepEqual(await markers.evaluateAll(links=>links.map(link=>link.hash.slice(1))),skillIds);
          assert.ok((await markers.locator("small").allTextContents()).every(status=>status.includes("١٠٠٪")));
          assert.ok(await page.locator(".orchard-map-board").evaluate(board=>{
            const bounds = board.getBoundingClientRect();
            const pins = [...board.querySelectorAll(".map-marker")].map(pin=>pin.getBoundingClientRect());
            return pins.every((pin,index)=>pin.left>=bounds.left && pin.right<=bounds.right &&
              pin.top>=bounds.top && pin.bottom<=bounds.bottom && pins.slice(index+1).every(other=>
                pin.right<=other.left || pin.left>=other.right || pin.bottom<=other.top || pin.top>=other.bottom));
          }), "map markers stay inside the image without overlapping at " + width);
          await page.getByRole("link",{name:"المحطات التعليمية",exact:true}).click();
          await page.locator("#orchard").waitFor();
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log("Passed: cover, navigation, assessments, 18 station routes, mastery recovery, all nine video-matched games, Rafiq, 77 audio assets, PDF/export, and 4 RTL widths.");
  } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
