import { awards, t } from "./i18n.js";

/* The contact page lies over the scene and lives at #contact, so it has its own link and the browser's Back closes it. */
const $ = id => document.getElementById(id), page = $("contact-page");
export const contactOpen = () => !page.hidden;

function show() {
  const open = location.hash === "#contact", was = contactOpen(); page.hidden = !open; $("device").classList.toggle("paged", open); $("foot").inert = open;
  if (open) $("ncontact").setAttribute("aria-current", "page"); else $("ncontact").removeAttribute("aria-current");
  if (open && !was) { page.scrollTop = 0; page.focus({ preventScroll: true }); }
}
export function contactTexts() {
  $("copy").textContent = t("copy");
  $("awards").replaceChildren(...awards().map(row => { const li = document.createElement("li"); li.append(...row.map(s => Object.assign(document.createElement("span"), { textContent: s }))); return li; }));
}
let timer = 0;
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText("hello@labstudio.ai"); } catch (e) { return; }
  $("copy").textContent = t("copied"); clearTimeout(timer); timer = setTimeout(() => { $("copy").textContent = t("copy"); }, 1800);
});
addEventListener("hashchange", show);
addEventListener("keydown", e => { if (e.key === "Escape" && contactOpen()) location.hash = ""; });
show();
