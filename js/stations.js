import {guide} from "./narration.js";
import { trees } from "../content/project.js?v=station-order";
import { skills } from "../content/activities.js?v=source-story";
import { state, growth, medals, stars, points, arabic } from "./progress.js";
import { node, img, stopAudio, rafiq, link, paragraph, player } from "./widgets.js?v=inline-audio-player";

const cards = document.querySelector("#station-cards");
const stationCards = document.createDocumentFragment();
const goals = document.querySelector("#goal-cards");
const mapStatuses = new Map(Array.from(document.querySelectorAll(".map-marker"), marker=>
  [marker.dataset.station,marker.querySelector("small")]));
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
  goalArt.loading = index < 3 ? "eager" : "lazy";
  goals.append(node("li",{"data-station":id},goalArt,
    node("div",{},node("h2",{},goalTitles[id]),paragraph(skills[id].goal),
      node("a",{href:"sections.html#"+id},name+" ←"))));
  const titleId = "station-" + id;
  const art = img("stations/" + id + "-tree.webp", "", "station-art");
  art.loading = index < 2 ? "eager" : "lazy";
  const isNew = stage === "seed";
  const mastered = stage === "fruit";
  const action = isNew ? "ادخل المحطة" : mastered ? "راجع المحطة" : "تابع المحطة";
  const status = isNew ? "لم تبدأ" : mastered ? "تمّ الإتقان" : "قيد التعلّم";
  const training = [id+"-2",id+"-3"];
  const completed = training.filter(key=>Object.hasOwn(state.activityScores,key)).length;
  const percent = mastered ? 100 : isNew ? 0 : 20 * (1 + completed + Number(stage==="bloom"));
  const mapStatus = mapStatuses.get(id);
  if (mapStatus) {
    mapStatus.textContent = status + " · " + arabic(percent) + "٪";
    mapStatus.hidden = false;
  }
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
  stationCards.append(node("li",{},node("article",
    {class:"station-card","data-station":id,"aria-labelledby":titleId},cover,body)));
}
cards.append(stationCards);
document.querySelector("#station-links").hidden = true;

const stationsSection = document.querySelector("#orchard");
const goalsSection = document.querySelector("#goals");
const mapSection = document.querySelector("#orchard-map");
mapSection.querySelector("h2").after(player("map",{lessonControls:true,listenLabel:"استمع إلى إرشادات الخريطة"}));
const stationsLink = document.querySelector('.dashboard-header a[href="orchard.html"]');
const goalsLink = document.querySelector('.dashboard-header a[href="#goals"]');
const skipLink = document.querySelector(".skip");

function showActiveSection() {
  stopAudio(); guide(location.hash==="#goals"?"guide-goals":"map","اختر مهارة");
  const showMap = location.hash === "#orchard-map";
  const showGoals = showMap || location.hash === "#goals";
  stationsSection.hidden = showGoals;
  goalsSection.hidden = !showGoals;
  (showGoals ? stationsLink : goalsLink).removeAttribute("aria-current");
  (showGoals ? goalsLink : stationsLink).setAttribute("aria-current", "page");
  skipLink.href = showGoals ? "#goals" : "#main";
  if (showMap) {
    mapSection.focus({preventScroll:true});
    mapSection.scrollIntoView();
  } else if (showGoals) goalsSection.focus();
}
showActiveSection();
window.addEventListener("hashchange", showActiveSection);

document.querySelector("#dashboard-percent").textContent = arabic(Math.round(100*medals()/Object.keys(trees).length))+"٪";
document.querySelector("#dashboard-stars").textContent = arabic(stars());
document.querySelector("#dashboard-points").textContent = arabic(points());
window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });

document.body.append(rafiq(
  paragraph("إذا كانت هذه زيارتك الأولى، ابدأ بالتقويم التشخيصي لأرشدك إلى التدريب المناسب."),
  link("اكتشف قدراتك","sections.html#diagnostic"),
  node("a",{class:"button secondary",href:"#orchard"},"اختر محطة")));
