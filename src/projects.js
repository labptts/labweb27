/* The wall shows projects column by column, two per column.
   name / nameRu: client; formats: keys of FORMATS in i18n.js; type: "ai", "vfx" or "mix" (TYPES in i18n.js).
   TODO: the types below are placeholders until LAB confirms them. */
const p = (name, formats, type, nameRu) => ({ name, nameRu: nameRu || name, formats: formats.split(" "), type });
export const CASES = [
  p("Delimobil", "dooh", "ai", "Делимобиль"), p("Samolet", "tv olv dooh", "vfx", "Самолет"),
  p("Oakley", "olv", "mix"), p("Coca-Cola", "socials", "ai"),
  p("T-Bank", "olv dooh", "vfx", "Т-Банк"), p("Cupra", "olv", "mix"),
  p("OTP Bank", "tv olv dooh", "ai", "ОТП Банк"), p("Starbucks", "socials", "vfx"),
  p("Fonbet KZ", "tv olv", "mix"), p("Yandex GO KZ", "olv socials", "ai"),
  p("Profi", "tv", "vfx", "Профи"), p("Artlist", "socials", "mix"),
];
