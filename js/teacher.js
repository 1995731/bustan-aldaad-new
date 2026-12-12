import { answerText, node, paragraph } from "./widgets.js";
import { forms, handwritingTasks } from "../content/assessment.js";
import { skills, games, bookCloze } from "../content/activities.js?v=word-baskets";
import { trees } from "../content/project.js?v=station-order";

const types = {diagnostic:"القبلي",formative:"التقويم القصير",review:"إعادة التقويم",assessment:"البعدي"};
const keys = questions => node("ol",{},questions.map(q=>node("li",{},q.prompt," ",node("strong",{},answerText(q)))));
const fold = (label, content) => node("details",{},node("summary",{},label),content);

for (const [id,title] of Object.entries(trees)) {
  const official = Object.entries(types).map(([form,label])=>fold(label,id === "handwriting"
    ? node("div",{},paragraph("يقدّر المعلّم أداء كل بند وفق شكل الحرف والنقطة والاتصال والسطر والوضوح."),
      node("ol",{},handwritingTasks[form].map(task=>node("li",{},task))))
    : keys(forms[form][id])));
  const extras = id === "expression" ? fold("فراغات الكتاب",node("div",{},
    node("ol",{},bookCloze.order.map(i=>node("li",{},bookCloze.bank[i]))),paragraph("عنوان مقترح: الرحمة بالحيوان."))) : null;
  document.querySelector("#answer-keys").append(fold(title+" · "+skills[id].title,
    node("div",{},fold("أسئلة التدريب",keys(skills[id].questions)),official,extras)));
}
document.querySelector("#answer-keys").append(fold("ألعاب البستان",node("div",{},
  Object.values(games).map(game=>fold(game.title,game.questions ? keys(game.questions) : node("div",{},
    game.pools.map((pool,i)=>fold(i ? "المستوى الثاني" : "المستوى الأول",keys(pool)))))))));
document.querySelector("#print-guide").addEventListener("click",()=>window.print());
