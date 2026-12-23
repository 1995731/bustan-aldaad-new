import {tasks} from "../content/challenges.js?v=marks14";
import {readQuestion} from "./question-voice.js?v=marks14";
import {node,paragraph,button} from "./widgets.js?v=marks14";
import {state,save} from "./progress.js";

const key="bustan-teacher-code-v1";
const normalize=s=>s.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
async function digest(code,salt){
  const encode=s=>new TextEncoder().encode(s);
  const material=await crypto.subtle.importKey("raw",encode(normalize(code)),"PBKDF2",false,["deriveBits"]);
  const bytes=await crypto.subtle.deriveBits({name:"PBKDF2",salt:encode(salt),iterations:120000,hash:"SHA-256"},material,256);
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}
const field=()=>node("input",{type:"password",inputmode:"numeric",maxlength:4,pattern:"[0-9٠-٩]{4}",required:"",autocomplete:"off",class:"teacher-code",style:"width:8em;max-width:100%;padding:.5em"});
export function setup(host){
  const status=node("p",{role:"status"});
  if(localStorage.getItem(key)){host.append(paragraph("تم إعداد رمز المعلم على هذا الجهاز."));return;}
  const code=field(),again=field();
  const form=node("form",{onsubmit:async e=>{
    e.preventDefault();
    if(normalize(code.value)!==normalize(again.value)){status.textContent="الرمزان مختلفان.";return;}
    try{
      const salt=crypto.randomUUID(), hash=await digest(code.value,salt);
      if(!localStorage.getItem(key)) localStorage.setItem(key,salt+"."+hash);
      form.replaceWith(paragraph("تم إعداد رمز المعلم على هذا الجهاز."));
    }catch{status.textContent="يتطلب الحفظ اتصال HTTPS أو خادمًا محليًا وتفعيل التخزين.";}
  }},node("label",{},"رمز المعلم ",code),node("label",{}," تأكيد الرمز ",again),node("button",{class:"button",type:"submit"},"حفظ الرمز"),status);
  host.append(form);
}
export function gateFields(){
  return node("div",{},node("label",{},"رمز المعلم ",field()),node("p",{class:"pin-status",role:"status"},"بانتظار تقدير المعلم"));
}
export async function teacherGate(form){
  const status=form.querySelector(".pin-status"), code=form.querySelector(".teacher-code");
  const [salt,hash]=(localStorage.getItem(key)||"").split(".");
  if(!hash){status.textContent="بانتظار تقدير المعلم. اضبط الرمز من دليل المعلم أولًا.";return false;}
  const check=digest(code.value,salt);
  code.value="";
  if(await check!==hash){status.textContent="الرمز غير صحيح. بانتظار تقدير المعلم.";return false;}
  status.textContent="";
  return form.isConnected;
}
export const examples={
 listening:"من حياتي • زَمِيلِي نَسِيَ فُطُورَهُ. كَيْفَ أُشَارِكُهُ مَا مَعِيَ؟",
 reading:"من حياتي • أبحث في الآيات عن صلة المطر بزيتون حيّنا.",
 grammar:"من حياتي • أميّز أنواع الكلمات في «عاد أخي من المدرسة».",
 spelling:"من حياتي • أنطق كلمتي الشارع والبيت في طريقي إلى المدرسة.",
 handwriting:"من حياتي • أكتب لافتة «حديقة الحيّ جميلة» بخط النسخ.",
 expression:"من حياتي • أصف كيف أحافظ على ماء البيت عند غسل يديّ."
};
export function challenge(id){
  const [prompt,model]=tasks[id];
  const responses=state.selfChecks.challenges ||= {};
  const input=node("textarea",{rows:3,maxlength:800,style:"width:100%","aria-label":"إجابتي عن التحدي"},responses[id]||"");
  const answer=node("p",{},model,readQuestion(model,"استمع إلى الإجابة النموذجية"));
  answer.hidden=true;
  const compare=button("قارن بالنموذج",()=>{answer.hidden=false;});
  const update=()=>{compare.disabled=!input.value.trim();answer.hidden=true;};
  update();
  input.oninput=()=>{responses[id]=input.value;save();update();};
  return node("section",{class:"card"},node("h3",{},"تحدّي الإثمار"),node("p",{},prompt,readQuestion(prompt)),input,compare,answer);
}
export function evidence(id){
  if(id==="expression")return node("section",{},node("h4",{},"نصّي وعنوانه"),paragraph(state.selfChecks.storyTitle||""),paragraph(state.writing||"بانتظار كتابة ثلاث جمل في المحطة."));
  if(id==="handwriting")return node("div",{},Object.entries(state.selfChecks.samples||{}).filter(([,src])=>String(src).startsWith("data:image/png;base64,")).map(([letter,src])=>node("figure",{},node("img",{src,alt:"نموذج "+letter,style:"max-width:100%;background:white"}),node("figcaption",{},letter))));
  return null;
}
