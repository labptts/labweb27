import "@fontsource-variable/inter-tight";
import "./styles.css";
import { TESTS } from "./content.js";
import { startCat } from "./cat.js";

const $ = id => document.getElementById(id), MEDIA = "https://750e9837-3311-4d54-a903-fd8c004b6317.selstorage.ru/", reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/* casting: two options for every member of the family */
$("faces").append(...[["papa", "Папа"], ["mama", "Мама"], ["daughter", "Дочь"], ["son", "Сын"]].flatMap(([file, name]) => [1, 2].map(n =>
  make("figure", {}, make("img", { src: `./casting/${file}-${n}.webp`, alt: "", loading: "lazy", width: 720, height: 962 }), make("figcaption", { textContent: `${name} ${n}` })))));

/* tests: a placeholder until the video is there */
$("testlist").append(...TESTS.map(t => {
  if (!t.video) return make("div", { className: "soon" }, make("b", { textContent: t.title }), make("span", { textContent: "Видео скоро" }));
  const b = make("button", { className: "film", type: "button" }, make("span", { className: "pic" }), make("span", { className: "cap" }, make("b", { textContent: t.title }), make("span", { textContent: t.note })));
  b.dataset.src = b.dataset.preview = "./media/" + t.video; return b;
}));

/* films: a light silent loop plays while it is on screen, a click opens the whole film with sound */
const seen = new IntersectionObserver(list => { for (const { target: v, isIntersecting: on } of list) { if (on) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause(); } }, { threshold: 0.2 });
for (const b of document.querySelectorAll(".film")) {
  const pic = b.querySelector(".pic"), d = b.dataset, from = +d.from || 0; if (d.poster) pic.style.backgroundImage = `url("../posters/${d.poster}.webp")`;
  if (!reduce) {
    const v = make("video", { muted: true, loop: !from, playsInline: true, preload: "none", src: d.preview || `./media/${d.loop}.mp4` + (from ? `#t=${from}` : "") }); v.tabIndex = -1; v.setAttribute("aria-hidden", "true");
    v.addEventListener("playing", () => v.classList.add("on")); if (from) v.addEventListener("ended", () => { v.currentTime = from; v.play().catch(() => {}); });
    pic.append(v); seen.observe(v);
  }
  b.addEventListener("click", () => { const p = $("pvideo"); $("ptitle").textContent = b.querySelector("b").textContent; p.src = d.src || MEDIA + encodeURIComponent(d.file); $("player").showModal(); p.play().catch(() => {}); });
}
$("player").addEventListener("close", () => { const p = $("pvideo"); p.pause(); p.removeAttribute("src"); p.load(); });

/* the border between blocking and textures sways by itself until somebody takes it */
const wipe = { v: 0.5, held: false }, demo = $("demo"), range = $("wipe"), show = () => demo.style.setProperty("--w", wipe.v * 100 + "%");
range.addEventListener("input", () => { wipe.held = true; wipe.v = range.value / 100; show(); });
wipe.tick = now => { if (wipe.held || reduce) return; wipe.v = 0.5 + 0.24 * Math.sin(now / 1500); range.value = wipe.v * 100; show(); };

startCat($("cat"), { wipe, reduce });
