import { node, button } from "./widgets.js?v=rafiq-portrait";
import { arabic, save, state } from "./progress.js";

const forms = ["ج","ح","جـ","حـ","ـجـ","ـحـ","ـج","ـح"];
const criteria = [
  "قارنت جسم الحرف بنموذج النسخ.",
  "وضعت نقطة الجيم وتركت الحاء بلا نقطة.",
  "راجعت موضع الحرف على السطر واتصاله.",
];

function modelGraphic() {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace,"svg");
  svg.setAttribute("viewBox","0 0 150 90");
  svg.setAttribute("aria-hidden","true");
  const baseline = document.createElementNS(namespace,"path");
  baseline.setAttribute("d","M0 41H150");
  baseline.setAttribute("class","drawing-baseline");
  const outline = document.createElementNS(namespace,"path");
  outline.setAttribute("class","drawing-outline");
  const trace = document.createElementNS(namespace,"path");
  trace.setAttribute("class","drawing-trace");
  const dot = document.createElementNS(namespace,"circle");
  dot.setAttribute("cx","87");
  dot.setAttribute("cy","68");
  dot.setAttribute("r","3");
  dot.setAttribute("class","drawing-dot");
  svg.append(baseline,outline,trace,dot);

  let animation;
  function update(form) {
    animation?.cancel();
    const joinsRight = form.startsWith("ـ");
    const joinsLeft = form.endsWith("ـ");
    const path = (joinsRight ? "M140 41 C122 41 122 19 114 20" : "M114 20") +
      " C100 7 91 23 79 30 L53 42 Q76 40 95 41" +
      (joinsLeft ? " Q77 44 70 50 Q60 57 43 41 H11" : " C26 61 56 103 115 78");
    outline.setAttribute("d",path);
    trace.setAttribute("d",path);
    dot.setAttribute("visibility",form.includes("ج") ? "visible" : "hidden");
  }
  function play() {
    animation?.cancel();
    const length = trace.getTotalLength();
    animation = trace.animate([
      {opacity:1,strokeDasharray:length,strokeDashoffset:length},
      {opacity:1,strokeDasharray:length,strokeDashoffset:0},
    ],{duration:state.reduced ? 0 : 1800,fill:"forwards"});
  }
  function toggle() {
    if (animation?.playState === "running") animation.pause();
    else if (animation?.playState === "paused") animation.play();
  }
  return {svg,update,play,toggle};
}

export function drawingBoard() {
  const canvas = node("canvas", {width:780,height:266,tabindex:"0",
    "aria-label":"لوحة تتبّع الحرف","aria-describedby":"drawing-instructions"});
  const context = canvas.getContext("2d");
  const model = modelGraphic();
  const sample = node("strong", {});
  const report = node("p", {class:"drawing-status", role:"status"}, "قارن: الجسم، النقطة، السطر والاتصال.");
  let form = "ج ح";
  let strokes = [];
  let activePointer = null;
  let cursor = null;
  let penStroke = null;

  function redraw() {
    context.clearRect(0,0,canvas.width,canvas.height);
    context.strokeStyle = "#b5c9ba";
    context.lineWidth = 4;
    context.lineCap = "round";
    context.setLineDash([8,9]);
    context.beginPath();
    context.moveTo(13,148);
    context.lineTo(767,148);
    context.stroke();
    context.setLineDash([]);
    context.font = '700 180px "Noto Naskh Arabic", serif';
    context.direction = "rtl";
    context.textAlign = "center";
    context.fillStyle = "#b9cebf";
    context.fillText(form,390,149);

    context.strokeStyle = "#215e46";
    context.fillStyle = "#215e46";
    context.lineWidth = 5;
    context.lineJoin = "round";
    for (const line of strokes) {
      if (line.length === 1) {
        context.beginPath();
        context.arc(...line[0],2.5,0,Math.PI*2);
        context.fill();
      } else {
        context.beginPath();
        context.moveTo(...line[0]);
        line.slice(1).forEach(point=>context.lineTo(...point));
        context.stroke();
      }
    }
    if (cursor) {
      context.beginPath();
      context.arc(...cursor,5,0,Math.PI*2);
      context.stroke();
    }
  }

  function clear() {
    strokes = [];
    activePointer = null;
    penStroke = null;
    cursor = null;
    report.textContent = "قارن: الجسم، النقطة، السطر والاتصال.";
    redraw();
  }

  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    return [(event.clientX-bounds.left)*canvas.width/bounds.width,
      (event.clientY-bounds.top)*canvas.height/bounds.height];
  }
  canvas.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    cursor = null;
    penStroke = null;
    activePointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    strokes.push([point(event)]);
    redraw();
  });
  canvas.addEventListener("pointermove", event => {
    if (event.pointerId !== activePointer) return;
    strokes.at(-1).push(point(event));
    redraw();
  });
  canvas.addEventListener("lostpointercapture", event => {
    if (event.pointerId === activePointer) activePointer = null;
  });

  const directions = {ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]};
  canvas.addEventListener("keydown", event => {
    const direction = directions[event.key];
    if (!direction && event.code !== "Space") return;
    event.preventDefault();
    cursor ??= [Math.round(canvas.width/2),148];
    if (event.code === "Space") {
      if (event.repeat) return;
      if (penStroke) penStroke = null;
      else {
        penStroke = [cursor];
        strokes.push(penStroke);
      }
    } else {
      cursor = [
        Math.max(3,Math.min(canvas.width-3,cursor[0]+direction[0])),
        Math.max(3,Math.min(canvas.height-3,cursor[1]+direction[1])),
      ];
      penStroke?.push(cursor);
    }
    redraw();
  });
  canvas.addEventListener("blur", () => {
    cursor = null;
    penStroke = null;
    redraw();
  });

  const selectors = forms.map(value => node("button", {type:"button","aria-pressed":"false",onclick:() => {
    form = value;
    sample.textContent = form;
    canvas.setAttribute("aria-label","تتبّع النموذج "+form);
    selectors.forEach((control,index)=>control.setAttribute("aria-pressed",String(forms[index] === form)));
    model.update(form);
    clear();
  }}, value));
  const checks = criteria.map((criterion,index) => {
    const check = node("input", {type:"checkbox"});
    check.checked = state.selfChecks.drawingGame?.[index] === true;
    return check;
  });
  function saveComparison() {
    const values = checks.map(check=>check.checked);
    const count = values.filter(Boolean).length;
    if (!count) {
      report.textContent = "اختر معيارًا واحدًا على الأقل بعد المقارنة.";
      return;
    }
    state.selfChecks.drawingGame = values;
    save();
    report.textContent = "حُفظت المقارنة. اخترت "+arabic(count)+" من "+arabic(criteria.length)+" معايير.";
  }

  sample.textContent = form;
  model.update(form);
  redraw();
  document.fonts.ready.then(redraw);
  return node("section", {class:"card harvest-panel drawing-board","aria-labelledby":"drawing-board-heading"},
    node("h2", {id:"drawing-board-heading"}, "لوحة الخط"),
    node("p", {id:"drawing-instructions"},
      "اِخْتَرْ نَمُوذَجًا وَتَتَبَّعِ الْحَرْفَ. يمكنك استخدام الفأرة أو لمس اللوحة، أو التحرّك بالأسهم واستخدام المسافة لرفع القلم وخفضه."),
    node("div", {class:"drawing-forms",role:"group","aria-label":"اختر نموذج النسخ"}, selectors),
    node("div", {class:"drawing-sample"}, node("span", {}, "نموذج النسخ"), sample),
    node("div", {class:"drawing-direction"},
      node("div", {}, node("h3", {}, "اتجاه الكتابة"),
        node("p", {}, "ابدأ من اليمين في الجزء العلوي، ثم اسحب الخط يسارًا. انزل بالقوس أسفل السطر في الشكل المفرد أو المتطرف، وأضف نقطة الجيم."),
        node("div", {class:"actions"}, button("حرّك النموذج", model.play, true), button("وقفة / متابعة", model.toggle, true))),
      model.svg),
    canvas,
    node("div", {class:"drawing-tools"}, button("امسح وأعد المحاولة", clear, true), report),
    node("fieldset", {class:"drawing-checks"}, node("legend", {}, "التقويم الذاتي"),
      criteria.map((criterion,index)=>node("label", {},checks[index],criterion))),
    node("div", {class:"actions"}, button("احفظ المقارنة", saveComparison)),
    node("small", {}, "النتيجة تقديرك الذاتي لجودة الكتابة."));
}
