import {state} from "./progress.js";
import {speechFor} from "../content/question-text.js";

// A single hidden player for question narration. Required listening and
// dictation clips keep their own ended listeners and completion gates.
const reader = new Audio();
reader.preload = "none";
reader.hidden = true;
reader.id = "question-reader";
const clips = new Map();
if (document.querySelector(".journey-main")) {
  document.body.append(reader);
  const response = await fetch("content/question-scripts.json?v=marks14").catch(()=>null);
  if (response?.ok) {
    for (const [id,text] of Object.entries(await response.json())) clips.set(text,id);
  }
}
const speaker = '<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>';
const stop = '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>';
let active;

function reset() {
  if (!active) return;
  const {control,label} = active;
  control.querySelector("svg").innerHTML=speaker;
  control.setAttribute("aria-label",label);
  control.title=label;
  control.classList.remove("speaking");
  active=null;
}

function controlFor(audio,src,label,caption="") {
  const control=document.createElement("button");
  control.type="button";
  control.className="listen-question";
  control.title=label;
  control.setAttribute("aria-label",label);
  control.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+speaker+'</svg>';
  if (caption) control.append(caption);
  const message=document.createElement("span");
  message.setAttribute("role","status");
  control.append(message);
  function notify(text) {
    message.textContent=text;
    setTimeout(()=>{message.textContent="";},3000);
  }
  control.addEventListener("click",async()=>{
    if (active?.control===control) {
      audio.pause();
      reset();
      return;
    }
    if (state.muted || !state.volume) {
      notify("فعّل الصوت أولًا");
      return;
    }
    for (const other of document.querySelectorAll("audio,video")) other.pause();
    reset();
    if (src) audio.src=src;
    audio.muted=false;
    audio.volume=state.volume;
    audio.currentTime=0;
    active={audio,control,label};
    message.textContent="";
    control.classList.add("speaking");
    control.querySelector("svg").innerHTML=stop;
    control.title="إيقاف القراءة";
    control.setAttribute("aria-label",control.title);
    try { await audio.play(); }
    catch (error) {
      if (error.name!=="AbortError") notify("تعذّر التشغيل، أعد المحاولة");
      if (active?.control===control && audio.paused) reset();
    }
  });
  return control;
}
for (const event of ["ended","pause","error"]) {
  document.addEventListener(event,e=>{
    if (e.target===active?.audio && e.target.paused) reset();
  },true);
}
document.addEventListener("bustan:mutechange",()=>{
  if (state.muted && active) {active.audio.pause();reset();}
});

export function readQuestion(question,label) {
  const id=clips.get(speechFor(question));
  if (!id) return null;
  label ||= question.answers || question.pairs ? "استمع إلى السؤال والخيارات" : "استمع إلى السؤال";
  const control=controlFor(reader,"assets/audio/teacher/"+id+".mp3?v=mona-msa-v3",label);
  control.dataset.clip=id;
  return control;
}

export function compactRecording(panel,label) {
  const audio=panel?.querySelector("audio");
  if (!audio) return panel;
  audio.controls=false;
  audio.hidden=true;
  panel.classList.add("question-media");
  panel.replaceChildren(audio,controlFor(audio,null,label,label));
  return panel;
}
