import { universe, planets } from "./space.js";
import { scenes } from "./catalogue.js";
const $ = (q) => document.querySelector(q),
  ru = new URLSearchParams(location.search).get("lang") === "ru",
  t = (a, b) => (ru ? b : a),
  lang = ru ? "?lang=ru" : "";
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
document.documentElement.lang = ru ? "ru" : "en";
$("#lang").textContent = ru ? "EN" : "RU";
$("#lang").href = ru ? "explore.html" : "?lang=ru";
$("#demo").textContent = t("Demo", "Демо");
$("#demo").href = "demo.html" + lang;
$("#brand").href = "./" + lang;
$("#get").textContent = t("Download ↓", "Скачать ↓");
$("#get").href = t("download.html", "download-ru.html") + "#install";
const system = t("Solar System", "Солнечная система");
$("h1").textContent = system;
$("#lead").textContent = t(
  "Drag to orbit. Zoom with the wheel or the buttons. Select a world to explore a browser feature. Sizes and distances are illustrative.",
  "Вращайте карту мышью или пальцем. Приближайте колесом или кнопками. Выберите планету, чтобы изучить функцию браузера. Масштаб условный.",
);
$("#gallery h2").textContent = t("20 new wallpapers", "20 новых обоев");
$("#gallery p").textContent = t(
  "Select a scene to preview it above. The Windows app adds frame-rate, motion and color controls.",
  "Выберите сцену для просмотра. В приложении можно настроить частоту кадров, движение и цвета.",
);
$("#speed h2").textContent = t("Switching tabs", "Переключение вкладок");
$("#speed p").textContent = t(
  "Continuum 1.7.0. Median and 95th percentile from click to next interface frame, in ms. 120 switches per size on one Windows PC with eight local pages loaded. Excludes network and page rendering.",
  "Continuum 1.7.0. Медиана и 95-й процентиль от клика до следующего кадра интерфейса в мс. По 120 переключений на одном ПК с Windows. Загружено восемь локальных страниц. Без учёта сети и отрисовки сайта.",
);
for (const [size, a, b] of [
  [100, 8.8, 12.5],
  [500, 9.55, 13.4],
  [1000, 9.6, 14.6],
]) {
  const row = document.createElement("div");
  row.className = "series";
  row.innerHTML =
    "<b>" +
    size +
    t(" tabs", " вкладок") +
    '</b><i style="width:' +
    (a / 24) * 100 +
    '%"></i><span>' +
    a.toFixed(1) +
    ' ms</span><b>p95</b><i class="new" style="width:' +
    (b / 24) * 100 +
    '%"></i><span>' +
    b.toFixed(1) +
    " ms</span>";
  row.firstChild.textContent += t(" · median", " · медиана");
  $("#measure").append(row);
}
const features = [
  [
    "performance",
    "Performance Lab",
    "Performance Lab",
    "Track memory use and switch times. Sleep idle tabs while keeping edits and calls active.",
    "Следите за памятью и откликом. Усыпляйте вкладки, сохраняя активными звонки и формы с правками.",
  ],
  [
    "shield",
    "VANTA Shield",
    "Защита VANTA",
    "Manage permissions for each site.",
    "Управляйте разрешениями отдельных сайтов.",
  ],
  [
    "connect",
    "VANTA Connect",
    "VANTA Connect",
    "Pair using a QR code and share a group of HTTPS tabs on your local network.",
    "Подключитесь по QR-коду и передайте группу HTTPS-вкладок по локальной сети.",
  ],
  [
    "gaming",
    "Gaming 6.0",
    "Игровой режим 6.0",
    "Cap background transfers per game. Keep voice and music sites active.",
    "Ограничьте скорость фоновых вкладок для каждой игры. Оставьте связь и музыку активными.",
  ],
  [
    "",
    "Tab Overview",
    "Обзор вкладок",
    "Find duplicates, snooze a page or return to an earlier session.",
    "Найдите дубликаты, отложите вкладку или вернитесь к предыдущей сессии.",
  ],
  [
    "wallpapers",
    "Wallpaper Engine 5.0",
    "Живые обои 5.0",
    "Follow the local time of day or choose a favorite scene.",
    "Меняйте обои по времени суток или выберите любимую сцену.",
  ],
  [
    "downloads",
    "Dynamic Island 4.0",
    "Dynamic Island 4.0",
    "Pause a transfer, control music or start a countdown.",
    "Приостановите загрузку, переключите музыку или запустите таймер.",
  ],
  [
    "spaces",
    "Spaces",
    "Пространства",
    "Separate work, gaming and personal tabs.",
    "Разделите рабочие, игровые и личные вкладки.",
  ],
];
let stopped = reduce.matches,
  current = 40,
  index = -1,
  engine;
const host = $("#space"),
  name = (i) => planets[i][ru ? 1 : 0],
  motion = $("#motion");
function describe(i) {
  index = i;
  const f = features[i];
  $("#where").textContent = i < 0 ? "VANTA　 /　 CONTINUUM" : name(i);
  $("#feature h2").textContent = f
    ? f[ru ? 2 : 1]
    : current === 40
      ? system
      : scenes[current - 1];
  $("#feature p").textContent = f
    ? f[ru ? 4 : 3]
    : t(
        "Explore the full gallery or watch the Velocity film.",
        "Откройте галерею обоев или посмотрите ролик Velocity.",
      );
  $("#visit").textContent =
    f && f[0]
      ? t("Explore feature ↗", "О функции ↗")
      : t("Try VANTA ↗", "Попробовать ↗");
  $("#visit").href = f && f[0] ? "./" + lang + "#" + f[0] : "demo.html" + lang;
  $("#counter").textContent =
    current === 40 ? (i < 0 ? system : name(i)) : scenes[current - 1];
  Array.from($("#picker").children).forEach((el, k) =>
    el.setAttribute("aria-pressed", k === i + 1 && current === 40),
  );
}
function run(n, i = -1) {
  engine?.dispose();
  current = n;
  const canvas = document.createElement("canvas");
  host.replaceChildren(canvas);
  host.classList.toggle("interactive", n === 40);
  $(".tools").style.display = n === 40 ? "flex" : "none";
  canvas.setAttribute("aria-label", n === 40 ? system : scenes[n - 1]);
  motion.textContent = stopped ? "▶" : "Ⅱ";
  motion.setAttribute("aria-pressed", stopped);
  motion.title = stopped ? t("Play", "Запустить") : t("Pause", "Пауза");
  if (n >= 40) {
    engine = universe(canvas, {
      scene: n,
      interactive: n === 40,
      focus: i,
      load: (k) => (k === 8 ? "jupiter.png" : "thumb" + k + ".webp"),
      pick: describe,
      ru,
      paused: stopped,
      fps: 45,
    });
  } else {
    engine = window.VantaScenes.mountPulse(
      canvas,
      n,
      stopped,
      false,
      30,
      1,
      true,
    );
  }
  describe(i);
  for (const el of $("#scenes").children)
    el.setAttribute("aria-pressed", Number(el.dataset.id) === n);
}
for (let i = -1; i < 8; i++) {
  const b = document.createElement("button");
  if (i < 0) b.textContent = system;
  else {
    const im = i === 4 ? document.createElement("strong") : new Image();
    if (i !== 4) {
      im.alt = "";
      im.src = "thumb" + (planets[i][2] - 32) + ".webp";
    }
    b.append(im, " " + name(i));
  }
  b.onclick = () => {
    if (current !== 40) run(40, i);
    else {
      engine.choose(i);
      describe(i);
    }
  };
  $("#picker").append(b);
}
for (let n = 1; n <= scenes.length; n++) {
  const b = document.createElement("button");
  b.dataset.id = n;
  b.textContent = scenes[n - 1];
  const art = document.createElement("img");
  art.loading = "lazy";
  art.src = "continuum/scene" + n + ".webp";
  art.alt = "";
  b.prepend(art);
  b.onclick = () => {
    run(n);
    $(".viewport").scrollIntoView({
      block: "center",
      behavior: reduce.matches ? "instant" : "smooth",
    });
  };
  $("#scenes").append(b);
}
for (const [id, title, action] of [
  ["less", t("Zoom out", "Отдалить"), () => engine.magnify(0.8)],
  ["more", t("Zoom in", "Приблизить"), () => engine.magnify(1.25)],
  ["reset", t("Reset", "Сбросить"), () => run(40)],
]) {
  const el = $("#" + id);
  el.title = title;
  el.onclick = action;
}
motion.onclick = () => {
  stopped = !stopped;
  run(current, index);
};
reduce.onchange = () => {
  stopped = reduce.matches;
  run(current, index);
};
run(40);
