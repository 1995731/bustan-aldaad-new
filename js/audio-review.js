import { arabic } from "./progress.js";
import { node, paragraph, teacherAudioPath, voices, stopAudio } from "./widgets.js?v=mona";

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
const archives = new Set(["listening-pre","listening-post","listening-check","listening-retry-check"]);
const entries = Object.entries(voices);
status.textContent = entries.length
  ? "عدد التسجيلات المتاحة للمراجعة السمعية مع النص المرجعي: " + arabic(entries.length)
  : "تعذّر تحميل ملفات المراجعة. أعِد فتح الصفحة.";
for (const [heading, archived] of [["التسجيلات الحالية", false], ["تسجيلات تدريبية مؤرشفة", true]]) {
  const group = entries.filter(([id])=>archives.has(id) === archived);
  if (!group.length) continue;
  clips.append(node("h3",{},heading),...group.map(([id,text])=>{
    const label = names[id] || text.split(/[.!؟،\n]/)[0].trim();
    return node("details",{"data-recording":id},node("summary",{},label),
      node("audio",{controls:"",preload:"none",src:teacherAudioPath(id),"aria-label":label,
        onplay:event=>stopAudio(event.target)}),
      ...text.split("\n").filter(Boolean).map(paragraph));
  }));
}
