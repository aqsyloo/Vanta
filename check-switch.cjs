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

async function measure(size, guards = false) {
  assert(Number.isInteger(size) && size >= 10 && size <= 1000);
  const trackWake = guards || process.env.VANTA_IDLE==="1";
  let visibleFrame = 0;
  const report = trackWake ? `<script>
    function visible(){
      if(document.hidden)return;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(!document.hidden)fetch('/frame?at='+Date.now(),{cache:"no-store"});
      }));
    }
    document.addEventListener("visibilitychange", visible);
    visible();
  </script>` : "";
  const server = http.createServer((req, res) => {
    if(trackWake && req.url.startsWith('/frame?at=')){
      visibleFrame=Number(req.url.split('=')[1]);
      res.writeHead(204);res.end();return;
    }
    res.setHeader("Content-Type", "text/html");
    if (guards && req.url === "/1") {
      res.end(`<title>Page 1</title><form><input id="draft"></form>
      <script>
      // Use the browser editing pipeline, never call the guard bridge ourselves.
      setTimeout(() => {
        const input = document.getElementById("draft");
        input.addEventListener("input", e => {
          document.title = e.isTrusted ? "Edited page" : "Untrusted event";
        });
        input.focus();
        document.execCommand("insertText", false, "local test");
      }, 400);
      </script>`);
      return;
    }
    res.end(
      "<title>Page " +
        Number(req.url.slice(1)) +
        "</title><div style=height:3600px>Local test<video width=500 height=160></video></div>"+ (req.url === (guards ? "/2" : "/1") ? report : ""),
    );
  });
  const dir = mkdtempSync(path.join(os.tmpdir(), "vanta-switch-"));
  const profile = path.join(dir, process.env.LUMEN_EXE?(/-Beta\.exe$/i.test(process.env.LUMEN_EXE)?"VantaBrowser-LumenBeta":"VantaBrowser-LumenRC"):"VantaBrowser");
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
      onboard: true,
      seenBuild: process.env.VANTA_TEST_BUILD || require("node:fs").readFileSync(path.join(__dirname, "src/release.ts"),"utf8").match(/build = "([^"]+)"/)[1],
      updates: false,
      filters: false,
      limit: 8,
      restore: true,
      preload: false,
      ...(guards
        ? { gameHud: false, linkNexus: false, auto: false, gameTrim: true }
        : {}),
      session: Array.from({ length: size }, (_, i) => ({
        id: i + 1,
        space: 0,
        title: "Seed " + (i + 1),
        url: url + (i + 1),
      })),
    }),
  );
  const started = Date.now();
  const app = spawn(
    process.env.LUMEN_EXE || process.env.VANTA_TEST_EXE ||
      path.resolve(__dirname, process.env.CARGO_TARGET_DIR || "target", "release", "vanta.exe"),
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
    const startMs = Date.now() - started;
    p = page;
    const wait = (ms) => p.waitForTimeout(ms),
      title = (name) =>
        p
          .locator('[title="' + name + '"]')
          .first()
          .click();
    if (guards) {
      const lab = async () => {
        await title("VANTA Command");
        await p
          .getByRole("button", { name: "Performance Lab", exact: true })
          .first()
          .click();
      };
      const close = () => p.locator(".head button").first().click();
      await p.waitForFunction(() =>
        document.querySelector(".row.on")?.innerText.includes("Edited page"),
      );
      const select = async (n) => {
        await p
          .locator(".tabs .row")
          .nth(n - 1)
          .click();
        await p.waitForFunction(
          (n) =>
            document.querySelector(".row.on")?.innerText.includes("Page " + n),
          n,
        );
      };
      await select(2);
      await select(3);
      await title("Boost");
      await lab();
      await p
        .getByText(/Form and call protection\s*·\s*1/)
        .first()
        .waitFor();
      const job = (name) => p.locator(".job").filter({ hasText: name }).first();
      await job("Page 3")
        .getByText(/Active/)
        .first()
        .waitFor();
      await job("Page 2").getByText("Zz", { exact: true }).first().waitFor();
      assert(!/Zz/.test(await job("Edited page").innerText()));
      assert(!/Zz/.test(await job("Page 3").innerText()));
      await close();
      visibleFrame = 0;
      const startWake = Date.now();
      await select(2);
      for (let i = 0; i < 200 && visibleFrame < startWake; i++) await wait(25);
      assert(visibleFrame >= startWake, "Sleeping tab did not resume painting");
      console.log("Background page reported its second visible frame after wake");
      await p.locator(".tabs .row").first().click();
      const bar = p.locator("header input");
      await bar.fill(url + "9");
      await bar.press("Enter");
      await p.waitForFunction(() =>
        document.querySelector(".row.on")?.innerText.includes("Page 9"),
      );
      await lab();
      await p
        .getByText(/Form and call protection\s*·\s*0/)
        .first()
        .waitFor();
      await close();
      await title("Boost");
      const link = path.join(dir, "VantaNexusLink");
      mkdirSync(link, { recursive: true });
      const signal = (mode) =>
        writeFileSync(
          path.join(link, "nexus.json"),
          JSON.stringify({
            at: Math.floor(Date.now() / 1000),
            mode,
            boost: false,
            down: 12,
            up: 1,
            count: 2,
          }),
        );
      signal("eco");
      await title("VANTA Command");
      await p
        .getByRole("button", { name: "Gaming", exact: true })
        .first()
        .click();
      const gaming = p.locator(".game13");
      await gaming
        .locator("label")
        .filter({ hasText: "Nexus Link" })
        .locator("input")
        .check();
      await gaming
        .getByText(/Nexus Link.*Connected/)
        .first()
        .waitFor({ timeout: 9500 });
      const mode = gaming.locator("select");
      const status = (text) =>
        gaming.locator(".mast13").filter({ hasText: text }).waitFor();
      await status("IN GAME");
      await mode.selectOption("boost");
      await status("LAST SESSION");
      signal("boost");
      await status("IN GAME");
      await mode.selectOption("monitor");
      await status("LAST SESSION");
      console.log("Nexus Link simulated Eco, Boost and Monitor modes passed");
      console.log(
        "Editing, guard reset, background sleep and active tab protection passed",
      );
      return;
    }
    await wait(1500);
    await p.waitForFunction(() =>
      document.querySelector(".row.on")?.innerText.includes("Page 1"),
    );
    const shelf = p.locator(".shelfViewport");
    await p.locator('[data-action="tabs"]').click();
    await shelf.waitFor();
    assert.equal(
      await shelf
        .locator('[role="listitem"]')
        .first()
        .getAttribute("aria-setsize"),
      String(size),
    );
    assert((await shelf.locator("button").count()) < 50);
    await shelf.locator("button").first().press("End");
    await p.waitForSelector(
      '.shelfViewport button[data-pos="' + (size - 1) + '"]:focus',
    );
    await p.keyboard.press("Enter");
    await p.waitForFunction(
      (n) => document.querySelector("header input")?.value === n,
      url + size,
    );
    await p.locator('[data-action="tabs"]').click();
    await shelf.locator('button[data-pos="0"]').click();
    await p.waitForFunction(
      (n) => document.querySelector("header input")?.value === n,
      url + 1,
    );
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
    const runs=process.env.VANTA_STRESS==="1"?5000:120;
    let results = await p.evaluate(async (runs) => {
      let ts = [],
        f = [],
        rows = Array.from(document.querySelectorAll(".tabs .row"));
      for (let i = 0; i < runs + 8; i++) {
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
          (arr[runs / 2-1] + arr[runs / 2]) / 2,
          arr[Math.ceil(.95*runs)-1],
          arr[Math.ceil(.99*runs)-1],
          arr.at(-1),
          arr.filter((t) => t > 16.67).length,
        ].map((x) => +x.toFixed(2));
      }
      return [stats(ts), stats(f)];
    },runs);
    console.log(
      size + " session, 8 warm UI and frame median,p95,p99,max,>16.67",
      results,
    );

    if (process.env.VANTA_MEASURE) {
      const sampleMemory=()=>{
      const sample = require("node:child_process").execFileSync("powershell.exe", ["-NoProfile", "-Command", `$p=Get-Process -Id ${app.pid};$list=Get-CimInstance Win32_Process; $ids=@($p.Id);for($level=0;$level -lt 5;$level++){ $ids+=@($list | Where-Object {$_.ParentProcessId -in $ids -and $_.ProcessId -notin $ids}|ForEach-Object {$_.ProcessId}) };$p.PrivateMemorySize64;($list | Where-Object {$_.ProcessId -in $ids} |Measure-Object -Property PrivatePageCount -Sum).Sum`], { windowsHide:true, timeout:15000 }).toString().trim().split(/\s+/).map(v=>+(v/1048576).toFixed(2));
      assert(sample[1]>0);
      console.log({ startMs, hostMiB: sample[0], treeMiB: sample[1] });
      };
      sampleMemory();
      if(process.env.VANTA_IDLE==="1"){
        await delay(202000);
        console.log("Idle 202s");
        sampleMemory();
        visibleFrame=0;
        const click=await p.locator(".tabs .row").first().evaluate(el=>{
          const t=Date.now();el.click();return t;
        });
        await p.waitForFunction(base=>document.querySelector("header input").value===base+"1",url);
        for(let i=0;i<200 && visibleFrame<click;i++)await delay(25);
        assert(visibleFrame>=click,"No content frame after wake");
        console.log("Wake OK, click to second visible content rAF (ms)", visibleFrame-click);
      }
    }
    if (size<16) return;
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
  if (process.argv[2] === "guards") return measure(100, true);
  for (const n of process.argv.length > 2
    ? process.argv.slice(2).map(Number)
    : [100, 500, 1000])
    await measure(n);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
