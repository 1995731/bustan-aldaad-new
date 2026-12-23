import {state, save} from "./progress.js";

const bar = document.createElement("aside");
bar.className = "mona";
bar.setAttribute("aria-label","التوجيه الصوتي");
bar.innerHTML = '<span aria-live="polite"></span><button type="button">استمع</button><button type="button">كتم</button><audio preload="none"></audio>';
const [label,replay,mute,voice] = bar.children;
const welcome = document.querySelector("#welcome-audio");
if (welcome) {
  const apk=document.createElement("a");
  apk.className="apk-download";
  apk.href="downloads/Bustan-1.5.apk";
  apk.download="Bustan-1.5.apk";
  apk.innerHTML='<svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg><span>تثبيت التطبيق للأندرويد</span>';
  welcome.append(apk);
} else if(document.querySelector("#station-cards,.journey-main")) document.querySelector(".site-header")?.after(bar);

let current, instruction;
function silent() { return state.muted || !state.volume; }
function sync() {
  mute.textContent = silent() ? "تشغيل الصوت" : "كتم الصوت";
  mute.setAttribute("aria-pressed", String(silent()));
  voice.volume = state.volume;
  voice.muted = state.muted;
  if (silent()) voice.pause();
}
function setMuted(muted) {
  state.muted = muted;
  if (!state.muted && !state.volume) state.volume=1;
  save();
  document.dispatchEvent(new Event("bustan:mutechange"));
  if (!state.muted) play();
}
function play() {
  if (!current || state.muted || !state.volume) return;
  for(const other of document.querySelectorAll("audio,video")) if(other!==voice) other.pause();
  voice.currentTime=0;
  voice.play().catch(error=>{
    if (error.name !== "AbortError") replay.textContent="استمع الآن";
  });
}
function display() {
  label.textContent=instruction;
  replay.textContent="إعادة الإرشاد";
  voice.src="assets/audio/teacher/"+current+".mp3?v=mona";
}
export function guide(id,text,temporary=false) {
  if (!temporary) {current=id; instruction=text;}
  if (!current) return;
  sync();
  if (temporary) {
    label.textContent=text;
    voice.src="assets/audio/teacher/"+id+".mp3?v=mona";
  } else display();
  play();
}
export function feedback(ok) {
  guide(ok?"feedback-correct":"feedback-retry",ok?"أحسنت! تابع":"حاول مرة أخرى",true);
}

// Use the same Mona recording and sound preferences without showing the lesson bar.
export function setupGreeting(button) {
  if (!button) return;
  const cover = button.closest(".welcome-cover");
  voice.hidden = true;
  button.after(voice);
  function updateButton() {
    const playing = !voice.paused;
    button.classList.toggle("silent",silent());
    const title = playing ? "إيقاف الترحيب" : silent() ? "تشغيل الصوت والاستماع إلى الترحيب" : "استمع إلى الترحيب";
    button.classList.toggle("playing", playing);
    button.setAttribute("aria-label", title);
    button.title = title;
  }
  // If autoplay is blocked, the first tap on the cover can start the greeting.
  function firstTap(event) {
    if (!event.target.closest("button, a") && voice.paused && !state.muted) play();
  }
  cover.addEventListener("click", firstTap);
  voice.addEventListener("play", () => {
    cover.removeEventListener("click", firstTap);
    updateButton();
  });
  voice.addEventListener("pause", updateButton);
  document.addEventListener("bustan:mutechange", updateButton);
  button.onclick = () => {
    if (!voice.paused) voice.pause();
    else if (state.muted || !state.volume) setMuted(false);
    else play();
  };
  button.hidden = false;
  guide("guide-start", "مرحبًا بك");
  updateButton();
}

voice.onended=()=>{label.textContent=instruction;};
replay.onclick=()=>{display(); if(silent()) setMuted(false); else play();};
mute.onclick=()=>setMuted(!silent());
document.addEventListener("bustan:mutechange",sync);
document.addEventListener("play",e=>{
  if (e.target===voice || e.target.paused || !e.target.matches?.("audio,video")) return;
  for(const other of document.querySelectorAll("audio,video")) if(other!==e.target) other.pause();
},true);
window.addEventListener("pagehide",()=>voice.pause());
sync();
