// Exercise site changes in an isolated profile, with no network beyond the local site.
const { chromium } = require("playwright-core");
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
const assert = require("node:assert/strict");
const root = path.resolve("docs"),
  out = path.resolve(process.env.GLIDE_QA_DIR || "../VANTA-Glide/Site/Preview");
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const file = path.resolve(root, "." + url.pathname);
  if (
    !file.startsWith(root + path.sep) ||
    !fs.existsSync(file) ||
    !fs.statSync(file).isFile()
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  const ext = path.extname(file).slice(1);
  res.setHeader(
    "Content-type",
    {
      html: "text/html; charset=utf-8",
      css: "text/css",
      js: "text/javascript",
      svg: "image/svg+xml",
      mp4: "video/mp4",
      vtt: "text/vtt",
      jpg: "image/jpeg",
    }[ext] || "image/" + ext,
  );
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const issues = [];
  const screens = [
    [1440, 900],
    [390, 844],
    [320, 568],
    [375, 667],
    [412, 915],
    [667, 375],
    [844, 390],
    [980, 700],
    [981, 700],
    [1000, 680],
    [1151, 700],
    [1366, 768],
    [1920, 1080],
    [1920, 780],
    [1152, 500],
    [2560, 1080],
    [768, 1024],
    [820, 1180],
    [1024, 1366],
  ];
  if (process.argv.includes("--quick")) screens.length = 2;
  try {
    for (const [width, height] of screens) {
      const touch = width < 981;
      const p = await browser.newPage({
        viewport: { width, height },
        hasTouch: touch,
        reducedMotion: touch ? "reduce" : "no-preference",
      });
      p.setDefaultTimeout(5500);
      p.on("pageerror", (e) => issues.push([width, e.message]));
      p.on("response", (r) => {
        if (r.status() >= 400) issues.push([width, r.status(), r.url()]);
      });
      await p.route("**/*", (route) =>
        route.request().url().startsWith(base)
          ? route.continue()
          : route.abort(),
      );
      await p.goto(base + "glide.html" + (touch ? "?lang=ru" : ""));
      const inspect = async (name) => {
        await p.evaluate(() => document.fonts.ready);
        const defects = await p.evaluate(() => {
          const result = [];
          const width = document.documentElement.clientWidth;
          if (document.documentElement.scrollWidth > width + 1)
            result.push("document");
          const rect = (q) => document.querySelector(q).getBoundingClientRect();
          if (rect(".note").bottom > rect(".hero").bottom)
            result.push("clipped preview caption");
          if (
            rect("#chooser").width > 0 &&
            rect("#choices").bottom > rect(".dock").top
          )
            result.push("chooser covers dock");
          for (const node of document.querySelectorAll(
            "button,a,th,td,#lead,#effect,#shelf,.window,.options,.address,#finishes,#chooser,#choices",
          )) {
            const rect = node.getBoundingClientRect();
            if (!rect.width) continue;
            if (
              rect.left < -0.1 ||
              rect.right > width + 0.1 ||
              node.scrollWidth > node.clientWidth + 2
            )
              result.push([
                node.id || node.className || node.innerText.slice(0, 18),
                Math.round(rect.left),
                Math.round(rect.right),
                node.scrollWidth,
                node.clientWidth,
              ]);
          }
          return result;
        });
        if (defects.length) issues.push([width, name, defects]);
      };
      async function shot(key) {
        if (![1440, 390, 320, 981, 1366, 768].includes(width)) return;
        await p.waitForTimeout(495);
        await p.screenshot({
          path: path.join(out, "glide-" + width + "-" + key + ".png"),
          fullPage: key === "metrics",
        });
      }
      await inspect("initial");
      await shot("crystal");
      await p.locator("[data-material=frost] i").click();
      assert.equal(
        await p.locator("#device").getAttribute("data-material"),
        "frost",
      );
      await p.locator("#shelf button").nth(2).click();
      await p.mouse.move(1, 1);
      await shot("frost");
      await p.locator("#switch").click();
      await inspect("switch");
      await shot("switch");
      await p.keyboard.press("ArrowRight");
      await p.keyboard.press("Escape");
      assert(await p.locator("#chooser").isHidden());
      assert.equal(await p.locator("#switch:focus").count(), 1);
      await p.locator("#switch").click();
      assert.equal(
        await p.locator("#choices button:nth-child(2):focus").count(),
        1,
      );
      await p.keyboard.press("Enter");
      assert.equal(
        await p.locator("#shelf button").first().getAttribute("aria-pressed"),
        "true",
      );
      await p.locator("#finishes button").last().click();
      await p.locator("#shelf button").nth(1).click();
      await p.mouse.move(1, 1);
      await p.locator("#lang").click();
      assert.equal(
        await p.locator("html").getAttribute("lang"),
        touch ? "en" : "ru",
      );
      assert.equal(
        await p.locator("#device").getAttribute("data-material"),
        "obsidian",
      );
      await inspect("language");
      await p.locator("#dock-switch").click();
      await p.keyboard.press("Escape");
      assert.equal(await p.locator("#dock-switch:focus").count(), 1);
      assert.equal(
        await p.locator("#dock-get").getAttribute("href"),
        await p.locator("#get").getAttribute("href"),
      );
      assert.equal(
        await p.locator("#dock-gallery").getAttribute("href"),
        await p.locator("footer [href*=explore]").getAttribute("href"),
      );
      await shot("obsidian");
      await p.emulateMedia({ reducedMotion: "reduce" });
      assert.equal(
        await p
          .locator("#device")
          .evaluate((el) => getComputedStyle(el).transform),
        "none",
      );
      if (await p.locator("#timings .numbers").isVisible()) {
        assert.equal(await p.locator("tbody tr").count(), 3);
        const trial = await p.evaluate(() => window.glideBench);
        for (const column of [1, 2]) {
          if (column === 2) await p.locator("[data-metric=p95]").click();
          const rendered = await p
            .locator("tbody tr")
            .evaluateAll((rows) =>
              rows.map((row) =>
                Array.from(row.cells, (cell) =>
                  parseFloat(cell.textContent.replace(",", ".")),
                ),
              ),
            );
          assert.deepEqual(
            rendered,
            trial.rows.map((row) => {
              const relay = row[column],
                glide = row[column + 2];
              return [row[0], relay, glide, +(glide - relay).toFixed(2)];
            }),
          );
          await inspect("timings");
        }
        await shot("metrics");
      } else {
        assert(
          process.argv.includes("--preview"),
          "Missing Glide measurements",
        );
      }
      if ([1440, 390].includes(width) && !process.argv.includes("--preview")) {
        await p.locator("#get").click();
        await p.waitForURL(/download(-ru)?\.html#install/);
        const links = await p
          .locator("#install .files a")
          .evaluateAll((nodes) => nodes.map((el) => el.href));
        assert.equal(links.length, 4);
        for (const href of links)
          assert(href.includes("/releases/download/v1.16.0/"));
        assert.deepEqual(
          await p
            .locator("button[data-src]")
            .evaluateAll((buttons) =>
              buttons.slice(0, 2).map((button) => button.dataset.src),
            ),
          ["windows", "switch"].map(
            (name) => "glide-" + name + (touch ? "" : "-ru") + ".png",
          ),
        );
        await p.locator("button[data-src]").first().focus();
        await p.keyboard.press("ArrowLeft");
        await p.waitForSelector(
          "button[data-src]:last-child[aria-pressed=true]",
        );
        await p.locator("button[data-scene]").first().focus();
        await p.keyboard.press("End");
        await p.waitForSelector(
          "button[data-scene]:last-child[aria-pressed=true]",
        );
        assert.equal(
          await p
            .locator("button[data-src]:last-child[aria-pressed=true]")
            .count(),
          1,
        );
        await p.locator("#try a[href^='glide.html']").click();
        await p.waitForURL(/glide\.html/);
        await p.locator("footer a[href*='explore.html']").click();
        await p.waitForSelector("#scenes button");
        assert.equal(await p.locator("#scenes button").count(), 62);
        await p.locator("#scenes button").last().click();
        await p.waitForSelector("#scenes button:last-child[aria-pressed=true]");
        await p
          .locator("#space canvas")
          .evaluate((node) => (node.dataset.qa = "current"));
        await p.locator("#motion").click();
        assert.equal(
          await p.locator("#space canvas[data-qa=current]").count(),
          1,
        );
        await p.goto(base + "history.html");
        await p.waitForSelector("#versions a:first-child");
        assert(
          (
            await p.locator("#versions a:first-child").getAttribute("href")
          ).endsWith("/v1.16.0"),
        );
        await p.locator("#other").click();
        await p.waitForSelector("#scene16");
        assert.equal(await p.locator("#scene16 option").count(), 62);
        await p.locator("#scene16").selectOption("62");
        if (!process.argv.includes("--without-film")) {
          await p.locator("#film").click();
          await p.locator("#cinema").click();
          await p.locator("#home").click();
          assert.equal(
            await p.locator("#cinema").getAttribute("aria-pressed"),
            "false",
          );
        }
        const locale = touch ? "" : "?lang=ru";
        await p.goto(base + "index.html" + locale + "#performance");
        await p.locator(".get").click();
        assert.deepEqual(
          await p
            .locator("#downloads .versions a")
            .evaluateAll((nodes) => nodes.map((node) => node.href).sort()),
          links.sort(),
        );
        await p.keyboard.press("Escape");
        await p.locator("#cta").click();
        await p.waitForURL(base + "glide.html" + locale + "#timings");
        await p.waitForFunction(
          () =>
            document.querySelector("tbody").getBoundingClientRect().top <
            innerHeight,
        );
        assert.equal(
          await p.locator("[data-metric=median]").getAttribute("aria-pressed"),
          "true",
        );
      }
      await p.close();
    }
    console.log("Glide site", screens.length, "sizes", JSON.stringify(issues));
    assert.deepEqual(issues, []);
  } finally {
    await browser.close();
  }
})()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => server.close());
