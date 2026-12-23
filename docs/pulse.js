"use strict";
(() => {
  const ru = document.documentElement.lang === "ru";
  const t = (en, rs) => (ru ? rs : en);
  const platform = /android/i.test(navigator.userAgent)
    ? 2
    : /iphone|ipad|ipod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
      ? 3
      : /windows/i.test(navigator.userAgent)
        ? 0
        : -1;
  if (platform >= 0) {
    const hero = document.querySelector(".hero .actions"),
      tile = document.querySelectorAll(".files article")[platform];
    const main = hero.querySelectorAll("a")[platform];
    main.classList.add("preferred15");
    hero.prepend(main);
    tile.classList.add("preferred15");
    tile.parentElement.prepend(tile);
    const hint = document.createElement("small");
    hint.className = "chosen15";
    hint.textContent = t("For your platform", "Для вашей платформы");
    tile.prepend(hint);
  }
  const tour = document.getElementById("pulse15");
  const models = [
    [
      "Windows",
      "windows",
      t("Keep a tab within reach.", "Вкладка всегда под рукой."),
      t(
        "Use the desktop as a transfer hub. Pick a tab or a file, check the device code and approve the connection.",
        "Отправьте с компьютера вкладку или файл. Сверьте код устройства и подтвердите подключение.",
      ),
      "Windows x64",
      "WebView2",
      "50",
    ],
    [
      "Android",
      "android",
      t("Take your reading with you.", "Продолжайте читать в дороге."),
      t(
        "Save the text of an article for offline reading. Swipe across the bottom address bar to switch tabs, or pin a page in the overview menu.",
        "Сохраните текст статьи для чтения без интернета. Переключайте вкладки свайпом по нижней адресной строке или закрепите страницу в меню обзора.",
      ),
      "Android 8+",
      "WebView",
      "4",
    ],
    [
      "iPhone",
      "iphone",
      t("Find your place again.", "Вернитесь к нужной странице."),
      t(
        "Drag tabs to reorder them. Swipe the bottom address bar to switch pages. Reopen a closed tab from the overview. The IPA requires signing.",
        "Перетаскивайте вкладки, переключайте страницы свайпом по адресной строке и возвращайте закрытые вкладки в меню обзора. Для IPA нужна подпись.",
      ),
      "iOS 16+",
      "WebKit",
      "4",
    ],
    [
      "iPad",
      "ipad",
      t("Room for every tab.", "Больше места для вкладок."),
      t(
        "Browse with a wider toolbar and keep your tab groups and history on the iPad. Private tabs stay out of session restore.",
        "Используйте широкую панель и храните группы вкладок и историю на iPad. Приватные вкладки не восстанавливаются.",
      ),
      "iPadOS 16+",
      "WebKit",
      "4",
    ],
  ];
  const buttons = Array.from(tour.querySelectorAll("button"));
  const screen = tour.querySelector(".model15");
  const title = tour.querySelector("h3");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "modelSwitch15";
  toggle.hidden = true;
  tour.querySelector(".copy15").after(toggle);
  let detailVisible = false;
  toggle.onclick = () => {
    if (last >= 0) choose(last, !detailVisible);
  };
  let last = -1,
    revision = 0;
  function choose(i, showDetail = false) {
    if (last === i && showDetail === detailVisible) return;
    detailVisible = showDetail;
    last = i;
    const token = ++revision;
    buttons.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    const [label, slug, heading, detail, ...features] = models[i];
    const img = new Image();
    img.alt = "VANTA Pulse · " + label;
    img.src = "pulse/" + slug + (showDetail ? "-detail" : "") + ".png";
    img
      .decode()
      .then(() => {
        if (token !== revision) return;
        screen.dataset.device = slug;
        const buttonLabel =
          i === 0
            ? t("Show wallpapers", "Показать обои")
            : t("Show all tabs", "Показать все вкладки");
        toggle.textContent = showDetail
          ? t("Back to start page", "К стартовой странице")
          : buttonLabel;
        toggle.hidden = false;
        toggle.setAttribute("aria-expanded", String(showDetail));
        img.alt =
          label +
          " · " +
          (showDetail
            ? i === 0
              ? t("Wallpaper settings", "Настройки обоев")
              : t("All tabs", "Все вкладки")
            : t("New tab", "Новая вкладка"));
        screen.replaceChildren(img);
        title.textContent = showDetail
          ? i === 0
            ? t("From dawn to dusk.", "От рассвета до заката.")
            : t("All tabs in one tap.", "Все вкладки в одно касание.")
          : heading;
        tour.querySelector(".description15").textContent = showDetail
          ? i === 0
            ? t(
                "Choose the Pulse schedule to cycle through five live scenes over the course of the day.",
                "Выберите расписание Pulse, чтобы пять живых сцен сменяли друг друга в течение дня.",
              )
            : t(
                "Tap the number beside + to see your tabs. Search by title, address or group. Tap a card to open it. Swipe left or right to close it, or tap ×.",
                "Нажмите на число рядом с +. Найдите вкладку по названию, адресу или группе. Коснитесь карточки, чтобы открыть её. Чтобы закрыть, смахните влево или вправо либо нажмите ×.",
              )
          : detail;
        tour
          .querySelectorAll("dd")
          .forEach((el, k) => (el.textContent = features[k]));
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
          for (const el of [img, tour.querySelector(".copy15")])
            el.animate(
              [
                { opacity: 0, transform: "translateY(10px)" },
                { opacity: 1, transform: "none" },
              ],
              { duration: 420, easing: "cubic-bezier(.16,.76,.2,1)" },
            );
        }
      })
      .catch(() => {
        if (token === revision) {
          screen.textContent = t(
            "Preview unavailable",
            "Предпросмотр недоступен",
          );
          last = -1;
          toggle.hidden = true;
        }
      });
  }
  buttons.forEach((b, i) => (b.onclick = () => choose(i)));
  choose(
    platform === 3
      ? navigator.maxTouchPoints > 1 &&
        /ipad|Macintosh/i.test(navigator.userAgent)
        ? 3
        : 2
      : platform === 2
        ? 1
        : 0,
  );
})();
