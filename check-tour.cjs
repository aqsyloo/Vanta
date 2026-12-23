const { chromium } = require("playwright-core"),
  fs = require("fs"),
  assert = require("node:assert"),
  src = require("url").pathToFileURL(
    require("path").resolve("docs/index.html"),
  ).href;
const dims = [
  [320, 568],
  [360, 740],
  [375, 667],
  [390, 844],
  [430, 932],
  [600, 1024],
  [768, 1024],
  [820, 1180],
  [1024, 1366],
  [667, 375],
  [740, 360],
  [844, 390],
  [932, 430],
  [1024, 500],
  [1024, 600],
  [1024, 768],
  [1180, 820],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1080],
];
(async () => {
  let b = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: process.argv.includes("motion")
      ? ["--enable-unsafe-swiftshader"]
      : ["--disable-webgl"],
  });
  try {
    const live = process.argv.includes("motion");
    let p = await b.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: live ? "no-preference" : "reduce",
    });
    p.setDefaultTimeout(7500);
    let errors = [];
    p.on("requestfailed", (r) => errors.push(r.url().slice(0, 100)));
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => console.log(m.text().slice(0, 130)));
    await p.goto(src);
    await p.waitForTimeout(1000);
    await p.waitForFunction(() => {
      const field = document.querySelector("#stars");
      const data = field.getContext("2d").getImageData(0, 0, field.width, 4).data;
      return data.some((channel) => channel !== 0);
    });
    assert.equal(await p.locator("#space").isVisible(), live);
    if (live) {
      await p.waitForTimeout(1000);
      await p.mouse.wheel(0, 410);
      await p.waitForFunction(
        () => document.querySelector(".progress b").textContent === "01",
      );
      console.log("Wheel at", await p.evaluate(() => scrollY));
      // Colour belongs to the planets. The underlying sky stays neutral.
      const neutralSky = await p.locator("#stars").evaluate((sky) => {
        const { data } = sky.getContext("2d").getImageData(0, 0, sky.width, sky.height);
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] !== data[i + 1] || data[i] !== data[i + 2]) return false;
        }
        return true;
      });
      assert(neutralSky);
      await p.locator(".pill a").nth(1).click();
      assert.equal(await p.locator("#map button").count(), 7);
      assert(await p.locator(".credits").isVisible());
      await p.waitForTimeout(420);
      await p.screenshot({path:"qa-map.png"});
      await p.locator("#map button").first().click();
      await p.waitForFunction(
        () => document.querySelector(".panel").style.opacity == 1,
      );
      await p.locator(".panel .action").first().click();
      await p.locator("dialog[open]").waitFor();
      await p.keyboard.press("ArrowRight");
      await p.keyboard.press("Escape");
      await p.locator(".lang").click();
      await p.locator(".jump button").nth(3).click();
      await p.waitForFunction(
        () => document.querySelectorAll(".panel")[2].style.opacity == 1,
      );
      await p.waitForTimeout(680);
      await p.screenshot({ path: "qa-orbit-ru.png" });
      await p.locator("#sound").click();
      await p.keyboard.press("End");
      await p.waitForFunction(
        () => document.querySelectorAll(".panel")[6].style.opacity == 1,
      );
      await p.locator("#trailer").click();
      await p.waitForFunction(() => document.querySelector("#film").currentTime > 0);
      assert.equal(await p.locator("#film").evaluate(v => v.videoWidth), 1920);
      await p.locator("#dismiss").click();
      await p.locator("#forward").click();
      await p.waitForFunction(
        () => document.querySelector(".progress b").textContent === "00",
      );
      console.log(
        "Controls, modal and flight",
        await p.locator(".progress b").innerText(),
      );
    } else {
      let failures = [];
      for (let [width, height] of dims) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(40);
        for (let lang of ["en", "ru"]) {
          if (lang !== (await p.evaluate(() => document.documentElement.lang)))
            await p.locator(".lang").click();
          let found = await p.evaluate(async () => {
            let fail = new Set(),
              el = (q) => document.querySelector(q),
              ls = (q) => [...document.querySelectorAll(q)],
              rect = (e) => e.getBoundingClientRect(),
              frame = () => new Promise((r) => requestAnimationFrame(r));
            const collide = (a, b) =>
              a.left < b.right - 1 &&
              a.right > b.left + 1 &&
              a.top < b.bottom - 1 &&
              a.bottom > b.top + 1;
            for (let i = 0; i < 8; i++) {
              window.scrollTo(0, innerHeight * i * 1.22);
              await frame();
              await frame();
              const selectors = [
                ".brand",
                ".pill",
                ".links",
                ".progress",
                "#trailer",
                ".step",
                ...(i === 0 ? [".intro", ".flight"] : []),
              ];
              const nodes = selectors.map(el);
              if (i) nodes.push(ls(".panel")[i - 1]);
              nodes.forEach((v, n) => {
                const r = rect(v);
                if (
                  r.top < -0.5 ||
                  r.bottom > innerHeight + 1 ||
                  r.left < -0.5 ||
                  r.right > innerWidth + 1 ||
                  v.scrollWidth > v.clientWidth + 3
                )
                  fail.add(
                    i +
                      " overflow " +
                      v.className +
                      " " +
                      [r.x, r.y, r.width, r.height, v.scrollWidth].map(
                        Math.round,
                      ),
                  );
                nodes.slice(n + 1).forEach((w) => {
                  if (collide(r, rect(w)))
                    fail.add(i + " overlap " + v.className + " " + w.className);
                });
              });
              if (
                document.body.scrollWidth > innerWidth ||
                el(".progress b").textContent !== "0" + i
              )
                fail.add("scroll " + i);
            }
            return [...fail];
          });
          if (found.length) failures.push([width, lang, found]);
          if (width === 320 && lang === "ru")
            await p.screenshot({ path: "qa-small5.png" });
        }
        if (width === 1440) {
          await p.keyboard.press("Home");
          await p.waitForTimeout(200);
          await p.screenshot({ path: "qa-static.png" });
        }
      }
      console.log(
        "sizes",
        dims.length,
        "failures",
        JSON.stringify(failures).slice(0, 1500),
      );
      assert.deepEqual(failures, []);
    }
    console.log("errors", errors);
    assert(!errors.length);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
