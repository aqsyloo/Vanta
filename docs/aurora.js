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
$("#glide").href="index.html"+suffix;
$("#glide").textContent=t("Try Light ↗","Попробовать Light ↗");
$("#relay").href="relay.html"+suffix;
$("#relay").textContent=t("Try Relay ↗","Попробовать Relay ↗");
$("#mirage").href="mirage.html"+suffix;
$("#mirage").textContent=t("Try Mirage ↗","Попробовать Mirage ↗");
explore.href = "explore.html" + suffix;
explore.textContent = t("Wallpapers ↗", "Обои ↗");
function demo() {
  $("#lead").textContent = t(
    "Try 104 live wallpapers, pause the sample download or open the Film tab and dim the lights.",
    "Выберите одну из 104 живых сцен, поставьте пробную загрузку на паузу или откройте вкладку «Фильм» и приглушите свет.",
  );
  $("#hint").textContent = t(
    "Interactive preview · The transfer is simulated. Nothing is installed.",
    "Интерактивная демонстрация · Загрузка имитируется. На устройство ничего не устанавливается.",
  );
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const selector = $("#scene16"),
    pause = $("#pause16"),
    layer = $("#eclipse");
  selector.setAttribute("aria-label", t("Wallpaper", "Обои"));
  [
    "Helix",
    "Tidal Glass",
    "Blue Hour",
    "Copper Dunes",
    "Opaline",
    "Echo Chamber",
    "Solaris",
    "Viridian",
    "Prism",
    "Vesper Drive",
    "Cloud Atlas",
    "Silica",
    "Bloom",
    "Cinder",
    "Highline",
    "Frost Moon",
    "Alloy",
    "Orbitals",
    "Lanterns",
    "Cathedral",
    "Aurora Borealis",
    "Singularity",
    "Earth at Night",
    "Rain on Glass",
    "Mercury Pool",
    "Totality",
    "Polar Night",
    "Carina",
    "Rose Titanium",
    "Abyss",
    "Iris",
    "Jade Rings",
    "Ember",
    "Petal",
    "Ion",
    "Prismatic Sand",
    "Afterglow",
    "Inkfall",
    "Chromatic Tide",
    "Eventide",
    "Ice Arches",
    "Dawn Lake",
    "Signal Rain",
    "Rose Quartz",
    "Halo Drift",
    "Eclipse Bay",
    "Ion Veil",
    "Solar Loom",
    "Black Pearl",
    "Lunar Path",
    "Mercury Arc","Pearl Lens","Blue Chrome","Penumbra","Quiet Orbit","Dark Meridian",
    "Amber Fold","Rose Veil","Midnight Satin","Arctic Curtain","Jade Crown","Violet Drift","Ionic","Azure Fold","Celadon","Rosewater","Citrus","Iridescence","Umbra","Kepler","Saturn Blue","Pale Sun","Marsrise","Equinox","Mist Lake","Northern Fjord","Coral Dawn","Silent Peaks","Salt Flats","Last Light","Cobalt","Burnished Gold","Ice Petals","Malachite","Amethyst","Silk Road","Silver Wake","Moon Jelly","Indigo Current","Solar Wind","Sea Glass","After Midnight","Caustic","Petal Glass","Polar Arc","Obsidian Tide","Verdigris","Dune Line","Selene","Twin Suns","Ion Transit","Pearl Drift","Event Silk","Midnight Iris",
  ].forEach((label, i) => selector.add(new Option(label, i + 1)));
  let active = null,
    frozen = reduce.matches;
  function refreshMotion() {
    active?.setPaused(frozen || !$("#player").hidden);
    pause.textContent = frozen ? "▶" : "Ⅱ";
    pause.setAttribute(
      "aria-label",
      frozen ? t("Play", "Запустить") : t("Pause", "Пауза"),
    );
  }
  function showScene() {
    active?.dispose();
    active = null;
    const i = Number(selector.value);
    layer.hidden = false;
    active = window.VantaScenes.mountPulse(layer, i, true, false, 30, 1, true);
    if (!reduce.matches)
      layer.animate([{ opacity: 0.32 }, { opacity: 1 }], {
        duration: 320,
        easing: "ease-out",
      });
    refreshMotion();
  }
  selector.onchange = showScene;
  pause.onclick = () => {
    frozen = !frozen;
    refreshMotion();
  };
  reduce.addEventListener("change", () => {
    frozen = reduce.matches;
    refreshMotion();
  });
  selector.value = "53";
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
    $("#player").hidden = !video;
    refreshMotion();
    $(".controls").inert = video;
    if (video && !$("video").dataset.language) {
      const player=$("video");
      player.dataset.language=document.documentElement.lang;
      for(const track of player.textTracks) track.mode=track.language===player.dataset.language?"showing":"disabled";
    }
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
    "3.1.0 Light",
    "3.0.0 Origin",
    "2.0.0 Lumen",
    "1.16.0 Glide",
    "1.15.0 Relay",
    "1.14.0 Mirage",
    "1.13.1 Silk",
    "1.13.0 Silk",
    "1.12.0 Obsidian",
    "1.11.0 Prism",
    "1.10.0 Glass",
    "1.9.0 Aurora",
    "1.8.0 Spectra",
    "1.7.0 Continuum",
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
    t("Compact tabs, faster session resume and smaller previews.","Компактные вкладки, быстрый возврат к работе и уменьшенные миниатюры."),
    t("HyperGlass, tab projects, Time Machine and Prisma.","HyperGlass, проекты вкладок, «Машина времени» и Prisma."),
    t("Liquid Glass, 104 wallpapers, Zen and VANTA Link 4.1.","Liquid Glass, 104 варианта обоев, Zen и VANTA Link 4.1."),
    t("Switch between recent tabs on Windows. Choose from three glass finishes and 12 new wallpapers.","В Windows переключайтесь между недавними вкладками. Попробуйте три варианта стекла и 12 новых обоев."),
    t("Select a branch of tabs in Windows and accept it on your phone over Wi-Fi. Private tabs stay on the laptop.","Выберите ветку вкладок в Windows и примите её на телефоне по Wi-Fi. Приватные вкладки останутся на компьютере."),
    t("Trace related tabs, preview links and get updates from GitHub on Windows. Try 15 new wallpapers on all devices.","Цепочки вкладок, предпросмотр ссылок и обновления с GitHub в Windows. На всех устройствах доступны 15 новых обоев."),
    t("Windows · Click the address after navigation to select it, or drag across just the part you want to edit.","Windows · После перехода щёлкните по адресу, чтобы выделить его целиком, или выделите мышью только нужную часть."),
    t("Personalize Favorites, group tabs by topic and pick up a page on another device. On phones, your tabs sit beside the address bar.","Настройте избранное, объединяйте вкладки по темам и продолжайте чтение на другом устройстве. На телефоне вкладки доступны рядом с адресной строкой."),
    t("Choose a glass finish. Open a separate browser profile or review duplicate tabs before closing them. On mobile, choose the action next to your address bar.","Выбирайте отделку стекла, открывайте отдельные профили и проверяйте дубликаты перед закрытием. На телефоне можно назначить действие рядом с адресной строкой."),
    t("Switch search engines as you type. Put folders on your start page and schedule Focus. On mobile, browse sharper tab previews and check file sizes in Downloads.","Меняйте поисковик во время ввода, открывайте папки на стартовой странице и включайте Focus по расписанию. На телефоне стали чётче превью вкладок, а в загрузках появился размер файлов."),
    t("Click the full height of the Windows address field. Choose suggestions without hiding the page. Explore the new glass controls on desktop and mobile.","Нажимайте в любом месте по высоте адресной строки Windows. Выбирайте подсказки, не теряя страницу из вида. Попробуйте новые полупрозрачные панели на компьютере и телефоне."),
    t("Find open tabs with Spotlight, save quotes in Clips and share a file up to 100 MiB with Connect 4.","Ищите вкладки в Spotlight, сохраняйте цитаты в Clips и передавайте файлы до 100 МиБ через Connect 4."),
    t("Resume reading on mobile, share files in batches and extract text with Lens on Windows.", "Продолжайте чтение на телефоне, отправляйте файлы группами и распознавайте текст в Lens на Windows."),
    t("Twenty new wallpapers, tab groups in Connect and a faster tab manager.","20 новых обоев, передача групп через Connect и ускоренный менеджер вкладок."),
    t(
      "Long press to save photos on mobile. Native image menu on Windows.",
      "Сохранение фото долгим нажатием и системное меню изображений на ПК.",
    ),
    t(
      "Swipe up for tabs, preview links in Flow and explore seven new scenes.",
      "Свайп вверх для вкладок, мини-окна Flow и семь новых сцен.",
    ),
    t(
      "Connect 2.0, a mobile tab grid, offline reading and five wallpapers.",
      "Connect 2.0, карточки вкладок, офлайн-чтение и пять обоев.",
    ),
    t(
      "Search tab content, control media and try the mobile previews.",
      "Поиск по содержимому вкладок, медиаплеер и мобильные версии.",
    ),
    t(
      "Performance Lab, Memory Engine 2.0, Gaming 6.0 and a simpler toolbar.",
      "Performance Lab, управление памятью, игровой режим 6.0 и компактная панель.",
    ),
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
    if (!rows.length || !rows.some((r) => r.tag_name === "v3.1.0"))
      throw Error();
    let total = 0;
    for (const row of rows) {
      row.downloads = row.assets
        .filter((asset) => /^Vanta-.*\.(exe|zip|apk|ipa)$/i.test(asset.name))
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
