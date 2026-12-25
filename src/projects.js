/* The wall: the showreel comes first, then the films column by column, two per column.
   film(poster, file, name, nameRu, title, titleRu, type)
   poster: public/posters/<poster>.webp, 1024 x 576; file: name in the Selectel bucket `labportfolio`;
   type: "ai", "vfx" or "mix" (TYPES in i18n.js).
   locked(poster, name, nameRu, type): a project under NDA, shown as brand and type over a blurred picture. This repository, the site and the bucket
   are public, so never write the film's title or file name here and never add a clear frame. */
const MEDIA = "https://750e9837-3311-4d54-a903-fd8c004b6317.selstorage.ru/";
const film = (poster, file, name, nameRu, title, titleRu, type) => ({ poster: import.meta.env.BASE_URL + "posters/" + poster + ".webp", url: MEDIA + encodeURIComponent(file), name, nameRu, title, titleRu, type });
const locked = (poster, name, nameRu, type) => ({ poster: import.meta.env.BASE_URL + "posters/" + poster + ".webp", url: "", locked: true, name, nameRu, type });

/* focus: which part of the picture stays when the phone crops it to a tall tile, 0 = left, 1 = right */
export const REEL = { ...film("showreel", "LAB_Showreel_26_v3_text.mp4", "Showreel", "Шоурил", "2026", "2026"), focus: 0.68 };

export const CASES = [
  film("avito-bf", "LAB_Avito_BF.mp4", "Avito Goods", "Авито Товары", "Black Friday", "Чёрная пятница", "vfx"),
  film("lamborghini", "LAB_Lamborhini.mp4", "Lamborghini", "Lamborghini", "", "", "mix"),
  film("vkusno-i-tochka", "LAB_Vkusno_i_Tochka.mp4", "Vkusno i Tochka", "Вкусно и точка", "", "", "vfx"),
  film("yabrowser-mama", "LAB_YandexBrowser_MAMA.mp4", "Yandex Browser", "Яндекс Браузер", "Mama", "Мама", "ai"),
  film("avito-services-summer", "LAB_Avito_Services_Summer.mp4", "Avito Services", "Авито Услуги", "Summer", "Лето", "vfx"),
  film("perekrestok", "LAB_Perekrestok.mp4", "Perekrestok", "Перекрёсток", "", "", "mix"),
  film("avito-ny", "LAB_Avito_NY.mp4", "Avito Goods", "Авито Товары", "New Year", "Новый год", "mix"),
  film("ostrovok", "LAB_Ostrovok.mp4", "Ostrovok", "Островок", "", "", "ai"),
  film("yabrowser-sports", "LAB_YandexBrowser_Sports.mp4", "Yandex Browser", "Яндекс Браузер", "Sports", "Спорт", "ai"),
  film("rocketbank", "LAB_Rocketbank.mp4", "Rocketbank", "Рокетбанк", "", "", "ai"),
  film("otp-alpaka", "LAB_OTP_Alpaka.mp4", "OTP Bank", "ОТП Банк", "Alpaca", "Альпака", "ai"),
  film("yabrowser-roll", "LAB_YandexBrowser_ROLL.mp4", "Yandex Browser", "Яндекс Браузер", "Roll", "Ролл", "ai"),
  film("yabrowser-zoom", "LAB_YandexBrowser_Zoom.mp4", "Yandex Browser", "Яндекс Браузер", "Zoom", "Зум", "ai"),
  film("cupra-raval", "LAB_Cupra_Raval_2026.mp4", "Cupra", "Cupra", "Raval 2026", "Raval 2026", "ai"),
  locked("nda-2", "Sovcombank", "Совкомбанк", "vfx"),
  film("yabrowser-stirka", "LAB_YandexBrowser_Stirka.mp4", "Yandex Browser", "Яндекс Браузер", "Laundry", "Стирка", "ai"),
  locked("nda-1", "Avito Goods", "Авито Товары", "vfx"),
  film("sber-omni", "LAB_Sber_Omni.mp4", "Sber", "Сбер", "Omni", "Omni", "ai"),
  film("5ka-hiphop", "LAB_5ka_Hiphop.mp4", "Pyaterochka", "Пятёрочка", "Hip-hop", "Хип-хоп", "mix"),
  film("tbank-newyear", "LAB_Tbank_NewYear.MP4", "T-Bank", "Т-Банк", "New Year", "Новый год", "ai"),
  film("yandexgo-mezhgorod", "LAB_YandexGo_Mezhgorod.mp4", "Yandex Go", "Яндекс Go", "Intercity", "Межгород", "ai"),
  film("avito-hvatamba", "LAB_AVITO_Hvatamba.mp4", "Avito Goods", "Авито Товары", "Hvatamba", "Хватамба", "ai"),
  film("fasten", "LAB_Fasten.MP4", "Fasten", "Fasten", "", "", "ai"),
  film("vseinstrumenti", "LAB_Всеинструменты.mp4", "VseInstrumenti", "ВсеИнструменты", "", "", "vfx"),
  film("sportmaster", "LAB_Sportmaster.mp4", "Sportmaster", "Спортмастер", "", "", "vfx"),
  film("avito-services-winter", "LAB_Avito_Services_Winter.mp4", "Avito Services", "Авито Услуги", "Winter", "Зима", "vfx"),
  film("bochkarev", "LAB_Bochkarev.mp4", "Bochkarev", "Бочкарёв", "", "", "mix"),
];
