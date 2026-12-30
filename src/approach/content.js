/* Everything in vault/ is encrypted and opens with the code from the link (#k=...).
   A test has three files there: <file> (full), <file>-s (light preview), <file>-p (poster). */
export const TESTS = [
  { box: "testai", file: "test", tag: "Тест под вашу задачу", note: "Девять секунд одной генерацией, четыре плана под трек. Кадр ещё без чистки и цветокоррекции." },
  { box: "testlive", file: "live", tag: "Тест метода", note: "Слева сверху исходная съёмка. Дальше уже другая девушка, другая одежда и фон. Движения те же, а ракурсов стало три." },
];
export const CARDS = [["h1", "Папа"], ["h2", "Мама"], ["h3", "Сын"], ["h4", "Дочь"], ["h5", "Собака"]];

/* The music track of the tests, from public/domrf_tender_approach/media/. */
export const TRACK = "track.mp3";

/* Directors: name, what we did together, why this person, link text, link, our pick. */
export const DIRECTORS = [
  { name: "Илья Маковкин", together: "Вместе сделали Яндекс Браузер, который собрал три награды", why: "Делает настоящие и душевные ролики, в которых есть фан. Герои у него живые, им веришь и им улыбаешься. Работает и в Full AI, а для своего съёмочного ролика сам сгенерировал фоны.", label: "Смотреть рил", url: "https://vimeo.com/showcase/6069808" },
  { name: "Филипп Белозеров", together: "Вместе работали на проектах Яндекс Алисы и Авито", why: "Любит современные и лёгкие решения, ролики у него выглядят свежо и без лишнего. Большой опыт в ИИ: делал и Full AI, и гибрид со съёмкой.", label: "Смотреть рил", url: "https://vimeo.com/showcase/9045399" },
  { name: "Лео Горенштейн", together: "Вместе сделали ролик для Перекрёстка", why: "Классное современное видение и много фановых роликов. Уже прошёл с нами приоритетный путь: сначала съёмка с живыми актёрами, потом ИИ.", label: "Смотреть работы", url: "https://www.leogorenstein.com/", pick: true },
  { name: "Александр Гудков", together: "Мастер комедии", why: "Большой опыт режиссуры комедийных роликов, много работает в рекламе. Сделает классно, весело и непринуждённо, а этому ролику нужно именно такое настроение.", label: "Смотреть Instagram*", url: "https://www.instagram.com/gudigudok/" },
];
