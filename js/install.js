const install=document.querySelector("#install-button");
const platform=document.querySelector("#platform");
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
const instructions=document.querySelector(ios?"#ios":/Android/.test(navigator.userAgent)?"#android":"#desktop");
platform.textContent=instructions.textContent;
function installed(){
  install.hidden=true;
  platform.textContent="التطبيق مثبّت. افتحه من أيقونة بستان الضاد.";
}
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) installed();
window.addEventListener("appinstalled",installed);
window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();
  install.hidden=false;
  install.onclick=async()=>{
    install.hidden=true;
    await event.prompt();
    if((await event.userChoice).outcome==="accepted") installed();
  };
});
