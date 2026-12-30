/* Tests above the two ways. In public/domrf_tender_approach/media/ each has <file>.mp4 (full), <file>-s.mp4 (light preview) and <file>.webp (poster). */
export const TESTS = [
  { box: "testai", file: "test-full-ai", tag: "Тест под вашу задачу", note: "Девять секунд под трек, пять планов. Собрали из двух генераций." },
  { box: "testlive", file: "test-tancy", tag: "Тест танцы", note: "Слева сверху исходная съёмка. Дальше уже другая девушка, другая одежда и фон. Движения те же, а ракурсов стало три." },
];
export const CARDS = [["papa", "Папа"], ["mama", "Мама"], ["son", "Сын"], ["daughter", "Дочь"], ["dog", "Собака"]];

/* The music track of the tests, from public/domrf_tender_approach/media/. */
export const TRACK = "track.mp3";

/* Directors: name, photo (public/domrf_tender_approach/directors/), what we did together, why this person, link text, link, our pick. */
export const DIRECTORS = [
  { name: "Илья Маковкин", photo: "makovkin", together: "Вместе сделали Яндекс Браузер, который собрал три награды", why: "Делает настоящие и душевные ролики, в которых есть фан. Герои у него живые, им веришь и им улыбаешься. Работает и в Full AI, а для своего съёмочного ролика сам сгенерировал фоны.", label: "Смотреть рил", url: "https://vimeo.com/showcase/6069808" },
  { name: "Филипп Белозеров", photo: "belozerov", together: "Вместе работали на проектах Яндекс Алисы и Авито", why: "Любит современные и лёгкие решения, ролики у него выглядят свежо и без лишнего. Большой опыт в ИИ: делал и Full AI, и гибрид со съёмкой.", label: "Смотреть рил", url: "https://vimeo.com/showcase/9045399" },
  { name: "Лео Горенштейн", photo: "gorenstein", together: "Вместе сделали ролик для Перекрёстка", why: "Классное современное видение и много фановых роликов. Уже прошёл с нами приоритетный путь: сначала съёмка с живыми актёрами, потом ИИ.", label: "Смотреть работы", url: "https://www.leogorenstein.com/", pick: true },
  { name: "Александр Гудков", photo: "gudkov", together: "Мастер комедии", why: "Большой опыт режиссуры комедийных роликов, много работает в рекламе. Сделает классно, весело и непринуждённо, а этому ролику нужно именно такое настроение.", label: "Смотреть Instagram*", url: "https://www.instagram.com/gudigudok/" },
];
