import { arabic } from "./progress.js";
import { node, paragraph, teacherAudioPath, voices, stopAudio } from "./widgets.js";

const status = document.querySelector("#review-status");
const clips = document.querySelector("#review-clips");
const names = {
  "welcome":"الترحيب",
  "listening-story":"قصة يجود عليَّ بشيء فأبخل به!",
  "listening-excerpt":"المقطع القصير من قصة الاستماع",
  "spelling":"شرح اللام الشمسية والقمرية",
  "grammar":"شرح أقسام الكلمة",
  "reading":"شرح آيات القراءة",
  "handwriting":"شرح الحرفين في الخط",
  "expression":"شرح التعبير",
};
const loadReport = await fetch("content/audio-review.json")
  .then(response => response.ok ? response.json() : null)
  .catch(() => null);

function reviewClip(record) {
  const {id, primary, secondary, matches, notes = []} = record;
  const text = voices[id];
  const label = names[id] || text.split(/[.!؟،\n]/)[0].trim();
  const audio = node("audio",{controls:"",preload:"none",src:teacherAudioPath(id),"aria-label":label,
    onplay:event=>stopAudio(event.target)});
  const segments = primary.length > 1 ? node("details",{},node("summary",{},"مواضع التفريغ التقريبية في التسجيل"),
    node("ol",{},primary.map(({start,end,text: segment})=>node("li",{},
      node("a",{href:teacherAudioPath(id)+"#t="+start+","+end},"استمع إلى الجزء " + arabic(Math.round(start)) + "–" + arabic(Math.round(end)) + " ث")," ",segment)))) : null;
  return node("details",{"data-recording":id},node("summary",{},label),
    audio,
    paragraph("النص المرجعي"),
    ...text.split("\n").filter(Boolean).map(paragraph),
    !matches ? paragraph("ظهر اختلاف في التفريغ. استمع إلى التسجيل وقارنه بالنص.") : null,
    notes.length ? node("ul",{},notes.map(note=>node("li",{},note))) : null,
    node("details",{},node("summary",{},"عرض التفريغ الآلي"),
      paragraph(matches ? "طابق نموذج واحد على الأقل النص بعد تسوية الرسم." : "أشار التفريغ إلى موضع يحتاج إلى مقارنة سمعية."),
      paragraph("Omnilingual ASR — " + primary.map(chunk=>chunk.text).join(" ")),
      secondary ? paragraph("Whisper — " + secondary.map(chunk=>chunk.text).join(" ")) : null,
      segments));
}

if (!loadReport || !Object.keys(voices).length) {
  status.textContent = "تعذّر تحميل ملفات المراجعة. أعِد فتح الصفحة.";
} else {
  const archives = new Set(["listening-pre","listening-post","listening-check","listening-retry-check"]);
  const active = loadReport.filter(record=>!archives.has(record.id));
  const candidates = active.filter(record=>record.priority);
  const remaining = active.filter(record=>!record.priority);
  const archived = loadReport.filter(record=>archives.has(record.id));
  const matching = loadReport.filter(record=>record.matches).length;
  status.textContent = "فُحص " + arabic(loadReport.length) + " تسجيلًا. تطابقت كلمات " + arabic(matching)
    + " مقطعًا في أحد النموذجين على الأقل. يمكن البدء بالقصة وكلمات الإملاء.";
  for (const [label, group] of [
    ["الأولوية في الاستماع",candidates],
    ["بقية المقاطع",remaining],
    ["تسجيلات تدريبية مؤرشفة",archived],
  ]) {
    if (group.length) clips.append(node("h3",{},label + " · " + arabic(group.length)),...group.map(reviewClip));
  }
}
