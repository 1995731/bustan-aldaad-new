const control=document.querySelector("#download-lessons");
const message=document.querySelector("#download-status");
control.onclick=async()=>{
  control.disabled=true;
  message.textContent="جارٍ حفظ الصفحات والصوت على هذا الجهاز…";
  try{
    const reg=await navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"});
    const worker=reg.installing||reg.waiting;
    if(worker)await new Promise((resolve,reject)=>{
      function check(){
        if(worker.state==="activated")resolve();
        if(worker.state==="redundant")reject();
      }
      worker.addEventListener("statechange",check);
      check();
    });
    await navigator.serviceWorker.ready;
    message.textContent="تم الحفظ. يمكنك فتح الموقع من الرابط نفسه دون اتصال.";
  }catch{
    message.textContent="تعذّر حفظ الدروس. تحقّق من اتصال الإنترنت والمساحة المتاحة وفتح الموقع عبر HTTPS.";
  }finally{control.disabled=false;}
};
