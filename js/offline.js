const sw=navigator.serviceWorker;
const control=document.querySelector("#download-lessons");
const progress=document.querySelector("#app-progress");
const start=document.querySelector("#open-lessons");
let message=document.querySelector("#download-status");
const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
const home=document.querySelector("#welcome-audio");

function waitForWorker(worker) {
  return new Promise((resolve,reject)=>{
    function check(){
      if(worker.state==="activated")resolve();
      if(worker.state==="redundant")reject(new Error("install failed"));
    }
    worker.addEventListener("statechange",check);
    check();
  });
}
function verify(worker){
  return new Promise((resolve,reject)=>{
    const channel=new MessageChannel();
    const deadline=setTimeout(()=>reject(new Error("cache timeout")),180000);
    channel.port1.onmessage=event=>{
      clearTimeout(deadline);
      channel.port1.close();
      if(event.data) resolve(); else reject(new Error("cache incomplete"));
    };
    worker.postMessage("check-lessons",[channel.port2]);
  });
}
async function download(){
  const previousText=control?.textContent;
  if(control){control.disabled=true;control.textContent="جارٍ تنزيل الدروس…";}
  if(progress){progress.removeAttribute("value"); progress.hidden=false;}
  if(start)start.hidden=true;
  message.textContent="جارٍ تجهيز الدروس والصوت والفيديو…";
  const update=({data})=>{
    if(data?.type!=="bustan-download")return;
    const percent=Math.floor(100*data.done/data.total);
    if(progress){progress.hidden=false;progress.max=data.total;progress.value=data.done;}
    message.textContent="جارٍ الحفظ… "+percent.toLocaleString("ar-EG")+"٪";
  };
  sw?.addEventListener("message",update);
  try{
    if(!sw)throw new Error("unsupported");
    const previous=await sw.getRegistration("./");
    const reg=previous?.active && !navigator.onLine ? previous :
      await sw.register("./sw.js",{updateViaCache:"none"});
    const worker=reg.installing||reg.waiting||reg.active;
    if(worker.state!=="activated")await waitForWorker(worker);
    await verify(worker);
    message.textContent="تم الحفظ. بستان الضاد جاهز بدون إنترنت على هذا الجهاز.";
    if(control)control.textContent="تحديث الدروس المحفوظة";
    if(start)start.hidden=false;
    if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
  }catch{
    if(control)control.textContent=previousText;
    message.textContent="لم يكتمل الحفظ. تأكّد من الاتصال والمساحة المتاحة، ثم أعد المحاولة من المتصفّح.";
    if(home){
      const retry=document.createElement("a");
      retry.href="app.html";retry.textContent=" إعادة المحاولة";
      message.append(retry);
    }
  }finally{
    sw?.removeEventListener("message",update);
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
