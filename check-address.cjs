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

async function measure() {
  const server = http.createServer((req, res) =>
    res.end("<title>Local page</title>"),
  );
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
      onboard: true,
      seenBuild: require("node:fs")
        .readFileSync("src/release.ts", "utf8")
        .match(/build = "([^"]+)"/)[1],
      scene: 19,
      lang: process.argv[2] || "ru",
      auto: false,
      updates: false,
      filters: false,
      limit: 8,
      restore: true,
      preload: false,
      session: Array.from({ length: 3 }, (_, i) => ({
        id: i + 1,
        space: 0,
        title: ["Design notes", "Studio", "Music"][i],
        url: url + (i + 1),
      })),
    }),
  );
  const app = spawn(
    path.resolve(
      __dirname,
      process.env.CARGO_TARGET_DIR || "target",
      "release",
      "vanta.exe",
    ),
    [],
    {
      windowsHide: true,
      env: {
        ...process.env,
        LOCALAPPDATA: dir,
        WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
          "--remote-debugging-port=" +
          port +
          " --force-device-scale-factor=" +
          (process.env.SCALE || 1),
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

    const top = p.locator("header input"),
      home = p.locator(".searchA input").first();
    await p.evaluate(() => {
      window.changes = [];
      for (const t of ["focusin", "focusout", "select"])
        document.addEventListener(t, (e) => {
          if (e.target instanceof HTMLInputElement)
            changes.push(
              t + ":" + (e.target.closest("header") ? "url" : "home"),
            );
        });
    });
    await p.locator(".new").click();
    await wait(250);
    await home.fill("vanta one");
    await home.evaluate((e) => e.setSelectionRange(2, 5));
    await wait(330);
    const state = async () =>
      p.evaluate(() => [
        changes.splice(0),
        ...["header input", ".searchA input"].map((s) => {
          let e = document.querySelector(s);
          return e
            ? [
                e === document.activeElement,
                e.value,
                e.selectionStart,
                e.selectionEnd,
                getComputedStyle(e).outlineStyle,
                e.getBoundingClientRect().y,
                e.getBoundingClientRect().x,
              ]
            : null;
        }),
      ]);
    const a1 = await state();
    console.log("home", a1);
    assert.deepEqual(a1[2].slice(0, 5), [true, "vanta one", 2, 5, "none"]);
    await p.keyboard.press("Control+l");
    await wait(300);
    const a2 = await state();
    console.log("ctrl", a2);
    assert.ok(a2[1][0]);
    assert.deepEqual(a1[1].slice(5), a2[1].slice(5));
    await top.fill("typed url");
    await top.evaluate((e) => e.setSelectionRange(2, 5));
    await wait(340);
    assert.deepEqual((await state())[1].slice(0, 4), [true, "typed url", 2, 5]);
    await p.keyboard.press("Escape");
    await wait(130);
    await p.locator(".new").click();
    await wait(290);
    const a3 = await state();
    console.log("new", a3);
    assert.equal(a3[2][1], "");
    assert.ok(a3[1][0]);
    await home.fill("search");
    await p.evaluate(() => {
      window.receive({ op: "select" });
    });
    await wait(100);
    const a4 = await state();
    console.log("stale", a4);
    assert.ok(a4[2][0]);
    const rows = p.locator(".tabs .row");
    assert.ok((await rows.count()) >= 5);
    for (let n = 0; n < 6; n++) {
      await rows.nth(3 + (n % 2)).evaluate((e) => e.click());
      await home.fill("search " + n);
      await home.evaluate((e) => e.setSelectionRange(1, 4));
      await p.evaluate(() => window.receive({ op: "select" }));
      await wait(35);
      const current = await state();
      assert.deepEqual(current[2].slice(0, 5), [
        true,
        "search " + n,
        1,
        4,
        "none",
      ]);
      assert.deepEqual(current[1].slice(5), a1[1].slice(5));
    }
    await wait(420);
    assert.deepEqual((await state())[2].slice(0, 4), [true, "search 5", 1, 4]);
    if (process.env.VANTA_FOCUS_SHOT)
      await p.screenshot({ path: process.env.VANTA_FOCUS_SHOT });
    await p.keyboard.press("Control+k");
    assert.ok((await state())[1][0]);
    console.log("Rapid switch selection OK");
    await rows.first().click();
    await p.waitForFunction(
      (base) => document.querySelector("header input").value === base + "1",
      url,
    );
    await wait(340);
    const beforeClick = await state();
    assert.deepEqual(
      beforeClick[1].slice(5),
      a1[1].slice(5),
      "address origin changed between search and HTTP",
    );
    await top.evaluate((e) => {
      window.positions = [];
      const sample = () => {
        const b = e.getBoundingClientRect();
        positions.push([b.x, b.y, b.width]);
        if (positions.length < 90) requestAnimationFrame(sample);
      };
      sample();
    });
    await top.click();
    await wait(120);
    const first = await state();
    console.log("Address click", beforeClick[1], first[1]);
    assert.deepEqual(first[1].slice(0, 4), [
      true,
      url + "1",
      0,
      url.length + 1,
    ]);
    await top.evaluate((e) => e.setSelectionRange(3, 8));
    await p.evaluate(() => window.receive({ op: "select" }));
    await wait(420);
    assert.deepEqual((await state())[1].slice(0, 4), [true, url + "1", 3, 8]);
    await p.keyboard.press("Control+l");
    assert.deepEqual((await state())[1].slice(0, 4), [
      true,
      url + "1",
      0,
      url.length + 1,
    ]);
    const positions = await p.evaluate(() =>
      Array.from(new Set(positions.map(JSON.stringify))),
    );
    console.log("Positions during focus", positions.slice(0, 5));
    assert.equal(positions.length, 1);
    console.log("Address selection OK");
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
measure().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
