"use strict";
(() => {
  const ru = document.documentElement.lang === "ru";
  const target = document.querySelector(".lang99");
  target.onclick = () => {
    target.hash = location.hash;
  };
  const tabs = Array.from(document.querySelectorAll(".strip99 button")),
    field = document.querySelector(".sample99 input"),
    stage = document.querySelector(".stage99");
  const copy = ru
    ? [
        "Музыка для спокойной работы.",
        "План недели и заметки о задачах.",
        "Карта уровня и пошаговое прохождение.",
      ]
    : [
        "A soundtrack for deep focus.",
        "Weekly priorities and meeting notes.",
        "A level map and a walkthrough.",
      ];
  let selected = 0;
  function choose(index) {
    if (selected !== index) window.vantaMotion?.(stage, 0, 7, 280);
    selected = index;
    tabs.forEach((v, i) => v.setAttribute("aria-pressed", String(index === i)));
    stage.dataset.screen = String(index);
    stage.querySelector("small").textContent = tabs[index]?.dataset.host || "";
    stage.querySelector("strong").textContent =
      tabs[index]?.textContent || (ru ? "Ничего не найдено" : "No matches");
    stage.querySelector("p").textContent = copy[index] || "";
  }
  function results() {
    const q = field.value.trim().toLowerCase();
    return tabs
      .map((v, i) => {
        const ok = (v.textContent + " " + v.dataset.host)
          .toLowerCase()
          .includes(q);
        v.disabled = !ok;
        return ok ? i : -1;
      })
      .filter((i) => i >= 0);
  }
  tabs.forEach((v, i) => (v.onclick = () => choose(i)));
  field.oninput = () => choose(results()[0] ?? -1);
  field.onkeydown = (e) => {
    if (e.key === "Escape") {
      field.value = "";
      results();
      choose(0);
      return;
    }
    const list = results();
    if (!list.length) return;
    if (e.key === "Enter") {
      tabs[selected].focus();
      return;
    }
    if (!["ArrowUp", "ArrowLeft", "ArrowRight", "ArrowDown"].includes(e.key))
      return;
    e.preventDefault();
    const step = ["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 1;
    choose(list[(list.indexOf(selected) + step + list.length) % list.length]);
  };
  choose(0);
  // Keep the verified links and their hashes together when GitHub is offline.
  async function releases() {
    if (location.protocol !== "https:") return;
    const api = "https://api.github.com/repos/aqsyloo/Vanta/releases/latest";
    const response = await fetch(api, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return;
    const release = await response.json();
    if (
      !release ||
      release.draft ||
      release.prerelease ||
      !/^v\d+\.\d+\.\d+$/.test(release.tag_name)
    )
      return;
    const counts = [0, 0, 0],
      seen = new Set();
    for (const asset of release.assets || []) {
      const ext = asset.name?.split(".").pop()?.toLowerCase();
      const bucket = ["exe", "zip"].includes(ext)
        ? 0
        : ext === "apk"
          ? 1
          : ext === "ipa"
            ? 2
            : -1;
      if (
        bucket < 0 ||
        !/^Vanta-/i.test(asset.name) ||
        !Number.isSafeInteger(asset.download_count) ||
        asset.download_count < 0
      )
        continue;
      if (bucket === 0 && !/-(Setup|Windows)-x64\.(exe|zip)$/i.test(asset.name))
        continue;
      counts[bucket] += asset.download_count;
      seen.add(bucket);
    }
    const stats = document.querySelector(".release15");
    if (stats && seen.size) {
      const list = ["Windows", "Android", "iOS / iPadOS"].map(
        (label, i) =>
          label +
          " " +
          (seen.has(i) ? counts[i].toLocaleString(ru ? "ru" : "en") : "—"),
      );
      stats.textContent =
        (ru ? "Загрузки " : "Downloads ") +
        release.tag_name +
        "　·　" +
        list.join("　/　");
      stats.hidden = false;
    }
    const tag = release.tag_name,
      repo = "https://github.com/aqsyloo/Vanta/releases/";
    const row = document.querySelector("#releases .latest99");
    if (!row) return;
    row.href = repo + "tag/" + tag;
    row.textContent =
      (ru ? "Свежий выпуск на GitHub · " : "Latest on GitHub · ") +
      tag +
      (release.prerelease ? (ru ? " · предварительный" : " · preview") : "") +
      " ↗";
  }
  releases().catch(() => {});
})();
