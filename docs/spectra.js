"use strict";
const $ = (q) => document.querySelector(q),
  all = (q) => [...document.querySelectorAll(q)],
  space = $("#space"),
  fallback = $("#fallback"),
  stars = $("#stars"),
  sky = stars.getContext("2d"),
  reduce = matchMedia("(prefers-reduced-motion: reduce)"),
  portrait = matchMedia(
    "(max-aspect-ratio:9/10),(max-width:650px) and (orientation:portrait)",
  ),
  ru = new URLSearchParams(location.search).get("lang") === "ru",
  tr = (en, rs) => (ru ? rs : en);
const chapters = [
  [
    "home",
    "Obsidian",
    "Obsidian",
    "",
    "",
    "Give each profile its own logins and tabs. Choose a glass finish to make it yours.",
    "У каждого профиля свои вкладки и входы на сайты. Выберите оттенок стекла под свой стиль.",
    "",
  ],
  [
    "spaces",
    "Neptune",
    "Нептун",
    "Spaces",
    "Пространства",
    "Give work, games and everyday browsing their own tabs. Switch spaces without closing a page.",
    "Создайте отдельные наборы вкладок для работы, игр и личных дел. Переключайтесь между ними в один клик.",
    "flight/panel1.png",
  ],
  [
    "gaming",
    "Mars",
    "Марс",
    "Gaming",
    "Игры",
    "Start a game profile to pause scheduled downloads and put idle tabs to sleep. Keep voice chat awake.",
    "Приостановите загрузки по расписанию и усыпите фоновые вкладки. Добавьте голосовой чат в исключения.",
    "screens17/gaming.png",
  ],
  [
    "wallpapers",
    "Saturn",
    "Сатурн",
    "Live wallpapers",
    "Живые обои",
    "Choose from 35 animated scenes. Adjust the light, speed and color of each one.",
    "Выберите одну из 35 живых сцен. Настройте её яркость, цвет и скорость движения.",
    "pulse/windows-detail.png",
  ],
  [
    "connect",
    "Earth",
    "Земля",
    "VANTA Connect",
    "VANTA Connect",
    "Send a file up to 100 MiB over Wi-Fi or pick up a page on your phone where you left off.",
    "Передайте файл до 100 МиБ по Wi-Fi или продолжите чтение на телефоне с того же места.",
    "screens17/connect.png",
  ],
  [
    "performance",
    "Mercury",
    "Меркурий",
    "Performance",
    "Скорость",
    "Track the load on your PC. Find out which tabs are sleeping and how quickly the interface responds.",
    "Следите за нагрузкой на ПК, временем отклика интерфейса и количеством спящих вкладок.",
    "screens17/performance.png",
  ],
  [
    "shield",
    "Venus",
    "Венера",
    "Shield",
    "Защита",
    "Review blocked requests, adjust permissions and decide what to allow for each website.",
    "Посмотрите, какие запросы заблокированы. Настраивайте разрешения отдельно для каждого сайта.",
    "screens17/privacy.png",
  ],
  [
    "downloads",
    "Uranus",
    "Уран",
    "Downloads",
    "Загрузки",
    "Schedule downloads around your day or set a speed limit to leave room for calls and games.",
    "Задайте время загрузки или ограничьте скорость, чтобы оставить запас для звонков и игр.",
    "flight/panel7.png",
  ],
];
const tones = [
  "#a6d9ff",
  "#7fbfff",
  "#ffb38b",
  "#ffdea6",
  "#82f6eb",
  "#d6dcff",
  "#ffc89a",
  "#aff5ff",
];
const clamp = (x) => Math.min(1, Math.max(0, x)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
let gl,
  renderPlanet,
  D,
  W,
  H,
  tall,
  time = 0,
  yaw = 0,
  pitch = 0,
  aimX = 0,
  aimY = 0,
  dirty = true,
  raf = 0,
  paused = false,
  cur = -1,
  p = 0,
  travel,
  prev = 0,
  init = 0;
const modal = () => !!$("dialog[open]");
if (ru) {
  document.documentElement.lang = "ru";
  document.title = "Браузер VANTA — Obsidian";
  $("#credits").href = "explore.html?lang=ru#credits";
  $("#help").href = "download-ru.html#install";
  $("#glassPreview").href="obsidian.html?lang=ru";
  for (const el of all('a[href$=".html"]')) el.href += "?lang=ru";
}
all("[data-en]").forEach(
  (el) => (el.textContent = ru ? el.dataset.ru : el.dataset.en),
);
for (const [q, one, two] of [
  ["#prev", "Previous", "Назад"],
  ["#forward", "Next", "Далее"],
  ["#lang", "Switch to Russian", "Switch to English"],
  ["#menu", "Menu", "Меню"],
])
  $(q).ariaLabel = tr(one, two);
$("#lang span").textContent = tr("EN", "RU");
$("#lang").onclick = () =>
  location.assign(location.pathname + (ru ? "" : "?lang=ru") + location.hash);
const openDialog = (d) => {
  $("nav").classList.remove("open");
  $("#menu").ariaExpanded = "false";
  d.showModal();
  document.body.style.overflow = "hidden";
};
for (const d of all("dialog")) {
  d.querySelector(".exit").ariaLabel = tr("Close", "Закрыть");
  d.querySelector(".exit").onclick = () => d.close();
  d.onclick = (e) => {
    if (
      (e.target === d && e.clientX < d.getBoundingClientRect().left) ||
      (e.target === d && e.clientX > d.getBoundingClientRect().right)
    )
      d.close();
  };
  d.onclose = () => {
    $("#film").pause();
    document.body.style.overflow = "";
    wake();
  };
}
$("#menu").onclick = () =>
  ($("#menu").ariaExpanded = $("nav").classList.toggle("open") + "");
$(".get").onclick = () => openDialog($("#downloads"));
function view(film) {
  $("#film").hidden = !film;
  $("#panel").hidden = film;
  $("#caption").textContent = film
    ? tr("VANTA · Obsidian film", "VANTA · Фильм Obsidian")
    : $("#feature").textContent;
  if (!film) {
    $("#panel").src = chapters[cur][7];
    $("#panel").alt = $("#caption").textContent;
  }
  openDialog($("#preview"));
  if (film) {
    const v = $("#film");
    if (!v.src) v.src = "spectra.mp4";
    v.play().catch(() => {});
  }
}
$("#filmOpen").onclick = () => view(true);
$("#cta").onclick = () => {
  if (cur === 0) openDialog($("#downloads"));
  else if (cur === 3)
    location.href = ru
      ? "explore.html?lang=ru#gallery"
      : "explore.html#gallery";
  else view(false);
};
let stopIndex = 0,
  velocity = 0,
  cinematicTarget = null;
function go(n) {
  n = Math.max(0, Math.min(7, n));
  $("nav").classList.remove("open");
  $("#menu").ariaExpanded = "false";
  cinematicTarget = Math.abs(n - p) > 1.1 ? n : null;
  stopIndex = n;
  clearTimeout(snap);
  prepare(n);
  if (cinematicTarget != null && gl && !reduce.matches && !paused) {
    for (
      let j = Math.floor(Math.min(n, p));
      j <= Math.ceil(Math.max(n, p));
      j++
    )
      prepare(j);
  }
  history.replaceState(null, "", "#" + chapters[n][0]);
  scrollTo(0, Math.round(n * travel));
  wake();
}
const stops = chapters.map((ch, n) => {
  const b = document.createElement("button");
  b.className = "stop";
  b.ariaLabel = ch[ru ? 2 : 1];
  b.onclick = () => go(n);
  b.innerHTML = '<img alt="" src="' + smallWorlds[n || 3].src + '">';
  $("#track").append(b);
  return b;
});
function title(n) {
  cur = n;
  const ch = chapters[n];
  document.body.style.setProperty("--a", tones[n]);
  $("#word").hidden = !!n;
  const design = $("#design22");
  if (n) design.removeAttribute("href");
  else design.href=ru?"obsidian.html?lang=ru":"obsidian.html";
  $("#feature").textContent = ch[ru ? 4 : 3];
  $("#lead").textContent = ch[ru ? 6 : 5];
  $("#label").textContent = n
    ? "0" + n + "　/　" + ch[ru ? 2 : 1]
    : "Obsidian　/　1.12.0";
  $("#cta span").textContent =
    n === 3
      ? tr("Try wallpapers", "Выбрать обои")
      : n
        ? tr("View in VANTA", "Посмотреть")
        : tr("Get VANTA", "Скачать VANTA");
  $("#cta use").setAttribute("href", n ? "#out" : "#down");
  $("#count").textContent = "0" + (n + 1) + "　/　08";
  $("#prev").disabled = !n;
  $("#forward").ariaLabel =
    n === 7 ? tr("Back to start", "К началу") : tr("Next", "Далее");
  stops.forEach((b, j) => b.setAttribute("aria-current", String(n === j)));
  $("#begin span").textContent =
    n === 7
      ? tr("Back to start", "К началу")
      : tr("Scroll to explore", "Листайте вниз");
}
$("#begin").onclick = $("#forward").onclick = () =>
  go((Math.round(scrollY / travel) + 1) % 8);
$("#prev").onclick = () => go(Math.round(scrollY / travel) - 1);
$("#tour").onclick = () => go(1);
$(".brand").onclick = (e) => {
  e.preventDefault();
  go(0);
};
function pausedUI() {
  $("#pause").hidden = reduce.matches;
  $("#pause").textContent = paused ? "▶" : "Ⅱ";
  $("#pause").ariaLabel = paused
    ? tr("Play animation", "Включить анимацию")
    : tr("Pause animation", "Пауза");
}
$("#pause").onclick = () => {
  paused = !paused;
  pausedUI();
  wake();
};
document.addEventListener("keydown", (e) => {
  if (modal() || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "Escape") {
    $("nav").classList.remove("open");
    $("#menu").ariaExpanded = "false";
  }
  const at = Math.round(scrollY / travel);
  const next = {
    ArrowLeft: at - 1,
    ArrowRight: at + 1,
    Home: 0,
    End: 7,
    PageDown: at + 1,
    PageUp: at - 1,
  }[e.key];
  if (next != null) {
    e.preventDefault();
    go(next);
  }
});
let seed = 93931;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const dots = Array.from({ length: 2500 }, () => [
  random() - 0.5,
  random() - 0.5,
  random(),
  random(),
]);
// Project a thin band of Saturn's ring into the camera as we cross it.
// Positions are a pure function of travel, so reversing a swipe retraces the path.
const belt = $("#belt19"), ice = belt.getContext("2d");
const shards = Array.from({length: 620}, () => [
  (random() - .5) * 2.5, (random() - .5) * .18, random(), random(), random()
]);
// Build the rock silhouettes once. The existing belt pass handles depth and occlusion.
const stones22=Array.from({length:6},(_,n)=>{
  const sprite=document.createElement("canvas");
  sprite.width=sprite.height=96;
  const ctx=sprite.getContext("2d");
  ctx.translate(48,48);
  const pts=Array.from({length:12},(_,i)=>{
    const a=i*Math.PI/6, r=34+10*Math.sin(i*12.7+n*27+i*i);
    return [r*Math.cos(a),r*Math.sin(a)*.75];
  });
  const point=[-8-n,-10];
  for(let i=0;i<pts.length;i++){
    const [x,y]=pts[i],l=Math.round(44+96*Math.max(0,(-x*.6-y*.8)/31)+9*Math.sin(i*17+n));
    ctx.beginPath();ctx.moveTo(...point);ctx.lineTo(...pts[i]);ctx.lineTo(...pts[(i+1)%12]);ctx.closePath();
    ctx.fillStyle="rgb("+(l+6)+","+l+","+(l-7)+")";
    ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.stroke();
  }
  return sprite;
});
function crossRings(v, still) {
  const t = (v - 3.045) / .91;
  if (still || t <= 0 || t >= 1) {
    if (!belt.hidden) {belt.hidden = true; belt.width = belt.height = 1}
    return;
  }
  belt.hidden = false;
  const w = Math.round(W * Math.min(D,1.35)), h = Math.round(H * Math.min(D,1.35));
  if (belt.width !== w || belt.height !== h) {belt.width = w;belt.height = h}
  ice.clearRect(0,0,w,h);
  const a = smooth(t*3) * smooth((1-t)*3), dim = Math.max(w,h);
  const mid=h*(.71-.46*t);
  ice.save();
  ice.translate(w*.55,mid);ice.rotate(-.16);
  const thickness=h*(.06+.10*Math.sin(Math.PI*t));
  const mist=ice.createLinearGradient(0,-thickness,0,thickness);
  for(const [p,alpha] of [[0,0],[.28,.06],[.44,.15],[.5,.025],[.54,.08],[.63,.18],[1,0]])
    mist.addColorStop(p,"rgba(244,215,181,"+(alpha*a)+")");
  ice.fillStyle=mist;ice.fillRect(-dim,-thickness,2*dim,thickness*2);
  ice.restore();
  for (const [px,py,depth,luma,b] of shards) {
    const z = .53 + depth - t * 1.1;
    if(Math.abs(py-.017)<.008)continue;
    if (z <= .05) continue;
    const x = w * .55 + dim * px / z,
      y = h * (.71 - .46*t) + dim * (py - .16*px) / z;
    if (x < -40 || x > w+40 || y < -40 || y > h+40) continue;
    const r = (.35 + 1.65*b*b) / z;
    ice.globalAlpha = a * (.16+.62*luma) * smooth((z-.05)*6);
    if (r>2.65) {
      const zsize = r*(1.22+.43*b);
      ice.save();ice.translate(x,y);ice.rotate((luma-.5)*1.6+t*(b-.5)*2);
      ice.drawImage(stones22[Math.floor(luma*6)],-zsize,-zsize,zsize*2,zsize*2);
      ice.restore();
      continue;
    }
    ice.fillStyle = luma>.44 ? "#ffeace" : "#b5b4b1";
    ice.beginPath();ice.ellipse(x,y,r,.55*r,luma*5,0,Math.PI*2);ice.fill();
    if (r>2) {
      ice.fillStyle="#433f3c";ice.beginPath();ice.ellipse(x+.27*r,y+.21*r,.85*r,.46*r,luma*5,0,Math.PI*2);ice.fill();
    }
  }
  ice.globalAlpha = 1;
}
function background(v, speed) {
  // Group streaks by luminous intensity to keep the canvas draw count bounded.
  const streaks =
    speed > 0.05 && !reduce.matches && !paused
      ? Array.from({ length: 6 }, () => new Path2D())
      : null;
  sky.clearRect(0, 0, W, H);
  sky.fillStyle = "#e1eeff";
  const N = Math.min(2500, Math.floor((W * H) / 520) + 450);
  for (let i = 0; i < N; i++) {
    const [a, b, z, l] = dots[i],
      depth = 1.05 - ((z + v * 0.54) % 1),
      k = 1 / depth;
    const x = W * (0.5 + a * k) + yaw * 12 * k,
      y = H * (0.49 + b * k) + pitch * 9 * k;
    if (x < 0 || x > W || y < 0 || y > H) continue;
    const alpha =
        (0.2 + l ** 4 * 0.8) * smooth((k - 0.95) * 2.7) * smooth(depth * 6),
      r = Math.min((0.48 + l ** 6 * 1.35) * Math.sqrt(k), 3);
    sky.globalAlpha = alpha;
    sky.fillRect(x, y, r, r);
    if (l > 0.978) {
      sky.globalAlpha = alpha * 0.12;
      sky.fillRect(x - r * 2, y - r * 2, r * 5, r * 5);
      sky.globalAlpha = alpha * 0.5;
      sky.fillRect(x - r * 2, y, r * 5, 0.7);
      sky.fillRect(x, y - r * 2, 0.7, r * 5);
    }
    if (streaks) {
      const trail = streaks[Math.round(alpha * 5)];
      const d = Math.min(0.072, speed * 0.004 * k);
      trail.moveTo(x, y);
      trail.lineTo(x + (x - W / 2) * d, y + (y - H / 2) * d);
    }
  }
  if (streaks) {
    sky.strokeStyle = "#c7ddff";
    for (let i = 1; i < 6; i++) {
      sky.globalAlpha = i * 0.076;
      sky.stroke(streaks[i]);
    }
  }
  sky.globalAlpha = 1;
}
function resize() {
  // Mobile browser controls can change the visible height throughout a swipe.
  // Keep the distance per stop stable, so scrolling never jumps to a chapter.
  const touchResize =
    W === innerWidth &&
    tall === portrait.matches &&
    matchMedia("(pointer: coarse)").matches;
  const fraction = travel ? scrollY / travel : 0;
  W = innerWidth;
  H = $("#stage").clientHeight;
  tall = portrait.matches;
  D = Math.min(devicePixelRatio, 2, Math.sqrt(2950000 / (W * H)));
  for (const c of [space, fallback, stars]) {
    if (c.width !== Math.round(W * D)) c.width = Math.round(W * D);
    if (c.height !== Math.round(H * D)) c.height = Math.round(H * D);
  }
  sky.setTransform(D, 0, 0, D, 0, 0);
  fallback.getContext("2d").setTransform(D, 0, 0, D, 0, 0);
  if (gl) gl.viewport(0, 0, space.width, space.height);
  const oldTravel = travel;
  if (!touchResize) travel = Math.round(Math.max(H * 0.96, 480));
  $("#route").style.height = H + travel * 7 + "px";
  if (oldTravel && oldTravel !== travel)
    scrollTo(0, Math.round(fraction * travel));
  dirty = true;
  wake();
}
function place(n, d, intro) {
  const approach = Math.max(0, d),
    leave = Math.max(0, -d);
  const k = 1 + approach * approach * 7.9 - smooth(leave) * 0.9;
  const scale = (1 + 0.09 * (1 - intro)) / k;
  const ring = n === 0 || n === 3 || n === 7;
  const r =
    (tall
      ? Math.min(W * (ring ? 0.233 : 0.33), H * (ring ? 0.123 : 0.161))
      : Math.min(W * (ring ? 0.149 : 0.212), H * (ring ? 0.238 : 0.339))) *
    scale;
  const x =
    W * (0.5 + (tall ? 0 : 0.219) / k) +
    yaw * r * 0.028 +
    (tall ? 1 : 0) * W * smooth(leave) * 1.3;
  const y =
    H *
      ((tall ? 0.295 : 0.48) +
        (tall ? 0.122 : 0) * smooth(approach) +
        0.07 * (1 - intro)) +
    pitch * r * 0.022 -
    H * smooth(leave) * (tall ? 0.25 : 0.12) + (n===3 ? H*.13*Math.sin(Math.PI*leave) : 0);
  const opacity = 1 - smooth((Math.abs(d) - 0.63) / 0.37);
  if (opacity <= 0) return;
  const i = n || 8;
  renderPlanet(i, x, y, r, opacity);
  if (n === 0 || n === 1 || n === 4 || n === 6) {
    const u = time * 0.046 + n * 2.7 - d * 1.3;
    renderPlanet(
      5,
      x + r * (-1.16 + 0.15 * Math.sin(u)),
      y - r * (0.93 + 0.18 * Math.cos(u)),
      r * (n ? 0.085 : 0.115),
      opacity,
    );
    if (!n) renderPlanet(5, x + r * 1.19, y + r * 0.88, r * 0.052, opacity);
  }
  if (Math.abs(d) <= 0.5) {
    const light = 1 - smooth((Math.abs(d) - 0.15) / 0.35);
    $("#halo").style.opacity = 0.28 * light;
    $("#halo").style.transform =
      "translate(" + (x - r * 0.45) + "px," + (y - r * 0.48) + "px)";
    const lightX = x - r * 0.762,
      lightY = y - r * 0.59;
    $("#flare").style.transform =
      "translate(" +
      (lightX - 100) +
      "px," +
      (lightY - 100) +
      "px) scale(" +
      Math.min(2, r / 160) +
      ")";
    $("#flare").style.opacity = light * (n===0 ? .92+.08*Math.sin(time*.49) : n===2||n===4 ? .32 : 0);
  }
}
function wake() {
  if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
}
let warmNext,wordSettled22=false;
function draw(now) {
  raf = 0;
  if (document.hidden || modal()) return;
  const dt = Math.min(0.066, Math.max(0, (now - prev) / 1000));
  prev = now;
  const reduced = reduce.matches,
    still = reduced || paused;
  const target = Math.min(7, Math.max(0, scrollY / travel));
  if (cinematicTarget != null && Math.abs(target - cinematicTarget) > 0.01)
    cinematicTarget = null;
  const last = p;
  const rem = target - p;
  // Exact critically damped step. Preserve velocity between trackpad samples.
  if (still || (Math.abs(rem) < 0.00025 && Math.abs(velocity) < 0.005)) {
    velocity = 0;
    p = still ? Math.round(target) : target;
  } else {
    const rate = 7.65 / Math.sqrt(Math.max(1, Math.abs(rem))),
      decay = Math.exp(-rate * dt);
    const c = velocity - rate * rem;
    p = Math.min(7, Math.max(0, target + (c * dt - rem) * decay));
    velocity = (velocity - rate * c * dt) * decay;
  }
  const n = Math.round(p);
  if (n !== cur) title(n);
  if (!still) time += dt;
  const intro = still ? 1 : smooth((now - init) / 1200),
    d = p - n;
  yaw += ((still ? 0 : aimX) - yaw) * (1 - Math.exp(-dt * 5));
  pitch += ((still ? 0 : aimY) - pitch) * (1 - Math.exp(-dt * 5));
  if (
    dirty ||
    last !== p ||
    Math.abs(aimX - yaw) + Math.abs(aimY - pitch) > 0.001
  )
    background(p, Math.abs(velocity));
  crossRings(p, still);
  dirty = false;
  if (gl) gl.clear(gl.COLOR_BUFFER_BIT);
  else fallback.getContext("2d").clearRect(0, 0, W, H);
  if (renderPlanet) {
    place(Math.ceil(p), Math.ceil(p) - p, intro);
    if (p !== Math.ceil(p)) place(Math.floor(p), Math.floor(p) - p, intro);
  }
  // Do not flash intermediate labels on long trips across the system.
  const fade =
    (1 - smooth((Math.abs(d) - 0.25) / 0.25)) *
    (cinematicTarget == null || cinematicTarget === n
      ? 1
      : 1 - smooth(Math.abs(velocity) / 2.3));
  if (intro < 1 || !wordSettled22) {
    const k=1-intro;
    $("#word").style.transform="translate3d(0,"+(k*22)+"px,0) scale("+(1.085-.085*intro)+")";
    $("#word").style.opacity=smooth(intro*1.35);
    wordSettled22=intro===1;
  }
  $("#story").style.opacity = fade * smooth(0.25 + intro);
  $("#story").style.transform =
    "translateY(calc(-50% + " + ((1 - intro) * 24 - d * 65) + "px))";
  $("#track").style.setProperty("--progress", (p / 7) * 100 + "%");
  prepare(n);
  if (n < 7) prepare(n + 1);
  if (n > 1) prepare(n - 1);
  if (gl && !still && Math.abs(velocity) < 0.02 && intro === 1)
    warmNext?.(n + 1);
  if (
    !still &&
    (gl ||
      last !== p ||
      Math.abs(velocity) > 0.0001 ||
      intro < 1 ||
      Math.abs(aimX - yaw) + Math.abs(aimY - pitch) > 0.001)
  )
    wake();
}
function locate() {
  const key = location.hash.slice(1);
  if (
    ["install", "support", "releases", "tour", "try", "eclipse"].includes(key)
  ) {
    location.replace(
      (ru ? "download-ru.html" : "download.html") + location.hash,
    );
    return;
  }
  const idx = chapters.findIndex(
    (c) => c[0] === (key === "reader" ? "connect" : key),
  );
  if (idx >= 0) {
    velocity = 0;
    stopIndex = p = idx;
    scrollTo(0, idx * travel);
    dirty = true;
    wake();
  }
}
let snap;
addEventListener(
  "scroll",
  () => {
    wake();
    clearTimeout(snap);
    if (!modal())
      snap = setTimeout(() => {
        const v = scrollY / travel,
          delta = v - stopIndex;
        const dest =
          Math.abs(delta) < 0.5 &&
          Math.abs(delta) * travel >= Math.min(42, travel * 0.055)
            ? stopIndex + Math.sign(delta)
            : Math.round(v);
        if (stopIndex !== dest || Math.abs(v - dest) > 0.002) go(dest);
      }, 145);
  },
  { passive: true },
);
addEventListener("resize", resize);
addEventListener("hashchange", locate);
document.addEventListener("visibilitychange", wake);
addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType === "mouse" && !paused && !reduce.matches) {
      aimX = e.clientX / W - 0.5;
      aimY = e.clientY / H - 0.5;
    }
  },
  { passive: true },
);
reduce.addEventListener("change", () => {
  pausedUI();
  dirty = true;
  wake();
});
space.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  useFallback();
});
space.addEventListener("webglcontextrestored", () => {
  space.hidden = false;
  fallback.hidden = true;
  initGPU();
  resize();
});
resize();
locate();
pausedUI();
init = performance.now();
Promise.all([0, 3, 5, 10].map(load17)).then((done) => {
  try {
    if (location.protocol === "file:" || !done.every(Boolean)) useFallback();
    else initGPU();
  } catch (e) {
    console.warn(e);
    useFallback();
  }
  resize();
  wake();
});
