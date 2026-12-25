"use strict";
(() => {
  const $ = (q) => document.querySelector(q);
  const all = (q) => [...document.querySelectorAll(q)];
  const device = $("#device");
  const chooser = $("#chooser");
  const toggle = $("#switch");
  const dock = $("#dock-switch");
  let opener = toggle;
  const finishes = all("#finishes button");
  const tabs = all("#shelf button");
  const images = all(".scenes img");
  const metrics = all("[data-metric]");
  const trial = window.glideBench;
  const rows = trial?.rows?.filter(
    (row) => row.length === 5 && row.every(Number.isFinite),
  );
  let ru = new URLSearchParams(location.search).get("lang") === "ru";
  let order = [0, 1, 2],
    metric = "median";
  const t = (en, rs) => (ru ? rs : en);
  function setFinish(button) {
    const key = button.dataset.material;
    device.dataset.material = key;
    for (const b of finishes)
      b.setAttribute("aria-pressed", String(b === button));
    $("#effect").textContent = {
      crystal: t(
        "Clear edges. The wallpaper shows through.",
        "Прозрачные грани. Сквозь стекло видны обои.",
      ),
      frost: t(
        "Soft blur with a cool, muted tint.",
        "Мягкое размытие и холодный матовый оттенок.",
      ),
      obsidian: t(
        "Solid graphite keeps the toolbar dark.",
        "Тёмный графит скрывает фон под панелью.",
      ),
    }[key];
  }
  function chart() {
    $("#timings").hidden = false;
    if (!rows?.length) {
      $(".numbers").hidden = true;
      $("#method").textContent = t(
        "Measurements could not be loaded. See the release report for details.",
        "Не удалось загрузить результаты замеров. Подробности есть в отчёте о выпуске.",
      );
      return;
    }
    $("[data-compare]").hidden = false;
    const tail = metric === "p95";
    for (const b of metrics)
      b.setAttribute("aria-pressed", String(metric === b.dataset.metric));
    const format = {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    };
    const numbers = new Intl.NumberFormat(t("en", "ru"), format);
    const difference = new Intl.NumberFormat(t("en", "ru"), {
      ...format,
      signDisplay: "exceptZero",
    });
    const unit = t(" ms", " мс");
    const body = $("tbody");
    body.replaceChildren();
    for (const [size, medA, p95A, medB, p95B] of rows) {
      const row = body.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = size;
      row.append(heading);
      const [relay, glide] = tail ? [p95A, p95B] : [medA, medB];
      row.insertCell().textContent = numbers.format(relay) + unit;
      row.insertCell().textContent = numbers.format(glide) + unit;
      row.insertCell().textContent = difference.format(glide - relay) + unit;
    }
    $("caption").textContent = tail
      ? t(
          "The 95th percentile is the time by which 95% of switches finish. Lower is better.",
          "95-й процентиль показывает, за какое время завершаются 95% переключений. Чем меньше, тем лучше.",
        )
      : t(
          "Half of switches in a run finished within this time. Lower is better.",
          "В это время укладывается половина переключений за прогон. Чем меньше, тем лучше.",
        );
    $("#method").textContent = t(
      "Median of three runs from click to next interface frame, excluding page rendering. Each run switched " +
        trial.switches +
        " times between " +
        trial.pages +
        " loaded pages on the same PC.",
      "Медиана трёх прогонов от щелчка до следующего кадра интерфейса без отрисовки сайта. В каждом прогоне было " +
        trial.switches +
        " переключений между " +
        trial.pages +
        " загруженными страницами на одном ПК.",
    );
  }
  function translate() {
    document.documentElement.lang = t("en", "ru");
    document.title = t(
      "VANTA Glide · Liquid Glass preview",
      "VANTA Glide · Демо Liquid Glass",
    );
    for (const el of all("[data-en]"))
      el.textContent = t(el.dataset.en, el.dataset.ru);
    $("#dock-get").href = $("#get").href =
      t("download.html", "download-ru.html") + "#install";
    for (const [el, label] of [
      [dock, t("Recent tabs", "Недавние вкладки")],
      [$("#dock-get"), t("Download", "Скачать")],
      [$("#dock-gallery"), t("Wallpapers", "Обои")],
    ]) {
      el.title = label;
      el.setAttribute("aria-label", label);
    }
    $("#lang").textContent = t("RU", "EN");
    $("#lang").hreflang = t("ru", "en");
    $("#lang").href = t("?lang=ru", "glide.html") + location.hash;
    for (const link of all("[data-local]")) {
      const dest = new URL(link.href);
      if (ru) dest.searchParams.set("lang", "ru");
      else dest.searchParams.delete("lang");
      link.href = dest.href;
    }
    $("#finishes").setAttribute(
      "aria-label",
      t("Glass finish", "Отделка стекла"),
    );
    $("#shelf").setAttribute("aria-label", t("Sample tabs", "Вкладки демо"));
    chooser.setAttribute("aria-label", t("Select a tab", "Выбор вкладки"));
    $("#cancel").setAttribute(
      "aria-label",
      t("Close preview", "Закрыть список"),
    );
    $(".metrics").setAttribute("aria-label", t("Metric", "Показатель"));
    setFinish(
      finishes.find((b) => b.dataset.material === device.dataset.material),
    );
    chart();
  }
  $("#lang").onclick = (e) => {
    if (e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
    e.preventDefault();
    ru = !ru;
    history.replaceState(
      null,
      "",
      $("#lang").href.split("#")[0] + location.hash,
    );
    translate();
  };
  window.addEventListener("hashchange", () => {
    $("#lang").hash = location.hash;
  });
  function closeChoices(restore) {
    chooser.hidden = true;
    for (const el of [dock, toggle]) el.setAttribute("aria-expanded", "false");
    if (restore) opener.focus();
  }
  let lens;
  function choose(i) {
    const from = tabs[order[0]], to = tabs[i];
    lens?.cancel();
    if (from !== to && to.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches &&
        "pseudoElement" in KeyframeEffect.prototype) {
      // Only move the highlight, keeping labels and keyboard focus in place.
      const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
      if (b.width) {
        const dx = a.x - b.x + (a.width - b.width) / 2;
        const ratio = a.width / b.width;
        lens = to.animate([
          {transform: "translateX(" + dx + "px) scaleX(" + ratio + ")"},
          {transform: "translateX(" + dx/2 + "px) scaleX(" + ((1+ratio)/2 + .07) + ")"},
          {transform: "none"}
        ], {duration: 166, easing: "cubic-bezier(.22,.74,.18,1)", pseudoElement: "::before"});
      }
    }
    order = [i, ...order.filter((n) => n !== i)];
    tabs.forEach((b, k) => {
      b.setAttribute("aria-pressed", String(i === k));
      images[k].classList.toggle("selected", i === k);
    });
    $("#host").textContent =
      "vanta / " +
      tabs[i].textContent.trim().toLowerCase().replaceAll(" ", "-");
    if (!chooser.hidden) closeChoices(true);
  }
  function openChoices() {
    const choices = $("#choices");
    choices.replaceChildren();
    // The app keeps the current tab first, then focuses the previous tab.
    for (const i of order) {
      const b = document.createElement("button");
      b.setAttribute("aria-current", String(i === order[0]));
      b.append(
        images[i].cloneNode(),
        tabs[i].querySelector("span").cloneNode(true),
      );
      b.onclick = () => choose(i);
      choices.append(b);
    }
    chooser.hidden = false;
    for (const el of [dock, toggle]) el.setAttribute("aria-expanded", "true");
    choices.children[1].focus({ preventScroll: true });
    const target = device.offsetHeight <= innerHeight - 24 ? device : chooser;
    const rect = target.getBoundingClientRect();
    if (rect.top < 8 || rect.bottom > innerHeight - 8)
      target.scrollIntoView({ block: "center", behavior: "instant" });
  }
  dock.onclick = toggle.onclick = (e) => {
    opener = e.currentTarget;
    if (chooser.hidden) openChoices();
    else closeChoices(true);
  };
  $("#cancel").onclick = () => closeChoices(true);
  document.addEventListener("keydown", (event) => {
    if (!chooser.hidden && event.key === "Escape") closeChoices(true);
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    const parent = event.target.closest("#finishes,#shelf,#choices,.metrics");
    if (!parent || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    const siblings = [...parent.querySelectorAll("button")];
    const index = siblings.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    const next =
      siblings[
        (index + (event.key === "ArrowLeft" ? -1 : 1) + siblings.length) %
          siblings.length
      ];
    next.focus({ preventScroll: true });
    if (parent.id !== "choices") next.click();
  });
  document.addEventListener("pointerdown", (e) => {
    if (
      !chooser.hidden &&
      !chooser.contains(e.target) &&
      !toggle.contains(e.target) &&
      !dock.contains(e.target)
    )
      closeChoices(false);
  });
  for (const b of finishes) b.onclick = () => setFinish(b);
  for (const b of metrics)
    b.onclick = () => {
      metric = b.dataset.metric;
      chart();
    };
  tabs.forEach((b, i) => {
    b.onclick = () => choose(i);
  });
  const stage = $("#stage");
  const tilt = matchMedia(
    "(min-width:981px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)",
  );
  let frame = 0;
  function reset() {
    cancelAnimationFrame(frame);
    for (const key of ["--tiltX", "--tiltY", "--shine"])
      device.style.removeProperty(key);
  }
  stage.addEventListener("pointermove", (e) => {
    if (!tilt.matches || e.pointerType !== "mouse") return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const rect = stage.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width,
        y = (e.clientY - rect.top) / rect.height;
      device.style.setProperty("--tiltX", (0.5 - y) * 6 + "deg");
      device.style.setProperty("--tiltY", (x - 0.5) * 7 + "deg");
      device.style.setProperty("--shine", x * 100 + "%");
    });
  });
  stage.addEventListener("pointerleave", reset);
  tilt.addEventListener("change", reset);
  translate();
})();
