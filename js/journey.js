import {readQuestion,compactRecording} from "./question-voice.js?v=marks14";
import {written,blanks} from "../content/question-text.js";
import {films} from "../content/films.js?v=marks14";
import {guide as narrate,feedback} from "./narration.js";
import { skills, games, routes, bookCloze } from "../content/activities.js?v=marks14";
import { state, save, restart, threshold, track, arabic, medals, stars, points, logAttempt, updateMastery, routeFrom, updateCertificate, canCertify, isScore, improvement } from "./progress.js";
import { node, link, button, img, paragraph, player, stopAudio, voices, quiz, hasNewAudio, rafiq, rafiqPortrait, teacherAudioPath } from "./widgets.js?v=marks14";

import { drawingBoard } from "./drawing-game.js?v=marks14";
import { lessonNotes } from "../content/lesson-notes.js?v=marks14";
import { project, trees, rubricRequired } from "../content/project.js?v=station-order";
import { questionsFor, handwritingTasks, listeningClip } from "../content/assessment.js?v=marks14";
import { remedies } from "./guide.js?v=marks14";

import { passage } from "../content/assessment.js?v=marks14";
import {gateFields, teacherGate, challenge, examples, evidence} from "./portfolio.js?v=marks14";

const main = document.querySelector("#main");
const home = "orchard.html#orchard";
const keys = Object.keys(trees);
const screen = id => "sections.html#" + id;
const fruitArt = id => img("rewards/" + id + ".webp", skills[id].fruit, "fruit");
const back = () => link("الْعَوْدَةُ إِلَى الْبُسْتَانِ", home);
const actions = (...items) => node("div",{class:"actions"},items);
const heading = (tag, text) => node(tag, {}, text);
const card = (...items) => node("section", { class:"card" },items);
const meter = (current,total,label) => node("progress", {value:current,max:total,"aria-label":label});
const percent = n => arabic(n)+"٪";
const objective = rubricRequired;
const rubric = {
  reading:["سَلَامَةُ النُّطْقِ","الطَّلَاقَةُ","مُرَاعَاةُ الْوَقْفِ"],
  handwriting:["شكل الجسم","النقطة","الاتصال","السطر","الوضوح"],
  expression:["المعنى","الترابط","ملاءمة الكلمات","سلامة الجمل","علامات الترقيم"],
};
const readQuran = fetch("content/quran.json").then(r => {
  if (!r.ok) throw new Error("Quran text unavailable");
  return r.json();
}).catch(() => []);

function scene(title, { voice, art, showTeacher = true } = {}) {
  const h1 = node("h1", {id:"scene-title",tabindex:"-1"}, title);
  const hero = node("header", {class:"scene-hero"},
    node("div", {class:"scene-copy"}, h1, voice ? player(voice) : null),
    node("div", {class:"scene-picture"}, art ? img(art) : null, showTeacher ? rafiqPortrait("رفيق الضاد", "guide-teacher") : null));
  const body = node("div", {class:"scene-content"});
  main.replaceChildren(hero,body);
  document.title = title + " | بُسْتَانُ الضَّادِ";
  h1.focus({preventScroll:true});
  window.scrollTo(0,0);
  return body;
}

function profile() {
  const body = scene("التَّعَارُفُ", {voice:"profile",art:"identity/book-tree-logo.webp"});
  const name = node("input",{id:"learner-name",maxlength:"32",autocomplete:"off",value:state.profile?.name || ""});
  const avatars = [["listening","الْمُسْتَمِعُ"],["reading","الْقَارِئُ"],["expression","الْمُبْدِعُ"]];
  const choices = node("fieldset",{class:"avatar-choices"},heading("legend","اخْتَرْ شَخْصِيَّةً رَمْزِيَّةً"));
  for (const [id,label] of avatars) {
    const input = node("input",{type:"radio",name:"avatar",value:id});
    input.checked = id === (state.profile?.avatar || "listening");
    choices.append(node("label",{},input,img("stations/"+id+"-tree.webp"),label));
  }
  const form = node("form",{class:"card profile-card",onsubmit:event => {
    event.preventDefault();
    state.profile = {name:name.value.trim(),avatar:new FormData(event.target).get("avatar")};
    save();
    location.assign(canCertify(state) ? screen("certificate") : home);
  }},
  node("label",{for:"learner-name"},"اسْمُكَ الْأَوَّلُ أَوِ اسْمٌ مُسْتَعَارٌ (اخْتِيَارِيٌّ)"),name,choices,
  paragraph("يُحْفَظُ الِاسْمُ وَالتَّقَدُّمُ فِي هَذَا الْمُتَصَفِّحِ فَقَطْ."),
  node("button",{class:"button",type:"submit"},"هَيَّا بِنَا"));
  body.append(form,back());
}

const score = results => results.length ? Math.round(100 * results.filter(x => x.correct).length / results.length) : null;
const mark = value => isScore(value) ? percent(value) : "لم تُقَس بعد";
const nameOf = id => trees[id] + " — " + skills[id].title;

function assessment(final) {
  const id = final ? "assessment" : "diagnostic";
  const body = scene(final ? "التقويم البعدي" : "اكتشف قدراتك",
    final ? {art:"sections/assessment-checklist.webp"}
      : {art:"scenes/orchard-growth.webp",showTeacher:false});
  main.querySelector(".scene-hero").classList.add(final ? "post-hero" : "diagnostic-hero");
  const result = state[id] || {skills:{}, attempts:{}, details:{}};
  result.attempts ||= {};
  result.details ||= {};
  const title = final ? "اختر مهارة للتقويم البعدي" : "اختر مهارة لتكتشف نقطة بدايتك";
  function menu() {
    stopAudio();
    narrate(id,"اختر مهارة");
    body.replaceChildren(card(heading("h2",title),
      paragraph("يمكنك إكمال كل مهارة في وقت مختلف. تظهر النتيجة بعد التسليم، وتُحفظ الإجابات عند المغادرة."),
      node("ul",{class:"assessment-menu"},keys.map(skill=>{
        const status = final && !isScore(state.practice[skill]) ? "أكمل التقويم القصير في المحطة أولًا." : mark(result.skills[skill]);
        const complete = isScore(result.skills[skill]);
        return node("li",{},heading("h3",nameOf(skill)),paragraph(status),
          final && !isScore(state.practice[skill]) ? link("تدرّب في المحطة",screen(skill))
            : !final && complete ? link("ابدأ التدريب",screen(skill))
            : button(state.drafts[id+"-"+skill] ? "تابع المحاولة" : complete ? "أعد المحاولة" : "ابدأ",()=>start(skill)));
      })),
      actions(link("تقرير الأداء",screen("results")),back())));
  }
  function finish(skill, value, method, details = []) {
    state[id] = result;
    result.skills[skill] = value;
    result.attempts[skill] = (result.attempts[skill] || 0) + 1;
    result.details[skill] = {method, details};
    delete state.drafts[id+"-"+skill];
    logAttempt(skill,id,value,details);
    routeFrom(skill,value, final ? "بعدي" : "قبلي");
    updateCertificate();
    save();
    narrate(final?"achievements":"guide-result",final?"تابع إنجازك":"ابدأ التدريب");
    const missed = state.errors[skill];
    const title = node("h2",{tabindex:"-1"},nameOf(skill) + "، " + mark(value));
    const train=link("تدرّب في المحطة",screen(skill));
    train.addEventListener("click",()=>{state.stages[skill]=2; save();});
    body.replaceChildren(card(title,paragraph(routes[state.routes[skill]].title),paragraph(routes[state.routes[skill]].support),
      missed.length ? paragraph("تدريبك التالي: "+missed.join("، ")) : null,
      actions(train,button("مهارة أخرى",menu),link("تقرير الأداء",screen("results")))));
    title.focus();
  }
  function start(skill) {
    stopAudio();
    narrate(skill==="handwriting"?"assessment-handwriting":final?"assessment":"guide-check","أكمل مهارتك");
    const draftKey = id+"-"+skill;
    if (skill === "handwriting") {
      body.replaceChildren(handwritingAssessment(id,(value,details)=>finish(skill,value,"المعلم",details)),button("احفظ وارجع إلى المهارات",menu,true));
    } else {
      body.replaceChildren(quiz(questionsFor(skill,id),{formal:true,draft:state.drafts[draftKey],
        onDraft:draft => { state.drafts[draftKey]={...state.drafts[draftKey],...draft}; save(); },
        ...assessmentMedia(skill,draftKey),
        onDone:results => finish(skill,score(results),"آلي",results),
      }),button("احفظ وارجع إلى المهارات",menu,true));
    }
    body.querySelector("h3, h2")?.focus();
  }
  if (!final && requestedSkill) {
    const skill=requestedSkill;
    requestedSkill=null;
    start(skill);
  } else menu();
}

function assessmentMedia(skill, draftKey) {
  const pre = draftKey?.startsWith("diagnostic-");
  let heard = Boolean(draftKey && state.drafts[draftKey]?.heard);
  return {
    canProceed:()=>skill !== "listening" || heard || "استمع إلى التسجيل كاملًا قبل المتابعة.",
    resources:() => {
      if (pre && skill==="reading") return paragraph(passage);
      if (skill === "reading") return node("details",{},node("summary",{},"اقرأ الآيات"),quran(false));
      if (skill !== "listening") return null;
      const panel = compactRecording(player(pre ? "listening-check" : listeningClip,{transcript:false}),"استمع إلى الحكاية");
      panel.querySelector("audio").addEventListener("ended",()=>{
        heard = true;
        if (draftKey) {
          (state.drafts[draftKey] ||= {}).heard = true;
          save();
        }
      });
      return panel;
    },
  };
}

function handwritingAssessment(form, finish) {
  const tasks = handwritingTasks[form];
  const draftKey = form+"-handwriting";

  const displays = tasks.map((task,index)=>{
    const rating = node("select",{name:"task-"+index, required:""},
      node("option",{value:""},"اختر تقديرًا"),
      node("option",{value:"1"},"تحققت المعايير"),
      node("option",{value:"0"},"يحتاج إلى تدريب"));
    const error = node("select",{name:"error-"+index},
      rubric.handwriting.map(criterion=>node("option",{value:criterion},criterion)));
    const errorLabel = node("label",{},"أبرز موضع للتحسين",error);

    const update = ()=>{
      errorLabel.hidden = rating.value !== "0";
      // Only the submitted teacher assessment is persisted.
    };
    rating.addEventListener("change",update);

    errorLabel.hidden = rating.value !== "0";
    return node("fieldset",{},node("legend",{},"اُكْتُبْ «"+task+"» بِخَطِّ النَّسْخِ",readQuestion(written(task),"استمع إلى مهمّة الخط")),
      node("label",{},"تقدير المعلم",rating),errorLabel);
  });
  return node("form",{class:"card rubric printing-area",onsubmit:async event=>{
    event.preventDefault();
    const data = new FormData(event.target);
    const details = tasks.map((task,i)=>({task,correct:data.get("task-"+i)==="1",subskill:data.get("error-"+i)}));
    if (!await teacherGate(event.target)) return;
    delete state.drafts[draftKey];
    finish(score(details),details);
  }},node("h2",{tabindex:"-1"},"مهمة الخط للطالب والمعلم"),
    compactRecording(player("assessment-handwriting",{transcript:false}),"استمع إلى تعليمات الخط"),
    paragraph("اُكْتُبْ كُلَّ نَمُوذَجٍ فِي دَفْتَرِكَ. يمنح المعلم درجة لكل بند يحقّق شكل الحرف والنقطة والاتصال والسطر والوضوح."),
    evidence("handwriting"),displays,button("اطبع مهام الخط",()=>window.print(),true),
    node("label",{},node("input",{type:"checkbox",required:""}),"أؤكّد أنني المعلم وراجعت الكتابة."),
    gateFields(),node("button",{class:"button",type:"submit"},"احفظ تقدير المعلم"));
}

function quran(withAudio = true, lessonControls = false) {
  const list = node("div",{class:"quran-text","aria-label":"سُورَةُ النَّحْلِ، الْآيَاتُ ٥–١٤"});
  readQuran.then(verses => {
    if (!verses.length) list.textContent="تَعَذَّرَ عَرْضُ الْآيَاتِ. أَعِدْ تَحْمِيلَ الصَّفْحَةِ.";
    else list.replaceChildren(...verses.map(verse=>node("span",{},verse.text+" ",node("b",{class:"verse-number"},arabic(verse.id))," ")));
  });
  return node("div",{},heading("h3","سُورَةُ النَّحْلِ، الْآيَاتُ ٥–١٤"),list,withAudio ? player("recitation",{lessonControls}) : null);
}
function rubricForm(id, onAward) {
  const items = rubric[id];
  const result = node("p",{role:"status"});
  const form = node("form",{class:"card rubric",onsubmit:async event => {
    event.preventDefault();
    const data = new FormData(event.target);
    if (!data.has("confirm")) return;
    if (id==="expression" && (!state.selfChecks.storyTitle?.trim() || state.writing.split(/[.!؟\n]+/).filter(x=>x.trim()).length<3)){
      result.textContent="أكمل عنوان قصتك وثلاث جمل منفصلة بنقاط في نشاط التعبير أولًا.";return;
    }
    if (!await teacherGate(event.target)) return;
    const sum = items.reduce((total,_,index) => total + Number(data.get("rating-"+index)),0);
    state.assessed[id]=Math.round(sum/(items.length*3)*100);
      save();
    const earned = updateMastery(id);
    result.textContent="تَقْدِيرُ الْمُعَلِّمِ: "+percent(state.assessed[id]);
    if (earned) onAward();
  }},heading("h3","بِطَاقَةُ تَقْوِيمِ الْمُعَلِّمِ"),
  paragraph("يُعَبِّئُ الْمُعَلِّمُ هَذِهِ الْبِطَاقَةَ بَعْدَ مُلَاحَظَةِ الْأَدَاءِ. تُحْفَظُ عَلَى هَذَا الْجِهَازِ."),
  evidence(id),...items.map((item,index) => node("label",{},item,
    node("select",{name:"rating-"+index,required:""},
      node("option",{value:""},"اخْتَرِ الْمُسْتَوَى"),
      node("option",{value:"3"},"مُتْقِنٌ (٣)"),node("option",{value:"2"},"فِي طَوْرِ الْإِتْقَانِ (٢)"),node("option",{value:"1"},"يَحْتَاجُ إِلَى دَعْمٍ (١)")))),
  node("label",{},node("input",{type:"checkbox",name:"confirm",required:""}),"أُؤَكِّدُ أَنِّي قَوَّمْتُ الْأَدَاءَ بَعْدَ مُلَاحَظَتِهِ."),
  gateFields(),node("button",{class:"button",type:"submit"},"حِفْظُ تَقْوِيمِ الْمُعَلِّمِ"),result);
  return form;
}

function handwritingVerse() {
  const line = node("div",{class:"quran-text"});
  readQuran.then(verses => line.replaceChildren(...verses.filter(verse=>[6,13,14].includes(verse.id))
    .map(verse=>paragraph(verse.text+" ﴿"+arabic(verse.id)+"﴾"))));
  return node("details",{},node("summary",{},"نموذج النسخ من الكتاب · ص ١١"),
    paragraph("اِنْسَخِ الْآيَةَ ٦ ثُمَّ الْآيَتَيْنِ ١٣ وَ١٤ فِي دَفْتَرِكَ."),line,
    node("a",{href:"مضغوط_S_الوحدة الاولى.pdf#page=15",target:"_blank",rel:"noopener"},"افتح النموذج الأصلي في الكتاب"));
}
function handwriting() {
  const canvas = node("canvas",{width:780,height:310,"aria-label":"مِسَاحَةُ تَتَبُّعِ الْحُرُوفِ"});
  const context = canvas.getContext("2d");
  let letter="ج", active=false, ink=false;
  const message=paragraph("احفظ كل نموذج بعد رسمه ليظهر في تقرير الأداء.");
  function clear() {
    ink=false;
    context.clearRect(0,0,canvas.width,canvas.height);
    context.strokeStyle="#bac8a8";
    context.lineWidth=2;
    for (const y of [90,180,265]) {
      context.beginPath();context.moveTo(24,y);context.lineTo(756,y);context.stroke();
    }
    context.font='700 180px "Noto Naskh Arabic", serif';
    context.textAlign="center";context.fillStyle="#c6d2ba";
    context.fillText(letter,390,180);
  }
  const point = event => {
    const bounds = canvas.getBoundingClientRect();
    return [(event.clientX-bounds.left)*canvas.width/bounds.width,(event.clientY-bounds.top)*canvas.height/bounds.height];
  };
  canvas.addEventListener("pointerdown", event => {
    active=true;
    canvas.setPointerCapture(event.pointerId);
    context.beginPath();context.moveTo(...point(event));
    context.lineWidth=6;context.lineCap="round";context.strokeStyle="#245437";
  });
  canvas.addEventListener("pointermove", event => {
    if (!active) return;
    context.lineTo(...point(event));context.stroke();ink=true;
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) canvas.addEventListener(type,()=>{active=false;});
  clear();
  document.fonts.ready.then(()=>{if(!ink) clear();});
  return node("div",{class:"printing-area"},heading("h3","لوحة الخط"),
    paragraph("١. ارْسُمْ رَأْسَ الْحَرْفِ. ٢. أَتْبِعْهُ بِالِانْحِنَاءِ تَحْتَ السَّطْرِ. ٣. ضَعْ نُقْطَةَ الْجِيمِ دَاخِلَ الْجَوْفِ."),
    paragraph("نَحْوَ الْيَسَارِ ← ج، ح. تَدَرَّبْ عَلَى: جَمَالٌ، حِينَ."),handwritingVerse(),
    node("div",{class:"handwriting-forms",role:"group","aria-label":"اختر نموذج النسخ"},
      ["ج","جـ","ـجـ","ـج","ح","حـ","ـحـ","ـح"].map(form=>{
        const control = button(form,()=>{
          letter = form;
          canvas.setAttribute("aria-label","تتبّع النموذج "+form);
          control.parentElement.querySelectorAll("button").forEach(option=>option.setAttribute("aria-pressed",String(option===control)));
          clear();
        },true);
        control.setAttribute("aria-pressed",String(form===letter));
        return control;
      })),canvas,message,actions(button("احفظ النموذج",()=>{
        if(!ink){message.textContent="ارسم الحرف أولًا.";return;}
        (state.selfChecks.samples ||= {})[letter]=canvas.toDataURL();
        save();
        message.textContent="حُفظ نموذج "+letter+" في تقرير الأداء.";
      }),button("امسح وأعد المحاولة",clear,true),button("اطبع ورقة الخط",()=>window.print(),true)),
    paragraph("يُمْكِنُكَ اسْتِخْدَامُ الْوَرَقَةِ الْمَطْبُوعَةِ. الْمُعَلِّمُ هُوَ مَنْ يُقَوِّمُ جَوْدَةَ الْخَطِّ."));
}
function expression() {
  const reminders = ["اخترتُ عنوانًا مناسبًا.","رتبتُ الأفكار.","راجعتُ الترقيم."];
  const input = node("textarea",{id:"writing-draft",rows:"7",maxlength:"2500",placeholder:"اكتب أفكارك هنا",oninput:event=>{state.writing=event.target.value;save();}},state.writing);
  const printed = paragraph(state.writing);
  printed.className="print-only";
  input.addEventListener("input",()=>{printed.textContent=input.value;});
  return node("div",{class:"printing-area"},heading("h3","اُكْتُبْ ثَلَاثَ جُمَلٍ وَعُنْوَانًا"),paragraph("اُكْتُبْ ثَلَاثَ جُمَلٍ عَنْ مَوْقِفٍ تَرْحَمُ فِيهِ حَيَوَانًا، ثُمَّ ضَعْ عُنْوَانًا قَصِيرًا يُعَبِّرُ عَنِ الْفِكْرَةِ."),
    node("label",{},"عنوان قصتي",node("input",{type:"text",maxlength:90,value:state.selfChecks.storyTitle||"",oninput:e=>{state.selfChecks.storyTitle=e.target.value;save();}})),
    node("label",{for:"writing-draft"},"مسودتي"),input,printed,node("fieldset",{},heading("legend","أُرَاجِعُ عَمَلِي"),
      reminders.map((text,index)=>{
        const check = node("input",{type:"checkbox",onchange:()=>{
          if (!Array.isArray(state.selfChecks.expression)) state.selfChecks.expression = [];
          state.selfChecks.expression[index] = check.checked;
          save();
        }});
        check.checked = state.selfChecks.expression?.[index] === true;
        return node("label",{},check,text);
      })),

    button("طِبَاعَةُ فِقْرَتِي",()=>window.print(),true),compactRecording(player("expression-guidance"),"استمع إلى إرشادات التعبير"));
}
function bookExpression() {
  const title = node("input",{id:"book-cloze-title",required:"",maxlength:"80",value:state.selfChecks.clozeTitle || ""});
  const feedback = node("div",{role:"status",class:"feedback"});
  const attempts = state.selfChecks.clozeAttempts || 0;
  const fields = bookCloze.order.map((_,i)=>{
    const select = node("select",{"aria-label":"الفراغ "+arabic(i+1),name:"blank-"+i,required:""},
      node("option",{value:""},"الفراغ "+arabic(i+1)),
      bookCloze.bank.map((word,index)=>node("option",{value:index},word)));
    select.value=state.selfChecks.cloze?.[i] ?? "";
    select.addEventListener("change",()=>{
      (state.selfChecks.cloze ||= {})[i] = select.value;
      save();
    });
    return select;
  });
  title.addEventListener("input",()=>{state.selfChecks.clozeTitle=title.value;save();});
  return node("form",{class:"book-cloze",onsubmit:event=>{
    event.preventDefault();
    state.selfChecks.clozeAttempts = (state.selfChecks.clozeAttempts || 0)+1;
    save();
    const missed=fields.flatMap((select,i)=>Number(select.value)===bookCloze.order[i] ? [] : [i]);
    feedback.replaceChildren(...[paragraph("صحيح: "+arabic(fields.length-missed.length)+" من "+arabic(fields.length)),
      missed.length ? paragraph("راجع المعنى قبل هذه الفراغات وبعدها: "+missed.map(i=>arabic(i+1)).join("، ")) : paragraph("اطلب من معلمك مراجعة عنوانك."),
      missed.length && state.selfChecks.clozeAttempts >= 2 ? paragraph(missed.map(i=>arabic(i+1)+" ← "+bookCloze.bank[bookCloze.order[i]]).join(" · ")) : null].filter(Boolean));
  }},node("h3",{},"أَكْمِلْ نَصَّ الْكِتَابِ · ص ١٢",readQuestion(blanks(bookCloze),"استمع إلى النصّ وخيارات الفراغات")),
    node("label",{for:"book-cloze-title"},"عنواني المقترح"),title,
    node("p",{class:"cloze-text"},bookCloze.segments.flatMap((part,i)=>[part," ",fields[i] || null," "])),
    node("button",{type:"submit",class:"button"},"تحقّق من الفراغات"),feedback,
    attempts ? paragraph("يمكنك تحسين اختياراتك أو تغيير العنوان.") : null);
}
function lessonMedia(id, stage) {
  if (id==="reading" && stage===1) return quran(true,true);
  if (id==="spelling" && stage===1) return node("div",{class:"lam-chart"},
    node("section",{},heading("h3","اللَّامُ الشَّمْسِيَّةُ"),paragraph("تُكتب اللام، ويُشدَّد الحرف بعدها."),
      paragraph("ت ث د ذ ر ز س ش ص ض ط ظ ل ن"),player("dictation-1",{lessonControls:true})),
    node("section",{},heading("h3","اللَّامُ الْقَمَرِيَّةُ"),paragraph("تُكتب اللام وتُنطَق."),
      paragraph("أ ب ج ح خ ع غ ف ق ك م هـ و ي"),player("dictation-2",{lessonControls:true})));
  if (id==="handwriting" && stage===3) return handwriting();
  if (id==="expression" && stage===3) return node("div",{},bookExpression(),expression());
  return null;
}

function award(id, into) {
  const trophy = node("div",{class:"award",role:"status"},fruitArt(id),img("rewards/wicker-basket.webp"),
    id === "comprehension" ? img("rewards/gold-star.jpg","نَجْمَةٌ ذَهَبِيَّةٌ") : null,
    node("p",{},voices[id+"-mastery"] || "أَحْسَنْتَ! حَصَلْتَ عَلَى ثَمَرَةِ الْمَحَطَّةِ."),id === "listening" ? null : compactRecording(player("feedback-mastery",{transcript:false}),"استمع إلى التهنئة"),
    link("إِلَى سَلَّةِ الْإِنْجَازِ",screen("achievements")));
  into.append(trophy);

}

function filmLesson(id) {
  const [title,question,options,answer,hint]=films[id];
  const film=node("video",{controls:"",playsinline:"",preload:"none",poster:"assets/films/"+id+".jpg",src:"assets/films/"+id+".mp4","aria-label":title});
  film.muted=state.muted;
  film.volume=state.volume;
  const result=node("p",{role:"status"});
  const task=node("fieldset",{},node("legend",{},question,readQuestion({prompt:question,answers:options})),options.map((text,index)=>button(text,()=>{
    film.pause();
    const ok=index===answer;
    result.textContent=ok ? "أحسنت! "+text+" إجابة صحيحة." : hint;
    feedback(ok);
  },true)),result);
  const section=card(heading("h2","شرح المعلّمة · "+title),film,
    node("details",{},node("summary",{},"نصّ الفيديو"),paragraph(voices["film-"+id])),task);
  section.classList.add("film");
  return section;
}

const initialSkill = new URLSearchParams(location.search).get("skill");
let requestedSkill = location.hash === "#diagnostic" && keys.includes(initialSkill) ? initialSkill : null;
function station(id) {
  const skill = skills[id];
  const notes = lessonNotes[id] || {};
  const body = scene(skill.topic,{art:"stations/"+id+"-tree.webp",showTeacher:false});
  body.classList.add("station-content");
  const hero = main.querySelector(".scene-hero");
  hero.classList.add("lesson-hero");
  hero.dataset.lesson = id;
  hero.querySelector(".scene-picture img").fetchPriority = "high";
  const position = keys.indexOf(id);
  hero.querySelector("h1").before(node("div",{class:"station-heading-meta"},
    node("p",{class:"lesson-kicker"},trees[id]+" · "+skill.title)));
  const stationNav = node("nav",{class:"card station-pagination","aria-label":"التنقّل بين محطات الوحدة"},
    node("div",{class:"station-pagination-progress"},
      paragraph("المحطة "+arabic(position+1)+" من "+arabic(keys.length)),
      meter(position+1,keys.length,"موضعك بين محطات الوحدة")),
    node("div",{class:"actions"},
      position>0 ? link("→ السابق: "+trees[keys[position-1]],screen(keys[position-1])) : link("→ جميع المحطات",home),
      position+1<keys.length ? link("التالي: "+trees[keys[position+1]]+" ←",screen(keys[position+1]))
        : link("التقويم البعدي ←",screen("assessment"))));
  const diagnosed = isScore(state.diagnostic?.skills[id]);
  state.current = id;
  state.visits[id] = true;
  let stage = diagnosed ? Math.min(4,state.stages[id] || 0) : 0;
  save();
  function jump(target) {
    if (target >= 2 && !diagnosed) {
      requestedSkill=id;
      location.hash = "diagnostic";
      return;
    }
    stage = target;
    draw();
  }
  const stepsButton = button("خطوات المحطة",()=>{
    const guide = body.querySelector("#station-steps");
    guide.hidden = !guide.hidden;
    stepsButton.setAttribute("aria-expanded",String(!guide.hidden));
    if (!guide.hidden) guide.querySelector('[aria-current="step"]').focus();
  },true);
  stepsButton.setAttribute("aria-controls","station-steps");
  stepsButton.setAttribute("aria-expanded","false");
  hero.querySelector(".scene-copy").append(
    actions(stepsButton,button("ابدأ التدريب",()=>jump(2)),button("التقويم القصير",()=>jump(4),true)));
  const labels = ["التَّمْهِيدُ","الشَّرْحُ وَالْمِثَالُ","تَدْرِيبٌ مُوَجَّهٌ","تَدْرِيبٌ مُسْتَقِلٌّ","التَّقْوِيمُ التَّكْوِينِيُّ"];
  function draw() {
    stopAudio();
    state.stages[id] = stage;
    save();
    const route=state.routes[id] ?? 0;
    narrate(stage<2?"guide-lesson":stage===4?"rafiq-test":id==="handwriting"?"handwriting-guidance":"guide-practice",
      stage<2?"استمع ثمّ تدرّب":stage===4?"راجع إجاباتك":"تدرّب الآن");
    const learning = node("div",{class:"lesson-board"});
    const title=node("h2",{tabindex:"-1"},labels[stage]);
    const panel = card(title);
    const bar=node("nav",{class:"steps","aria-label":"خُطُوَاتُ الْمَحَطَّةِ"},labels.map((name,i)=>{
      const step=button(name,()=>jump(i),true);
      if (stage===i) step.setAttribute("aria-current","step");
      return step;
    }));
    let activeQuestion = {};
    const focusErrors = Array.isArray(state.errors[id]) ? state.errors[id] : [];
    function finishFormative(value, results, area) {
      state.practice[id]=value;
      if (id==="handwriting") state.assessed[id]=value;
      (state.formative[id] ||= []).push({score:value,date:new Date().toISOString(),method:id==="handwriting" ? "المعلم" : "آلي"});
      logAttempt(id,"formative",value,results);
      routeFrom(id,value,"تكويني");
      const earned = updateMastery(id);
      const missed = state.errors[id];
      const resultTitle = node("h3",{tabindex:"-1"},"نَتِيجَةُ النَّشَاطِ: "+percent(value));
      area.replaceChildren(...[resultTitle,
        value >= threshold ? paragraph("بلغتَ معيار الإتقان في هذا التقويم.") : paragraph("تدرّب على موضع الصعوبة، ثم جرّب تقويمًا جديدًا."),
        missed.length ? node("ul",{},missed.map(error=>node("li",{},error+" — "+(remedies[error] || "أعد مراجعة المثال.")))) : null,
        actions(value < threshold ? button("عالج موضع الصعوبة",()=>jump(2)) : link("التقويم البعدي",screen("assessment")),
          button("أعد التقويم",()=>draw(),true))].filter(Boolean));
      narrate(earned?"feedback-mastery":value<threshold?"feedback-retry":"guide-result","نتيجة التقويم");
      if (earned) award(id,area);
      else if (value>=threshold && objective.includes(id) && !state.mastery[id]) area.append(paragraph("اطلب إلى المعلم تقدير الأداء لإكمال ثمرة المحطة."));
      resultTitle.focus();
    }
    function exercise(questions, assess=false) {
      return quiz(questions,{formal:assess, ...assess ? assessmentMedia(id) : {
        resources:()=>id === "listening" ? compactRecording(player(route===0 && stage===2 ? "listening-excerpt" : listeningClip,{transcript:false}),"استمع إلى الحكاية") :
          id === "reading" ? node("details",{},node("summary",{},"اقرأ الآيات"),quran(false)) : null,
      }, feedback:id === "listening" ? undefined : passed=>passed ? "feedback-correct" : "feedback-retry",
      hints:stage===2, support:skill.example, onContext:value=>{activeQuestion=value;},
      onDone(results,area){
        const value=score(results);
        activeQuestion = {};
        if (assess) {
          finishFormative(value,results,area);
          return;
        }
        narrate("guide-next","تابع إلى التقويم");
        const unaided=results.filter(item=>item.firstCorrect && !item.hints).length;
        state.activityScores[id+"-"+stage]=value;
        if (unaided/results.length >= .8) state.activityStars[id+"-"+stage]=1;
        save();
        area.replaceChildren(heading("h3","نَتِيجَةُ التَّدْرِيبِ: "+percent(value)),
          paragraph("إجابات صحيحة من المحاولة الأولى دون تلميح: "+arabic(unaided)+" من "+arabic(results.length)),
          actions(button("أعد التدريب",()=>draw(),true),button("اذهب إلى التقويم القصير",()=>jump(4))));
      }});
    }
    if (stage<=1) {
      const media = lessonMedia(id,1);
      const example = node("div",{class:"lesson-example"},heading("h3","مثال تطبيقي"),paragraph(notes.example || skill.example));
      const lesson = card(heading("h2","نتعلّم معًا"),paragraph(notes.detail || skill.lesson));
      lesson.append(example);
      if (media) lesson.append(media);
      if (notes.terms) lesson.append(heading("h3",id === "reading" ? "بطاقات المفردات" : "أمثلة للمراجعة"),
        node("div",{class:"lesson-terms"},notes.terms.map(([word,meaning]) =>
          node("details",{},node("summary",{},word),paragraph(meaning)))));
      if (id === "reading") lesson.append(actions(
        link("طابق الكلمات بمعانيها",screen("game-vocabulary")),
        link("صنّف الأسماء من الآيات",screen("game-verse-nouns"))));
      if (notes.game) lesson.append(link(notes.gameName,screen("game-"+notes.game)));
      if (notes.situation) lesson.append(node("div",{class:"lesson-example expression-situation"},heading("h3","موقف التعبير"),
        paragraph(notes.situation),button("أكمل أحداث القصة",()=>jump(3),true)));
      lesson.id = "lesson-learn";
      const clip = id==="expression" ? "expression-guidance" : id==="listening" ? listeningClip : id;
      const listening = id==="expression" && stage===0 ? [] : [
        node("section",{id:"lesson-listen"},player(clip,{lessonControls:true}))
      ];
      const think = card(node("h2",{},gameIcon("leaf"),"فكّر أولًا"),node("p",{},notes.reflection || skill.warmup,readQuestion(notes.reflection || skill.warmup)));
      think.id = "lesson-think";
      const goals = card(node("h2",{},gameIcon("target"),"ماذا ستتعلم؟"),paragraph(skill.goal),paragraph(examples[id]));
      learning.classList.add("overview");
      goals.classList.add("lesson-goal");
      learning.append(think,...listening,goals,lesson,filmLesson(id));
      if (id === "handwriting" && stage===0) learning.append(card(handwriting()));
      if (id === "expression" && stage===0) learning.append(card(expression()));
    }
    if (stage===2) {
      if (focusErrors.length) {
        panel.append(heading("h3","موضع التدريب"),node("ul",{},focusErrors.map(error=>node("li",{},remedies[error] || error))));
      }
      if (id==="handwriting") {
        panel.append(handwriting());
      } else {
        if (route===0) panel.append(node("div",{class:"lesson-example"},paragraph(
          id==="listening" ? "استمع للمقطع القصير وحدد المكان وعدد الأرغفة." : id==="reading" ? "مَوَاخِرُ فِيهِ: جَارِيَاتٌ تَشُقُّ الْمَاءَ." : skill.example)));
        const seed = id==="listening" ? [skill.questions[1],skill.questions[2]] : skill.questions.slice(0,2);
        const base = route===0 ? seed : route===1 ? skill.questions.slice(1,5) : skill.questions.slice(3,7);
        const followup = questionsFor(id,"review").filter(q=>focusErrors.includes(q.subskill) && !q.audio);
        const targeted = state.formative[id]?.length && focusErrors.length ? [...followup.slice(0,2),...base].slice(0,4) : base;
        panel.append(exercise(targeted.slice(0,2).map(q=>({...q,skill:id,subskill:q.subskill || (focusErrors[0] || "المهارة المستهدفة")}))));
      }
    }
    if (stage===3) {
      if (route===2) panel.append(challenge(id));
      const media=lessonMedia(id,stage);
      if (media) panel.append(media);
      if (id==="spelling") panel.append(exercise([skill.questions[4],...["water","sky","ships"].map((clip,i)=>({
        type:"fill",prompt:"اِسْتَمِعْ إِلَى الْكَلِمَةِ ثُمَّ اكْتُبْهَا.",correct:[["الماء","السماء","الفلك"][i]],audio:"dictation-"+clip,
        hint:"تذكّر كتابة اللام في «الـ» التعريف.",subskill:"كتابة اللام",skill:id,
      }))]));
      else if (!media) {
        const pool = id==="reading" ? [...skill.questions.slice(3),skills.comprehension.questions[2]] : skill.questions.slice(route===0?3:2,7);
        panel.append(exercise(pool.map(q=>({...q,skill:id}))));
      }
    }
    if (stage===4) {
      const form = (state.formative[id]?.length || 0) % 2 === 0 ? "formative" : "review";
      if (id === "handwriting") panel.append(handwritingAssessment(form,(value,details)=>finishFormative(value,details,panel)));
      else panel.append(exercise(questionsFor(id,form),true));
      if (rubric[id] && id !== "handwriting") panel.append(rubricForm(id,()=>award(id,panel)));
    }
    const help = rafiq({current:()=>({skill:id,route,formal:stage===4 && Boolean(activeQuestion.item || id==="handwriting"),errors:state.errors[id] || [],...activeQuestion})},
      stage < 4 ? paragraph(routes[route].support) : null);
    const scoreValue = state.practice[id] ?? state.diagnostic?.skills[id];
    const guide = card(bar,diagnosed ? paragraph(routes[route].support) : null,
      isScore(scoreValue) ? meter(scoreValue,100,"مستواك في المحطة") : null);
    guide.id = "station-steps";
    guide.hidden = true;
    stepsButton.setAttribute("aria-expanded","false");
    if (stage>=2) {
      panel.id = "lesson-train";
      learning.append(panel,actions(button("الخطوة السابقة",()=>jump(stage-1),true),
        stage===2 ? button("إلى التقويم القصير",()=>jump(4)) : null,
        stage<4 ? button("الخطوة التالية",()=>jump(stage+1)) : null,back()));
    } else {
      const summary = card(heading("h2","خلاصة المحطة والتدريب"),paragraph(notes.summary || skill.goal),
        paragraph(diagnosed ? "مستوى التدريب: "+routes[route].title+"." : "يحدّد التقويم التشخيصي مستوى تدريبك: البذور، أو النمو، أو الإثمار."),
        actions(button("تدريب يناسب مستواي",()=>jump(2)),button("اختبر مهارتي",()=>jump(4),true)));
      summary.id = "lesson-train";
      learning.append(summary);
    }
    body.replaceChildren(guide,learning,stationNav,help);
    if (stage>=2) title.focus();
  }
  draw();
}

function gameIcon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(svg.namespaceURI, "use");
  use.setAttribute("href", "assets/images/identity/game-icons.svg#"+name);
  svg.append(use);
  return node("span", {class:"game-icon", "aria-hidden":"true"}, svg);
}

const gameArt = {
  harvest:"stations/reading-tree.webp",
  "word-baskets":"scenes/three-baskets.webp",
  "sun-moon":"stations/spelling-tree.webp",
  vocabulary:"scenes/children-reading.webp",
  quill:"stations/expression-tree.webp",
  detective:"scenes/orchard-puzzles.webp",
  "missing-word":"stations/listening-tree.webp",
  draw:"stations/handwriting-tree.webp",
  "verse-nouns":"scenes/orchard-growth.webp",
};

function gamesPage() {
  const body = scene("ساحة الألعاب اللغوية", {showTeacher:false});
  const hero = main.querySelector(".scene-hero");
  hero.classList.add("dashboard-page-title", "games-title");
  body.classList.add("games-content");

  const tiles = [
    ["harvest", "fruit", "green"],
    ["word-baskets", "basket", "blue"],
    ["sun-moon", "sun", "gold"],
    ["vocabulary", "book", "violet"],
    ["quill", "words", "pink"],
    ["detective", "target", "green"],
    ["missing-word", "puzzle", "blue"],
    ["draw", "pencil", "gold"],
    ["verse-nouns", "leaf", "violet"],
  ];
  const drawing = {title:"ارسم حرفك", description:"تتبّع الجيم والحاء وقارن رسمك بالنموذج."};
  const prizes = new Set(tiles.map(([id]) => id).filter(id =>
    [0, 1].some(level => state.games[id+"-"+level] > 0)));

  const copy = hero.querySelector(".scene-copy");
  copy.prepend(node("span", {class:"games-kicker"}, "تعلّم باللعب"));
  copy.append(paragraph("العب لتتمرّن على مهارات الوحدة. كل لعبة تكملها بنجمة تضيف ثمرة إلى شجرتك."));
  hero.append(node("div", {class:"games-fruit-count", "data-tone":"gold"},
    gameIcon("fruit"), node("div", {}, node("strong", {}, arabic(prizes.size)), node("span", {}, "الثمار"))));

  body.append(node("div", {class:"language-games"}, tiles.map(([id, symbol, tone]) => {
    const game = id === "draw" ? drawing : games[id];
    const played = [0, 1].some(level => Object.hasOwn(state.games, id+"-"+level));
    const titleId = "game-title-"+id;
    return node("article", {class:"card game-card", "data-tone":tone, "aria-labelledby":titleId},
      gameIcon(symbol), node("h2", {id:titleId}, game.title), paragraph(game.description),
      node("div", {class:"game-card-actions"},
        node("a", {class:"game-play", href:screen("game-"+id), "aria-describedby":titleId},
          node("span", {"aria-hidden":"true"}, "←"), played ? "العب مجددًا" : "العب الآن"),
        prizes.has(id) ? node("span", {class:"game-prize"}, "ثمرة مجمّعة") : null));
  })), node("aside", {class:"games-guide", "aria-labelledby":"games-guide-title"},
    node("h2", {id:"games-guide-title"}, "كيف ألعب؟"),
    paragraph("اختر لعبة واضغط «العب الآن». في ألعاب الأسئلة، جرّب الإجابة قبل طلب التلميح."),
    player("games",{lessonControls:true,listenLabel:"استمع إلى إرشادات اللعب"})));
}
function compactGameScene(title, description, audioId) {
  const body = scene(title, {showTeacher:false});
  const hero = main.querySelector(".scene-hero");
  hero.classList.add("dashboard-page-title", "harvest-title");
  body.classList.add("harvest-content");
  const copy = hero.querySelector(".scene-copy");
  const heading = copy.querySelector("h1");
  copy.prepend(node("a", {class:"harvest-back", href:screen("games")}, "→ ساحة الألعاب"));
  const intro = paragraph(description);
  copy.append(intro,player(audioId,{lessonControls:true,listenLabel:"استمع إلى تعليمات اللعبة"}));
  hero.after(img(gameArt[audioId], "", "harvest-banner"));
  return {body, heading, intro};
}

function sentenceTiles(item, onEdit) {
  const chosen = [];
  const placeholder = node("span", {class:"sentence-placeholder"}, "انقر الكلمات بالترتيب هنا.");
  const answer = node("div", {class:"sentence-answer", role:"group", "aria-label":"ترتيب الجملة"}, placeholder);
  const bank = node("div", {class:"sentence-bank", role:"group", "aria-label":"الكلمات المتاحة"});
  const tiles = item.answers.map((text, index) => node("button", {type:"button", onclick:() => {
    const position = chosen.indexOf(index);
    if (position < 0) chosen.push(index);
    else chosen.splice(position, 1);
    const focused = document.activeElement === tiles[index];
    render();
    if (focused) tiles[index].focus({preventScroll:true});
    onEdit();
  }}, text));
  function render() {
    answer.replaceChildren(...(chosen.length ? chosen.map(index=>tiles[index]) : [placeholder]));
    bank.replaceChildren(...tiles.filter((_,index)=>!chosen.includes(index)));
  }
  render();
  return {
    view:node("div", {class:"sentence-tiles"}, answer, bank),
    complete:() => chosen.length === tiles.length,
    correct:() => item.correct.every((index, position) => chosen[position] === index),
    lock:() => { tiles.forEach(tile=>{tile.disabled = true;}); },
  };
}

function choiceGame(id) {
  const {title, description, questions} = games[id];
  const spelling = id === "sun-moon";
  const ordering = id === "quill";
  const corrections = id === "detective";
  const cloze = id === "missing-word";
  const listedChoices = corrections || cloze;
  const stationId = {harvest:"reading","word-baskets":"grammar","sun-moon":"spelling",quill:"expression","missing-word":"expression","verse-nouns":"reading"}[id];
  const {body, heading, intro} = compactGameScene(title, description, id);
  let index = 0;
  let firstCorrect = 0;

  function showQuestion(focus = true) {
    const item = questions[index];
    const baskets = Boolean(item.word);
    let selected = null;
    let attempts = 0;
    const title = node("h2", {tabindex:"-1","aria-label":item.prompt}, item.prompt,readQuestion(item));
    const report = node("p", {class:"harvest-feedback", role:"status"});
    const sentence = ordering ? sentenceTiles(item, () => { report.textContent = ""; }) : null;
    function select(option) {
      if (picks[option].disabled) return;
      selected = option;
      picks.forEach((pick, position) => pick.setAttribute("aria-pressed", String(position === option)));
      report.textContent = "";
    }
    const tones = ["gold","blue","violet"];
    const picks = ordering ? [] : item.answers.map((answer, option) =>
      node("button", {type:"button", "aria-pressed":"false", "data-tone":baskets ? tones[option] : null,
        onclick:() => select(option)},
        listedChoices ? node("span", {class:"detective-mark", "aria-hidden":"true"}, "✓") : gameIcon(baskets ? "basket" : "fruit"),
        node("span", {}, answer)));
    const word = baskets ? node("span", {class:"basket-word"}, gameIcon(spelling || id === "verse-nouns" ? "leaf" : "fruit"), item.word) : null;
    if (word) {
      let start;
      word.addEventListener("pointerdown", event => {
        if (!event.isPrimary || event.button !== 0) return;
        start = {x:event.clientX, y:event.clientY};
        word.setPointerCapture(event.pointerId);
        word.classList.add("dragging");
      });
      word.addEventListener("pointermove", event => {
        if (!start || !word.hasPointerCapture(event.pointerId)) return;
        word.style.translate = (event.clientX-start.x)+"px "+(event.clientY-start.y)+"px";
      });
      word.addEventListener("pointerup", event => {
        if (!start || !word.hasPointerCapture(event.pointerId)) return;
        const target = document.elementFromPoint(event.clientX,event.clientY)?.closest("button");
        const option = picks.indexOf(target);
        if (option >= 0) select(option);
      });
      word.addEventListener("lostpointercapture", () => {
        start = null;
        word.classList.remove("dragging");
        word.style.removeProperty("translate");
      });
    }
    const recording = item.audio ? node("audio", {
      src:teacherAudioPath(item.audio), preload:"none", onplay:() => stopAudio(recording),
    }) : null;
    const listen = recording ? node("div", {class:"harvest-listen"}, recording,
      button("استمع إلى الكلمة", () => {
        recording.muted = state.muted;
        recording.volume = state.volume;
        recording.currentTime = 0;
        recording.play().catch(() => { report.textContent = "تعذّر تشغيل تسجيل الكلمة."; });
      }, true)) : null;
    const next = button(index + 1 === questions.length ? "عرض النتيجة ←" : "تابع ←", () => {
      stopAudio();
      index++;
      if (index === questions.length) showResult();
      else showQuestion();
    });
    const controls = actions(
      button("تحقّق من إجابتي", () => {
        if (sentence ? !sentence.complete() : selected === null) {
          report.dataset.kind = "hint";
          report.textContent = sentence ? "اختر الكلمات كلها بالترتيب."
            : cloze ? "أضف إجابتك قبل المتابعة."
              : corrections ? "اختر التصحيح أولًا." : baskets ? "اختر سلة أولًا." : "اختر ثمرة أولًا.";
          return;
        }
        attempts++;
        if (sentence ? !sentence.correct() : selected !== item.correct) {
          feedback(false);
          report.dataset.kind = "hint";
          report.textContent = sentence
            ? "جَرِّبْ مَرَّةً أُخْرَى. اِقْرَأْ مَا قَبْلَ الْفَرَاغِ وَمَا بَعْدَهُ. حَدِّدْ مَا تَحْتَاجُهُ الْجُمْلَةُ: فِعْلًا أَمِ اسْمًا؟"
            : "جرّب مرة أخرى.";
          return;
        }
        feedback(true);
        if (attempts === 1) firstCorrect++;
        report.dataset.kind = "correct";
        report.textContent = item.feedback;
        picks.forEach(pick => { pick.disabled = true; });
        sentence?.lock();
        controls.replaceChildren(next);
        next.focus({preventScroll:true});
      }),
      button("تلميح", () => {
        report.dataset.kind = "hint";
        report.textContent = item.hint;
      }, true),
    );
    body.replaceChildren(node("section", {class:"card harvest-panel"},
      node("div", {class:"harvest-step"},
        node("span", {class:"games-kicker"}, trees[item.station ?? stationId]),
        node("span", {}, arabic(index+1) + " / " + arabic(questions.length))),
      meter(index, questions.length, "تقدّم أسئلة اللعبة"),
      title, listen,
      word ? node("div", {class:"basket-prompt"}, word,
        paragraph("اسحب البطاقة إلى السلة أو اختر السلة بالنقر.")) : null,
      sentence?.view ?? node("div", {
        class:baskets ? "harvest-choices basket-choices" : listedChoices ? "harvest-choices detective-choices" : "harvest-choices",
        role:"group", "aria-label":cloze ? "اختر الإجابة" : corrections ? "اختر التصحيح" : baskets ? "اختر سلة" : "اختر ثمرة",
        "data-tone":"gold",
      }, picks),
      report, controls));
    if (focus) title.focus({preventScroll:true});
  }

  function showResult() {
    const record = id+"-0";
    const starsEarned = firstCorrect === questions.length ? 3 : firstCorrect >= Math.ceil(questions.length/2) ? 2 : firstCorrect;
    state.games[record] = Math.max(state.games[record] || 0, starsEarned);
    save();
    heading.textContent = firstCorrect ? "جمعت ثمرة!" : "أكملت اللعبة!";
    intro.textContent = firstCorrect ? "أكملت جميع مراحل اللعبة وجمعت ثمرة." : "أكملت جميع مراحل اللعبة.";
    body.replaceChildren(node("section", {class:"card harvest-panel harvest-result", "data-tone":"gold"},
      gameIcon("fruit"),
      node("strong", {}, percent(Math.round(firstCorrect*100/questions.length))),
      paragraph("الإجابات الصحيحة من المحاولة الأولى"),
      actions(link("كل الألعاب", screen("games")), button("محاولة جديدة", () => {
        index = 0;
        firstCorrect = 0;
        heading.textContent = title;
        intro.textContent = description;
        showQuestion();
      }, true))));
    heading.focus({preventScroll:true});
  }

  showQuestion(false);
}

function vocabularyGame() {
  const {title, description, questions, meaningOrder} = games.vocabulary;
  const {body, heading, intro} = compactGameScene(title, description, "vocabulary");
  const total = questions.reduce((sum, question) => sum+question.pairs.length, 0);
  const prompt = "اختر كلمة أولًا، ثم ابحث عن معناها.";
  const report = node("p", {class:"harvest-feedback matching-feedback", "data-kind":"hint", role:"status"}, prompt);
  const progress = meter(0, total, "تقدّم المطابقات");
  const tally = node("span");
  const percentLabel = node("span", {class:"matching-percent", "aria-hidden":"true"});
  const words = node("div", {class:"matching-column matching-words", role:"group", "aria-label":"الكلمة"});
  const meanings = node("div", {class:"matching-column matching-meanings", role:"group", "aria-label":"المعنى"});
  const panel = node("section", {class:"card harvest-panel matching-panel"}, tally,
    node("div", {class:"matching-progress"}, progress, percentLabel),
    node("div", {class:"matching-columns"}, words, meanings), report);
  let round = 0;
  let matched = 0, mistakes = 0;

  function updateProgress() {
    tally.textContent = arabic(matched)+" من "+arabic(total)+" مطابقات";
    progress.value = matched;
    percentLabel.textContent = percent(Math.round(matched*100/total));
  }

  function startRound() {
    const {pairs} = questions[round];
    panel.querySelector(".listen-question")?.remove();
    tally.after(readQuestion(questions[round],"استمع إلى الكلمات والمعاني"));
    let selected = null;
    let remaining = pairs.length;
    const wordButtons = pairs.map(([word], index) =>
      node("button", {type:"button", "aria-pressed":"false", onclick:() => {
        selected = index;
        wordButtons.forEach((wordButton, position) =>
          wordButton.setAttribute("aria-pressed", String(position === index)));
      }}, word));
    const meaningButtons = meaningOrder.map(index => {
      const [word, meaning] = pairs[index];
      const matchButton = node("button", {type:"button", onclick:() => {
        if (selected !== index) {
          if (selected !== null) { mistakes++; feedback(false); }
          report.dataset.kind = "hint";
          report.textContent = selected === null ? prompt
            : "أعد قراءة المعنى وفكّر في موضع الكلمة في الآيات. يمكنك تجربة معنى آخر.";
          return;
        }
        report.dataset.kind = "correct";
        feedback(true);
        report.textContent = "أحسنت! «"+word+"» تعني «"+meaning+"».";
        const wordButton = wordButtons[index];
        const focusNext = document.activeElement === matchButton;
        wordButton.setAttribute("aria-pressed","false");
        for (const button of [wordButton, matchButton]) {
          button.append(node("span", {"aria-hidden":"true"}, "✓"));
          button.disabled = true;
        }
        selected = null;
        matched++;
        remaining--;
        updateProgress();
        if (matched === total) {
          showResult();
          return;
        }
        if (remaining === 0) round++;
        if (remaining === 0) startRound();
        if (focusNext) words.querySelector("button:not(:disabled)")?.focus({preventScroll:true});
      }}, meaning);
      return matchButton;
    });
    words.replaceChildren(node("h2", {}, "الكلمة"), ...wordButtons);
    meanings.replaceChildren(node("h2", {}, "المعنى"), ...meaningButtons);
  }

  function start(focus = false) {
    round = 0;
    matched = 0;
    mistakes = 0;
    heading.textContent = title;
    intro.textContent = description;
    report.dataset.kind = "hint";
    report.textContent = prompt;
    updateProgress();
    startRound();
    body.replaceChildren(panel);
    if (focus) words.querySelector("button").focus({preventScroll:true});
  }

  function showResult() {
    const earned = mistakes === 0 ? 3 : mistakes < total / 2 ? 2 : 1;
    state.games["vocabulary-0"] = Math.max(state.games["vocabulary-0"] || 0, earned);
    save();
    heading.textContent = "جمعت ثمرة!";
    intro.textContent = "ربطت كلمات الآيات بمعانيها.";
    body.replaceChildren(node("section", {class:"card harvest-panel harvest-result", "data-tone":"gold"},
      gameIcon("fruit"), node("strong", {}, arabic(total)+" مطابقات"),
      paragraph("الأخطاء "+arabic(mistakes)+" · نجوم الجولة "+arabic(earned)+" من ٣"),
      actions(link("كل الألعاب", screen("games")), button("العب مجددًا", () => start(true), true))));
    heading.focus({preventScroll:true});
  }

  start();
}

function drawingGame() {
  const {body} = compactGameScene("ارسم حرفك", "تتبّع الجيم والحاء وقارن رسمك", "draw");
  body.append(drawingBoard());
}
function achievement() {
  const body = scene("لوحة إنجازي", {showTeacher:false});
  const hero = main.querySelector(".scene-hero");
  hero.classList.add("dashboard-page-title", "achievement-title");
  const title = hero.querySelector(".scene-copy");
  title.prepend(node("span", {class:"achievement-kicker"}, "تقدّم الوحدة"));
  title.append(paragraph("تابع رحلتك، وانظر إلى نمو مهاراتك وشجرتك."));

  const icons = (symbol, color) => node("span", {
    class:"achievement-icon", "data-color":color, "aria-hidden":"true",
  }, symbol);
  const skillRows = [
    ["listening","الاستماع","♬","green","مستمع البستان"],
    ["reading","القراءة","▣","green","فارس القراءة"],
    ["grammar","النحو","♔","blue","بطل النحو"],
    ["spelling","الإملاء","☼","gold","نجم الإملاء"],
    ["handwriting","الخط","✎","violet","فنان الخط"],
    ["expression","التعبير","✿","pink","مبدع التعبير"],
  ];
  const fruitCount = medals();
  const stats = [
    [percent(Math.round(fruitCount * 100 / keys.length)), "إتقان الوحدة", "◎", "blue"],
    [arabic(stars()), "النجوم", "☆", "gold"],
    [arabic(points()), "البذور", "⚘", "green"],
    [arabic(fruitCount), "الثمار", "♧", "pink"],
  ];
  const panelLink = (label, id) => node("a", {class:"achievement-link", href:screen(id)}, label);
  function assessmentResult(label, assessment) {
    const scores = keys.map(id => assessment?.skills[id]).filter(isScore);
    const average = scores.length ? Math.round(scores.reduce((sum, n) => sum + n, 0) / scores.length) : 0;
    return node("div", {class:"achievement-assessment"},
      node("strong", {}, label), meter(average, 100, label),
      node("span", {}, scores.length ? percent(average) : "لم يُسلّم"));
  }
  function badge(label, unlocked) {
    return node("li", {},
      node("img", {class:"achievement-cup", src:"assets/images/identity/achievement-cup.svg", alt:""}),
      node("span", {}, label), node("small", {}, unlocked ? "تحققت" : "لم تتحقق"));
  }

  const recommendations = state.diagnostic
    ? paragraph("تابع المحطات التي تحتاج إلى تدريب، ثم راجع نتيجتك في التقويم البعدي.")
    : paragraph("ابدأ الاختبار القبلي حتى تحصل على توصيات تناسب مهاراتك.");
  const certified = canCertify(state);
  body.classList.add("achievement-dashboard");
  body.append(
    node("div", {class:"dashboard-stats achievement-stats"},
      stats.map(([value, label, symbol, color]) => node("div", {}, icons(symbol, color),
        node("div", {}, node("strong", {}, value), node("span", {}, label))))),
    node("div", {class:"achievement-columns"},
      node("div", {class:"achievement-panels"},
        card(heading("h2", "تطوّري في الاختبارين"),
          paragraph("تُحسب النسب من نتائج المهارات التي سُلّمت في كل اختبار."),
          assessmentResult("القبلي", state.diagnostic),
          assessmentResult("البعدي", state.assessment),
          node("div", {class:"achievement-actions"},
            panelLink("ابدأ القبلي", "diagnostic"),
            state.diagnostic || state.assessment ? panelLink("تفاصيل الأداء", "results") : null)),
        card(heading("h2", "مستواي في كل مهارة"),
          node("ul", {class:"achievement-skills"}, skillRows.map(([id, label, symbol, color]) => {
            const score = state.assessment?.skills[id] ?? state.practice[id] ?? state.diagnostic?.skills[id];
            return node("li", {}, icons(symbol, color),
              node("div", {}, node("strong", {}, label),
                node("small", {}, state.mastery[id] ? "متقنة" : isScore(score) ? "قيد التدريب" : "بانتظار التقييم")),
              node("span", {class:"achievement-score"}, isScore(score) ? percent(score) : "–"),
              panelLink("المحطة", id));
          }))),
        card(heading("h2", "ماذا أفعل الآن؟"), recommendations,
          hasNewAudio("achievements") ? node("details", {class:"achievement-audio"},
            node("summary", {}, "استمع إلى إرشادات الإنجاز"), player("achievements")) : null)),
      node("aside", {class:"achievement-panels"},
        node("section", {class:"card achievement-growth"},
          heading("h2", "شجرتي تنمو"),
          node("div", {},
            fruitCount ? node("span", {class:"achievement-tree", "aria-hidden":"true"}, "🌳")
              : img("identity/achievement-sprout.svg", "", "achievement-tree"),
            paragraph("أتقنت " + arabic(fruitCount) + " من " + arabic(keys.length) +
              " محطات. أنجز التدريب والتقويم لتكبر شجرتك."))),
        card(heading("h2", "شاراتي"), node("ul", {class:"achievement-badges"},
          skillRows.map(([id, , , , label]) => badge(label, state.mastery[id])),
          badge("حارس بستان الضاد", certified))),
        card(heading("h2", "شهادة الإتمام"),
          paragraph("أكمل القبلي وأتقن المحطات الست، وحقّق " + percent(threshold) +
            " على الأقل في كل مهارة في التقويم البعدي."),
          certified ? panelLink("افتح شهادة الإتمام", "certificate") : null))),
    node("button", {class:"achievement-reset", type:"button", onclick:() => {
      if (!window.confirm("هل تريد حذف تقدّمك وإعادة الرحلة؟")) return;
      restart();
      navigate();
    }}, "↶ إعادة ضبط التقدم"));
}

function certificate() {
  const date = canCertify(state) ? state.certificate : null;
  const body=scene("حارس بستان الضاد",{voice:date && hasNewAudio("certificate") ? "certificate" : null,art:date ? "scenes/orchard-growth.webp" : "rewards/book-tree-medal.jpg"});
  if (!date) {
    body.append(card(paragraph("تَتَاحُ الشَّهَادَةُ بعد إتقان المهارات الست وتحقيق ٨٠٪ على الأقل في كل مهارة في التقويم البعدي."),
      actions(link("سَلَّةُ الْإِنْجَازِ",screen("achievements")),link("التَّقْوِيمُ الْخِتَامِيُّ",screen("assessment")),back())));
    return;
  }
  body.append(node("article",{class:"certificate printing-area"},heading("h2","شَهَادَةُ إِنْجَازٍ"),
    paragraph("رِحْلَةٌ فِي بُسْتَانِ الضَّادِ"),paragraph("تُقَدَّمُ إِلَى"),heading("h3",state.profile?.name || "حارس بستان الضاد"),
    link("أضف اسمك أو عدّله",screen("profile")),
    paragraph("تَقْدِيرًا لِإِتْمَامِ رِحْلَتِهِ التَّعْلِيمِيَّةِ فِي بُسْتَانِ الضَّادِ، وَإِتْقَانِ مَهَارَاتِ وَحْدَةِ عَظَمَةِ الْخَالِقِ."),
    heading("h3","حارس بستان الضاد"),rafiqPortrait("رفيق الضاد", "rafiq-mini"),paragraph(project.motto),
    node("ul",{},keys.map(id=>node("li",{},nameOf(id)))),
    paragraph(new Intl.DateTimeFormat("ar",{dateStyle:"long",calendar:"gregory"}).format(new Date(date))),
    node("div",{class:"credits"},paragraph(project.author),paragraph(project.supervisor))),
    actions(button("طِبَاعَةُ الشَّهَادَةِ",()=>window.print()),link("إِلَى لِقَاءٍ جَدِيدٍ",screen("farewell"))));
}
function farewell() {
  const body=scene("إِلَى لِقَاءٍ جَدِيدٍ",{voice:"farewell",art:"scenes/fruit-basket-and-trophy.webp"});
  body.append(card(node("div",{class:"farewell-art"},img("identity/book-tree-logo.webp"),img("rewards/wicker-basket.webp"),img("rewards/gold-star.jpg")),
    actions(back(),link("مُرَاجَعَةُ مَهَارَاتِي",screen("achievements")),link("شَهَادَةُ إِنْجَازِي",screen("certificate")),
      button("إِعَادَةُ الرِّحْلَةِ",()=>{
        if (!window.confirm("هَلْ تُرِيدُ حَذْفَ تَقَدُّمِكَ وَإِعَادَةَ الرِّحْلَةِ؟")) return;
        restart();
        location.assign("./");
      },true))));
}

function navigate() {
  stopAudio();
  document.documentElement.toggleAttribute("data-reduced",state.reduced);
  const id=location.hash.slice(1);
  document.body.classList.toggle("achievement-page", id === "achievements");
  const currentTab = Object.hasOwn(trees,id) ? "orchard" : id.startsWith("game-") ? "games" : id;
  for (const tab of document.querySelectorAll(".dashboard-header nav a")) {
    if (tab.hash === "#" + currentTab) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  }
  if (Object.hasOwn(trees,id)) station(id);
  else if (id === "comprehension") location.replace(screen("reading"));
  else if (id === "results") report();
  else if (id === "story") story();
  else if (id === "profile") profile();
  else if (["diagnostic","assessment","diagnostic-skills","assessment-skills"].includes(id)) assessment(id.startsWith("assessment"));
  else if (id === "games") gamesPage();
  else if (id === "game-draw") drawingGame();
  else if (id === "game-vocabulary") vocabularyGame();
  else if (id.startsWith("game-") && Object.hasOwn(games,id.slice(5))) choiceGame(id.slice(5));
  else if (id === "achievements") achievement();
  else if (id === "certificate") certificate();
  else if (id === "farewell") farewell();
  else if (["teacher","about"].includes(id)) location.replace(id==="teacher" ? "teacher-guide.html" : "about.html");
  else profile();
  const instruction=id.startsWith("game-") ? id.slice(5) : id==="results"?"achievements":id;
  if (!Object.hasOwn(trees,id) && !["diagnostic","assessment","story"].includes(id) && hasNewAudio(instruction))
    narrate(instruction,id.startsWith("game")?"إرشادات اللعب":"خطوتك التالية");
  if (!Object.hasOwn(trees,id)) main.append(rafiq({formal:["diagnostic","diagnostic-skills","assessment","assessment-skills"].includes(id)}));
}
window.addEventListener("hashchange",navigate);
navigate();

function story() {
  const body = scene("حين احتاج البستان إليك", {art:"scenes/orchard-growth.webp",showTeacher:false});
  const chapters = [
    "في صباح هادئ، فقدت أشجار البستان نضارتها. لم يعرف أهل البستان كيف يعيدون إليها ثمارها.",
    "اقترب رفيق الضاد وقال لك: لكل شجرة مهارة، وكل خطوة تتعلمها تساعد شجرة على النمو.",
    "أنت حارس البستان في هذه الرحلة. اكتشف أولًا ما تعرفه، ثم اختر شجرة وابدأ العناية بها.",
  ];
  let step = 0;
  function draw() {
    const text = node("p",{tabindex:"-1"},chapters[step]);
    body.replaceChildren(card(rafiqPortrait("رفيق الضاد", "rafiq-mini"),
      text,hasNewAudio("story-"+(step+1)) ? player("story-"+(step+1),{transcript:false}) : step === 0 ? player("welcome") : null,
      actions(step ? button("السابق",()=>{step--;draw();},true) : null,
        step < chapters.length-1 ? button("تابع الحكاية",()=>{step++;stopAudio();draw();}) : link("اكتشف قدراتك",screen("diagnostic")),
        link("تخطّ الحكاية",screen("diagnostic")))));
    narrate("story-"+(step+1),"تابع الحكاية");
    text.focus();
  }
  draw();
}

function report() {
  const body = scene("تقرير الأداء",{art:"sections/assessment-checklist.webp",showTeacher:false});
  function bar(label, value) {
    return node("div",{class:"score-line"},node("span",{},label),
      isScore(value) ? meter(value,100,label) : null,node("strong",{},mark(value)));
  }
  const cards = keys.map(id=>{
    const before = state.diagnostic?.skills[id];
    const after = state.assessment?.skills[id];
    const delta = improvement(before,after);
    const method = id === "handwriting" ? "تقييم المعلم" : "تقييم آلي";
    const route = state.routes[id];
    const history = state.history[id] || [];
    const checks = state.selfChecks[id] || [];
    return card(heading("h3",nameOf(id)),bar("قبلي",before),bar("بعدي",after),evidence(id),
      paragraph(method+" · التحسن "+(delta === null ? "بانتظار درجتين قابلتين للمقارنة" : (delta > 0 ? "+" : "") + arabic(delta) + " نقطة مئوية")),
      paragraph("المحاولات: قبلي "+arabic(state.diagnostic?.attempts?.[id] || 0)+"، تكويني "+arabic(state.formative[id]?.length || 0)+"، بعدي "+arabic(state.assessment?.attempts?.[id] || 0)),
      paragraph("آخر تقويم تكويني: "+mark(state.practice[id])+" · تقويم المعلم في المحطة: "+mark(state.assessed[id])),
      id === "expression" ? paragraph("التقييم الذاتي: "+arabic(Array.isArray(checks) ? checks.filter(Boolean).length : 0)+" من ٣ بنود مراجعة") : null,
      paragraph("المسار الحالي: "+(routes[route]?.title || "بانتظار التقويم القبلي")),
      history.length ? node("details",{open:""},node("summary",{},"تغير المسار"),node("ol",{},history.map(entry=>
        node("li",{},entry.source+" — "+routes[entry.route]?.title+" · "+percent(entry.score))))) : null,
      state.errors[id]?.length ? node("details",{},node("summary",{},"المهارات الفرعية المطلوب تدريبها"),
        node("ul",{},state.errors[id].map(error=>node("li",{},error+" — "+(remedies[error] || "راجع المثال في المحطة."))))) : null,
      paragraph(state.mastery[id] ? "ثمرة الإتقان: "+skills[id].fruit : (routes[route]?.support || "ابدأ بالتقويم القبلي لهذه المهارة.")),
      link(isScore(before) ? "افتح المحطة" : "اكتشف قدراتك",screen(isScore(before) ? id : "diagnostic")));
  });
  function exportReport() {
    const {drafts,...data} = state;
    const blob = new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
    const url = URL.createObjectURL(blob);
    const download = node("a",{href:url,download:"bustan-progress.json"});
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  body.append(node("article",{class:"printing-area report"},heading("h2","تقرير رحلة في بستان الضاد"),
    paragraph(state.profile?.name ? "اسم الطالب: "+state.profile.name : "رحلتي التعليمية"),
    bar("التقدم",Math.round(100*medals()/keys.length)),
    paragraph("الثمار "+arabic(medals())+" من ٦ · النجوم "+arabic(stars())+" · "+(medals()===6 ? "شارة إتقان المحطات" : "شارة إتقان المحطات قيد الإنجاز")),
    node("div",{class:"report-grid"},cards),
    actions(button("طباعة أو حفظ PDF",()=>window.print()),button("تصدير النتائج",exportReport,true),
      link("شهادة الإنجاز",screen("certificate")),back())));
}
