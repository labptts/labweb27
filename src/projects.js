/* The wall: the showreel comes first, then the films column by column, two per column.
   film(poster, file, name, nameRu, title, titleRu, type)
   poster: public/posters/<poster>.webp, 1024 x 576; file: name in the Selectel bucket `labportfolio`;
   type: "ai", "vfx" or "mix" (TYPES in i18n.js).
   TODO: the types are placeholders until LAB confirms them.
   TODO: LAB_Bochkarev.mov is in the bucket too, but browsers show no picture for it: add it here once there is an mp4. */
const MEDIA = "https://750e9837-3311-4d54-a903-fd8c004b6317.selstorage.ru/";
const film = (poster, file, name, nameRu, title, titleRu, type) => ({ poster: import.meta.env.BASE_URL + "posters/" + poster + ".webp", url: MEDIA + encodeURIComponent(file), name, nameRu, title, titleRu, type });

/* to switch the showreel on, set `url` to MEDIA + "<file name>" and `poster` like in film() */
export const REEL = { poster: "", url: "", name: "Showreel", nameRu: "Шоурил", title: "LAB", titleRu: "LAB" };

export const CASES = [
  film("rocketbank", "LAB_Rocketbank.mp4", "Rocketbank", "Рокетбанк", "", "", "ai"),
  film("otp-alpaka", "LAB_OTP_Alpaka.mp4", "OTP Bank", "ОТП Банк", "Alpaca", "Альпака", "mix"),
  film("5ka-hiphop", "LAB_5ka_Hiphop.mp4", "Pyaterochka", "Пятёрочка", "Hip-hop", "Хип-хоп", "vfx"),
  film("cupra-raval", "LAB_Cupra_Raval_2026.mp4", "Cupra", "Cupra", "Raval 2026", "Raval 2026", "ai"),
  film("avito-services-winter", "LAB_Avito_Services_Winter.mp4", "Avito Services", "Авито Услуги", "Winter", "Зима", "mix"),
  film("ostrovok", "LAB_Ostrovok.mp4", "Ostrovok", "Островок", "", "", "vfx"),
  film("sber-omni", "LAB_Sber_Omni.mp4", "Sber", "Сбер", "Omni", "Omni", "ai"),
  film("yabrowser-mama", "LAB_YandexBrowser_MAMA.mp4", "Yandex Browser", "Яндекс Браузер", "Mama", "Мама", "mix"),
  film("sportmaster", "LAB_Sportmaster.mp4", "Sportmaster", "Спортмастер", "", "", "vfx"),
  film("perekrestok", "LAB_Perekrestok.mp4", "Perekrestok", "Перекрёсток", "", "", "ai"),
  film("tbank-newyear", "LAB_Tbank_NewYear.MP4", "T-Bank", "Т-Банк", "New Year", "Новый год", "mix"),
  film("fasten", "LAB_Fasten.MP4", "Fasten", "Fasten", "", "", "vfx"),
  film("avito-ny", "LAB_Avito_NY.mp4", "Avito", "Авито", "New Year", "Новый год", "ai"),
  film("lamborghini", "LAB_Lamborhini.mp4", "Lamborghini", "Lamborghini", "", "", "mix"),
  film("yabrowser-sports", "LAB_YandexBrowser_Sports.mp4", "Yandex Browser", "Яндекс Браузер", "Sports", "Спорт", "vfx"),
  film("vkusno-i-tochka", "LAB_Vkusno_i_Tochka.mp4", "Vkusno i Tochka", "Вкусно и точка", "", "", "ai"),
  film("yandexgo-mezhgorod", "LAB_YandexGo_Mezhgorod.mp4", "Yandex Go", "Яндекс Go", "Intercity", "Межгород", "mix"),
  film("avito-hvatamba", "LAB_AVITO_Hvatamba.mp4", "Avito", "Авито", "Hvatamba", "Хватамба", "vfx"),
  film("yabrowser-zoom", "LAB_YandexBrowser_Zoom.mp4", "Yandex Browser", "Яндекс Браузер", "Zoom", "Зум", "ai"),
  film("vseinstrumenti", "LAB_Всеинструменты.mp4", "VseInstrumenti", "ВсеИнструменты", "", "", "mix"),
  film("avito-bf", "LAB_Avito_BF.mp4", "Avito", "Авито", "Black Friday", "Чёрная пятница", "vfx"),
  film("yabrowser-roll", "LAB_YandexBrowser_ROLL.mp4", "Yandex Browser", "Яндекс Браузер", "Roll", "Ролл", "ai"),
  film("avito-services-summer", "LAB_Avito_Services_Summer.mp4", "Avito Services", "Авито Услуги", "Summer", "Лето", "mix"),
  film("yabrowser-stirka", "LAB_YandexBrowser_Stirka.mp4", "Yandex Browser", "Яндекс Браузер", "Laundry", "Стирка", "vfx"),
];
