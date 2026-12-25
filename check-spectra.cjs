const { chromium } = require("playwright-core");
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http"),
  assert = require("node:assert/strict");
const root = path.resolve("docs"),
  out = path.resolve(process.argv[2] || "../VANTA-Glide/Site/Flight");
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((req, res) => {
  const file = path.resolve(
    root,
    "." + new URL(req.url, "http://localhost").pathname,
  );
  if (
    !file.startsWith(root + path.sep) ||
    !fs.existsSync(file) ||
    !fs.statSync(file).isFile()
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "Content-Type",
    {
      html: "text/html; charset=utf-8",
      js: "text/javascript",
      svg: "image/svg+xml",
      css: "text/css",
      json: "application/json",
      mp4: "video/mp4",
    }[file.split(".").at(-1)] || "image/" + file.split(".").at(-1),
  );
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  let b = await chromium.launch({ channel: "msedge", headless: true }),
    errs = [];
  try {
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [320, 568],
      [844, 390],
      [768, 1024],
      [1280, 720],
    ]) {
      const mobile = width < 1200,
        lang = mobile ? "ru" : "en",
        p = await b.newPage({
          viewport: { width, height },
          hasTouch: mobile,
          reducedMotion: mobile ? "reduce" : "no-preference",
        });
      if (width === 320)
        await p.addInitScript(() => {
          const orig = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (k, ...args) {
            return k === "webgl" ? null : orig.call(this, k, ...args);
          };
        });
      p.on("pageerror", (e) => {
        console.log(e.message);
        errs.push(e.message);
      });
      p.on("console", (m) => {
        if (m.type() !== "log") console.log(m.text().slice(0, 200));
      });
      p.on("requestfailed", (r) => errs.push(r.url().slice(-80)));
      p.setDefaultTimeout(7500);
      await p.goto(
        "http://127.0.0.1:" +
          server.address().port +
          "/index.html" +
          "?lang=" +
          lang,
      );
      await p.waitForFunction(() => typeof renderPlanet === "function");
      if (!mobile) await p.waitForTimeout(1400);
      console.log(
        width,
        await p.evaluate(() => [
          !!gl,
          cur,
          document.documentElement.scrollWidth,
          document.querySelector("#lead").innerText,
        ]),
      );
      const shot = async (label) =>
        p.screenshot({ path: path.join(out, label + width + ".png") });
      await shot("home");
      if (width === 390) {
        const dist = await p.evaluate(() => {
          scrollTo(0, travel * 0.37);
          return travel;
        });
        await p.setViewportSize({ width, height: height + 58 });
        await p.waitForFunction(() => H === innerHeight);
        assert.equal(await p.evaluate(() => travel), dist);
        await p.evaluate(() => go(0));
        await p.setViewportSize({ width, height });
      }
      if (width === 1440) {
        await p.keyboard.press("ArrowRight");
        await p.keyboard.press("ArrowRight");
        await p.waitForFunction(() => cur === 2 && Math.abs(p - 2) < 0.01);
        await p.keyboard.press("Home");
        await p.waitForFunction(() => cur === 0 && p < 0.01);
        await p.keyboard.press("End");
        await p.waitForFunction(() => p > 0.4 && p < 6.5);
        await p.keyboard.press("Home");
        await p.waitForFunction(() => cur === 0 && p < 0.01);
        assert.equal(await p.locator("#cta span").innerText(), "Try Glide");
      }
      // Keyboard, desktop pointer and narrow menu all reach the same map.
      if(await p.isVisible("#menu")) await p.click("#menu");
      await p.click("#tour");
      assert.equal(await p.locator("#destinationsList button").count(),8);
      if(width===1440 || width===390) {
        await p.waitForFunction(()=>[...document.querySelectorAll("#destinationsList img")].every(im=>im.naturalWidth));
        await shot("map");
      }
      await p.locator("#destinationsList button").nth(4).click();
      await p.waitForFunction(()=>cur===4&&p>3.98);
      assert.equal(await p.locator("#cta span").innerText(),mobile?"Демо Trails":"Try Trails");
      await p.keyboard.press("Home");
      await p.waitForFunction(()=>cur===0&&p<.01);
      await p.click(".get");
      assert.equal(await p.locator(".versions a").count(), 4);
      await p.keyboard.press("Escape");
      if (!mobile) {
        await p.mouse.wheel(0, 100);
        await p.waitForFunction(() => p > 0.99 && cur === 1);
        await p.mouse.wheel(0, -100);
        await p.waitForFunction(() => p < 0.01 && cur === 0);
        await p.click("#pause");
      }
      if (width === 320)
        assert.equal(await p.evaluate(() => !fallback.hidden), true);
      for (const n of [1, 2, 3, 4, 5, 6, 7]) {
        await p.evaluate((n) => go(n), n);
        await p.waitForFunction((n) => cur === n, n);
        await p.waitForTimeout(140);
        if ([2, 4, 7].includes(n) && [1440, 390].includes(width))
          await shot("planet" + n + "-");
        const clipped = await p.evaluate(() => {
          const r = (s) => document.querySelector(s).getBoundingClientRect();
          return [
            r("#story").bottom > r("footer").top,
            r("header").bottom > r("#story").top,
            r("#story").right > innerWidth,
            document.documentElement.scrollWidth > innerWidth,
          ];
        });
        if (clipped.some(Boolean)) errs.push([width, n, clipped]);
      }
      await p.click("#cta");
      await p.waitForFunction(
        () => document.querySelector("#panel").naturalWidth > 0,
      );
      await p.keyboard.press("Escape");
      await p.close();
    }
    const pg = await b.newPage({ reducedMotion: "reduce" });
    pg.on("pageerror", (e) => errs.push(e.message));
    const url =
      "http://127.0.0.1:" + server.address().port + "/index.html?lang=";
    await pg.addInitScript(() => {
      const g = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t, ...a) {
        return t === "webgl" ? null : g.call(this, t, ...a);
      };
    });
    for (const lang of ["ru", "en"]) {
      await pg.goto(url + lang);
      await pg.evaluate(() => document.fonts.ready);
      for (const [width, height] of [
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
      ]) {
        await pg.setViewportSize({ width, height });
        const problems = await pg.evaluate(() => {
          resize();
          let issues = new Set();
          const r = (s) => document.querySelector(s).getBoundingClientRect();
          for (let j = 0; j <= 7; j++) {
            title(j);
            const t = r("#story");
            if (t.bottom > r("footer").top || t.top < r("header").bottom)
              issues.add("story " + j);
            if (r("#cta").right > r("#filmOpen").left) issues.add("cta");
            if (r(".tools").left < r("nav").right - 1 && r("nav").width)
              issues.add("nav");
            if (
              r(".flightControls").right > r(".track").left ||
              r(".track").right > r(".arrows").left
            )
              issues.add("track");
            if (
              r("#feature").right > innerWidth ||
              r("#filmOpen").right > innerWidth + 1
            )
              issues.add("offscreen " + j);
          }
          return [...issues];
        });
        if (problems.length) {
          errs.push([lang, width, height, problems]);
          if (lang === "ru")
            await pg.screenshot({
              path: path.join(out, "layout" + width + ".png"),
            });
        }
      }
    }

    await pg.close();
    assert.deepEqual(errs, []);
    console.log("Passed 22 viewport sizes × 2 locales × 8 chapters");
  } finally {
    server.close();
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
