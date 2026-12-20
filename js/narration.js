import {state, save} from "./progress.js";

const bar = document.createElement("aside");
bar.className = "mona";
bar.setAttribute("aria-label","التوجيه الصوتي");
bar.innerHTML = '<span aria-live="polite"></span><button type="button">استمع</button><button type="button">كتم</button><audio preload="none"></audio>';
const [label,replay,mute,voice] = bar.children;
const welcome = document.querySelector("#welcome-audio");
if (welcome) {
  welcome.innerHTML = '<h2>كيف أبدأ رحلتي؟</h2><ol><li>اضغط على «ابدأ رحلتك».</li><li>اختر مهارة واحدة واستمع إلى الدرس.</li><li>جرّب التدريب وتابع تقدّمك.</li></ol>';
  welcome.append(bar);
  const install=document.createElement("a");
  install.className="install-link";
  install.href="app.html";
  install.textContent="تثبيت التطبيق للعمل دون إنترنت";
  welcome.append(install);
} else if(document.querySelector("#station-cards,.journey-main")) document.querySelector(".site-header")?.after(bar);

let current, instruction;
function sync() {
  mute.textContent = state.muted ? "تشغيل الصوت" : "كتم الصوت";
  mute.setAttribute("aria-pressed", String(state.muted));
  voice.volume = state.volume;
  voice.muted = state.muted;
  if (state.muted) voice.pause();
}
function toggle() {
  state.muted = !state.muted;
  if (!state.muted && !state.volume) state.volume=1;
  save();
  document.dispatchEvent(new Event("bustan:mutechange"));
  if (!state.muted) play();
}
function play() {
  if (!current || state.muted) return;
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
voice.onended=()=>{label.textContent=instruction;};
replay.onclick=()=>{display(); if(state.muted) toggle(); else play();};
mute.onclick=toggle;
document.addEventListener("bustan:mutechange",sync);
document.addEventListener("play",e=>{
  if (e.target===voice || e.target.paused || !e.target.matches?.("audio,video")) return;
  for(const other of document.querySelectorAll("audio,video")) if(other!==e.target) other.pause();
},true);
window.addEventListener("pagehide",()=>voice.pause());
sync();
if(welcome) guide("guide-start","مرحبًا بك");
