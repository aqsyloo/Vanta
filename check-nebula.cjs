const { chromium } = require("playwright-core");
const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const server = http.createServer((req, res) => {
  const file = new URL(req.url, "http://localhost").pathname.slice(1);
  const type = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".png": "image/png",
  }[path.extname(file)];
  if (
    !type ||
    !/^[-a-z0-9.]+$/.test(file) ||
    !fs.existsSync(path.join(__dirname, "docs", file))
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader("Content-Type", type);
  fs.createReadStream(path.join(__dirname, "docs", file)).pipe(res);
});
(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base =
    process.argv[2] || "http://127.0.0.1:" + server.address().port + "/";
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const p = await browser.newPage({ reducedMotion: "reduce" });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()]);
    });
    for (const [width, height, lang] of [
      [1440, 900, "en"],
      [390, 844, "ru"],
      [320, 568, "en"],
      [667, 375, "ru"],
      [820, 1180, "en"],
    ]) {
      await p.setViewportSize({ width, height });
      await p.goto(base + "explore.html?lang=" + lang);
      await p.waitForSelector("#picker button");
      assert.equal(await p.locator("#picker button").count(), 9);
      assert.equal(await p.locator("#scenes button").count(), 45);
      await p.waitForTimeout(330);
      if ([1440, 390].includes(width))
        await p.screenshot({ path: "qa-system" + width + ".png" });
      await p.locator("#picker button").nth(3).click();
      await p.locator("#more").click();
      assert.equal(
        await p.locator("#where").innerText(),
        lang === "ru" ? "Земля" : "Earth",
      );
      await p.locator("#reset").click();
      const stats = await p.evaluate(async (full) => {
        let min = Infinity;
        const sceneButtons = Array.from(
          document.querySelectorAll("#scenes button"),
        );
        for (let button of full
          ? sceneButtons
          : [
              sceneButtons[1],
              sceneButtons[4],
              sceneButtons[8],
              sceneButtons[17],
            ]) {
          button.click();
          // Allow the ResizeObserver callback and the image decode to paint.
          await new Promise((resolve) => setTimeout(resolve, 135));
          for (let frame = 0; frame < 4; frame++)
            await new Promise((resolve) => requestAnimationFrame(resolve));
          const c = document.querySelector("#space canvas");
          const g = c.getContext("2d");
          const data = g.getImageData(0, 0, c.width, c.height).data;
          let ink = 0;
          for (let i = 0; i < data.length; i += 92)
            if (data[i] + data[i + 1] + data[i + 2] > 65) ink++;
          if (!ink) throw Error("Blank " + button.textContent);
          min = Math.min(min, ink);
        }
        return { min, scroll: document.documentElement.scrollWidth };
      }, width === 1440);
      assert(stats.scroll <= width);
      await p.locator("#motion").click();
      await p.locator("#picker button").nth(5).click();
      assert.equal(
        await p.locator("#where").innerText(),
        lang === "ru" ? "Юпитер" : "Jupiter",
      );
      console.log(width, stats);
      if (process.argv[2]) break;
    }
    if (!process.argv[2]) {
      // The desktop wallpaper uses the same engine as the gallery. Count real
      // canvas draws rather than relying on timer thresholds on a busy PC.
      const checks = await p.evaluate(async () => {
        const { universe } = await import("./space.js");
        const canvas = document.createElement("canvas");
        canvas.style.cssText = "width:400px;height:250px;position:fixed;top:0";
        document.body.append(canvas);
        const context = canvas.getContext("2d");
        const draw = context.drawImage.bind(context);
        let draws = 0;
        context.drawImage = (...args) => {
          draws++;
          draw(...args);
        };
        const frame = () =>
          new Promise((resolve) => requestAnimationFrame(resolve));
        const app = universe(canvas, {
          scene: 40,
          fps: 240,
          load: (k) => (k === 8 ? "jupiter.png" : "thumb" + k + ".webp"),
        });
        for (let i = 0; i < 10; i++) await frame();
        app.setPaused(true);
        await frame();
        const frozen = draws;
        for (let i = 0; i < 5; i++) await frame();
        const stopped = draws === frozen;
        app.setPaused(false);
        for (let i = 0; i < 4; i++) await frame();
        const resumed = draws > frozen;
        app.dispose();
        const end = draws;
        await frame();
        await frame();
        canvas.remove();
        return [frozen > 0, stopped, resumed, draws === end];
      });
      assert.deepEqual(checks, [true, true, true, true]);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.close());
