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

// Run with node check-address.cjs --native on an interactive Windows desktop.
async function nativeAddress(p, app, dir, url, requests) {
  const { execFileSync } = require("node:child_process");
  const probe = path.join(dir, "AddressInput.exe");
  const compiler = path.join(
    process.env.SystemRoot,
    "Microsoft.NET/Framework64/v4.0.30319/csc.exe",
  );
  execFileSync(
    compiler,
    [
      "/nologo",
      "/platform:x64",
      "/out:" + probe,
      path.join(__dirname, "check-address-input.cs"),
    ],
    { windowsHide: true },
  );
  const input = p.locator("header input");
  const cdp = await p.context().newCDPSession(p);
  // Playwright otherwise reports a focused shell while the site owns the keyboard.
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: false });
  const dpi = await p.evaluate(() => devicePixelRatio);
  const drive = async (action, ...coords) => {
    execFileSync(
      probe,
      [
        String(app.pid),
        action,
        ...coords.map((v) =>
          typeof v === "number" ? String(Math.round(v * dpi)) : v,
        ),
      ],
      { windowsHide: true },
    );
    await p.waitForTimeout(300);
  };
  const state = () =>
    input.evaluate((e) => [
      document.hasFocus() && document.activeElement === e,
      e.value,
      e.selectionStart,
      e.selectionEnd,
    ]);
  const address = url + "arrived";
  await p.waitForTimeout(700);
  await drive("page", 45, 45);
  await p.waitForFunction(
    (value) => document.querySelector("header input").value === value,
    address,
  );
  await p.waitForTimeout(500);
  assert(requests.includes("/arrived"));
  assert.equal(
    await p.evaluate(() => document.hasFocus()),
    false,
    "Site must own native focus before the click",
  );
  const box = await input.boundingBox(),
    x = box.x + 46,
    y = box.y + box.height / 2;
  await drive("shell", x, y);
  assert.deepEqual(
    await state(),
    [true, address, 0, address.length],
    "First click must retain focus and select the URL",
  );
  await drive("shell", x + 26, y);
  const [focused, value, a, b] = await state();
  assert.ok(
    focused && a === b && a > 0 && a < value.length,
    "Second click places the caret",
  );
  await drive("page", 45, 45);
  await p.waitForFunction(() => !document.hasFocus());
  await drive("shell", x, y, x + 87);
  const [editing, original, start, end] = await state();
  assert.ok(
    editing && start > 0 && end > start && end < original.length,
    "First drag must anchor at the pressed character",
  );
  if (process.env.VANTA_FOCUS_SHOT)
    await p.screenshot({
      path: process.env.VANTA_FOCUS_SHOT,
      clip: {
        x: 0,
        y: 0,
        width: await p.evaluate(() => innerWidth),
        height: 106,
      },
    });
  await drive("type", "abc");
  const expected = original.slice(0, start) + "abc" + original.slice(end);
  assert.deepEqual(await state(), [true, expected, start + 3, start + 3]);
  await drive("type", "Escape");
  await p.waitForFunction(
    (value) =>
      document.querySelector("header input").value === value &&
      !document.hasFocus(),
    address,
  );
  // Exercise the same host dispatcher used after a site handles Ctrl+L/K.
  for (const key of [76, 75]) {
    await p.evaluate(
      (key) =>
        window.ipc.postMessage(JSON.stringify({ op: "key", id: 1, key })),
      key,
    );
    await p.waitForTimeout(400);
    assert.deepEqual(
      await state(),
      [true, address, 0, address.length],
      "Address shortcut from page",
    );
    await drive("type", "Escape");
    await p.waitForFunction(
      () => document.querySelector("header input") !== document.activeElement,
    );
    await drive("page", 45, 45);
    await p.waitForFunction(() => !document.hasFocus());
  }
  await drive("shell", x, y);
  await drive("type", url + "changed");
  assert.equal(await input.inputValue(), url + "changed");
  await drive("type", "Enter");
  await p.waitForFunction(
    (value) =>
      document.querySelector("header input").value === value &&
      !document.hasFocus(),
    url + "changed",
  );
  await p.waitForTimeout(450);
  assert(requests.includes("/changed"));
  await drive("shell", x, y);
  assert.deepEqual(await state(), [true, url + "changed", 0, url.length + 7]);
  console.log(
    "Native click, caret, drag, text replacement, Escape, shortcut dispatch and second navigation OK",
    dpi,
  );
}

async function measure() {
  const requests = [];
  const burst = process.argv.includes("--reloads");
  const server = http.createServer((req, res) => {
    requests.push(req.url);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    const name=process.argv.includes("--mirage")||process.argv.includes("--glide") ? ({'/1':'Design notes','/2':'Studio','/3':'Music','/guide':'Typography guide'}[req.url]||'Journal') : 'Local page';
    if (burst && req.url === "/1") {
      const n = requests.filter(r=>r==="/1").length;
      res.end("<title>Reload " + n + "</title>" + (n<501 ? "<script>setTimeout(()=>location.reload(),260)</script>" : ""));
      return;
    }
    if(process.argv.includes("--glide") && ["/1","/2","/3"].includes(req.url)){
      const n=["/1","/2","/3"].indexOf(req.url);
      const data=require("fs").readFileSync("docs/continuum/scene"+[53,54,58][n]+".webp","base64");
      res.end('<title>'+name+'</title><style>body{background:#111 url(data:image/webp;base64,'+data+') center/cover;color:white;font:3vw Segoe UI;padding:7vw}</style>'+name);
      return;
    }
    res.end('<title>'+name+'</title><a style="display:block;width:380px;height:340px" href="/arrived">Open page</a>');
  });
  const dir = mkdtempSync(path.join(os.tmpdir(), "vanta-switch-"));
  const lumen = process.argv.includes("--lumen");
  const profile = path.join(dir, process.env.LUMEN_EXE?"VantaBrowser-LumenRC":"VantaBrowser");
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
      seenBuild: process.argv.includes("--upgrade-fixture") ? "1.16.0" : require("node:fs")
        .readFileSync("src/release.ts", "utf8")
        .match(/build = "([^"]+)"/)[1],
      ...(lumen ? {clock28:3,dock26:true,spaceWall:[-1,75,71,-1],traceLight:true} : {}),
      scene: lumen ? 93 : process.argv.includes("--glide") ? 53 : (process.argv.includes("--relay")||process.argv.includes("--mirage")) ? 46 : 28,
      lang: process.argv.includes("--native") ? "ru" : process.argv[2] || "ru",
      auto: false,
      updates: false,
      filters: false,
      limit: 8,
      restore: true,
      preload: false,
      session: Array.from({ length: 3 }, (_, i) => ({
        id: i + 1,
        space: 0,
        folder:lumen&&i>0?"Studio":undefined,
        title: ["Design notes", "Studio", "Music"][i],
        url: lumen && i>0 ? url.replace("http:","https:")+(i+1) : url + (i + 1),
      })),
    }),
  );
  let binary = path.resolve(
      __dirname,
      process.env.CARGO_TARGET_DIR || "target",
      "release",
      "vanta.exe",
    );
  if (process.argv.includes("--installed-fixture")) {
    const {copyFileSync}=require("node:fs");
    const target=path.join(dir,"Programs","VANTA");
    mkdirSync(target,{recursive:true});
    copyFileSync(path.join(path.dirname(binary),"WebView2Loader.dll"),path.join(target,"WebView2Loader.dll"));
    copyFileSync(binary,path.join(target,"vanta.exe"));
    writeFileSync(path.join(target,"Setup.exe"),"This is a test marker only.");
    binary=path.join(target,"vanta.exe");
  }
  if(process.env.LUMEN_EXE)binary=path.resolve(process.env.LUMEN_EXE);
  const app = spawn(binary,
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
    if (process.argv.includes("--upgrade-fixture")) {
      const fs=require("node:fs");
      const version=fs.readFileSync("src/release.ts","utf8").match(/build = "([^"]+)"/)[1];
      const backup=JSON.parse(fs.readFileSync(path.join(dir,"VantaBackups","before-"+version,"library.json"),"utf8"));
      assert.equal(backup.seenBuild,"1.16.0");
      assert.equal(backup.session[0].url,url+"1");
      console.log("The original Glide session is in the pre-upgrade backup");
    }
    if(lumen){await require("./check-lumen.cjs")(p);return}
    if (burst) {
      await p.waitForFunction(()=>document.querySelector(".tabs .row.on")?.innerText.includes("Reload 501"), undefined, {timeout:300000});
      assert.equal(requests.filter(r=>r==="/1").length,501);
      const address=p.locator("header input");
      await address.click();
      await address.fill(url+"after");
      await address.press("Enter");
      await p.waitForFunction(()=>document.querySelector(".tabs .row.on")?.innerText.includes("Local page"));
      assert(requests.includes("/after"));
      console.log("500 rapid reloads followed by an address edit and navigation OK");
      return;
    }
    if(process.argv.includes("--glide")){await require("./check-glide.cjs")(p);return;}
    if(process.argv.includes("--relay")){await require("./check-relay.cjs")(p);return;}
    if (process.argv.includes("--mirage")) {
      await require("./check-mirage.cjs")(p, url);
      return;
    }
    if (process.argv.includes("--native")) {
      await nativeAddress(p,app,dir,url,requests);
      return;
    }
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
    const capsule = p.locator("header .address");
    const box = await capsule.boundingBox();
    const menu = p.locator(".glassSuggestions");
    await p.keyboard.press("Escape");
    const icon = capsule.locator("span[role=button]").first();
    await p.evaluate(() => {
      window.typingEvents = [];
      document.addEventListener("animationstart", e => {
        if (e.target.closest(".cover, .suggest, .wall"))
          typingEvents.push(e.animationName);
      });
    });
    await icon.click();
    await p.keyboard.type("query");
    assert.equal(await top.inputValue(), "query");
    assert.equal(await p.locator("article").count(), 0);
    for (let i = 0; i < 4; i++) {
      await p.keyboard.press("Control+a");
      await p.keyboard.press("Backspace");
      await p.keyboard.type("query");
    }
    assert.deepEqual(await p.evaluate(() => typingEvents), []);
    await icon.click();
    assert.equal(await top.inputValue(), "query");
    await p.keyboard.press("Escape");
    for (const y of [6, box.height - 6, box.height / 2]) {
      await p.mouse.click(box.x + 124, box.y + y);
      await p.keyboard.type("vanta", { delay: 20 });
      await p.keyboard.insertText(" поиск");
      assert.equal(await top.inputValue(), "vanta поиск");
      assert.ok(await top.evaluate((e) => e === document.activeElement));
      assert.equal(await p.locator(".cover").count(), 0);
      assert.equal(
        await menu.evaluate((e) => getComputedStyle(e).animationName),
        "none",
      );
      assert.ok(await p.locator(".planet12").isVisible());
      await p.keyboard.press("ArrowDown");
      assert.equal(
        await top.getAttribute("aria-activedescendant"),
        "address-0",
      );
      await p.keyboard.press("Escape");
      assert.equal(await top.inputValue(), "");
      assert.equal(await menu.count(), 0);
    }
    await top.click();
    await p.keyboard.type("27*4");
    await p.keyboard.press("Enter");
    assert.equal(await top.inputValue(), "108");
    await p.keyboard.press("Escape");
    console.log("Full-height clicks, typing, Escape and calculator OK");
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
    await top.evaluate(e=>e.setSelectionRange(3,8));
    const engine = p.locator("header .engine21");
    const previousEngine = await engine.textContent();
    await engine.click();
    assert.notEqual(await engine.textContent(),previousEngine);
    assert.deepEqual((await state())[1].slice(0,4),[true,url+"1",3,8]);
    await p.keyboard.press("Alt+ArrowDown");
    await p.keyboard.press("Alt+ArrowDown");
    assert.equal(await engine.textContent(),previousEngine);
    assert.deepEqual((await state())[1].slice(0,4),[true,url+"1",3,8]);
    await p.keyboard.press("Control+l");
    console.log("Address selection and provider switching OK");
    const pageUrl = url + "clicked";
    await p.keyboard.type(pageUrl);
    const option = menu.locator("button").first();
    // A real click must survive the mousedown that precedes it.
    await option.hover();
    await p.mouse.down();
    assert.ok(await top.evaluate((e) => document.activeElement === e));
    assert.ok(await option.isVisible());
    await p.mouse.up();
    await p.waitForFunction((value) => {
      const field = document.querySelector("header input");
      return (
        field.value === value &&
        field !== document.activeElement &&
        !document.querySelector(".suggest")
      );
    }, pageUrl);
    for (let i = 0; i < 60 && !requests.includes("/clicked"); i++)
      await wait(50);
    assert.ok(
      requests.includes("/clicked"),
      "local server must receive the selected URL",
    );
    console.log(
      "Requests",
      requests,
      await p.locator(".tabs .row.on").textContent(),
    );
    await top.click();
    await p.keyboard.type("127.0.0.1");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("ArrowDown");
    assert.equal(await top.getAttribute("aria-activedescendant"), "address-1");
    await p.keyboard.press("Escape");
    assert.equal(await top.inputValue(), pageUrl);
    await icon.click();
    await p.locator("article .head").waitFor();
    console.log("Search and site icons, mouse and keyboard suggestions OK");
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
