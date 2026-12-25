const { chromium } = require("playwright-core");
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http"),
  assert = require("node:assert/strict");
const root = path.resolve("docs"),
  out = path.resolve(process.argv.slice(2).find(arg=>arg!=="--gallery") || "../VANTA-Glide/Site/QA");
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
      vtt: "text/vtt; charset=utf-8",
    }[file.split(".").at(-1)] || "image/" + file.split(".").at(-1),
  );
  fs.createReadStream(file).pipe(res);
});
server.listen(0, "127.0.0.1", async () => {
  let browser;
  try {
    fs.mkdirSync(out, { recursive: true });
    browser = await chromium.launch({
      channel: process.env.CHANNEL || "msedge",
      headless: true,
    });
    const errors = [],
      base = "http://127.0.0.1:" + server.address().port + "/";
    for (const mobile of [true, false]) {
      const p = await browser.newPage({
        viewport: mobile
          ? { width: 390, height: 844 }
          : { width: 1440, height: 900 },
        reducedMotion: mobile ? "reduce" : "no-preference",
      });
      p.setDefaultTimeout(15000);
      p.setDefaultNavigationTimeout(30000);
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e.stack?.slice(0, 320));
      });
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      await p.route("**/*", (route) =>
        route.request().url().startsWith(base)
          ? route.continue()
          : route.abort(),
      );
      for (const file of process.argv.includes("--gallery") ? ["demo","explore",mobile ? "download-ru":"download"] : [
        "mirage",
        "demo",
        "explore",
        mobile ? "download-ru" : "download",
        "index",
        "history",
      ]) {
        await p.goto(
          base +
            file +
            ".html" +
            (mobile ? "?lang=ru" : "") +
            (file.startsWith("download") ? "#eclipse" : ""),
        );
        if (file === "mirage") {
          await p.click("#branch");
          assert.equal(await p.locator("#tabs button").count(), 2);
          await p.click("#branch");
          assert.equal(await p.locator("#tabs button").count(), 4);
          await p.click('[data-key="peek"]');
          await p.click("#split");
          assert(await p.locator("#second").isVisible());
          await p.click('#tabs [data-page="2"]');
          await p.click("#open");
          assert.equal(await p.locator("#tabs button").count(), 5);
          // The address is directly editable, without submitting to a search service.
          await p.click("#url");
          assert(await p.locator("#url").isEditable());
          await p.fill("#url", "@steam test");
          await p.click('#tabs [data-page="2"]');
          await p.click('#tabs [data-page="4"]');
          assert.equal(await p.locator("#url").inputValue(), "@steam test");
          await p.press("#url", "Escape");
          assert.equal(await p.locator("#url").inputValue(), "atlas.example/halo-drift");
          await p.click('[data-key="glass"]');
          await p.fill("#depth","15");
          assert.equal(await p.locator("#depthValue").textContent(),"15%");
          await p.click("#load");
          assert(await p.locator("#depth").isDisabled());
          await p.click('[data-key="updates"]');
          const start = await p.locator("#staging").textContent();
          await p.click("#stage");
          assert.notEqual(await p.locator("#staging").textContent(), start);
          await p.click("#reset");
          assert.equal(await p.locator("#staging").textContent(), start);
          await p.click('[data-key="trails"]');
          assert.equal(await p.locator("#tabs button").count(), 4);
          const samples=await p.evaluate(()=>window.mirageBench.rows.length);
          assert.equal(await p.locator("#timings tbody tr").count(),samples);
          if(samples) assert(await p.locator("#timings").isVisible());
        }
        if(file==="history"){
          const newest=await p.locator("#versions a").first().getAttribute("href");
          assert(newest.endsWith("/tag/v1.16.0"));
        }
        if (file === "demo") {
          // A loaded still can mask a shader error. Require two actual worker
          // frames from every scene before running static poster checks.
          if (!mobile) {
            await p.evaluate(() => {
              const draw = CanvasRenderingContext2D.prototype.drawImage;
              window.frameCount = 0;
              CanvasRenderingContext2D.prototype.drawImage = function (...args) {
                if (this.canvas.id === "eclipse" && args[0] instanceof ImageBitmap) window.frameCount++;
                return draw.apply(this, args);
              };
            });
            for (let id=1; id<=62; id++) {
              await p.selectOption("#scene16",String(id));
              await p.evaluate(()=>{window.frameCount=0});
              await p.waitForFunction(()=>window.frameCount>=2,undefined,{timeout:25000});
            }
            console.log("62 live scenes delivered worker frames");
          }
          assert.equal(await p.locator("#scene16 option").count(), 62);
          const fingerprints = new Set();
          const canvas = p.locator("#eclipse");
          if (!mobile) await p.click("#pause16");
          await p.evaluate(() => {
            const draw = CanvasRenderingContext2D.prototype.drawImage;
            CanvasRenderingContext2D.prototype.drawImage = function (...args) {
              if (this.canvas.id==="eclipse" && args[0] instanceof HTMLImageElement)
                window.paintedURL=args[0].src;
              return draw.apply(this,args);
            };
          });
          for (let index = 1; index <= 62; index++) {
            await p.selectOption("#scene16", String(index));
            await p.waitForFunction(id=>window.paintedURL?.endsWith("/scene"+id+".webp"), index);
            const sample = await canvas.evaluate((c) => {
              const thumb = document.createElement("canvas");
              thumb.width = 32;
              thumb.height = 18;
              thumb.getContext("2d").drawImage(c, 0, 0, 32, 18);
              return thumb.toDataURL();
            });
            fingerprints.add(sample);
          }
          assert.equal(fingerprints.size, 62);
          await p.selectOption("#scene16", "19");
          await p.click("#pause16");
          await p.click("#pause16");
        }
        if (file === "explore") {
          for (const id of [40,46,50,53,60,62]) {
            await p.click('[data-id="'+id+'"]');
            assert.equal(await p.locator("#space canvas").getAttribute("aria-label"), await p.locator('[data-id="'+id+'"]').textContent());
            assert.equal(await p.locator("#space").evaluate(el=>el.classList.contains("interactive")),false);
          }
          await p.locator("#picker button").first().click();
          assert(await p.locator("#space").evaluate(el=>el.classList.contains("interactive")));
          assert.equal(await p.locator("#scenes button").count(), 62);
          await p
            .locator("#scenes")
            .screenshot({
              path: path.join(
                out,
                mobile ? "gallery-ru.png" : "gallery-en.png",
              ),
            });
          await p.click('[data-id="17"]');
          assert.equal(await p.locator('[aria-label="Alloy"]').count(), 1);
        }
        if (file.startsWith("download")) {
          await p.locator('[data-scene="58"]').click();
          await p.waitForSelector('[data-scene="58"][aria-pressed=true]');
          await p.locator('[data-scene="61"]').click();
          await p.waitForSelector('[data-scene="61"][aria-pressed=true]');
          assert.equal(await p.locator("main").evaluate((el) => el.scrollLeft), 0);
          for (const target of ["#eclipse", "#install", "#pulse15"]) {
            const box = await p.locator(target).boundingBox();
            assert.ok(box.x >= 0 && box.x + box.width <= p.viewportSize().width + 1);
          }
          const devices = ["windows","android","iphone","ipad"];
          for (const [k,device] of devices.entries()) {
            await p.locator(".deviceTabs15 button").nth(k).click();
            await p.waitForSelector('.model15 img[src="pulse/'+device+'.png"]');
            if(k===0) {
              await p.locator(".optical21 input").fill("75");
              assert.equal(await p.locator(".optical21 output").textContent(),"75%");
              assert.equal(await p.locator(".demo21").evaluate(e=>getComputedStyle(e).getPropertyValue("--depth21")),"0.75");
              assert.ok(await p.locator(".demo21").isVisible());
              await p.locator(".optical21 input").fill("0");
            }
            await p.click(".modelSwitch15");
            await p.waitForSelector('.model15 img[src="pulse/'+device+'-detail.png"]');
            assert.equal(await p.locator(".optical21").isVisible(),false);
            await p.click(".screenAction19");
            await p.waitForSelector('.model15 img[src="pulse/'+device+'.png"]');
          }
          await p.locator("#eclipse").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
        }
        await p.waitForTimeout(file === "index" && !mobile ? 5500 : 620);
        if (file === "index")
          console.log(
            "local images",
            await p.evaluate(() =>
              performance
                .getEntriesByType("resource")
                .filter((e) => e.name.includes("/flight/"))
                .map((e) => e.name.split("/").at(-1)),
            ),
          );
        let overflow = await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        console.log(file, mobile ? "mobile" : "desktop", overflow);
        if (overflow > 1) errors.push(file + " overflow " + overflow);
        if (file !== "history")
          await p.screenshot({
            path: path.join(out, file + (mobile ? "-ru" : "-en") + ".png"),
          });
        if (file === "index") {
          await p.click(".get");
          const packages = await p.locator("#downloads a[href*='/releases/download/v']").evaluateAll(nodes=>nodes.map(el=>el.href.split("/").pop()).sort());
          assert.deepEqual(packages, fs.readFileSync("SHA256SUMS.txt","utf8").trim().split(/\r?\n/).map(line=>line.split("  ")[1]).sort());
          await p.click("#downloads .exit");
          await p.click("#filmOpen");
          await p.waitForFunction(()=>document.querySelector("#film")?.currentTime>0.1);
          assert.deepEqual(await p.locator("#film").evaluate(v=>[v.videoWidth,v.videoHeight]),[1920,1080]);
          assert.deepEqual(await p.locator("#film").evaluate(v=>Array.from(v.textTracks,t=>t.language)),["en","ru"]);
          await p.click("#preview .exit");
          await p.evaluate(() =>
            window.scrollTo(0, document.documentElement.scrollHeight * 0.41),
          );
          await p.waitForTimeout(1250);
          await p.screenshot({
            path: path.join(out, "flight" + (mobile ? "-ru" : "-en") + ".png"),
          });
        }
      }
      if (mobile) {
        await p.addInitScript(() => {
          const get = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (t, ...options) {
            return t === "webgl2" ? null : get.call(this, t, ...options);
          };
        });
        await p.goto(base + "demo.html");
        const response = p.waitForResponse((r) =>
          r.url().endsWith("/continuum/scene20.webp"),
        );
        await p.selectOption("#scene16", "20");
        assert.equal((await response).status(), 200);
        await p.waitForTimeout(300);
        await p.screenshot({ path: path.join(out, "fallback.png") });
      }
      await p.close();
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.close();
  }
});
