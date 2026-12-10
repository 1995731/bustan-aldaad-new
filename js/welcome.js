import { state, save } from "./progress.js";

const destination = new URL("orchard.html", location.href);
if (["#orchard", "#goals"].includes(location.hash)) {
  destination.hash = location.hash;
  location.replace(destination);
}

const form = document.querySelector("#welcome-form");
const name = document.querySelector("#learner-name");
name.value = state.profile?.name ?? "";

form.addEventListener("submit", event => {
  event.preventDefault();
  const learner = name.value.trim();
  if (learner || state.profile) {
    state.profile = { ...state.profile, name: learner };
    save();
  }
  location.assign(form.action);
});

window.addEventListener("pageshow", event => {
  if (event.persisted) location.reload();
});
