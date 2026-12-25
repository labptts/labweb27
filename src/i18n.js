/* Site texts in both languages. In the HTML, data-t="key" marks a text and data-t-label="key" an aria-label. */
const TEXT = {
  en: {
    work: "Work", studio: "Studio", contact: "Contact", open: "Open", close: "Close", project: "Project", types: "Project type", language: "Language",
    all: "All", hintWide: "Scroll sideways or drag. Click a project or the caterpillar.", hintPhone: "Swipe to browse. Tap the caterpillar.",
    noWebgl: "WebGL is off in this browser, so the 3D scene can't be shown.", soon: "The showreel will be here soon.", broken: "The film didn't load. Open it directly",
  },
  ru: {
    work: "Работы", studio: "Студия", contact: "Контакты", open: "Открыть", close: "Закрыть", project: "Проект", types: "Тип проекта", language: "Язык",
    all: "Все", hintWide: "Листай вбок или тяни. Кликни на проект или гусеницу.", hintPhone: "Листай вбок. Нажми на гусеницу.",
    noWebgl: "В этом браузере выключен WebGL, поэтому 3D-сцену показать нельзя.", soon: "Здесь скоро будет шоурил.", broken: "Ролик не загрузился. Открыть его напрямую",
  },
};
/* ai: made fully with AI; vfx: live action with classic compositing; mix: live action with AI compositing */
const TYPES = {
  en: { ai: "Full AI", vfx: "Hybrid VFX", mix: "Hybrid AI" },
  ru: { ai: "Фулл ИИ", vfx: "Гибрид VFX", mix: "Гибрид ИИ" },
};
export const TYPE_KEYS = ["ai", "vfx", "mix"];

/* ?lang=ru, then the visitor's last choice, then the browser's language */
function firstLang() {
  const asked = new URLSearchParams(location.search).get("lang"); if (TEXT[asked]) return asked;
  try { const saved = localStorage.getItem("lab-lang"); if (TEXT[saved]) return saved; } catch (e) { /* storage is off */ }
  return (navigator.language || "").toLowerCase().startsWith("ru") ? "ru" : "en";
}
export let lang = firstLang();
export const t = key => TEXT[lang][key];
export const typeName = key => TYPES[lang][key];
export const caseName = c => lang === "ru" ? c.nameRu : c.name;
/* a project under NDA shows its type in place of the title */
export const caseTitle = c => c.locked ? typeName(c.type) : lang === "ru" ? c.titleRu : c.title;
export function setLang(next) { lang = next; try { localStorage.setItem("lab-lang", next); } catch (e) { /* storage is off */ } }
export function translatePage() {
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll("[data-t]")) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll("[data-t-label]")) el.setAttribute("aria-label", t(el.dataset.tLabel));
}
