import { universe, planets } from "./space.js";
import { scenes } from "./catalogue.js";
const $ = (q) => document.querySelector(q),
  ru = new URLSearchParams(location.search).get("lang") === "ru",
  t = (a, b) => (ru ? b : a),
  lang = ru ? "?lang=ru" : "";
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
document.documentElement.lang = ru ? "ru" : "en";
$("#lang").textContent = ru ? "EN" : "RU";
const keepSection = () => $("#lang").href = (ru ? "explore.html" : "?lang=ru") + location.hash;
keepSection();
window.addEventListener("hashchange",keepSection);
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
$("#gallery h2").textContent = t(scenes.length + " live wallpapers", "Живые обои · " + scenes.length + " сцены");
$("#gallery p").textContent = t(
  "Select a scene to preview it above. The Windows app adds frame-rate, motion and color controls.",
  "Выберите сцену для просмотра. В приложении можно настроить частоту кадров, движение и цвета.",
);
$("#speed h2").textContent = t("Switching tabs", "Переключение вкладок");
const bench=window.glideBench;
const runs=bench?.rows?.filter(row=>row.length===5&&row.every(Number.isFinite)) || [];
$("#speed p").textContent = t(
  "Relay 1.15.0 and Glide 1.16.0 on Windows. The bars show the median time from click to next interface frame, excluding page rendering.",
  "Relay 1.15.0 и Glide 1.16.0 для Windows. Полосы показывают медиану времени от клика до следующего кадра интерфейса без отрисовки сайта.",
);
const full=Math.max(1,...runs.flatMap(row=>[row[1],row[3]]));
for(const [size,before,,after] of runs){
  const row=document.createElement("div");
  row.className="series";
  for(const [title,ms] of [["Relay",before],["Glide",after]]){
    const tag=document.createElement("b"),bar=document.createElement("i"),amount=document.createElement("span");
    tag.textContent=size+" · "+title;
    bar.style.width=ms/full*100+"%";
    if(title==="Glide") bar.className="new";
    amount.textContent=ms.toLocaleString(ru?"ru":"en",{maximumFractionDigits:2})+t(" ms"," мс");
    row.append(tag,bar,amount);
  }
  $("#measure").append(row);
}
if (!runs.length) $("#speed").hidden=true;
else{
  const link=document.createElement("a");
  link.textContent=t("See the test details ↗","Условия замеров ↗");
  link.href="glide.html"+lang+"#timings";
  $("#speed").append(link);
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
    "VANTA Link 3.0",
    "VANTA Link 3.0",
    "Choose a branch in Trails and accept it on your phone using a one-time QR code.",
    "Выберите ветку в Trails и примите её на телефоне по одноразовому QR-коду.",
  ],
  [
    "gaming",
    "Gaming Mode",
    "Игровой режим",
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
    "Wallpaper Studio",
    "Живые обои",
    "Follow the local time of day or choose a favorite scene.",
    "Меняйте обои по времени суток или выберите любимую сцену.",
  ],
  [
    "downloads",
    "Dynamic Island",
    "Dynamic Island",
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
// Wallpaper 40 and the solar system are separate destinations.
const atlas = 0;
let stopped = reduce.matches,
  current = atlas,
  index = -1,
  engine;
const host = $("#space"),
  name = (i) => planets[i][ru ? 1 : 0],
  motion = $("#motion");
function describe(i) {
  index = i;
  const f = features[i];
  $("#where").textContent = i < 0 ? "VANTA　 /　 GLIDE" : name(i);
  $("#feature h2").textContent = f
    ? f[ru ? 2 : 1]
    : current === atlas
      ? system
      : scenes[current - 1];
  $("#feature p").textContent = f
    ? f[ru ? 4 : 3]
    : t(
        "Try the three glass finishes or see the complete wallpaper collection.",
        "Сравните три варианта стекла или откройте галерею обоев.",
      );
  $("#visit").textContent =
    f && f[0]
      ? t("Explore feature ↗", "О функции ↗")
      : t("Try VANTA ↗", "Попробовать ↗");
  $("#visit").href = f && f[0] ? "./" + lang + "#" + f[0] : "glide.html" + lang;
  $("#counter").textContent =
    current === atlas ? (i < 0 ? system : name(i)) : scenes[current - 1];
  Array.from($("#picker").children).forEach((el, k) =>
    el.setAttribute("aria-pressed", k === i + 1 && current === atlas),
  );
}
function updateMotion(){
  motion.textContent = stopped ? "▶" : "Ⅱ";
  motion.setAttribute("aria-pressed", stopped);
  motion.title = stopped ? t("Play", "Запустить") : t("Pause", "Пауза");
  motion.setAttribute("aria-label",motion.title);
}
function run(n, i = -1) {
  engine?.dispose();
  current = n;
  const canvas = document.createElement("canvas");
  host.replaceChildren(canvas);
  host.classList.toggle("interactive", n === atlas);
  $(".tools").style.display = n === atlas ? "flex" : "none";
  canvas.setAttribute("aria-label", n === atlas ? system : scenes[n - 1]);
  updateMotion();
  if (n === atlas) {
    engine = universe(canvas, {
      scene: 40,
      interactive: n === atlas,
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
    if (current !== atlas) run(atlas, i);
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
  art.decoding = "async";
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
  ["reset", t("Reset", "Сбросить"), () => run(atlas)],
]) {
  const el = $("#" + id);
  el.title = title;
  el.setAttribute("aria-label",title);
  el.onclick = action;
}
motion.onclick = () => {
  stopped = !stopped;
  engine.setPaused(stopped);
  updateMotion();
};
reduce.onchange = () => {
  stopped = reduce.matches;
  engine.setPaused(stopped);
  updateMotion();
};
run(atlas);
if(location.hash==="#gallery")requestAnimationFrame(()=>$("#gallery").scrollIntoView({behavior:"instant"}));
