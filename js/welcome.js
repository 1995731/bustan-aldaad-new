import { state, save } from "./progress.js";
import { setupGreeting } from "./narration.js?v=greeting";

const destination = new URL("orchard.html", location.href);
if (["#orchard", "#goals"].includes(location.hash)) {
  destination.hash = location.hash;
  location.replace(destination);
} else {
  setupGreeting(document.querySelector(".cover-greeting"));
}

const form = document.querySelector("#welcome-form");
const name = document.querySelector("#learner-name");
name.value = state.profile?.name ?? "";


form.addEventListener("submit", event => {
  event.preventDefault();
  const learner = name.value.trim();
  state.profile = { ...state.profile, name: learner };
  save();
  location.assign(form.action);
});

window.addEventListener("pageshow", event => {
  if (event.persisted) location.reload();
});
