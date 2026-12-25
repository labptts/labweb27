/* Site texts in both languages. In the HTML, data-t="key" marks a text and data-t-label="key" an aria-label. */
const TEXT = {
  en: {
    work: "Work", contact: "Contact", open: "Open", close: "Close", project: "Project", types: "Project type", language: "Language",
    all: "All", hintWide: "Scroll sideways or drag. Click a project or the caterpillar.", hintPhone: "Swipe to browse. Tap the caterpillar.",
    noWebgl: "WebGL is off in this browser, so the 3D scene can't be shown.", soon: "The showreel will be here soon.", broken: "The film didn't load. Open it directly",
    copy: "Copy", copied: "Copied",
    aboutTitle: "LAB Studio is a full-cycle AI production company.", aboutLead: "We make commercials in Full AI, hybrid and CG.",
    aboutStory: "We grew out of Prototypes, a classic production company that has made TV commercials, online video, outdoor and digital campaigns for major brands since 2019. In 2024 we went AI-first, and since 2026 we have worked only in AI and hybrid.",
    aboutNow: "In 2026 we became the most awarded AI production company for commercial projects: five awards at four festivals.",
    awardsTitle: "Awards", bye: "Let's make great projects!",
  },
  ru: {
    work: "Работы", contact: "Контакты", open: "Открыть", close: "Закрыть", project: "Проект", types: "Тип проекта", language: "Язык",
    all: "Все", hintWide: "Листай вбок или тяни. Кликни на проект или гусеницу.", hintPhone: "Листай вбок. Нажми на гусеницу.",
    noWebgl: "В этом браузере выключен WebGL, поэтому 3D-сцену показать нельзя.", soon: "Здесь скоро будет шоурил.", broken: "Ролик не загрузился. Открыть его напрямую",
    copy: "Скопировать", copied: "Скопировано",
    aboutTitle: "LAB Studio – ИИ-продакшн полного цикла.", aboutLead: "Делаем рекламу в Full AI, гибриде и CG.",
    aboutStory: "Мы выросли из классического продакшна Prototypes, который с 2019 года делал ТВ-ролики, OLV, наружку и диджитал-кампании для крупных брендов. В 2024-м перешли на AI-first, с 2026-го работаем только в ИИ и гибриде.",
    aboutNow: "В 2026 году мы стали самым награждаемым ИИ-продакшном за коммерческие проекты: пять наград на четырёх фестивалях.",
    awardsTitle: "Награды", bye: "Давайте делать крутые проекты!",
  },
};
/* project, what it was, awards */
const AWARDS = {
  en: [["Yandex Browser × Alice AI", "Six full-AI films in three weeks", "Bronze at G8, MIXX and Big Picture"], ["Samolet, “Neighbourhoods for Life”", "Full-AI campaign", "Bronze at Silver Mercury"], ["Rocketbank, Fit", "Full-AI film", "Bronze at Big Picture"]],
  ru: [["Яндекс Браузер × Алиса AI", "Шесть full-AI роликов за три недели", "Бронза G8, МИКС и Big Picture"], ["Самолёт, «Кварталы для жизни»", "Full-AI кампания", "Бронза Silver Mercury"], ["Рокетбанк, Fit", "Full-AI ролик", "Бронза Big Picture"]],
};
export const awards = () => AWARDS[lang];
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
