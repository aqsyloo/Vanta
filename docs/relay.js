"use strict";
(() => {
  const $ = (selector) => document.querySelector(selector);
  let ru = new URLSearchParams(location.search).get("lang") === "ru";
  const t = (en, rs) => (ru ? rs : en);
  const demo = $("#demo"),
    action = $("#proceed"),
    cancel = $("#cancel");
  const branches = $("#branches"),
    incoming = $("#incoming");
  // Only public demo pages belong to a branch. No browser history, camera
  // or networking APIs participate in this simulation.
  const trails = [
    [
      ["Eclipse Bay", "Бухта затмения", "eclipse", 46],
      ["Tide chart", "Приливы", "tides", 47],
      ["Weather", "Погода", "weather", 40],
    ],
    [
      ["Lunar atlas", "Атлас Луны", "lunar", 40],
      ["Moon phases", "Фазы Луны", "phases", 44],
    ],
  ];
  let step = 0,
    selected = null,
    active = 0,
    declined = false;
  const branch = () => trails[selected];
  const title = (page) => page[ru ? 1 : 0];
  const quantity = () => branch().length + t(" tabs", " вкладки");
  const wall = (n) => 'url("continuum/scene' + n + '.webp")';
  function icon(symbol) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS(svg.namespaceURI, "use");
    use.setAttribute("href", "#" + symbol);
    svg.setAttribute("aria-hidden", "true");
    svg.append(use);
    return svg;
  }
  function showBranches() {
    branches.replaceChildren();
    trails.forEach((pages, i) => {
      const row = document.createElement("button");
      row.dataset.id = String(i);
      row.setAttribute("aria-pressed", String(selected === i));
      const picture = document.createElement("i");
      picture.style.backgroundImage = wall(pages[0][3]);
      const name = document.createElement("span");
      name.textContent = title(pages[0]);
      const children = document.createElement("small");
      children.textContent = pages.slice(1).map(title).join(" · ");
      name.append(children);
      row.append(picture, name, icon("tick"));
      row.onclick = () => {
        selected = i;
        declined = false;
        for (const child of branches.children)
          child.setAttribute("aria-pressed", String(row === child));
        paint();
      };
      branches.append(row);
    });
  }

  // Draw a decorative, non-functional pattern. A new pattern appears on
  // every trial. No actual token, URL or encoded payload is generated.
  function sampleCode() {
    const ctx = $("#qr").getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 248, 248);
    ctx.fillStyle = "#0e1e21";
    for (let y = 0; y < 25; y++)
      for (let x = 0; x < 25; x++) {
        const corner = (x < 8 && (y < 8 || y > 16)) || (x > 16 && y < 8);
        if (!corner && Math.random() > 0.5)
          ctx.fillRect(24 + x * 8, 24 + y * 8, 8, 8);
      }
    for (const [x, y] of [
      [24, 24],
      [168, 24],
      [24, 168],
    ]) {
      ctx.lineWidth = 8;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.strokeRect(x + 4, y + 4, 48, 48);
      ctx.fillRect(x + 16, y + 16, 24, 24);
    }
    ctx.fillStyle = "#fff";
    ctx.fillRect(77, 94, 94, 57);
    ctx.fillStyle = "#0e1e21";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("DEMO", 124, 131);
  }
  function drawPhone() {
    incoming.replaceChildren();
    $("#mobileTitle").textContent = step === 3 ? "VANTA Trails" : "VANTA Link";
    $(".mobile").style.setProperty(
      "--scene",
      wall(step === 3 ? branch()[active][3] : 46),
    );
    const note = $("#phoneNote");
    if (step < 2) {
      incoming.append(icon(step === 1 ? "qrIcon" : "wifi"));
      note.textContent =
        step === 1
          ? t("Scan once", "Сканировать один раз")
          : t("Same Wi-Fi", "Одна сеть Wi-Fi");
      return;
    }
    note.textContent =
      step === 2
        ? t("From laptop · ", "С ноутбука · ") + quantity()
        : "atlas.example/" + branch()[active][2];
    branch().forEach((page, i) => {
      const item = document.createElement(step === 3 ? "button" : "div");
      item.textContent = title(page);
      if (step === 3) {
        item.setAttribute("aria-pressed", String(active === i));
        item.onclick = () => {
          active = i;
          $(".mobile").style.setProperty("--scene", wall(page[3]));
          for (const button of incoming.children)
            button.setAttribute("aria-pressed", String(button === item));
          note.textContent = "atlas.example/" + page[2];
        };
      }
      incoming.append(item);
    });
  }
  function paint() {
    demo.dataset.step = String(step);
    const chosen = selected !== null;
    $("#selection").hidden = step !== 0;
    $("#pairing").hidden = step === 0;
    $("#qr").hidden = step !== 1;
    $("#pairing svg")?.remove();
    if (step >= 2)
      $("#pairing").insertBefore(
        icon(step === 2 ? "wifi" : "tick"),
        $("#pairState"),
      );
    $("#pairState").textContent = [
      "",
      t("One-time QR", "Одноразовый QR-код"),
      t("Awaiting approval", "Ждём подтверждения"),
      t("Connection closed", "Связь завершена"),
    ][step];
    $("#count").textContent = "0" + Math.min(step + 1, 3) + " / 03";
    [...document.querySelectorAll(".progress i")].forEach((el, i) =>
      el.classList.toggle("on", i <= step),
    );
    $("#instruction").textContent = [
      t("Choose a branch", "Выберите ветку"),
      t("Scan the QR code", "Считайте QR-код"),
      t("Review on your phone", "Проверьте на телефоне"),
      t("Your tabs are ready", "Вкладки на телефоне"),
    ][step];
    $("#hint").textContent = [
      declined
        ? t(
            "Request declined. Choose another branch or start again.",
            "Запрос отклонён. Выберите другую ветку или повторите попытку.",
          )
        : chosen
          ? title(branch()[0]) +
            " · " +
            quantity() +
            t(
              " selected. Private tabs stay on this laptop.",
              ". Приватные вкладки останутся на ноутбуке.",
            )
          : t(
              "Pick a page in Trails to include its related tabs. Private tabs stay on this laptop.",
              "Нажмите на страницу в Trails, чтобы выбрать и её дочерние вкладки. Приватные останутся на ноутбуке.",
            ),
      t(
        "On the same Wi-Fi, open VANTA Link on your phone. The code only works once.",
        "Подключите телефон к той же сети Wi-Fi и откройте VANTA Link. Код действует один раз.",
      ),
      t(
        "Check the list before accepting. You can decline without opening any tabs.",
        "Сверьте список перед приёмом. При отказе ни одна вкладка не откроется.",
      ),
      t(
        "Choose a tab on the phone. The branch keeps its structure, and the QR code has expired.",
        "Выберите вкладку на телефоне. Связи внутри ветки сохранились. Повторно использовать код нельзя.",
      ),
    ][step];
    action.disabled = !chosen;
    action.querySelector("span").textContent = [
      t("Create QR", "Создать QR"),
      t("Simulate scan", "Имитировать сканирование"),
      t("Accept", "Принять"),
      t("Try again", "Ещё раз"),
    ][step];
    action
      .querySelector("use")
      .setAttribute("href", ["#qrIcon", "#qrIcon", "#tick", "#again"][step]);
    cancel.hidden = step !== 1 && step !== 2;
    cancel.textContent =
      step === 1 ? t("Cancel", "Отмена") : t("Decline", "Отклонить");
    drawPhone();
  }
  function advance(next) {
    step = next;
    if (next === 1) sampleCode();
    else $("#qr").getContext("2d").clearRect(0, 0, 248, 248);
    if (!step) {
      selected = null;
      active = 0;
      showBranches();
    }
    paint();
    if (!step) branches.firstElementChild.focus({ preventScroll: true });
    else action.focus({ preventScroll: true });
    // On small phones expose the active surface, even if the previous step
    // left the button strip at the very bottom of the viewport.
    if (matchMedia("(max-width:620px)").matches || !next) {
      const box = $("#devices").getBoundingClientRect();
      if (box.top < 0 || box.bottom > innerHeight)
        $("#devices").scrollIntoView({ block: "start" });
    }
  }
  action.onclick = () => {
    if (selected !== null) advance((step + 1) % 4);
  };
  cancel.onclick = () => {
    declined = step === 2;
    advance(0);
  };
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !cancel.hidden) cancel.click();
  });

  function timings() {
    const trial = window.relayBench;
    if (
      !trial?.rows?.length ||
      !trial.rows.every((row) => row.length === 5 && row.every(Number.isFinite))
    )
      return;
    $("#timings").hidden = $("#results").hidden = false;
    $("#method").textContent = t(
      trial.switches +
        " switches per run across " +
        trial.pages +
        " pages. Median of three runs from click to the next interface frame, excluding page rendering. Lower is faster.",
      trial.switches +
        " переключений за прогон между " +
        trial.pages +
        " страницами. Медиана трёх прогонов от клика до следующего кадра интерфейса без отрисовки сайта. Меньше — быстрее.",
    );
    const value = new Intl.NumberFormat(ru ? "ru" : "en", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const rows = $("tbody");
    rows.replaceChildren();
    for (const [count, m1, p1, m2, p2] of trial.rows) {
      const row = rows.insertRow();
      const column = document.createElement("th");
      column.scope = "row";
      column.textContent = String(count);
      row.append(column);
      for (const measures of [
        [m1, p1],
        [m2, p2],
      ]) {
        const cell = row.insertCell();
        cell.textContent = measures.map((ms) => value.format(ms)).join(" / ");
      }
    }
  }
  function translate() {
    document.documentElement.lang = t("en", "ru");
    document.title = t(
      "Try Relay · VANTA Browser",
      "Попробовать Relay · Браузер VANTA",
    );
    for (const element of document.querySelectorAll("[data-en]"))
      element.textContent = t(element.dataset.en, element.dataset.ru);
    $("#get").href = t("download.html", "download-ru.html") + "#install";
    $("#lang").textContent = t("RU", "EN");
    $("#lang").hreflang = t("ru", "en");
    $("#lang").href = t("?lang=ru", "relay.html") + location.hash;
    for (const anchor of document.querySelectorAll(".brand,footer a")) {
      const url = new URL(anchor.href);
      if (ru) url.searchParams.set("lang", "ru");
      else url.searchParams.delete("lang");
      anchor.href = url.href;
    }
    showBranches();
    paint();
    timings();
  }
  $("#lang").onclick = (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
      return;
    event.preventDefault();
    ru = !ru;
    history.replaceState(
      null,
      "",
      (ru ? "?lang=ru" : "relay.html") + location.hash,
    );
    translate();
  };
  translate();
  if (location.hash === "#timings" && !$("#timings").hidden)
    $("#timings").scrollIntoView();
})();
