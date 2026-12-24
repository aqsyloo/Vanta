const ru = new URLSearchParams(location.search).get("lang") === "ru";
const $ = (q) => document.querySelector(q),
  t = (en, ruText) => (ru ? ruText : en);
const suffix = ru ? "?lang=ru" : "";
document.documentElement.lang = ru ? "ru" : "en";
const historyPage = !!$("#versions");
$("#brand").href = "./" + suffix;
$("#locale").textContent = ru ? "EN" : "RU";
$("#locale").href = ru ? location.pathname : "?lang=ru";
$("#other").textContent = historyPage
  ? t("Demo", "Демо")
  : t("Releases", "Версии");
$("#other").href += suffix;
$("#get").textContent = t("Download ↓", "Скачать ↓");
$("#get").href = t("download.html", "download-ru.html") + "#install";
$("h1").textContent = historyPage
  ? t("Release history", "История версий")
  : t("Try VANTA", "Попробуйте VANTA");
document.title = "VANTA · " + $("h1").textContent;

const explore = $("#explore");
explore.href = "explore.html" + suffix;
explore.textContent = t(
  "Explore the classic gallery ↗",
  "Галерея классических обоев ↗",
);
function demo() {
  $("#lead").textContent = t(
    "Try seven live wallpapers, pause the sample download or open the Film tab and dim the lights.",
    "Выберите одну из семи живых сцен, поставьте пробную загрузку на паузу или откройте вкладку «Фильм» и приглушите свет.",
  );
  $("#hint").textContent = t(
    "Interactive preview · The transfer is simulated. Nothing is installed.",
    "Интерактивная демонстрация · Загрузка имитируется. На устройство ничего не устанавливается.",
  );
  const names = t(
    ["Neptune", "Mars", "Saturn", "Earth", "Mercury", "Venus", "Uranus"],
    ["Нептун", "Марс", "Сатурн", "Земля", "Меркурий", "Венера", "Уран"],
  );
  const colors = [
    "#9ccfff",
    "#ffb483",
    "#ffdfae",
    "#80caff",
    "#ded1e9",
    "#ffb473",
    "#b4ffed",
  ];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const planet = $("#planet"),
    worlds = $("#worlds");
  function change(i) {
    planet.src = "thumb" + (i + 1) + ".webp";
    planet.alt = names[i];
    $("#name").textContent = names[i];
    document.documentElement.style.setProperty("--accent", colors[i]);
    Array.from(worlds.children).forEach((b, j) =>
      b.setAttribute("aria-pressed", j === i),
    );
    if (!reduce.matches)
      planet.animate(
        [
          { opacity: 0.25, scale: 0.92 },
          { opacity: 1, scale: 1 },
        ],
        { duration: 540, easing: "ease-out" },
      );
  }
  names.forEach((name, i) => {
    const b = document.createElement("button");
    b.title = name;
    b.setAttribute("aria-label", name);
    b.style.backgroundImage = "url(thumb" + (i + 1) + ".webp)";
    b.onclick = () => change(i);
    worlds.append(b);
  });
  change(2);
  const c = $("canvas"),
    g = c.getContext("2d");
  c.width = 1560;
  c.height = 780;
  for (let i = 0; i < 1900; i++) {
    g.fillStyle = "rgba(225,232,255," + Math.random() * 0.68 + ")";
    g.beginPath();
    g.arc(
      Math.random() * 1560,
      Math.random() * 780,
      0.16 + Math.random() * 1.14,
      0,
      Math.PI * 2,
    );
    g.fill();
  }
  const selector=$("#scene16"),pause=$("#pause16"),layer=$("#eclipse");
  selector.setAttribute("aria-label",t("Wallpaper","Обои"));
  [t("Planets","Планеты"),"Event Horizon","Lunar Surface","Deep Ocean","Cyber Tokyo","Solar Storm","Frost","Interstellar"].forEach((label,i)=>selector.add(new Option(label,i)));
  let active=null, frozen=reduce.matches;
  function refreshMotion(){
    active?.setPaused(frozen || !$("#player").hidden);
    pause.textContent=frozen?"▶":"Ⅱ";
    pause.setAttribute("aria-label",frozen?t("Play","Запустить"):t("Pause","Пауза"));
  }
  function showScene(){
    active?.dispose();
    active=null;
    const i=selector.selectedIndex;
    layer.hidden=!i;
    planet.hidden=worlds.hidden=$("#name").hidden=!!i;
    pause.hidden=!i;
    if(i){
      active=window.VantaScenes.mountPulse(layer,50+i,true,false,30,1,true);
      if(!reduce.matches)layer.animate([{opacity:.32},{opacity:1}],{duration:480,easing:"ease-out"});
    }
    refreshMotion();
  }
  selector.onchange=showScene;
  pause.onclick=()=>{frozen=!frozen;refreshMotion()};
  reduce.addEventListener("change",()=>{frozen=reduce.matches;refreshMotion()});
  if(window.VantaScenes && document.createElement('canvas').getContext('webgl2'))selector.selectedIndex=1;
  else selector.parentElement.hidden=true;
  showScene();
  const dl = $("#dl"),
    cinema = $("#cinema"),
    home = $("#home"),
    film = $("#film");
  let progress = 24,
    running = !reduce.matches;
  function paint() {
    dl.textContent =
      "↓　" + progress + "%　" + (running ? "Ⅱ" : progress === 100 ? "↻" : "▶");
    dl.title = running
      ? t("Pause transfer", "Пауза")
      : progress === 100
        ? t("Replay", "Повторить")
        : t("Resume transfer", "Продолжить загрузку");
    dl.setAttribute("aria-label", dl.title);
  }
  dl.onclick = () => {
    if (progress === 100) progress = 0;
    running = !running;
    paint();
  };
  setInterval(() => {
    if (running && !document.hidden) {
      if (++progress === 100) running = false;
      paint();
    }
  }, 750);
  paint();
  function light(on) {
    document.body.classList.toggle("dark", on);
    cinema.setAttribute("aria-pressed", on);
    cinema.textContent = on
      ? t("Exit Cinema Mode", "Выйти из кинорежима")
      : t("Cinema Mode", "Кинорежим");
  }
  function tab(video) {
    home.setAttribute("aria-pressed", !video);
    film.setAttribute("aria-pressed", video);
    $("#player").hidden = !video;refreshMotion();
    $(".controls").inert = video;
    if (!video) {
      $("video").pause();
      light(false);
    }
  }
  cinema.onclick = () => light(!document.body.classList.contains("dark"));
  home.textContent = t("New tab", "Новая вкладка");
  film.textContent = t("Film", "Фильм");
  home.onclick = () => tab(false);
  film.onclick = () => tab(true);
  window.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") light(false);
  });
  tab(false);
}
async function releases() {
  $("#lead").textContent = t(
    "Download counts include Windows, APK and IPA packages on GitHub, including previews.",
    "Учитываются скачивания версий для Windows, APK и IPA с GitHub, включая тестовые сборки.",
  );
  const archive = [
    "1.6.1 Eclipse X",
    "1.6.0 Eclipse X",
    "1.5.0 Pulse",
    "1.4.0 Phantom",
    "1.3.0 Velocity",
    "1.2.0 Nebula",
    "1.1.0 Aurora",
    "1.0.0 Eclipse",
    "0.9.9 Ultimate",
    "0.9.5 Release Candidate",
    "0.9.0 Genesis",
    "0.8.0 Infinity",
    "0.7.0 Horizon",
    "0.6.0 Phantom + Spectre",
    "0.5.0 Eclipse",
    "0.4.0 Obsidian",
    "0.3.0 Evolution",
    "0.2.0 Graphite",
    "0.1.0-preview.1 Windows Preview 1",
  ];
  const details = [
    t("Long press to save photos on mobile. Native image menu on Windows.", "Сохранение фото долгим нажатием и системное меню изображений на ПК."),
    t("Swipe up for tabs, preview links in Flow and explore seven new scenes.", "Свайп вверх для вкладок, мини-окна Flow и семь новых сцен."),
    t("Connect 2.0, a mobile tab grid, offline reading and five wallpapers.", "Connect 2.0, карточки вкладок, офлайн-чтение и пять обоев."),
    t("Search tab content, control media and try the mobile previews.", "Поиск по содержимому вкладок, медиаплеер и мобильные версии."),
    t("Performance Lab, Memory Engine 2.0, Gaming 6.0 and a simpler toolbar.", "Performance Lab, управление памятью, игровой режим 6.0 и компактная панель."),
    t(
      "Solar System, 45 wallpapers, Tab Overview, Site Rules and Gaming 5.0.",
      "Карта планет, 45 обоев, обзор вкладок, правила сайтов и игровой режим 5.0.",
    ),
    t(
      "Seven 3D planets, Dynamic Island 3.0 and Cinema Mode.",
      "Семь 3D-планет, Dynamic Island 3.0 и кинорежим.",
    ),
    t(
      "Selective recovery, Gaming 4.0 and site controls.",
      "Выборочное восстановление, игровой режим 4.0 и защита сайтов.",
    ),
    t(
      "Live HUD, automatic tab groups and PDF reader.",
      "Игровой HUD, автоматические группы вкладок и PDF.",
    ),
    t(
      "Performance tools and workspace recovery.",
      "Инструменты производительности и восстановление сессий.",
    ),
  ];
  const report = $("#report");
  function show(rows) {
    const area = $("#versions");
    area.replaceChildren();
    rows.forEach((row) => {
      const a = document.createElement("a"),
        info = document.createElement("div"),
        title = document.createElement("strong"),
        sub = document.createElement("p"),
        count = document.createElement("span");
      a.className = "version";
      a.href = "https://github.com/aqsyloo/Vanta/releases/tag/" + row.tag_name;
      title.textContent =
        row.tag_name.slice(1) + "　" + row.name.replace(/^VANTA [^·]+·\s*/, "");
      const index = archive.findIndex((s) =>
        s.startsWith(row.tag_name.slice(1) + " "),
      );
      const date = row.published_at
        ? new Date(row.published_at).toLocaleDateString(
            ru ? "ru-RU" : "en-GB",
            { dateStyle: "medium" },
          )
        : "";
      sub.textContent = [date, details[index]].filter(Boolean).join("　·　");
      count.textContent =
        (row.downloads != null ? "↓ " + row.downloads + "　" : "") + "GitHub ↗";
      info.append(title, sub);
      a.append(info, count);
      area.append(a);
    });
  }
  show(
    archive.map((s) => ({
      tag_name: "v" + s.split(" ")[0],
      name: s.slice(s.indexOf(" ") + 1),
    })),
  );
  report.textContent = t("Checking GitHub…", "Запрос к GitHub…");
  try {
    const result = await fetch(
      "https://api.github.com/repos/aqsyloo/Vanta/releases?per_page=100",
      {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!result.ok) throw Error();
    const rows = (await result.json()).filter(
      (r) => !r.draft && /^v\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?$/.test(r.tag_name),
    );
    if (!rows.length || !rows.some((r) => r.tag_name === "v1.6.1"))
      throw Error();
    let total = 0;
    for (const row of rows) {
      row.downloads = row.assets
        .filter((asset) =>
          /^Vanta-.*\.(exe|zip|apk|ipa)$/i.test(asset.name),
        )
        .reduce((acc, a) => acc + a.download_count, 0);
      total += row.downloads;
    }
    show(rows);
    report.textContent =
      t("GitHub downloads", "Скачивания с GitHub") +
      "　↓ " +
      total.toLocaleString();
  } catch {
    report.textContent = t(
      "Download counts unavailable",
      "Статистика скачиваний недоступна",
    );
  }
}
if (historyPage) releases();
else demo();
