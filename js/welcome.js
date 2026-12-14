import { state, save } from "./progress.js";

const destination = new URL("orchard.html", location.href);
if (["#orchard", "#goals"].includes(location.hash)) {
  destination.hash = location.hash;
  location.replace(destination);
}

const form = document.querySelector("#welcome-form");
const name = document.querySelector("#learner-name");
const start = document.querySelector("#start-journey");
name.value = state.profile?.name ?? "";
const syncStart = () => { start.disabled = !name.value.trim(); };
name.addEventListener("input",syncStart);
syncStart();

form.addEventListener("submit", event => {
  event.preventDefault();
  const learner = name.value.trim();
  if (!learner) return;
  state.profile = { ...state.profile, name: learner };
  save();
  location.assign(form.action);
});

window.addEventListener("pageshow", event => {
  if (event.persisted) location.reload();
});

import("./widgets.js?v=inline-audio-player").then(({player})=>{
  document.querySelector("#welcome-audio").append(player("welcome",{lessonControls:true,listenLabel:"استمع إلى الترحيب"}));
});
