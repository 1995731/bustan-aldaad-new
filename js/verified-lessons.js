const repair=location.pathname.endsWith("/voices.html");
const sw=navigator.serviceWorker;
const control=document.querySelector("#download-lessons");
const progress=document.querySelector("#app-progress");
const start=document.querySelector("#open-lessons");
let message=document.querySelector("#download-status");
const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
const home=document.querySelector("#welcome-audio");
const arabic=n=>n.toLocaleString("ar-EG");

function activated(worker) {
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error("activation")),60000);
    function check(){
      if(worker.state==="activated" || worker.state==="redundant"){
        clearTimeout(timer);
        worker.removeEventListener("statechange",check);
        if(worker.state==="activated")resolve(worker);
        else reject(new Error("activation"));
      }
    }
    worker.addEventListener("statechange",check);
    check();
  });
}
function save(worker){
  return new Promise((resolve,reject)=>{
    const channel=new MessageChannel();
    let deadline;
    function watch(){
      clearTimeout(deadline);
      deadline=setTimeout(()=>{channel.port1.close();reject(new Error("timeout"));},100000);
    }
    watch();
    channel.port1.onmessage=({data})=>{
      if(data.type==="progress"){
        watch();
        const {done,total}=data;
        if(progress){progress.max=total;progress.value=done;}
        message.textContent="تم حفظ "+arabic(done)+" من "+arabic(total)+" ملفًا. اترك الصفحة مفتوحة.";
        return;
      }
      clearTimeout(deadline);
      channel.port1.close();
      resolve(data);
    };
    worker.postMessage("save-lessons",[channel.port2]);
  });
}
function reasonText(reason){
  if(reason==="QuotaExceededError")return "مساحة التخزين غير كافية. وفّر مساحة على الجهاز ثم استأنف الحفظ.";
  if(reason==="SecurityError" || reason==="unsupported" || reason==="NotAllowedError")
    return "التخزين غير متاح هنا. افتح الرابط في نافذة عادية في Chrome أو Safari واسمح بتخزين بيانات الموقع.";
  if(reason==="offline"||!navigator.onLine)return "انقطع الاتصال. أعد الاتصال ثم استأنف الحفظ.";
  if(reason==="activation")return "تعذّر بدء الحفظ. افتح الصفحة في المتصفح وتحقق من الاتصال ثم أعد المحاولة.";
  return "تعذّر تنزيل بعض الملفات. تحقّق من الاتصال ثم استأنف الحفظ.";
}
async function download(){
  if(control){control.disabled=true;control.textContent="جارٍ حفظ الدروس…";}
  if(progress){progress.removeAttribute("value");progress.hidden=false;}
  if(start)start.hidden=true;
  message.textContent="جارٍ فحص الملفات المحفوظة…";
  let result;
  try{
    if(!sw || !window.caches)throw new Error("unsupported");
    let reg=await sw.getRegistration("./");
    if(navigator.onLine || !reg?.active){
      try{reg=await sw.register(repair?"./sw.js?voices=3":"./sw.js",{updateViaCache:"none"});}
      catch(error){if(!reg?.active)throw new Error("activation");}
    }
    const worker=await activated(reg.installing||reg.waiting||reg.active);
    result=await save(worker);
    if(!result.ok || (repair && result.verified!==200))throw new Error(result.reason);
    message.textContent=repair?"تم التحقق من تسجيلات الأسئلة الـ٢٠٠. أغلقي التطبيق وافتحيه من جديد.":"تم الحفظ. بستان الضاد جاهز بدون إنترنت على هذا الجهاز.";
    if(control)control.textContent="تحديث الدروس المحفوظة";
    if(start)start.hidden=false;
    if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
  }catch(err){
    if(control)control.textContent="استئناف الحفظ";
    message.textContent="لم يكتمل الحفظ. "+(result?.left?"المتبقّي "+arabic(result.left)+" من "+arabic(result.total)+". ":"")+reasonText(result?.reason||err.message);
    if(home){
      const retry=document.createElement("a");
      retry.href="save.html";retry.textContent=" استئناف الحفظ";
      message.append(retry);
    }
  }finally{
    if(control)control.disabled=false;
    if(progress)progress.hidden=true;
  }
}
if(control)control.onclick=download;
if(standalone && home){
  message=document.createElement("div");
  message.id="standalone-status";
  message.setAttribute("role","status");
  home.after(message);
  download();
}
