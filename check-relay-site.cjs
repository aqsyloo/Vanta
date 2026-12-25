const fs = require("node:fs"),
  path = require("node:path");
const { chromium } = require("playwright-core"),
  http = require("http"),
  assert = require("node:assert/strict");
const root = path.resolve("docs"),
  out = path.resolve("../VANTA-Relay/Site/Preview");
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((req, res) => {
  let f = path.join(root, new URL(req.url, "http://127.0.0.1/").pathname);
  if (
    !f.startsWith(root + path.sep) ||
    !fs.existsSync(f) ||
    !fs.statSync(f).isFile()
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  const ext = f.split(".").at(-1);
  res.setHeader(
    "Content-type",
    {
      html: "text/html; charset=utf-8",
      css: "text/css; charset=utf-8",
      js: "application/javascript; charset=utf-8",
      svg: "image/svg+xml",
    }[ext] || "image/" + ext,
  );
  fs.createReadStream(f).pipe(res);
});
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  let browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const base = "http://127.0.0.1:" + server.address().port + "/";
    const failed = [];
    for (const [width, height, lang] of [
      [1440, 900, "en"],
      [390, 844, "ru"],
      [320, 568, "ru"],
      [1055, 720, "ru"],
      [820, 1180, "en"],
      [768, 1024, "ru"],
      [915, 400, "ru"],
      [1920, 1080, "en"],
      [620, 950, "en"],
      [621, 950, "ru"],
      [1366, 768, "ru"],
      [1140, 700, "ru"],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        reducedMotion: width < 1200 ? "reduce" : "no-preference",
        hasTouch: width < 1024,
      });
      p.setDefaultTimeout(5000);
      p.on("pageerror", (e) => failed.push([width, e.message]));
      p.on("response", (r) => {
        if (r.status() >= 400) failed.push(r.url());
      });
      await p.route("**/*", (route) =>
        route.request().url().startsWith(base)
          ? route.continue()
          : route.abort(),
      );
      await p.goto(base + "relay.html?lang=" + lang);
      const capture = async (label) => {
        if (![1440, 390, 320, 1055, 621, 1366].includes(width)) return;
        await p.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .map((anim) => anim.finished.catch(() => {})),
          ),
        );
        await p.screenshot({
          path: path.join(out, "relay-" + label + "-" + width + ".png"),
          fullPage: true,
        });
      };
      const check = async (name) => {
        const anomalies = await p.evaluate(() => {
          const issues = [],
            q = (x) => document.querySelector(x),
            b = (x) => q(x).getBoundingClientRect(),
            width = document.documentElement.clientWidth;
          if (document.documentElement.scrollWidth > width + 1)
            issues.push("body");
          for (const n of document.querySelectorAll(
            "button, #pairing, #selection, #panel, .actions, #hint, .mobile, #branches small, th, td",
          )) {
            const r = n.getBoundingClientRect();
            if (!r.width) continue;
            if (
              n.scrollWidth > n.clientWidth + 2 ||
              r.left < -0.1 ||
              r.right > width + 1
            )
              issues.push(n.id || n.className || n.tagName);
            if (
              n.closest("#desktop") &&
              (r.top < b("#desktop").top - 0.1 ||
                r.bottom > b("#desktop").bottom + 1)
            )
              issues.push("clipped laptop " + n.id);
          }
          if (
            b("#phone").width &&
            (b("#phoneNote").bottom > b(".mobile").bottom - 8 ||
              b("#mobileTitle").top < b(".island").bottom)
          )
            issues.push("phone");
          return issues;
        });
        if (anomalies.length) failed.push([width, name, anomalies]);
      };
      assert(await p.locator("#proceed").isDisabled());
      await check("start");
      await capture("home");
      const click = async (selector) =>
        width < 1024 ? p.tap(selector) : p.click(selector);
      await click("#branches button:first-child");
      assert(await p.locator("#proceed").isEnabled());
      await click("#proceed");
      await check("code");
      await capture("code");
      assert(await p.locator("#qr").isVisible());
      await p.keyboard.press("Escape");
      assert(await p.locator("#proceed").isDisabled());
      await click("#branches button:last-child");
      await click("#proceed");
      await click("#proceed");
      assert.equal(await p.locator("#incoming div").count(), 2);
      await click("#cancel");
      assert(await p.locator("#proceed").isDisabled());
      await click("#branches button:first-child");
      await click("#proceed");
      await click("#proceed");
      await check("review");
      await p.evaluate(() =>
        document.getAnimations().forEach((a) => a.finish()),
      );
      assert.equal(
        await p
          .locator("#pairing")
          .evaluate((el) => getComputedStyle(el).opacity),
        "1",
      );
      await capture("review");
      assert.equal(await p.locator("#incoming div").count(), 3);
      await click("#lang");
      assert.equal(
        await p.locator("html").getAttribute("lang"),
        lang === "ru" ? "en" : "ru",
      );
      assert.equal(await p.locator("#incoming div").count(), 3);
      await click("#lang");
      await click("#proceed");
      await click("#incoming button:last-child");
      await check("done");
      await capture("done");
      assert.equal(
        await p.locator("#phoneNote").textContent(),
        "atlas.example/weather",
      );
      await click("#proceed");
      assert(await p.locator("#proceed").isDisabled());
      const rows = await p.evaluate(() => window.relayBench.rows.length);
      assert.equal(await p.locator("#timings tbody tr").count(), rows);
      if (rows) assert(await p.locator("#timings").isVisible());
      // Visit real links from the demo. Downloads remain disabled in the audit.
      if (width === 1440 || width === 390) {
        await click("#get");
        await p.waitForURL(
          base + (lang === "ru" ? "download-ru" : "download") + ".html#install",
        );
        const downloads = await p
          .locator("#install .files a[href*='/releases/download/']")
          .evaluateAll((nodes) => nodes.map((el) => el.href));
        assert.equal(downloads.length, 4);
        for (const link of downloads)
          assert(link.includes("/releases/download/v1.15.0/"));
        await click("#try a[href^='relay.html']");
        await p.waitForURL(
          base + "relay.html" + (lang === "ru" ? "?lang=ru" : ""),
        );
        assert.equal(await p.locator("html").getAttribute("lang"), lang);
        await click("footer a[href*='mirage.html']");
        await p.waitForSelector("#branches,#branch");
        assert.equal(await p.locator("html").getAttribute("lang"), lang);
      }
      await p.close();
    }
    console.log("Demo issues", JSON.stringify(failed));
    assert.deepEqual(failed, []);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
