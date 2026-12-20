const install=document.querySelector("#install-button");
const platform=document.querySelector("#platform");
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
const instructions=document.querySelector(ios?"#ios":/Android/.test(navigator.userAgent)?"#android":"#desktop");
platform.textContent=instructions.textContent;
let installedHere=false;
function installed(){
  installedHere=true;
  document.querySelector("#install-heading").textContent="التطبيق مثبّت على جهازك";
  install.hidden=true;
  platform.textContent="بعد اكتمال الحفظ، افتح أيقونة بستان الضاد من الشاشة الرئيسية.";
}
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) installed();
window.addEventListener("appinstalled",installed);
window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();
  if(installedHere)return;
  install.hidden=false;
  install.onclick=async()=>{
    install.hidden=true;
    await event.prompt();
    if((await event.userChoice).outcome==="accepted" && !installedHere)platform.textContent="انتظر حتى تظهر أيقونة بستان الضاد على جهازك.";
  };
});
