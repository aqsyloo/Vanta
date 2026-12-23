// Windows-only UI timing check. Run after cargo build --release with
// playwright-core installed. Every run creates a dedicated profile.
const { chromium } = require("playwright-core");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { mkdtempSync, mkdirSync, writeFileSync } = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");
const { setTimeout: delay } = require("node:timers/promises");

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

async function measure(size) {
  assert(Number.isInteger(size) && size >= 100 && size <= 1000);
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end(
      "<title>Page " +
        Number(req.url.slice(1)) +
        "</title><div style=height:3600px>Local test<video width=500 height=160></video></div>",
    );
  });
  const dir = mkdtempSync(path.join(os.tmpdir(), "vanta-switch-"));
  const profile = path.join(dir, "VantaBrowser");
  mkdirSync(profile);
  const url = "http://127.0.0.1:" + (await listen(server)) + "/";
  server.unref();
  const probe = http.createServer();
  const port = await listen(probe);
  await new Promise((resolve) => probe.close(resolve));
  writeFileSync(
    path.join(profile, "library.json"),
    JSON.stringify({
      lang: "en",
      updates: false,
      filters: false,
      limit: 8,
      restore: true,
      preload: false,
      session: Array.from({ length: size }, (_, i) => ({
        id: i + 1,
        space: 0,
        title: "Seed " + (i + 1),
        url: url + (i + 1),
      })),
    }),
  );
  const app = spawn(
    path.join(__dirname, "target", "release", "vanta.exe"),
    [],
    {
      windowsHide: true,
      env: {
        ...process.env,
        LOCALAPPDATA: dir,
        WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
          "--remote-debugging-port=" + port,
      },
    },
  );
  const closed = new Promise((resolve) => app.once("exit", resolve));
  let browser, p;
  try {
    await once(app, "spawn");
    for (let i = 0; i < 35 && !browser; i++) {
      try {
        browser = await chromium.connectOverCDP("http://127.0.0.1:" + port, {
          timeout: 1500,
        });
      } catch {
        await delay(300);
      }
    }
    assert(browser, "Test app failed to start");
    const page = browser.contexts()[0].pages()[0];
    page.setDefaultTimeout(7500);
    await page.waitForFunction(
      (url) => document.querySelector("header input")?.value === url + "1",
      url,
    );
    p = page;
    const wait = (ms) => p.waitForTimeout(ms),
      title = (name) =>
        p
          .locator('[title="' + name + '"]')
          .first()
          .click();
    await wait(1500);
    await p.waitForFunction(() =>
      document.querySelector(".row.on")?.innerText.includes("Page 1"),
    );
    await title("VANTA Infinity");
    assert.equal(await p.locator(".list8>button").count(), size);
    let field = p.locator(".search8 input");
    await field.fill("seed " + size);
    await field.press("Enter");
    await p.waitForFunction(
      (num) =>
        document.querySelector(".row.on")?.innerText.includes("Page " + num),
      size,
    );
    await title("Previous tabs");
    await wait(800);
    await title("Next tabs");
    await wait(800);
    await title("VANTA Infinity");
    await field.fill(url + "1");
    await field.press("Enter");
    await wait(400);
    for (let i = 1; i <= 8; i++) {
      await p
        .locator(".tabs .row")
        .nth(i - 1)
        .click();
      await p.waitForFunction(
        (i) =>
          document.querySelector(".row.on")?.innerText.includes("Page " + i),
        i,
      );
      await wait(120);
    }
    let results = await p.evaluate(async () => {
      let ts = [],
        f = [],
        rows = Array.from(document.querySelectorAll(".tabs .row"));
      for (let i = 0; i < 128; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        let start = performance.now();
        const el = rows[i % 8];
        el.click();
        await Promise.resolve();
        if (!el.classList.contains("on")) throw Error("wrong tab");
        const end = performance.now();
        await new Promise((r) => requestAnimationFrame(r));
        if (i >= 8) {
          ts.push(end - start);
          f.push(performance.now() - start);
        }
      }
      function stats(arr) {
        arr.sort((a, b) => a - b);
        return [
          (arr[59] + arr[60]) / 2,
          arr[113],
          arr[118],
          arr.at(-1),
          arr.filter((t) => t > 16.67).length,
        ].map((x) => +x.toFixed(2));
      }
      return [stats(ts), stats(f)];
    });
    console.log(
      size + " session, 8 warm UI and frame median,p95,p99,max,>16.67",
      results,
    );

    // Switch past the visible part of the strip, then close a background tab.
    await p
      .locator(".tabs .row")
      .nth(15)
      .evaluate((el) => el.click());
    await p.waitForFunction((base) => {
      const row = document.querySelector(".tabs .row.on");
      const parent = row.parentElement.getBoundingClientRect(),
        box = row.getBoundingClientRect();
      return (
        document.querySelector("header input").value === base + "16" &&
        box.left >= parent.left - 1 &&
        box.right <= parent.right + 1
      );
    }, url);
    await p
      .locator(".tabs .row")
      .first()
      .locator("button")
      .evaluate((el) => el.click());
    assert.equal(await p.locator("header input").inputValue(), url + "16");
  } finally {
    if (p)
      await p
        .locator(".win button")
        .last()
        .click({ timeout: 1500 })
        .catch(() => {});
    if (browser) await browser.close().catch(() => {});
    server.closeAllConnections();
    server.close();
    if (app.exitCode === null && app.pid) {
      await Promise.race([closed, delay(3000, undefined, { ref: false })]);
      if (app.exitCode === null) app.kill();
    }
    console.log("Test profile", dir);
  }
}
(async () => {
  for (const n of process.argv.length > 2
    ? process.argv.slice(2).map(Number)
    : [100, 500, 1000])
    await measure(n);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
