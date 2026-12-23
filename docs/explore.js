import { universe, planets } from "./space.js";
import { paint, scenes } from "./catalogue.js";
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
$("#gallery h2").textContent = t("45 live wallpapers", "45 живых обоев");
$("#gallery p").textContent = t(
  "Select a scene to preview it above. The Windows app adds frame-rate, motion and color controls.",
  "Выберите сцену для просмотра. В приложении можно настроить частоту кадров, движение и цвета.",
);
$("#speed h2").textContent = t("Switching tabs", "Переключение вкладок");
$("#speed p").textContent = t(
  "Median click-to-next-frame time in ms. Lower is faster. 48 switches per run on one Windows PC at 165 Hz. Each session kept eight local pages loaded. Network time is excluded.",
  "Медиана времени от нажатия до следующего кадра, в мс. Меньше — лучше. По 48 переключений на одном ПК с Windows и экраном 165 Гц. В каждой сессии загружено восемь локальных страниц. Время сети исключено.",
);
for (const [size, a, b] of [
  [100, 12.8, 9.8],
  [500, 10.9, 10.9],
  [1000, 10.6, 10.8],
]) {
  const row = document.createElement("div");
  row.className = "series";
  row.innerHTML =
    "<b>" +
    size +
    t(" tabs", " вкладок") +
    '</b><i style="width:' +
    (a / 13) * 100 +
    '%"></i><span>' +
    a.toFixed(1) +
    ' ms</span><b>1.2.0</b><i class="new" style="width:' +
    (b / 13) * 100 +
    '%"></i><span>' +
    b.toFixed(1) +
    " ms</span>";
  row.firstChild.textContent += " · 1.1.0";
  $("#measure").append(row);
}
const features = [
  [
    "performance",
    "Performance",
    "Отклик вкладок",
    "See which tabs are loaded and put idle pages to sleep.",
    "Узнайте, какие вкладки загружены, и усыпите неактивные.",
  ],
  [
    "shield",
    "VANTA Shield",
    "Защита VANTA",
    "Manage permissions for each site.",
    "Управляйте разрешениями отдельных сайтов.",
  ],
  [
    "reader",
    "Reading progress",
    "Позиция чтения",
    "Opt in per website to return to the same part of an article.",
    "Включите сохранение позиции для сайта, чтобы продолжить с того же абзаца.",
  ],
  [
    "gaming",
    "Gaming 5.0",
    "Игровой режим 5.0",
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
  $("#where").textContent = i < 0 ? "VANTA　 /　 NEBULA" : name(i);
  $("#feature h2").textContent = f ? f[ru ? 2 : 1] : scenes[current - 1];
  $("#feature p").textContent = f
    ? f[ru ? 4 : 3]
    : t(
        "Explore the full gallery or watch the Nebula film.",
        "Откройте галерею обоев или посмотрите ролик Nebula.",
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
  canvas.setAttribute("aria-label", scenes[n - 1]);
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
    let raf = 0,
      last = 0,
      dead = false;
    const image = new Image();
    function draw(now = 0) {
      if (dead) return;
      if (!stopped) raf = requestAnimationFrame(draw);
      if (now && now - last < 32) return;
      last = now;
      if (n < 33)
        paint(canvas, { scene: n, intensity: 95, particles: 0 }, now / 1000, 0);
      else if (image.naturalWidth) {
        const g = canvas.getContext("2d"),
          w = canvas.width,
          h = canvas.height,
          size = Math.min(w, h * (n === 35 ? 1.13 : 1.28));
        g.fillStyle = "#04050a";
        g.fillRect(0, 0, w, h);
        g.save();
        g.translate(w / 2, h / 2);
        g.rotate(0.052 * Math.sin(now * 0.00032));
        g.drawImage(image, -size / 2, -size / 2, size, size);
        g.restore();
      }
    }
    function resize() {
      canvas.width = Math.min(1680, host.clientWidth * 1.5);
      canvas.height = (canvas.width * host.clientHeight) / host.clientWidth;
      if (stopped) draw();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();
    if (n >= 33) {
      image.onload = () => {
        if (stopped) draw();
      };
      image.src = "thumb" + (n - 32) + ".webp";
    }
    draw();
    engine = {
      dispose() {
        dead = true;
        cancelAnimationFrame(raf);
        ro.disconnect();
      },
    };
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
for (let k = 0; k < 45; k++) {
  const n = k < 6 ? k + 40 : k < 13 ? k + 27 : k - 12;
  const b = document.createElement("button");
  b.dataset.id = n;
  b.textContent = scenes[n - 1];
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
