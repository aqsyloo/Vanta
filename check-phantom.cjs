// Windows-only WebView2 regression check with isolated profile and local silent media.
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

async function check() {
  // A local 10-second, 8 kHz, unsigned PCM sample. No codecs or external media required.
  const wave = Buffer.alloc(80044, 128);
  wave.write("RIFF", 0);
  wave.writeUInt32LE(wave.length - 8, 4);
  wave.write("WAVEfmt ", 8);
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(8000, 24);
  wave.writeUInt32LE(8000, 28);
  wave.writeUInt16LE(1, 32);
  wave.writeUInt16LE(8, 34);
  wave.write("data", 36);
  wave.writeUInt32LE(wave.length - 44, 40);
  const server = http.createServer((req, res) => {
    if (req.url === "/tone.wav") {
      res.writeHead(200, {
        "Content-Type": "audio/wav",
        "Content-Length": wave.length,
      });
      res.end(wave);
      return;
    }
    if (!/^\/[123]$/.test(req.url)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const n = Number(req.url.slice(1));
    res.setHeader("Content-Type", "text/html");
    res.end(
      "<title>Page " +
        n +
        '</title><audio src="/tone.wav" preload="auto" muted loop playsinline controls autoplay></audio><script>navigator.mediaSession.metadata=new MediaMetadata({title:"Polar drift ' +
        n +
        '",artist:"VANTA"});</script>',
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
      seenBuild: "1.4.0",
      onboard: true,
      lang: "en",
      auto: false,
      updates: false,
      filters: false,
      limit: 8,
      restore: true,
      preload: false,
      session: Array.from({ length: 3 }, (_, i) => ({
        id: i + 1,
        space: 0,
        folder: i > 0 ? "Orbit" : "",
        title: ["Design notes", "Studio", "Music"][i],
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

    const menu = () => title("VANTA Command"),
      run = async (query) => {
        await menu();
        await p.locator(".omni input").fill(query);
        await p.locator(".omni input").press("Enter");
        await wait(220);
      };
    p.on("pageerror", (e) => console.log("error", e));

    let errs = [];
    p.on("pageerror", (e) => errs.push(e.message));

    await wait(800);
    await p.locator(".tabs .row").nth(1).click();
    await wait(1050);
    await p.evaluate(() => {
      window.confirm = (m) => {
        window.prompt14 = m;
        return true;
      };
    });
    const address = p.locator("header input").first();
    await address.focus();
    await address.fill(url + "1");
    await address.press("Enter");
    await p.waitForFunction(() => window.prompt14);
    assert(await p.evaluate(() => window.prompt14?.includes("Already open")));
    assert.equal(await p.locator(".tabs .row").count(), 3);
    assert.equal(await address.inputValue(), url + "1");
    console.log("Duplicate switched to original");
    await run("media");
    const rows = p.locator("article .entry");
    assert.equal(await rows.count(), 2);
    for (let i = 0; i < 2; i++) {
      await rows.nth(i).locator("button").nth(2).click();
      await wait(1100);
    }
    const picker = p.getByLabel("Source", { exact: true });
    await picker.waitFor({ timeout: 3000 });
    const options = await picker.locator("option").allTextContents();
    console.log("Sources", options);
    assert.equal(new Set(options).size, 2);
    for (let i = 0; i < 2; i++) {
      await picker.selectOption({ index: i });
      await wait(450);
      assert(
        (await p.locator(".song14").innerText()).includes(options[i].trim()),
      );
      assert.equal(await p.getByLabel("Source volume").inputValue(), "100");
      if (i === 0) await p.getByLabel("Source volume").press("Home");
    }
    await picker.selectOption({ index: 0 });
    assert.equal(await p.getByLabel("Source volume").inputValue(), "0");
    assert.equal(await p.locator(".playhead14").count(), 1);
    assert.deepEqual(errs, []);
    console.log("Independent source volume and playhead passed");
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
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
