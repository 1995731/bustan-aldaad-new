import {readQuestion,compactRecording} from "./question-voice.js?v=marks14";
import {guide} from "./narration.js";
import { state, save, arabic } from "./progress.js";
import { guideAnswer } from "./guide.js?v=marks14";

export function node(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (value !== null) el.setAttribute(key, value);
  }
  el.append(...children.flat().filter(child => child != null));
  return el;
}

export const link = (text, href) => node("a", { class: "button", href }, text);
export const button = (text, onclick, secondary = false) =>
  node("button", { class: secondary ? "button secondary" : "button", type: "button", onclick }, text);
export const img = (src, alt = "", cls = "") => node("img", { src: "assets/images/" + src, alt, class: cls, decoding: "async" });
export const rafiqPortrait = (alt = "", className = "") =>
  node("img", {src:"1797060519359.jpg", alt, class:className, decoding:"async"});
export const paragraph = text => node("p", {}, text);

export function rafiq(...guidance) {
  const context = typeof guidance[0] === "object" && !(guidance[0] instanceof Node)
    ? guidance.shift() : {};
  const summary = node("summary",{},rafiqPortrait(),node("span",{},"رفيق الضاد"));
  const input = node("input",{id:"rafiq-question",maxlength:"200",autocomplete:"off",placeholder:"مثلًا: كيف أبدأ؟"});
  const reply = node("div",{class:"rafiq-reply",role:"status","aria-live":"polite"},
    paragraph("أهلًا! اسألني عن مهارة أو اطلب تلميحًا."));
  const ask = text => {
    if (!text.trim()) return;
    const current = context.current?.() || context;
    const answer = guideAnswer(text,current);
    const spoken = button("استمع إلى الإرشاد",()=>{
      const audio = reply.querySelector("audio");
      audio.currentTime = 0;
      audio.play().catch(()=>{ audio.controls = true; });
    },true);
    const audio = node("audio",{preload:"none",src:teacherAudioPath(answer.clip),onplay:event=>stopAudio(event.target)});
    audio.volume = state.volume;
    audio.muted = state.muted;
    reply.replaceChildren(paragraph(answer.text),audio,spoken);
  };
  const voice = button("اسأل بالصوت",async()=>{
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const unavailable = () => { reply.replaceChildren(paragraph("التعرّف الصوتي العربي على هذا الجهاز غير متاح. اكتب سؤالك وسأجيبك نصيًا وبإرشاد مسموع.")); };
    try {
      if (!Recognition?.available || await Recognition.available({langs:["ar"],processLocally:true}) !== "available") {
        unavailable();
        return;
      }
      const listening = new Recognition();
      listening.lang = "ar";
      listening.processLocally = true;
      listening.onresult = event => {
        input.value=event.results[0][0].transcript.slice(0,200);
        ask(input.value);
      };
      listening.onerror = unavailable;
      listening.start();
      reply.replaceChildren(paragraph("أنا أستمع. تكلّم الآن."));
    } catch {
      unavailable();
    }
  },true);
  const form = node("form",{onsubmit:event=>{event.preventDefault();ask(input.value);}},
    node("label",{for:"rafiq-question"},"سؤالك لرفيق الضاد"),input,
    node("div",{class:"actions"},node("button",{class:"button",type:"submit"},"أرسل"),voice));
  const help = node("details",{class:"rafiq-float"},summary,
    node("div",{class:"rafiq-panel"},node("h2",{},"اسأل رفيق الضاد"),reply,
      node("div",{class:"actions"},button("أريد تلميحًا",()=>ask("تلميح"),true),button("ما خطوتي التالية؟",()=>ask("الخطوة"),true)),
      form,guidance));
  help.addEventListener("keydown",event=>{
    if (event.key === "Escape" && help.open) {
      event.stopPropagation();
      help.open = false;
      summary.focus();
    }
  });
  help.addEventListener("toggle",()=>{if (!help.open) help.querySelector("audio")?.pause();});
  return help;
}

import { project } from "../content/project.js";

export const audioPath = "surah-al-nahl-05-14.mp3";
export const voices = await fetch("content/audio-scripts.json?v=mona").then(response => response.json()).catch(() => ({}));
export const hasNewAudio = id => Object.hasOwn(voices, id);
export const recorded = Object.keys(voices);
export const teacherAudioPath = id => "assets/audio/teacher/" + id + ".mp3?v=mona";

export function stopAudio(except) {
  for (const audio of document.querySelectorAll("audio,video")) {
    if (audio !== except) audio.pause();
  }
}
window.addEventListener("pagehide", () => stopAudio());

export function player(id, { transcript = true, openTranscript = false, lessonControls = false, listenLabel } = {}) {
  const quran = id === "recitation";
  const text = voices[id];
  const playable = quran ? project.recitationApproved : recorded.includes(id);
  if (quran && !playable) return paragraph("التلاوة موقوفة حتى التحقق من القارئ والرواية وحقوق الاستخدام.");
  if (!playable && (!transcript || !text)) return null;
  const storyLabels = {"listening-story":"تسجيل الحكاية","listening-excerpt":"مقطع من الحكاية"};
  const label = quran ? "تلاوة سورة النحل — " + project.reciter : storyLabels[id] || "تسجيل المعلمة";
  const panel = node("div", { class: lessonControls ? "voice-panel lesson-player" : "voice-panel" });
  if (playable) {
    const audio = node("audio", {
      controls: "", preload: lessonControls ? "metadata" : "none", "aria-label": label,
      src: quran ? audioPath : teacherAudioPath(id),
      onplay: () => stopAudio(audio),
      onerror: () => { if (!panel.querySelector("[role=status]")) panel.append(node("p",{role:"status"},"تعذّر تشغيل التسجيل. تحقّق من الاتصال ثم أعد تحميل الصفحة.")); },
      onvolumechange: () => {
        const mutedChanged = state.muted !== audio.muted;
        if (!mutedChanged && state.volume === audio.volume) return;
        state.volume = audio.volume;
        state.muted = audio.muted;
        save();
        if (mutedChanged) document.dispatchEvent(new Event("bustan:mutechange"));
      },
    });
    audio.volume = state.volume;
    audio.muted = state.muted;
    const replay = button("إِعَادَةُ الصَّوْتِ", () => { audio.currentTime = 0; audio.play().catch(() => {}); }, true);
    const mute = button("كَتْمُ الصَّوْتِ", () => {
      audio.muted = !audio.muted;
    }, true);
    mute.setAttribute("aria-pressed", String(audio.muted));
    audio.addEventListener("volumechange", () => mute.setAttribute("aria-pressed", String(audio.muted)));
    if (lessonControls) {
      replay.setAttribute("aria-label", replay.textContent);
      mute.setAttribute("aria-label", mute.textContent);
      replay.textContent = "إعادة";
      mute.textContent = "كتم";
      replay.prepend(node("span",{"aria-hidden":"true"},"↻ "));
      const speaker = node("span",{"aria-hidden":"true"},audio.muted ? "🔇" : "🔊");
      mute.prepend(speaker);
      audio.addEventListener("volumechange",()=>{ speaker.textContent = audio.muted ? "🔇" : "🔊"; });
    } else {
      panel.append(node("strong", {}, label));
    }
    panel.append(audio);
    const controls = node("div", {class:"actions"}, replay, mute);
    if (quran) {
      controls.prepend(button("تشغيل التلاوة",()=>audio.play().catch(()=>{}),true));
      controls.append(button("وقفة",()=>audio.pause(),true),button("إيقاف",()=>{
        audio.pause();
        audio.currentTime = 0;
      },true),node("label",{},node("input",{type:"checkbox",onchange:event=>{audio.loop=event.target.checked;}}),"تكرار"));
    }
    panel.append(controls);
  }
  if (transcript && text) {
    const summary = node("summary", {}, lessonControls ? "النص الكامل" : "النَّصُّ الْمَكْتُوبُ");
    const disclosure = node("details", {open:openTranscript ? "" : null}, summary,
      node("div", { class: "transcript" }, text.split(/\n+/).map(paragraph)));
    if (lessonControls) disclosure.addEventListener("toggle",()=>{
      summary.textContent = disclosure.open ? "إخفاء النص" : "النص الكامل";
    });
    if(id==="listening-story"){
      const story=disclosure.querySelector(".transcript");
      story.replaceChildren(paragraph("النص المقروء بتصرّف. نسمّي صاحب الحكاية المسافر لأن اسمه غير موثّق."));
      fetch("content/listening.txt").then(r=>{
        if(!r.ok) throw Error();
        return r.text();
      }).then(body=>story.append(...body.trim().split(/\n+/).map(paragraph)))
        .catch(()=>story.append(paragraph("تعذّر فتح النص المقروء.")));
    }
    panel.append(disclosure);
  }
  if (!lessonControls) return panel;
  const prompt = listenLabel ?? (!playable ? "اقرأ الشرح" : storyLabels[id] ? "استمع للحكاية" : quran ? "استمع إلى التلاوة" : "استمع إلى الشرح");
  const disclosure = node("details",{class:"lesson-listen-toggle"},
    node("summary",{},prompt),panel);
  const audio = panel.querySelector("audio");
  disclosure.addEventListener("toggle",()=>{
    if (!disclosure.open) audio?.pause();
  });
  return disclosure;
}

const normalize = text => text.normalize("NFC").replace(/[\u0610-\u061A\u0640\u064B-\u065F\u0670]/gu, "").trim();
const normEqual = (left, right) => normalize(left) === normalize(right);
const options = ["اِخْتَرْ إِجَابَةً", "حَدِّدْ الْمُطَابِقَ"];
function selectItems(items, label, answer, change) {
  const field = node("select", { "aria-label": label, onchange: e => change(e.target.value) },
    node("option", { value: "" }, options[1]),
    items.map(item => node("option", { value: item }, item)));
  field.value = answer ?? "";
  return field;
}

function questionControls(question, value, change) {
  if (question.type === "fill") {
    return node("input", { type: "text", value: value || "", autocomplete: "off",
      "aria-label": question.prompt, oninput: e => change(e.target.value) });
  }
  if (question.type === "choice") {
    if (question.answers.length === 3 && question.answers.includes("حَرْفٌ")) {
      const current = node("div", { class: "card word-token", draggable: "true", ondragstart: e => e.dataTransfer.setData("text/plain", "word") }, question.prompt);
      const targets = node("div", { class: "choices basket-options" });
      const entries = question.answers.map((answer, i) => {
        const pick = () => {
          for (const target of targets.children) target.setAttribute("aria-pressed", "false");
          entry.setAttribute("aria-pressed", "true");
          change(i);
        };
        const entry = node("button", { type:"button", class:"target", "aria-pressed": String(i === value),
          onclick: pick, ondragover: e => e.preventDefault(), ondrop: e => {
            e.preventDefault();
            if (e.dataTransfer.getData("text/plain") === "word") pick();
          } }, img("rewards/wicker-basket.webp"), answer);
        return entry;
      });
      targets.append(...entries);
      return node("div", {}, current, targets);
    }
    return node("fieldset", { class:"choices" }, node("legend", {class:"visually-hidden"}, options[0]),
      question.answers.map((answer, i) => {
        const radio = node("input", { name:"answer", type:"radio", onchange: () => change(i) });
        radio.checked = i === value;
        return node("label", {}, radio, answer);
      }));
  }
  if (question.type === "match") {
    const pairs = value ? [...value] : Array(question.pairs.length).fill("");
    const choices = Array.from(new Set(question.pairs.map(pair => pair[1]))).sort((a,b) => a.localeCompare(b,"ar"));
    return node("div", { class:"match-list" }, question.pairs.map(([label], i) =>
      node("label", {}, label, selectItems(choices,label,pairs[i],answer => { pairs[i] = answer; change([...pairs]); }))));
  }
  const order = value ? [...value] : [];
  const area = node("div");
  function draw() {
    area.replaceChildren(
      node("ol", { class:"ordered-answer", "aria-label":"تَرْتِيبُكَ" }, order.map(i => node("li",{},question.answers[i]))),
      node("div", { class:"choices" }, question.answers.map((text,i) => {
        const pick = button(text, () => { order.push(i); change([...order]); draw(); }, true);
        pick.disabled = order.includes(i);
        return pick;
      })),
      button("مَسْحُ التَّرْتِيبِ", () => { order.length=0; change([]); draw(); }, true),
    );
  }
  draw();
  return area;
}

function validAnswer(q,value) {
  if (q.type === "fill") return typeof value === "string" ? value : undefined;
  if (q.type === "choice") return Number.isInteger(value) && q.answers[value] ? value : undefined;
  if (!Array.isArray(value)) return undefined;
  if (q.type === "match") return value.length === q.pairs.length && value.every(x => typeof x === "string") ? value : undefined;
  return new Set(value).size === value.length && value.every(x => Number.isInteger(x) && q.answers[x]) ? value : undefined;
}

function complete(q, value) {
  if (q.type === "fill") return Boolean(value?.trim());
  if (q.type === "match") return value?.length === q.pairs.length && value.every(Boolean);
  if (q.type === "order") return value?.length === q.answers.length;
  return value !== undefined;
}
function correct(q,value) {
  if (!complete(q,value)) return false;
  if (q.type === "fill") return q.correct.some(answer => normEqual(answer,value));
  if (q.type === "match") return q.pairs.every((pair,i) => value[i] === pair[1]);
  if (q.type === "order") return q.correct.every((index,i) => value[i] === index);
  return q.correct === value;
}

export function answerText(q) {
  if (q.type === "choice") return q.answers[q.correct];
  if (q.type === "order") return q.correct.map(i=>q.answers[i]).join(" ← ");
  if (q.type === "match") return q.pairs.map(([label,answer])=>label+" ← "+answer).join(" • ");
  return q.correct.join(" / ");
}

export function quiz(questions, config = {}) {
  const { formal, onDone, feedback, support, resources, draft, onDraft, canProceed, onContext, hints = true } = config;
  const answers = Array.from({length:questions.length}, (_,i) => validAnswer(questions[i],draft?.answers?.[i]));
  let index = Number.isInteger(draft?.index) ? Math.max(0,Math.min(questions.length-1,draft.index)) : 0;
  const persist = () => onDraft?.({index, answers, heardItems:[...heardItems]});
  const attempts = [];
  const firstResults = [];
  const hintsUsed = [];
  const heardItems = new Set(draft?.heardItems || []);
  let resource = null;
  let checked = false;
  const area = node("div", { class:"quiz card" });
  function score() {
    return questions.map((q,i) => ({
      skill:q.skill, subskill:q.subskill || "المهارة المستهدفة",
      correct:correct(q,answers[i]), firstCorrect:formal ? correct(q,answers[i]) : firstResults[i] === true,
      attempts:attempts[i] || 1, hints:hintsUsed[i] || 0,
    }));
  }
  function render(focus = true) {
    const item = questions[index];
    const itemIndex = index;
    onContext?.({item, attempts:attempts[index] || 0, formal});
    const title = node("h3", { tabindex:"-1", "aria-label":item.prompt }, item.prompt, readQuestion(item));
    const report = node("div",{class:"feedback", role:"status"});
    const step = node("p", {}, "السُّؤَالُ " + arabic(index+1) + " مِنْ " + arabic(questions.length));
    const progress = node("progress",{max:questions.length,value:index+1,"aria-label":"تَقَدُّمُ الْأَسْئِلَةِ"});
    const fields = questionControls(item,answers[index], value => {
      answers[index]=value;
      persist();
      if (checked) { checked=false; report.replaceChildren(); }
    });
    const controls = node("div", {class:"actions"});
    const advance = (submit=false) => {
      const gate = canProceed?.();
      if (typeof gate === "string") { report.textContent = gate; return; }
      if (item.audio && !heardItems.has(index)) {
        report.textContent = "استمع إلى الكلمة كاملةً أولًا.";
        return;
      }
      if (!complete(item,answers[index])) {
        report.textContent="أَكْمِلِ الْإِجَابَةَ قَبْلَ الْمُتَابَعَةِ.";
        return;
      }
      if (!formal && !checked) {
        checkAnswer();
        return;
      }
      if (index + 1 === questions.length) {
        if (formal) {
          const missing = questions.findIndex((q,i) => !complete(q,answers[i]));
          if (missing >= 0) { index=missing; persist(); render(); return; }
          const unheard = questions.findIndex((q,i) => q.audio && !heardItems.has(i));
          if (unheard >= 0) { index=unheard; persist(); render(); return; }
          if (submit) onDone(score(),area);
          else review();
        }
        else onDone(score(),area);
      } else {
        stopAudio();
        index++;
        persist();
        checked=false;
        render();
      }
    };
    const following = button(index+1 === questions.length ? (formal ? "مُرَاجَعَةُ الْإِجَابَاتِ" : "عَرْضُ النَّتِيجَةِ") : "التَّالِي", () => advance());
    function checkAnswer() {
      if (item.audio && !heardItems.has(index)) {
        report.textContent="استمع إلى الكلمة كاملةً أولًا.";
        return;
      }
      if (!complete(item, answers[index])) {
        report.textContent="أَكْمِلِ الْإِجَابَةَ أَوَّلًا.";
        return;
      }
      if (checked) return;
      checked=true;
      const passed = correct(item,answers[index]);
      firstResults[index] ??= passed;
      attempts[index] = (attempts[index] || 0) + 1;
      onContext?.({item, attempts:attempts[index], formal, incorrect:!passed});
      stopAudio();
      const voice = feedback?.(passed);
      guide(passed?"feedback-correct":"feedback-retry",passed?"أحسنت! تابع":"جرّب مرة أخرى",true);
      const response = passed ? "إجابة صحيحة: " + answerText(item) + " ⸺ " + (item.explain || item.hint || "")
        : attempts[index] === 1 ? "جرّب هذه الخطوة: " + (item.hint || "راجع المثال وجرّب مرة أخرى.")
        : "التصويب: " + answerText(item) + " ⸺ " + (item.explain || item.hint || "");
      report.replaceChildren(...[paragraph(response),
        !passed && attempts[index] >= 2 && support ? paragraph(support) : null,
        voice ? compactRecording(player(voice,{transcript:false}),"أعد سماع الملاحظة") : null].filter(Boolean));
    }
    if (index > 0) controls.append(button("السَّابِقُ", () => { stopAudio(); index--; persist(); checked=false; render(); },true));
    if (!formal) controls.append(button("تَحَقَّقْ",checkAnswer,true));
    if (formal && index===questions.length-1) controls.append(button("سلّم مباشرة",()=>advance(true),true));
    controls.append(following);
    resource ??= resources?.(item);
    const audioPanel = item.audio ? compactRecording(player(item.audio,{transcript:false}),"استمع إلى الكلمة") : null;
    audioPanel?.querySelector("audio")?.addEventListener("ended",()=>{
      heardItems.add(itemIndex);
      persist();
    });
    const hint = formal || !hints || !item.hint ? null : node("details",{},
      node("summary",{},"تَلْمِيحٌ"),paragraph(item.hint));
    hint?.addEventListener("toggle",()=>{if (hint.open) hintsUsed[itemIndex]=(hintsUsed[itemIndex] || 0)+1;});
    area.replaceChildren(...[step,progress,title,resource,audioPanel,fields,hint,report,controls].filter(Boolean));
    if (focus) title.focus();
  }
  function review() {

    const title = node("h3",{tabindex:"-1"},"رَاجِعْ إِجَابَاتِكَ");
    const summary = node("ol",{}, questions.map((q,i) => node("li",{},
      button("السُّؤَالُ " + arabic(i+1),() => { index=i; persist(); render(); },true),
      node("span",{}, " " + (q.type === "choice" ? q.answers[answers[i]] :
        q.type === "order" ? answers[i].map(n => q.answers[n]).join(" ← ") :
        q.type === "match" ? q.pairs.map(([label],n) => label+" ← "+answers[i][n]).join(" • ") : answers[i])))));
    stopAudio();
    guide("guide-review","راجع ثمّ سلّم");
    area.replaceChildren(title,summary,button("تَسْلِيمُ الْإِجَابَاتِ",() => onDone(score(),area)));
    title.focus();
  }
  render(false);
  return area;
}
