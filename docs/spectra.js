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
    "Glide",
    "Glide",
    "",
    "",
    "Switch between recent tabs, try three glass finishes and pin favorite sites to the Dock.",
    "Возвращайтесь к недавним вкладкам, меняйте оттенок стекла и закрепляйте сайты в Dock.",
    "",
  ],
  [
    "spaces",
    "Neptune",
    "Нептун",
    "Spaces",
    "Пространства",
    "Choose a background and a set of tabs for each space. Switch between work and games without rebuilding your setup.",
    "Выберите фон и набор вкладок для каждого пространства. Переключайтесь с работы на игры, сохраняя открытые страницы.",
    ru ? "glide-windows-ru.png" : "glide-windows.png",
  ],
  [
    "gaming",
    "Mars",
    "Марс",
    "Gaming",
    "Игры",
    "Set a Windows profile for each game. Pause scheduled downloads, put idle tabs to sleep and keep voice chat awake.",
    "Создайте в Windows профиль для каждой игры. Приостановите загрузки, усыпите фоновые вкладки и оставьте голосовой чат.",
    "screens17/gaming.png",
  ],
  [
    "wallpapers",
    "Saturn",
    "Сатурн",
    "Live wallpapers",
    "Живые обои",
    "Choose from 62 animated scenes. Adjust the light, speed and color of each one.",
    "Выберите одну из 62 живых сцен. Настройте её яркость, цвет и скорость движения.",
    "pulse/windows-detail.png",
  ],
  [
    "connect",
    "Earth",
    "Земля",
    "Link 3.0",
    "Link 3.0",
    "Send a group of tabs over local Wi-Fi. Save a link on your phone to open later.",
    "Передайте группу вкладок по локальной сети Wi-Fi. Сохраните ссылку на телефоне и откройте её позже.",
    "screens17/connect.png",
  ],
  [
    "performance",
    "Mercury",
    "Меркурий",
    "Performance",
    "Скорость",
    "See how long it takes to switch tabs in Windows sessions with 100, 500 and 1,000 open tabs.",
    "Сравните время переключения вкладок в Windows для сеансов со 100, 500 и 1 000 вкладок.",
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
    "Schedule downloads and set a speed limit. On Windows, choose an update channel and follow the download progress.",
    "Планируйте загрузки и ограничивайте скорость. В Windows выберите канал обновлений и следите за ходом загрузки.",
    "flight/panel7.png",
  ],
];
const tones = [
  "#c1dcff",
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
  document.title = "Браузер VANTA — Glide";
  $("#credits").href = "explore.html?lang=ru#credits";
  $("#help").href = "download-ru.html#install";
  $("nav a[href*='explore.html']").href="explore.html?lang=ru#gallery";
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
  if (nav.classList.contains("open")) { hideMenu(); menu.focus({preventScroll:true}) }
  clearTimeout(snap);
  d.showModal();
  document.body.style.overflow = "hidden";
};
for (const d of all("dialog")) {
  d.querySelector(".exit").ariaLabel = tr("Close", "Закрыть");
  d.querySelector(".exit").onclick = () => d.close();
  d.onclick = (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  };
  d.onclose = () => {
    if (d.id === "preview") $("#film").pause();
    if (!modal()) document.body.style.overflow = "";
    wake();
  };
}
const menu = $("#menu"), nav=$("nav");
const hideMenu = () => {
  nav.classList.remove("open");
  menu.ariaExpanded = "false";
};
menu.onclick = () => {
  const open=nav.classList.toggle("open");
  menu.ariaExpanded=String(open);
  if(open) nav.firstElementChild.focus({preventScroll:true});
};
document.addEventListener("pointerdown",e=>{
  if(nav.classList.contains("open") && !nav.contains(e.target) && !menu.contains(e.target)) hideMenu();
});
document.addEventListener("focusin",e=>{
  if(nav.classList.contains("open") && !nav.contains(e.target) && !menu.contains(e.target)) hideMenu();
});
$(".get").onclick = () => openDialog($("#downloads"));
function view(film) {
  $("#film").hidden = !film;
  $("#panel").hidden = film;
  $("#caption").textContent = film
    ? tr("VANTA · Glide film", "VANTA · Фильм Glide")
    : $("#feature").textContent;
  if (!film) {
    $("#panel").src = chapters[cur][7];
    $("#panel").alt = $("#caption").textContent;
  }
  openDialog($("#preview"));
  if (film) {
    const v = $("#film");
    if (!v.src) {
      v.src = "spectra.mp4";
      for (const track of v.textTracks) track.mode=track.language === document.documentElement.lang ? "showing" : "disabled";
    }
    v.play().catch(() => {});
  }
}
$("#filmOpen").onclick = () => view(true);
$("#cta").onclick = () => {
  if (cur <= 0) location.href = "glide.html" + (ru ? "?lang=ru" : "");
  else if (cur === 4) location.href = "relay.html" + (ru ? "?lang=ru" : "");
  else if (cur === 5) location.href = "glide.html" + (ru ? "?lang=ru" : "") + "#timings";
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
  b.ariaLabel = n ? ch[ru?2:1]+" · "+ch[ru?4:3] : tr("Home · Glide","Начало · Glide");
  b.onclick = () => go(n);
  if (n) b.innerHTML = '<img loading="lazy" alt="" src="' + smallWorlds[n].src + '">';
  else b.innerHTML = '<span class="stop23" aria-hidden="true"></span>';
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
  else design.href=ru?"glide.html?lang=ru":"glide.html";
  $("#feature").textContent = ch[ru ? 4 : 3];
  $("#lead").textContent = ch[ru ? 6 : 5];
  $("#label").textContent = n
    ? "0" + n + "　/　" + ch[ru ? 2 : 1]
    : "Glide　/　1.16.0";
  $("#cta span").textContent =
    n === 3
      ? tr("Try wallpapers", "Выбрать обои")
      : n === 4 ? tr("Try Trails","Демо Trails")
      : n === 5 ? tr("Compare","Сравнить")
      : n ? tr("View in VANTA","Посмотреть") : tr("Try Glide","Демо Glide");
  $("#cta use").setAttribute("href", n===0 || n===4 ? "#next" : "#out");
  $("#count").textContent = "0" + (n + 1) + "　/　08";
  $("#prev").disabled = !n;
  $("#forward").ariaLabel =
    n === 7 ? tr("Back to start", "К началу") : tr("Next", "Далее");
  for(const rows of [stops,destinations]) rows.forEach((b, j) => b.setAttribute("aria-current",String(n===j)));
  $("#begin span").textContent =
    n === 7
      ? tr("Back to start", "К началу")
      : tr("Scroll to explore", "Листайте вниз");
}
$("#begin").onclick = $("#forward").onclick = () =>
  go((Math.round(scrollY / travel) + 1) % 8);
$("#prev").onclick = () => go(Math.round(scrollY / travel) - 1);
const destinations=chapters.map((ch,i)=>{
  const row=document.createElement("button");
  const globe=document.createElement("img");
  globe.alt="";
  globe.loading="lazy";
  globe.src=smallWorlds[i].src;
  const details=document.createElement("span"),planet=document.createElement("small");
  planet.textContent=i?ch[ru?2:1]:tr("Home","Начало");
  details.append(planet, i?ch[ru?4:3]:"VANTA Glide");
  row.append(globe,details);
  row.onclick=()=>{
    $("#map").close();
    (menu.offsetWidth?menu:$("#tour")).focus({preventScroll:true});
    go(i);
  };
  $("#destinationsList").append(row);
  return row;
});
$("#tour").onclick=()=>{
  openDialog($("#map"));
  destinations[Math.max(cur,0)].focus({preventScroll:true});
};
$(".brand").onclick = (e) => {
  e.preventDefault();
  go(0);
};
function pausedUI() {
  document.body.classList.toggle("still",paused || reduce.matches);
  $("#pause").hidden = reduce.matches;
  $("#pause").textContent = paused ? "▶" : "Ⅱ";
  $("#pause").ariaLabel = paused
    ? tr("Play animation", "Включить анимацию")
    : tr("Pause animation", "Пауза");
}
$("#pause").onclick = () => {
  paused = !paused;
  dirty = true;
  pausedUI();
  wake();
};
document.addEventListener("keydown", (e) => {
  if (modal() || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "Escape" && nav.classList.contains("open")) {
    hideMenu();
    menu.focus({preventScroll:true});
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
// Screen-space point lens. A distant source produces a primary image and a
// smaller, inverted image on the opposite side of the apparent Einstein ring.
// Only project stars close to the lens. The far field is drawn in one pass.
function lensStar(lens,x,y,r,alpha) {
  const dx=x-lens.x, dy=y-lens.y, dist=Math.sqrt(dx*dx+dy*dy);
  const u=Math.max(.0001,dist/lens.radius);
  if(u>=4.5) return false;
  const weight=smooth((4.5-u)/2);
  const root=Math.sqrt(u*u+4);
  const secondary=.5*(root-u)*lens.radius;
  const sx=dx/Math.max(.0001,dist), sy=dy/Math.max(.0001,dist);
  const extension=Math.min(13,r*.68/Math.max(.033,u));
  const strength=Math.min(1,alpha*(1+.21/u));
  function project(radius,brightness,stretch) {
    const cx=lens.x+sx*radius, cy=lens.y+sy*radius;
    if(cx<0 || cy<0 || cx>W || cy>H || brightness<.014) return;
    sky.globalAlpha=brightness;
    if(stretch<r) {
      sky.fillRect(cx,cy,r,r);
      return;
    }
    sky.lineWidth=r;
    sky.beginPath();
    sky.moveTo(cx+sy*stretch,cy-sx*stretch);
    sky.quadraticCurveTo(cx,cy,cx-sy*stretch,cy+sx*stretch);
    sky.stroke();
    if(stretch>2.2){
      sky.globalAlpha*=.2;
      sky.lineWidth=r*4;
      sky.stroke();
    }
  }
  project(dist+secondary*weight,strength,extension);
  if(secondary>lens.shadow) {
    project(-secondary,strength*.82*smooth((secondary-lens.shadow)/Math.max(1,lens.shadow*.18)),extension*.82);
  }
  return true;
}
function background(v, speed, lens) {
  // Group streaks by luminous intensity to keep the canvas draw count bounded.
  const streaks =
    speed > 0.05 && !reduce.matches && !paused
      ? Array.from({ length: 6 }, () => new Path2D())
      : null;
  sky.clearRect(0, 0, W, H);
  sky.fillStyle = "#e1eeff";
  sky.strokeStyle = "#c2dfff";
  // Project stars through the same reversible, zero-slope arc as the camera.
  const t = Math.sin(v * Math.PI);
  const bank = t * Math.abs(t) * Math.min(W * .035, 54);
  const lift = t * t * H * .022;
  const N = Math.min(2500, Math.floor((W * H) / 520) + 450);
  for (let i = 0; i < N; i++) {
    const [a, b, z, l] = dots[i],
      depth = 1.05 - ((z + v * 0.54) % 1),
      k = 1 / depth;
    const x = W * (0.5 + a * k) + (yaw * 12 + bank) * k,
      y = H * (0.49 + b * k) + (pitch * 9 + lift) * k;
    if (x < 0 || x > W || y < 0 || y > H) continue;
    const alpha =
        (0.2 + l ** 4 * 0.8) * smooth((k - 0.95) * 2.7) * smooth(depth * 6),
      r = Math.min((0.48 + l ** 6 * 1.35) * Math.sqrt(k), 3);
    if(lens && lensStar(lens,x,y,r,alpha)) continue;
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
      const d = Math.sign(velocity) * Math.min(0.072, speed * 0.004 * k);
      trail.moveTo(x, y);
      trail.lineTo(x + (x - W / 2) * d, y + (y - H / 2) * d);
    }
  }
  if (streaks) {
    sky.lineWidth = 1;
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
// A cached accretion disk. Draw far-side arcs, the shadow and the near side
// in depth order. During the flight only transform and opacity change.
const hole23 = $("#hole23"), photon=$("#photon");
function horizon23(){
  const cx=hole23.getContext("2d");
  if(!cx)return;
  hole23.width=1440;hole23.height=960;
  cx.translate(720,480);cx.rotate(-.21);
  let seed=30301;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  function glow(x,y,r,colors,ratio=1){
    cx.save();cx.translate(x,y);cx.scale(1,ratio);
    const g=cx.createRadialGradient(0,0,0,0,0,r);
    for(const [a,b] of colors)g.addColorStop(a,b);
    cx.fillStyle=g;cx.fillRect(-r,-r,r*2,r*2);cx.restore();
  }
  glow(-40,-20,445,[[0,"#7394d07b"],[.36,"#415d983d"],[.7,"#45356b1f"],[1,"#04061200"]]);
  glow(-65,8,640,[[0,"#e2f5ffee"],[.41,"#a1c9ff49"],[.75,"#485dad26"],[1,"#00000000"]],.28);
  cx.globalCompositeOperation="lighter";
  // A virtual radius maps each annulus to a pair of strongly bent arcs.
  function arc(radius,front,phase,coverage,color,width,alpha){
    cx.beginPath();
    const steps=Math.max(9,Math.ceil(coverage*100));
    const k=(radius-159)/510;
    for(let i=0;i<=steps;i++){
      const a=phase+coverage*i/steps;
      const x=Math.cos(a)*radius;
      const bend=Math.exp(-Math.pow(x/(198+114*k),2));
      const y=Math.sin(a)*(front?radius*.166+7:-radius*.145-(175+128*k)*bend)+(front?10:1);
      if(!i)cx.moveTo(x,y);else cx.lineTo(x,y);
    }
    cx.strokeStyle=color;cx.globalAlpha=alpha;cx.lineWidth=width;cx.stroke();
  }
  function disk(front){
    for(let i=0;i<1330;i++){
      const t=rand()**1.64;
      const r=159+500*t;
      const heat=(1-t)**2*(.64+.24*Math.cos(172*t)+.12*Math.sin(520*t));
      const tint=t<.18?"#cbf7ff":t<.4?"#719bf9":"#9f8ee8";
      const a=rand()*Math.PI;
      const len=Math.min(Math.PI-a,.08+rand()*.95);
      const beam=.82-.35*Math.cos(a);
      arc(r,front,a,len,tint,.32+rand()*1.45,heat*beam*(front?.065:.071));
      if(i%11===0)arc(r,front,a,len,tint,6+rand()*11,heat*.016);
    }
    cx.globalAlpha=1;
  }
  disk(false);
  cx.globalCompositeOperation="source-over";
  glow(0,0,210,[[0,"#000104"],[.645,"#020309"],[.665,"#141627"],[.676,"#f1fbff"],[.686,"#95cdff94"],[.725,"#427cbd42"],[1,"#0e122300"]]);
  cx.globalCompositeOperation="lighter";
  for(let i=0;i<210;i++){
    const r=141+rand()**2*38;
    cx.beginPath();cx.ellipse(0,0,r,r*.995,0,0,Math.PI*2);
    cx.strokeStyle="rgba(164,210,255,"+(.03*(179-r)/38)+")";cx.lineWidth=rand()*1.3;cx.stroke();
  }
  glow(-160,9,355,[[0,"#edfaffeb"],[.25,"#bbdfffbb"],[.47,"#77a4ff8c"],[.82,"#dd8e4714"],[1,"#00000000"]],.077);
  glow(174,19,269,[[0,"#c6afffbd"],[.55,"#9257e064"],[1,"#00000000"]],.084);
  disk(true);
  glow(-168,19,117,[[0,"#d6feff99"],[.44,"#76b3ff4a"],[1,"#00000000"]]);
  glow(-160,19,538,[[0,"#eefaff9e"],[.58,"#9ac4ff40"],[1,"#b9daff00"]],.014);
}
horizon23();
function approach23(x,y,r,a,d){
  const z=r/211;
  const tilt=.023*Math.sin(time*.23)+d*.165+yaw*.031;
  hole23.style.opacity=a;
  hole23.style.transform="translate3d("+x+"px,"+y+"px,0) rotate("+tilt+"rad) scale("+z+") translate(-50%,-50%)";
}

function geometry(n, d, intro) {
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
  // A short, reversible arc for each approach. Its derivative vanishes at
  // both stops, keeping the camera stable while reading or changing direction.
  const orbitPath = (n % 2 ? 1 : -1) * Math.sin(Math.PI * approach) ** 2;
  const x =
    W * (0.5 + (tall ? 0 : 0.219) / k) + W * (tall ? .105 : .042) * orbitPath +
    yaw * r * 0.028 +
    (tall ? 1 : 0) * W * smooth(leave) * 1.3;
  const y =
    H *
      ((tall ? 0.295 : 0.48) +
        (tall ? 0.122 : 0) * smooth(approach) + .073 * orbitPath +
        0.07 * (1 - intro)) +
    pitch * r * 0.022 -
    H * smooth(leave) * (tall ? 0.25 : 0.12) + (n===3 ? H*.13*Math.sin(Math.PI*leave) : 0);
  const opacity = 1 - smooth((Math.abs(d) - 0.63) / 0.37);
  return {x,y,r,opacity};
}
function place(n, d, intro) {
  if(!n) return;
  const {x,y,r,opacity}=geometry(n,d,intro);
  if (opacity <= 0) return;
  const i = n;
  renderPlanet(i, x, y, r, opacity);
  if (n === 1 || n === 4 || n === 6) {
    const u = time * 0.046 + n * 2.7 - d * 1.3;
    renderPlanet(
      5,
      x + r * (-1.16 + 0.15 * Math.sin(u)),
      y - r * (0.93 + 0.18 * Math.cos(u)),
      r * (n ? 0.085 : 0.115),
      opacity,
    );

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
    $("#flare").style.opacity = light * (n===2||n===4 ? .32 : 0);
  }
}
const signal = $("#signal");
function signalPath(position, intro) {
  // Contour lines around the event horizon and Earth. Geometry is
  // tied to the same camera as the planets. CSS runs the packet independently.
  const body = position < .65 ? 0 : 4;
  const d = body-position;
  signal.hidden = Math.abs(d) >= .65;
  if (signal.hidden) return;
  const {x,y,r} = geometry(body,d,intro);
  const alpha=(1-smooth((Math.abs(d)-.08)/.57))*intro;
  signal.style.opacity=alpha;
  signal.style.transform="translate3d("+x+"px,"+y+"px,0) scale("+r/(body ? 174 : 169)+") rotate("+(body ? -.24 : -.36)+"rad) translate(-50%,-50%)";
}
// A scheduled still-frame refresh must never delay input. Cancel it as
// soon as a gesture, texture decode or navigation requests a new frame.
let refresh=0;
function wake() {
  if(refresh) { clearTimeout(refresh); refresh=0 }
  if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
}
let warmNext,wordSettled22=false,lastTrack=-1;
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
    // Brake when the visitor reverses direction, then accelerate on the new path.
    if (rem * velocity < 0) velocity *= Math.exp(-dt * 22);
    const rate = 8.6 / Math.sqrt(Math.max(1, Math.abs(rem))),
      decay = Math.exp(-rate * dt);
    const c = velocity - rate * rem;
    const next = target + (c * dt - rem) * decay;
    const crossed = (target - next) * rem <= 0;
    p = crossed ? target : Math.min(7, Math.max(0, next));
    velocity = crossed ? 0 : (velocity - rate * c * dt) * decay;
  }
  const n = Math.round(p);
  // Avoid intermediate live-region updates while crossing multiple planets.
  if (n !== cur && (cinematicTarget === null || cinematicTarget === n || still)) title(n);
  if (!still) time += dt;
  const intro = still ? 1 : smooth((now - init) / 1200),
    d = p - n;
  if (still) yaw=pitch=aimX=aimY=0;
  else {yaw += (aimX-yaw)*(1-Math.exp(-dt*5)); pitch += (aimY-pitch)*(1-Math.exp(-dt*5));}
  let lens;
  signalPath(p,intro);
  if (p < 1) {
    const {x,y,r,opacity}=geometry(0,-p,intro);
    if(p<.5){$("#halo").style.opacity=0;$("#flare").style.opacity=0}
    const size=r*(tall?1.06:1.10);
    approach23(x,y,size,opacity,-p);
    const shadow=size*141/211;
    if(opacity>.001) lens={x,y,shadow,radius:shadow*1.53*opacity};
    photon.hidden=!lens;
    if(lens){
      photon.style.opacity=opacity;
      photon.style.transform="translate3d("+x+"px,"+y+"px,0) scale("+lens.radius/208+") translate(-50%,-50%)";
    }
  }
  if (
    dirty || intro < 1 ||
    last !== p ||
    Math.abs(aimX - yaw) + Math.abs(aimY - pitch) > 0.001
  )
    background(p, Math.abs(velocity),lens);
  crossRings(p, still);
  dirty = false;
  if (gl) gl.clear(gl.COLOR_BUFFER_BIT);
  else fallback.getContext("2d").clearRect(0, 0, W, H);
  if (p>=1 && !photon.hidden) photon.hidden=true;
  if (p>=1 && hole23.style.opacity!=="0")hole23.style.opacity=0;
  if (renderPlanet) {
    place(Math.ceil(p), Math.ceil(p) - p, intro);
    if (p !== Math.ceil(p)) place(Math.floor(p), Math.floor(p) - p, intro);
  }
  // Do not flash intermediate labels on long trips across the system.
  const fade =
    (1 - smooth((Math.abs(d) - 0.25) / 0.25)) *
    (cinematicTarget == null || cinematicTarget === n
      ? 1
      : 1 - smooth(Math.abs(p - cur) / .32));
  if (intro < 1 || !wordSettled22) {
    const k=1-intro;
    $("#word").style.transform="translate3d(0,"+(k*22)+"px,0) scale("+(1.085-.085*intro)+")";
    $("#word").style.opacity=smooth(intro*1.35);
    wordSettled22=intro===1;
  }
  $("#story").style.opacity = fade * smooth(0.25 + intro);
  $("#story").style.pointerEvents = fade < .1 ? "none" : "";
  $("#story").style.transform =
    "translateY(calc(-50% + " + ((1 - intro) * 24 - d * 65) + "px))";
  if (lastTrack !== p) {
    $("#track").style.setProperty("--progress", (p / 7) * 100 + "%");
    lastTrack = p;
  }
  prepare(n);
  if (n < 7) prepare(n + 1);
  if (n > 1) prepare(n - 1);
  if (gl && !still && Math.abs(velocity) < 0.02 && intro === 1)
    warmNext?.(n + 1);
  const moving=last!==p || Math.abs(velocity)>.0001 || intro<1 ||
    Math.abs(aimX-yaw)+Math.abs(aimY-pitch)>.001;
  if (!still && moving) wake();
  else if (!still && gl && p>0) refresh=setTimeout(wake,32);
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
    cinematicTarget = null;
    clearTimeout(snap);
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
        const v = Math.max(0,Math.min(7,scrollY / travel)),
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
    if (e.pointerType === "mouse" && !paused && !reduce.matches && !modal()) {
      aimX = e.clientX / W - 0.5;
      aimY = e.clientY / H - 0.5;
      wake();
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
title(Math.round(p));
pausedUI();
init = performance.now();
Promise.all([0, 5, 10].map(load17)).then((done) => {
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
