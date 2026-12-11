import { trees } from "../content/project.js";
import { skills } from "../content/activities.js";
import { state, growth, medals, stars, points, arabic } from "./progress.js";
import { node, img, player, stopAudio, hasNewAudio, rafiq, link, paragraph } from "./widgets.js";

document.querySelector("#goals").after(node("details",{class:"wrap dashboard-goals"},
  node("summary",{},"استمع إلى الترحيب"),player("welcome")));
const illustratedMap = document.querySelector(".garden-map");
illustratedMap.open = matchMedia("(min-width: 1050px)").matches;
if (hasNewAudio("map")) illustratedMap.append(node("details",{class:"map-audio"},
  node("summary",{},"اسمع إرشادات الخريطة"),player("map",{transcript:false})));
const map = document.querySelector("#orchard .wrap");
if (state.profile?.name) {
  const avatar = Object.hasOwn(skills,state.profile.avatar) ? state.profile.avatar : "reading";
  map.querySelector(".section-head h1").after(node("p",{class:"map-greeting"},img("stations/"+avatar+"-tree.webp"),
    "أَهْلًا بِكَ، ",node("bdi",{},state.profile.name)));
}
const cards = document.querySelector("#station-cards");
const goals = document.querySelector("#goal-cards");
const goalTitles = {
  listening:"أفهم ما أسمع", reading:"أفهم ما أقرأ", grammar:"أميز أقسام الكلمة",
  spelling:"أكتب لام التعريف", handwriting:"أتدرب على خط النسخ", expression:"أعبر بجملة سليمة",
};
const shortTopics = {
  handwriting:"حرفا الجيم والحاء",
  spelling:"اللام الشمسية والقمرية",
};
for (const [index, [id, name]] of Object.entries(trees).entries()) {
  const [stage] = growth(id);
  const goalArt = img("stations/" + id + "-tree.webp", "", "goal-art");
  goalArt.loading = "lazy";
  goals.append(node("li",{"data-station":id},goalArt,
    node("div",{},node("h3",{},goalTitles[id]),paragraph(skills[id].goal),
      node("a",{href:"sections.html#"+id},name+" ←"))));
  const titleId = "station-" + id;
  const art = img("stations/" + id + "-tree.webp", "", "station-art");
  art.loading = index === 0 ? "eager" : "lazy";
  const isNew = stage === "seed";
  const mastered = stage === "fruit";
  const action = isNew ? "ادخل المحطة" : mastered ? "راجع المحطة" : "تابع المحطة";
  const status = isNew ? "لم تبدأ" : mastered ? "تمّ الإتقان" : "قيد التعلّم";
  const training = [id+"-2",id+"-3"];
  const completed = training.filter(key=>Object.hasOwn(state.activityScores,key)).length;
  const percent = mastered ? 100 : isNew ? 0 : 20 * (1 + completed + Number(stage==="bloom"));
  const earned = training.filter(key=>state.activityStars[key]).length + Number(mastered);
  const topic = shortTopics[id] ?? skills[id].topic.replace(/[\u064B-\u065F\u0670]/g,"");
  const cover = node("div",{class:"station-cover"},art,
    node("span",{class:"station-order","aria-hidden":"true"},arabic(index+1)));
  const body = node("div",{class:"station-body"},
    node("div",{class:"station-title"},
      node("span",{class:"station-icon","aria-hidden":"true"}),node("h3",{id:titleId},name)),
    node("p",{class:"station-topic"},topic),
    node("div",{class:"station-meta"},
      node("span",{class:"station-status"},status),
      node("span",{class:"station-stars",role:"img","aria-label":"نجوم المحطة: "+arabic(earned)+" من ٣"},
        Array.from({length:3},(_,i)=>node("span",{class:i<earned ? "station-star earned" : "station-star","aria-hidden":"true"})))),
    node("div",{class:"station-progress"},
      node("progress",{max:100,value:percent,"aria-label":"التقدم في "+name}),
      node("bdi",{dir:"rtl","aria-hidden":"true"},arabic(percent)+"٪")),
    node("a",{class:"button station-link",href:"sections.html#"+id,"aria-describedby":titleId},
      action,node("span",{"aria-hidden":"true"},"←")));
  cards.append(node("li",{},node("article",
    {class:"station-card","data-station":id,"aria-labelledby":titleId},cover,body)));
}
const container = document.querySelector(".trail");
for (const anchor of container.querySelectorAll("a")) {
  const id = anchor.hash.slice(1);
  anchor.setAttribute("aria-label", trees[id]+"، "+skills[id].title+"، "+(growth(id)[1]));
  anchor.dataset.growth = growth(id)[0];
  if (state.mastery[id]) anchor.append(img("rewards/"+id+".webp","","map-fruit"));
  if (state.mastery[id]) anchor.dataset.mastered = "";
}
const goalsSection = document.querySelector("#goals");
function openLinkedGoals() {
  if (location.hash === "#goals") goalsSection.open = true;
}
window.addEventListener("hashchange",openLinkedGoals);

openLinkedGoals();


document.querySelector("#dashboard-percent").textContent = arabic(Math.round(100*medals()/Object.keys(trees).length))+"٪";
document.querySelector("#dashboard-stars").textContent = arabic(stars());
document.querySelector("#dashboard-points").textContent = arabic(points());
const resume = document.querySelector("#continue");
resume.hidden = !state.current;
if (state.current) resume.href = "sections.html#" + state.current;
window.addEventListener("hashchange", () => stopAudio());
window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });

document.body.append(rafiq(
  paragraph("أهلًا بك في البستان! إذا كانت هذه زيارتك الأولى، ابدأ بالتقويم التشخيصي لأرشدك إلى التدريب المناسب."),
  link("اكتشف قدراتك","sections.html#diagnostic"),
  node("a",{class:"button secondary",href:"#orchard"},"اختر محطة")));
