import {diagnosticSequence, postAssessmentSequence} from "../content/assessment.js?v=post-video";
import {node, button, link, paragraph} from "./widgets.js?v=diagnostic-header";
import {arabic, state, save, logAttempt, routeFrom, updateCertificate} from "./progress.js";
import {trees} from "../content/project.js?v=station-order";

const subjects = {
  reading:["القراءة","book","green"],
  grammar:["النحو","basket","blue"],
  spelling:["الإملاء","sun","gold"],
  handwriting:["الخط","pencil","violet"],
  expression:["التعبير","fruit","rose"],
};
const criteria = [
  "قارنتُ جسم الحرف بنموذج النسخ.",
  "وضعتُ نقطة الجيم وتركتُ الحاء بلا نقطة.",
  "راجعتُ موضع الحرف على السطر واتصاله.",
];
const percent = score => arabic(score)+"٪";

function handwritingCanvas(model) {
  const canvas = node("canvas",{width:900,height:300,"aria-label":"لوحة نسخ "+model});
  const ink = canvas.getContext("2d");
  let activePointer = null;
  const point = event => {
    const {left,top,width,height} = canvas.getBoundingClientRect();
    return [(event.clientX-left)*canvas.width/width,(event.clientY-top)*canvas.height/height];
  };
  canvas.addEventListener("pointerdown",event=>{
    if (activePointer !== null) return;
    activePointer = event.pointerId;
    canvas.setPointerCapture(activePointer);
    const [x,y] = point(event);
    ink.beginPath();
    ink.strokeStyle = "#18553c";
    ink.lineCap = "round";
    ink.lineWidth = 5;
    ink.moveTo(x,y);
    ink.lineTo(x+.1,y);
    ink.stroke();
  });
  canvas.addEventListener("pointermove",event=>{
    if (event.pointerId !== activePointer) return;
    ink.lineTo(...point(event));
    ink.stroke();
  });
  canvas.addEventListener("lostpointercapture",()=>{activePointer=null;});
  const clear = button("امسح وأعد المحاولة",()=>ink.clearRect(0,0,canvas.width,canvas.height),true);
  return [
    node("div",{class:"diagnostic-model"},"نموذج النسخ",node("strong",{},model)),
    node("div",{class:"diagnostic-writing-pad"},node("span",{"aria-hidden":"true"},model),canvas),
    node("div",{class:"diagnostic-writing-tools"},clear,paragraph("قارن: الجسم، النقطة، السطر والاتصال.")),
  ];
}

export function sequentialAssessment(body, hero, icon, final) {
  const phase = final ? "assessment" : "diagnostic";
  const questions = final ? postAssessmentSequence : diagnosticSequence;
  const title = final ? "الاختبار البعدي" : "الاختبار التشخيصي القبلي";
  const model = final ? "شَجَرٌ وَبَحْرٌ" : "جَمَالٌ حِينَ";
  const draftKey = phase+"-sequence";
  hero.classList.add("dashboard-page-title","diagnostic-title");
  body.classList.add("video-diagnostic");
  const copy = hero.querySelector(".scene-copy");
  const heading = copy.querySelector("h1");
  const intro = paragraph("");
  copy.append(intro);
  const draft = state.drafts[draftKey] || {};
  const answers = Array.isArray(draft.answers) ? draft.answers.slice(0,questions.length) : [];
  const checks = criteria.map((_,i)=>draft.checks?.[i]===true);
  let confirmed = draft.confirmed === true;
  let index = Number.isInteger(draft.index) ? Math.max(0,Math.min(questions.length,draft.index)) : 0;
  let writingBoard;

  function storeDraft() {
    state.drafts[draftKey] = {index,answers,checks,confirmed};
    save();
  }

  function setHeading(text,description) {
    heading.textContent = text;
    intro.textContent = description;
    document.title = text+" | بستان الضاد";
  }

  function move(value) {
    index=value;
    storeDraft();
    renderQuestion();
    body.querySelector("h2")?.focus({preventScroll:true});
    window.scrollTo(0,0);
  }

  function renderQuestion() {
    setHeading(title,"اختر إجابتك أو رتّب الكلمات، ثم تابع.");
    if (index===questions.length) {
      renderWriting();
      return;
    }
    const item = questions[index];
    const report = node("p",{class:"diagnostic-feedback",role:"status"});
    const forward = button(index===questions.length-1 ? "إلى مهمة الخط ←" : "التالي ←",()=>{
      const value = answers[index];
      const answered = item.type==="order" ? value?.length===item.answers.length : Number.isInteger(value);
      if (answered) move(index+1);
      else report.textContent = "أكمل الإجابة قبل المتابعة.";
    });
    const previous = index ? button("السؤال السابق →",()=>move(index-1),true) : null;
    const controls = item.type==="order" ? orderControls(item,report) : choiceControls(item,icon,report);
    body.replaceChildren(node("section",{class:"card diagnostic-question","data-skill":item.skill},
      node("div",{class:"diagnostic-question-meta"},node("span",{class:"diagnostic-tag"},subjects[item.skill][0]),
        node("span",{"aria-label":"السؤال "+arabic(index+1)+" من "+arabic(questions.length)},arabic(index+1)+" / "+arabic(questions.length))),
      node("progress",{max:questions.length,value:index,"aria-label":"تقدّم الاختبار"}),
      node("h2",{tabindex:"-1",id:"diagnostic-question"},item.prompt),controls,report,
      node("div",{class:"diagnostic-actions"},forward,previous)));
  }

  function choiceControls(item, icon, report) {
    const tiles = item.layout==="tiles";
    return node("div",{class:tiles ? "diagnostic-options diagnostic-tiles" : "diagnostic-options","role":"group","aria-labelledby":"diagnostic-question"},
      item.answers.map((answer,i)=>{
        const option = node("button",{type:"button","aria-pressed":String(answers[index]===i),onclick:()=>{
          answers[index]=i;
          for(const peer of option.parentElement.children) peer.setAttribute("aria-pressed",String(peer===option));
          report.textContent="";
          storeDraft();
        }},tiles ? icon(item.skill==="reading" ? "leaf" : "basket") : node("span",{"aria-hidden":"true"},"✓"),answer);
        return option;
      }));
  }

  function orderControls(item, report) {
    const area = node("div",{class:"diagnostic-order"});
    const ordered = Array.isArray(answers[index]) ? [...answers[index]] : [];
    function update() {
      answers[index]=[...ordered];
      report.textContent="";
      storeDraft();
      draw();
    }
    function draw() {
      area.replaceChildren(
        node("div",{class:"diagnostic-order-target","aria-label":"ترتيب الكلمات"},ordered.length
          ? ordered.map((word,i)=>button(item.answers[word],()=>{ordered.splice(i,1);update();},true))
          : node("span",{},"انقر الكلمات بالترتيب هنا.")),
        node("div",{class:"diagnostic-word-bank"},item.answers.map((word,i)=>{
          const chip=button(word,()=>{ordered.push(i);update();},true);
          chip.disabled=ordered.includes(i);
          return chip;
        })));
    }
    draw();
    return area;
  }

  function renderWriting() {
    setHeading(title,"أتممت أسئلة المهارات اللغوية. بقيت مهمة الخط.");
    writingBoard ||= handwritingCanvas(model);
    const report = node("p",{class:"diagnostic-feedback",role:"status"});
    const confirmation = node("input",{type:"checkbox",onchange:event=>{confirmed=event.target.checked;storeDraft();}});
    confirmation.checked=confirmed;
    const ratings = criteria.map((text,i)=>{
      const check = node("input",{type:"checkbox",onchange:event=>{checks[i]=event.target.checked;storeDraft();}});
      check.checked=checks[i];
      return node("label",{},check,text);
    });
    body.replaceChildren(
      node("section",{class:"card diagnostic-writing"},node("h2",{tabindex:"-1"},"مهمة الخط المستقلة"),
        paragraph("انسخ النموذج على اللوحة أو على ورقة، ثم قارن كتابتك به وحدد المعايير التي حققتها."),
        writingBoard,node("fieldset",{},node("legend",{},"التقويم الذاتي"),ratings),
        node("small",{},"النتيجة تقديرك الذاتي لجودة الكتابة.")),
      node("label",{class:"card diagnostic-confirm"},confirmation,"كتبت النموذج على اللوحة أو على ورقة، وقارنته بالنموذج."),
      report,node("div",{class:"diagnostic-actions"},
        button("سلّم واعرض تقريري ✓",()=>{
          if (confirmed) finish();
          else {report.textContent="أكّد أنك كتبت النموذج وقارنته قبل التسليم.";confirmation.focus();}
        }),button("السؤال السابق →",()=>move(questions.length-1),true)));
  }

  function finish() {
    const result = state[phase] ||= {skills:{}};
    result.attempts ||= {};
    result.details ||= {};
    for (const skill of Object.keys(subjects)) {
      const writing = skill==="handwriting";
      const details = writing ? criteria.map((subskill,i)=>({subskill,correct:checks[i]}))
        : questions.flatMap((item,i)=>item.skill===skill ? [{
          subskill:item.subskill,
          correct:item.type==="order" ? item.correct.every((word,j)=>answers[i]?.[j]===word) : answers[i]===item.correct,
        }] : []);
      const score = Math.round(100*details.filter(item=>item.correct).length/details.length);
      result.skills[skill]=score;
      result.attempts[skill]=(result.attempts[skill] || 0)+1;
      result.details[skill]={method:writing ? "تقويم ذاتي" : "آلي",details};
      logAttempt(skill,phase,score,details);
      routeFrom(skill,score,final ? "بعدي" : "قبلي");
    }
    result.sequenceComplete=true;
    if (final) updateCertificate();
    delete state.drafts[draftKey];
    save();
    renderResults();
    heading.focus({preventScroll:true});
    window.scrollTo(0,0);
  }

  const reportKicker = node("span",{class:"diagnostic-tag"},final ? "قياس التقدم" : "بداية الرحلة");
  const dashboardLink = link("لوحة الإنجاز","sections.html#achievements");
  dashboardLink.classList.add("secondary","diagnostic-dashboard-link");

  function renderResults() {
    copy.prepend(reportKicker);
    hero.append(dashboardLink);
    body.classList.add("diagnostic-results");
    setHeading("تقرير "+title,"هذه النتيجة تساعدك على اختيار التدريب التالي.");
    const results = state[phase].skills;
    const ids = Object.keys(subjects);
    const weakest = ids.reduce((a,b)=>results[b]<results[a] ? b : a);
    const languageScores = ids.filter(id=>id!=="handwriting").map(id=>results[id]);
    const languageScore = Math.round(languageScores.reduce((sum,score)=>sum+score,0)/languageScores.length);
    body.replaceChildren(
      node("div",{class:"diagnostic-result-grid"},ids.map(id=>{
        const [label,symbol,color]=subjects[id];
        const score=results[id];
        const trackLabel=id==="handwriting" ? "تقويم ذاتي مستقل" : score<100 ? "المسار الموجّه" : "الإتقان والإثراء";
        return node("article",{class:"card diagnostic-result","data-color":color},icon(symbol),node("h2",{},label),
          node("strong",{},percent(score)),node("progress",{max:100,value:score,"aria-label":label}),
          paragraph(trackLabel),link("راجع المحطة ←","sections.html#"+id));
      })),
      final
        ? node("div",{class:"diagnostic-recommendation"},node("strong",{},"نتيجتك البعدية"),
          paragraph(percent(languageScore)+" في أسئلة المهارات اللغوية."))
        : node("div",{class:"diagnostic-recommendation"},node("strong",{},"ابدأ من "+trees[weakest]),
          paragraph("نقترح هذه المحطة حسب المهارة التي تحتاج إلى دعم. يمكنك زيارة المحطات الأخرى أيضًا.")),
      node("div",{class:"diagnostic-actions"},
        link("استكشف الخريطة","orchard.html#orchard-map"),link("عرض لوحة الإنجاز","sections.html#achievements"),
        final ? link("التقويم البعدي للاستماع","sections.html#assessment-skills")
          : link("تشخيص الاستماع","sections.html#diagnostic-skills"),
        button("أعد الاختبار",()=>{
          answers.length=0;
          checks.fill(false);
          confirmed=false;
          writingBoard=null;
          body.classList.remove("diagnostic-results");
          reportKicker.remove();
          dashboardLink.remove();
          move(0);
        },true)));
  }

  if (state[phase]?.sequenceComplete && !state.drafts[draftKey]) renderResults();
  else renderQuestion();
}
