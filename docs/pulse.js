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
      t("Four finishes for glass.", "Четыре оттенка стекла."),
      t(
        "Open Customize on a new tab to try Obsidian Black, Titanium, Graphite and Frost.",
        "На новой вкладке нажмите «Настроить» и попробуйте Obsidian Black, Titanium, Graphite или Frost.",
      ),
      "Windows x64",
      "WebView2",
      "35",
    ],
    [
      "Android",
      "android",
      t("Switch without dimming.", "Переключение без затемнения."),
      t(
        "Tap a tab to switch at full brightness. Swipe up from the address bar to open the tab grid.",
        "Нажимайте на вкладки без затемнения страницы. Смахните вверх по адресной строке для обзора вкладок.",
      ),
      "Android 8+",
      "WebView",
      "35",
    ],
    [
      "iPhone",
      "iphone",
      t("Find your place again.", "Вернитесь к нужной странице."),
      t(
        "Choose Compact, Bottom or Top. Swipe across the address bar to switch pages or tap a card to expand it. The IPA requires signing.",
        "Выберите компактную, нижнюю или верхнюю панель. Переключайтесь свайпом по адресу или раскройте вкладку касанием карточки. Для IPA нужна подпись.",
      ),
      "iOS 16+",
      "WebKit",
      "35",
    ],
    [
      "iPad",
      "ipad",
      t("Room for every tab.", "Больше места для вкладок."),
      t(
        "Drag a Flow preview to either edge and resize it to read two pages side by side.",
        "Перетащите окно Flow к краю экрана и настройте ширину, чтобы читать две страницы рядом.",
      ),
      "iPadOS 16+",
      "WebKit",
      "35",
    ],
  ];
  const buttons = Array.from(tour.querySelectorAll("button"));
  const screen = tour.querySelector(".model15");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const tilt = (x, y) => {
    screen.style.setProperty("--ax", x + "deg");
    screen.style.setProperty("--ay", y + "deg");
  };
  screen.addEventListener("pointermove", (e) => {
    if (motion.matches || e.pointerType !== "mouse") return;
    const rect = screen.getBoundingClientRect();
    tilt(
      9 * (0.5 - (e.clientY - rect.top) / rect.height),
      14 * ((e.clientX - rect.left) / rect.width - 0.5),
    );
  });
  screen.addEventListener("pointerleave", () => tilt(0, 0));
  motion.addEventListener("change", () => tilt(0, 0));
  const title = tour.querySelector("h3");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "modelSwitch15";
  toggle.hidden = true;
  tour.querySelector(".copy15").after(toggle);
  const optical = document.createElement("label");
  optical.className="optical21";
  optical.textContent=t("Try the glass","Стекло");
  const slider=document.createElement("input");
  slider.type="range";slider.min="0";slider.max="100";slider.value="0";
  const amount=document.createElement("output");
  const applyLens=()=>{
    amount.textContent=slider.value+"%";
    const value=Number(slider.value)/100;
    screen.style.setProperty("--refraction",(value*13+2)+"px");
    screen.style.setProperty("--depth21",value);
    screen.style.setProperty("--glass-demo",value>0?"visible":"hidden");
  };
  optical.append(slider,amount);
  toggle.after(optical);
  slider.oninput=applyLens;
  applyLens();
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
    img.alt = "VANTA Obsidian · " + label;
    const preview = "pulse/" + slug + (showDetail ? "-detail" : "");
    img.srcset = preview + ".webp 1x";
    img.src = preview + ".png";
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
        const device = document.createElement("div");
        device.className = "frame16";
        device.append(img);
        optical.hidden=i!==0 || showDetail;
        if(!optical.hidden){
          const lens=document.createElement("div");
          lens.className="demo21";
          lens.setAttribute("aria-hidden","true");
          lens.textContent=t("Search the web","Искать в интернете");
          device.append(lens);
        }
        const activate = document.createElement("button");
        activate.className = "screenAction19";
        activate.type = "button";
        activate.setAttribute("aria-label", label + " · " + toggle.textContent);
        activate.onclick = () => choose(i, !showDetail);
        const restore = screen.contains(document.activeElement);
        device.append(activate);
        screen.replaceChildren(device);
        if (restore) activate.focus({preventScroll:true});
        title.textContent = showDetail
          ? i === 0
            ? t("35 live scenes.", "35 живых сцен.")
            : t("All tabs in one tap.", "Все вкладки в одно касание.")
          : heading;
        tour.querySelector(".description15").textContent = showDetail
          ? i === 0
            ? t(
                "Set the intensity, dimming and frame rate. Hidden wallpapers pause automatically.",
                "Настройте яркость, затемнение и частоту кадров. Скрытые обои приостанавливаются.",
              )
            : t(
                "Tap the tab count to see all your tabs. Search by title, address or group. Tap a card to open it. Swipe left or right to close it, or tap ×.",
                "Нажмите кнопку с числом вкладок. Найдите вкладку по названию, адресу или группе. Коснитесь карточки, чтобы открыть её. Чтобы закрыть, смахните влево или вправо либо нажмите ×.",
              )
          : detail;
        tour
          .querySelectorAll("dd")
          .forEach((el, k) => (el.textContent = features[k]));
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
          for (const el of [img, tour.querySelector(".copy15")])
            el.animate(
              [
                { opacity: 0, transform: el === img && i > 0 ? (showDetail ? "scale(1.05)" : "scale(.93)") : "translateY(10px)" },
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
