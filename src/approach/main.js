import "@fontsource-variable/inter-tight";
import "./styles.css";
import { TESTS, TRACK, CARDS, DIRECTORS } from "./content.js";
import { unlock, load } from "./vault.js";
import { startCat } from "./cat.js";

const $ = id => document.getElementById(id), MEDIA = "https://750e9837-3311-4d54-a903-fd8c004b6317.selstorage.ru/", reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/* the menu scrolls without touching the address: the code for the closed part lives there */
for (const a of document.querySelectorAll('.top a[href^="#"]')) a.addEventListener("click", e => { e.preventDefault(); $(a.hash.slice(1)).scrollIntoView(); });

/* casting: two options for every member of the family */
$("faces").append(...[["papa", "Папа"], ["mama", "Мама"], ["daughter", "Дочь"], ["son", "Сын"]].flatMap(([file, name]) => [1, 2].map(n =>
  make("figure", {}, make("img", { src: `./casting/${file}-${n}.webp`, alt: "", loading: "lazy", width: 720, height: 962 }), make("figcaption", { textContent: `${name} ${n}` })))));

$("dirlist").append(...DIRECTORS.map(d => make("a", { href: d.url, target: "_blank", rel: "noopener" }, make("b", {}, d.name, ...(d.pick ? [make("i", { textContent: "Наша рекомендация" })] : [])), make("em", { textContent: d.together }), make("span", { textContent: d.why }), make("u", { textContent: d.label }))));

/* films: a light silent loop plays while it is on screen, a click opens the whole film with sound */
const seen = new IntersectionObserver(list => { for (const { target: v, isIntersecting: on } of list) { if (on) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause(); } }, { threshold: 0.2 });
function film(b) {
  const pic = b.querySelector(".pic"), d = b.dataset, from = +d.from || 0; if (d.poster) pic.style.backgroundImage = `url("${d.src ? d.poster : `../posters/${d.poster}.webp`}")`;
  if (!reduce) {
    const v = make("video", { muted: true, loop: !from, playsInline: true, preload: "none", src: d.src || `./media/${d.loop}.mp4` + (from ? `#t=${from}` : "") }); v.tabIndex = -1; v.setAttribute("aria-hidden", "true");
    v.addEventListener("playing", () => v.classList.add("on")); if (from) v.addEventListener("ended", () => { v.currentTime = from; v.play().catch(() => {}); });
    pic.append(v); seen.observe(v);
  }
  b.addEventListener("click", () => { const p = $("pvideo"); $("ptitle").textContent = b.querySelector("b")?.textContent || "Перекрёсток"; p.src = d.src || MEDIA + encodeURIComponent(d.file); $("player").showModal(); p.play().catch(() => {}); });
  return b;
}
for (const b of document.querySelectorAll(".film")) film(b);
const testFilm = (t, src, poster) => { const b = make("button", { className: "film", type: "button" }, make("span", { className: "pic" }, make("span", { className: "tag l", textContent: t.tag })), make("span", { className: "cap" }, make("b", { textContent: t.tag, hidden: true }), make("span", { textContent: t.note }))); b.dataset.src = src; b.dataset.poster = poster; return film(b); };

/* closed part: hero cards and tests open with the code from the link, or typed by hand */
const store = { get: () => { try { return sessionStorage.getItem("k"); } catch { return null; } }, set: v => { try { sessionStorage.setItem("k", v); } catch {} } };
async function openAll(code) {
  await unlock(code); const first = await load(CARDS[0][0], "image/webp"); store.set(code);
  const urls = [first, ...await Promise.all(CARDS.slice(1).map(([f]) => load(f, "image/webp")))];
  $("cardlist").replaceChildren(...CARDS.map(([, name], i) => make("figure", {}, make("img", { src: urls[i], alt: `${name} в костюме`, width: 760, height: 1016 }), make("figcaption", { textContent: name }))));
  /* the light preview first, the full film replaces it for the player as soon as it is here */
  const films = await Promise.all(TESTS.map(async t => { const b = testFilm(t, ...await Promise.all([load(t.file + "-s", "video/mp4"), load(t.file + "-p", "image/webp")])); $(t.box).replaceChildren(b); return [b, t.file]; }));
  for (const [b, file] of films) load(file, "video/mp4").then(url => { b.dataset.src = url; }, () => {});
}
function lock(text) {
  const input = make("input", { type: "text", autocomplete: "off", spellcheck: false, placeholder: "Код из письма", ariaLabel: "Код доступа" }), err = make("p", { className: "err", role: "alert" }), btn = make("button", { type: "submit", textContent: "Открыть" }), f = make("form", { className: "lock" }, make("b", { textContent: text }), make("div", {}, input, btn), err);
  f.addEventListener("submit", e => { e.preventDefault(); btn.disabled = true; err.textContent = ""; openAll(input.value).catch(() => { btn.disabled = false; err.textContent = "Код не подошёл. Проверьте его в письме."; }); }); return f;
}
$("cardlist").append(lock("Карточки героев открываются по коду")); for (const t of TESTS) $(t.box).append(lock("Тест открывается по коду"));
const code = new URLSearchParams(location.hash.slice(1)).get("k") || store.get(); if (code) openAll(code).catch(() => {});

$("player").addEventListener("close", () => { const p = $("pvideo"); p.pause(); p.removeAttribute("src"); p.load(); });

$("track").append(make("div", { className: "track" }, make("audio", { controls: true, preload: "metadata", loop: true, src: "./media/" + TRACK, ariaLabel: "Трек для тестов" })));

/* borders between two pictures sway by themselves until somebody takes one */
const borders = [...document.querySelectorAll(".demo")].map(el => { const range = el.querySelector("input"), w = { v: 0.5, held: false, show() { el.style.setProperty("--w", w.v * 100 + "%"); } }; range.addEventListener("input", () => { w.held = true; w.v = range.value / 100; w.show(); }); w.set = v => { w.v = v; range.value = v * 100; w.show(); }; w.demo = el.id === "demo"; return w; });
const wipe = borders.find(w => w.demo); wipe.tick = now => { if (!reduce) for (const w of borders) if (!w.held) w.set(0.5 + (w.demo ? 0.24 : 0.34) * Math.sin(now / 1700)); };

startCat($("cat"), { wipe, reduce });
