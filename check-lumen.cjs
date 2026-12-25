// Run node check-address.cjs ru --lumen in an isolated WebView2 test profile.
const assert = require("node:assert/strict"),
  path = require("node:path");
module.exports = async (p) => {
  const wait = (n) => p.waitForTimeout(n),
    out = process.env.MIRAGE_OUT;
  const ru = process.argv.includes("ru"),
    shot = async (n) => {
      await wait(480);
      if (out) await p.screenshot({ path: path.join(out, n + (ru ? "-RU" : "-EN") + ".png") });
      console.log(n);
    };
  const click = async (selector) => {
    await p.locator(selector).first().click();
    await wait(300);
  };
  const close = async () => {
    await p.keyboard.press("Escape");
    await wait(310);
  };
  const action = async (n) => click('[data-action="' + n + '"]');
  const press = async (n) => {
    await p.locator(n).click();
    await wait(300);
  };
  p.on("pageerror", (e) => console.error(e.message));
  p.setDefaultTimeout(3600);
  try {
    await wait(560);
    await click(".new");
    if (process.argv.includes("--upgrade-fixture")) {
      const dialog=p.locator("dialog.release29[open]");
      await dialog.waitFor();
      assert.match(await dialog.innerText(),/2\.0\.0/);
      const box = await dialog.boundingBox();
      assert(box && box.width > 250 && box.height > 200, "Release dialog collapsed");
      await shot("WhatsNew");
      await dialog.locator("button").click();
      await dialog.waitFor({state:"hidden"});
    }
    await close();
    await wait(1100);
    const field = p.locator(".windowScene .scene7");
    await field.waitFor({ state: "attached" });
    const frame = () =>
      field.evaluate((c) => {
        const out = document.createElement("canvas");
        out.width = 40;
        out.height = 24;
        out.getContext("2d").drawImage(c, 0, 0, 40, 24);
        return out.toDataURL();
      });
    const a = await frame();
    await wait(850);
    const b = await frame();
    console.log("Ionic canvas changing", a !== b);
    await p.mouse.move(600, 808);
    await shot("Home");
    const icons=p.locator(".dock26 button");
    await icons.nth(1).hover({timeout:2600});
    await wait(340);
    assert(await icons.nth(1).evaluate(b=>Number(b.style.getPropertyValue("--lift29"))>.65));
    await shot("Dock");
    await p.mouse.move(400,310);
    await wait(390);
    assert(await icons.evaluateAll(list=>list.every(b=>!b.style.getPropertyValue("--lift29"))));
    console.log("Dock response and idle state OK");
    await p.mouse.move(305, 245);
    await wait(540);
    console.log(
      "Actions",
      await p.locator("[data-action]").evaluateAll((ns) => ns.map((n) => n.dataset.action)),
    );
    await click(".open27");
    await shot("Studio");
    await click(".pick27 button:last-child");
    await click(".art27 button:nth-child(3)");
    await p.locator(".proof29").waitFor();
    await shot("Preview");
    await click(".proof29 button:first-child");
    await click(".pick27 button:last-child");
    await click(".pick27 button:last-child");
    await click(".art27 button:nth-child(3)");
    await click(".commit29");
    await wait(620);
    await shot("Saturn");
    await click(".editor27 .option27:nth-of-type(2)");
    await close();
    await shot("Zen");
    await click(".open27");
    await click(".editor27 .option27:nth-of-type(2)");
    await click(".editor27 .option27:nth-of-type(3)");
    await close();
    await shot("Clean");
    await click(".open27");
    await click(".editor27 .option27:nth-of-type(3)");
    await close();
    await click(".open27");
    await click(".pick27 button:first-child");
    await click(".art27 button:nth-child(1)");
    await click(".commit29");
    await close();
    await click(".brand");
    await click(".space25 summary");
    await p.locator(".history27").evaluate((e) => e.scrollIntoView({ block: "start" }));
    await shot("Spaces");
    await p
      .locator(".history27 form input")
      .first()
      .fill(ru ? "Рабочий стол" : "Desktop");
    await p.locator(".history27 form button").first().click();
    await p.locator(".memory27").waitFor();
    await p.locator(".history27 form input").last().fill("example.com");
    await p.locator(".history27 form button").last().click();
    await p.locator(".groups27 button").filter({ hasText: "example.com" }).waitFor();
    await p.locator(".history27").evaluate((e) => e.scrollIntoView({ block: "start" }));
    await p.mouse.move(160, 280);
    await shot("Layouts");
    await close();
    await click(".island button");
    await shot("Island");
    const islandBox=p.locator(".islandBody");
    await islandBox.waitFor();
    assert.equal(await islandBox.evaluate(b=>getComputedStyle(b.parentElement).backdropFilter),"none");
    await p.keyboard.press("Escape");
    await islandBox.waitFor({state:"detached"});
    await p.locator(".island button").first().click();
    await wait(85);
    await p.keyboard.press("Escape");
    await islandBox.waitFor({state:"detached"});
    console.log("Island open, close and immediate reversal OK");
    await action("settings");
    await p.locator(".settingsNav button").nth(1).click();
    const samples=p.locator(".materials26 button");
    await samples.last().waitFor();
    assert.equal(await samples.count(),4);
    for(const n of [1,2,0,3]){
      await samples.nth(n).click();
      await wait(175);
      assert.equal(await samples.nth(n).getAttribute("aria-pressed"),"true");
    }
    await p.locator(".glassSource").first().evaluate(el=>el.scrollIntoView({block:"start"}));
    await p.mouse.move(80,190);
    await shot("Diamond");
    for(const n of [1,2,0]){
      const material=p.locator(".surface30 button").nth(n);
      await material.click();
      await wait(180);
      assert.equal(await material.getAttribute("aria-pressed"),"true");
      if(n===1)assert.equal(await p.locator(".chromeSheet").evaluate(el=>getComputedStyle(el).backdropFilter),"none");
      if(n===2)assert.equal(await p.locator(".chromeSheet").count(),0);
    }
    await p.locator(".surface30").evaluate(el=>el.scrollIntoView({block:"center"}));
    await shot("Materials");
    await p.locator(".settingsNav button").nth(3).click();
    await p
      .getByRole("button", { name: ru ? "Игровой режим" : "Gaming", exact: true })
      .first()
      .click();
    await p.locator(".game27").waitFor();
    const power=p.locator(".engine28 button");
    for(const n of [0,3,1]){
      await power.nth(n).click();
      await wait(240);
      assert.equal(await power.nth(n).getAttribute("aria-pressed"),"true");
    }
    await p.mouse.move(115,170);
    await shot("Gaming");
    const hud = p.locator(".game27 .route27");
    const before = await hud.textContent();
    await hud.click();
    await p.waitForFunction(
      (text) => document.querySelector(".game27 .route27")?.textContent !== text,
      before,
    );
    await wait(650);
    await p.locator(".game27 .segment27 button").first().click();
    await wait(410);
    await p.locator(".game27 .segment27 button").last().click();
    await wait(510);
    await hud.click();
    await p.waitForFunction(
      (text) => document.querySelector(".game27 .route27")?.textContent === text,
      before,
    );
    console.log("Native HUD open, change mode and close OK");
    await close();
    await action("privacy");
    await p.locator(".shield27").waitFor();
    await shot("Privacy");
    await close();
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.locator(".glint27").waitFor({ state: "detached" });
    const session = await p.context().newCDPSession(p);
    await session.send("Emulation.setDeviceMetricsOverride", {
      width: 860,
      height: 580,
      mobile: false,
      deviceScaleFactor: 1,
    });
    await wait(230);
    await click(".open27");
    await shot("Compact");
    assert(
      await p
        .locator(".editor27")
        .evaluate(
          (e) =>
            e.scrollWidth <= e.clientWidth + 1 &&
            e.getBoundingClientRect().right <= innerWidth &&
            e.getBoundingClientRect().bottom <= innerHeight,
        ),
    );
    await session.send("Emulation.clearDeviceMetricsOverride");
    await session.detach();
    assert.equal(await p.locator(".editor27").evaluate((e) => getComputedStyle(e).animationName), "none");
    await close();
    console.log("Reduced motion and shortcuts OK");
    await click(".brand");
    await click(".space25 summary");
    const group = p.locator(".groups27 button[draggable=true]").first();
    const target = p.locator(".spaceTarget27").nth(1);
    p.once("dialog", async (d) => {
      console.log("Profile switch confirmation", d.message());
      await d.accept();
    });
    await group.dragTo(target);
    await p.locator(".history27").waitFor({ state: "detached" });
    await wait(510);
    assert.equal(await p.locator(".tabs .row").count(), 2);
    await click(".brand");
    await p
      .getByRole("button", { name: ru ? "Личное" : "Personal", exact: true })
      .first()
      .click();
    await wait(430);
    await click(".brand");
    await click(".space25 summary");
    assert.equal(await p.locator(".memory27").count(), 2);
    await click(".memory27 button");
    await wait(420);
    assert.equal(await p.locator(".tabs .row").count(), 4);
    console.log("Drag group, save before moving and restore verified");
  } catch (e) {
    await shot("Failure");
    throw e;
  }
};
