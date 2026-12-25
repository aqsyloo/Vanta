// Run with node check-address.cjs en --mirage. Isolated local pages only.
const assert = require("node:assert/strict");
const path = require("node:path");

module.exports = async function checkMirage(p, url) {
  const wait = ms => p.waitForTimeout(ms);
  const event = data => p.evaluate(m=>window.receive(m),data);
  const capture = async name => {
    if (!process.env.MIRAGE_OUT) return;
    await wait(550);
    await p.screenshot({path:path.join(process.env.MIRAGE_OUT,name+".png")});
  };
  const top = p.locator("header input");
  const rows = p.locator(".tabs .row");
  const select = async index => {
    await rows.nth(index).click();
    await wait(100);
  };
  try {
    await wait(550);
    await top.click();
    await top.fill("@github lunar rover");
    await select(1);
    await top.click();
    await top.fill("@steam space");
    await select(0);
    await top.click();
    await wait(100);
    assert.equal(await top.inputValue(),"@github lunar rover");
    await p.keyboard.press("Escape");
    await wait(120);
    assert.equal(await top.inputValue(),url+"1");
    console.log("Tab-local address draft and escape OK");
    if (process.argv.includes("--preview")) {
      const probe = "https://example.org/";
      await event({op:"webMenu",id:1,x:250,y:200,link:probe});
      await p.getByText("Quick Peek",{exact:true}).first().click();
      const bar=p.locator(".peekBar24");
      await bar.waitFor();
      await wait(650);
      assert.ok(await bar.evaluate(e=>e.getBoundingClientRect().height<60));
      assert.equal(await top.inputValue(),url+"1");
      assert.equal(await rows.count(),3);
      await capture("QuickPeek");
      await bar.getByRole("button",{name:"Close preview"}).click();
      await bar.waitFor({state:"detached"});
      assert.equal(await top.inputValue(),url+"1");
      console.log("Quick Peek native creation, toolbar bounds and dismissal OK");
    }
    await event({op:"popup",id:1,user:true,url:url+"guide"});
    await rows.nth(3).waitFor();
    await wait(450);
    await rows.nth(3).click({button:"right"});
    await p.getByText("VANTA Trails",{exact:true}).first().click();
    await p.locator(".trailHead24 button").first().click();
    const nodes=p.locator(".trailList24>div");
    assert.equal(await nodes.count(),2);
    await capture("Trails");
    assert.ok(await p.evaluate(()=>document.querySelector(".trailHead24").getBoundingClientRect().top >= document.querySelector(".sub13").getBoundingClientRect().bottom));
    await p.getByText("Save set",{exact:true}).last().click();
    const close=p.getByText("Close trail",{exact:true});
    assert.ok(await close.isEnabled());
    p.once("dialog", async d=>d.accept());
    await close.click();
    await wait(360);
    assert.equal(await rows.count(),2);
    if(!(await p.locator(".trails24").count())) {
      await rows.first().click({button:"right"});
      await p.getByText("VANTA Trails",{exact:true}).first().click();
    }
    await p.getByText("Restore trail",{exact:true}).click();
    await wait(420);
    assert.equal(await rows.count(),4);
    console.log("Opener, trail, save, close and restore OK");
    await p.locator(".new").click();
    await wait(2560);
    await p.keyboard.press("Escape");
    await capture("Windows");
    await top.click();
    if (process.env.MIRAGE_FRAMES) {
      for (const [i,ch] of Array.from("@github rust browser").entries()){
        await p.keyboard.type(ch);
        await wait(60);
        await p.screenshot({path:path.join(process.env.MIRAGE_OUT,"Key"+i+".png"),clip:{x:0,y:0,width:Math.floor((await p.evaluate(()=>innerWidth))),height:190}});
      }
    } else await top.fill("@github rust browser");
    await capture("Address");
    await p.keyboard.press("Escape");
    // Synthetic response tests shell states only. Never invoke an installer.
    const reply = value => event({op:"updates-result",value});
    const badge = p.locator("footer .mirageUpdate");
    await reply("v99.0.0|v1.0.0");
    assert.equal(await badge.count(),0);
    await reply("v99.0.0|v99.0.0");
    await badge.click();
    await p.locator(".check95 .mirageUpdate").waitFor();
    if (process.argv.includes("--installed-fixture")) {
      assert.match(await p.locator(".updateNote24").innerText(),/install on exit/);
      await p.locator(".check95 .mirageUpdate").click();
      await p.getByText("Cancel update",{exact:true}).waitFor();
      await event({op:"installer",status:"progress",got:2097152,total:8388608,elapsed:1000});
      await p.locator(".meter25 progress").waitFor();
      assert.equal(await p.locator(".meter25 progress").getAttribute("value"),"25");
      assert.match(await p.locator(".meter25").innerText(),/2.00 MiB\/s.*3 s/);
      await event({op:"installer",status:"staged"});
      await p.getByText("Update and restart",{exact:true}).waitFor();
      await p.getByText("Quit and install",{exact:true}).waitFor();
      await p.getByText("Cancel update",{exact:true}).click();
      await wait(220);
      assert.equal(await p.getByText("Quit and install",{exact:true}).count(),0);
      await reply("v1.13.1|v1.13.1");
      await p.keyboard.press("Escape");
      await p.locator('[data-action="settings"]').first().click();
      const scheduled=p.getByText("Check GitHub at launch",{exact:false}).locator('input');
      await scheduled.check();
      const automatic=p.getByText("Install stable updates on exit",{exact:false}).locator('input');
      assert.equal(await automatic.isChecked(),false);
      await automatic.check();
      await p.locator(".update24").evaluate(e=>e.scrollIntoView({block:"center"}));
      await wait(2700);
      await capture("Installed");
      await reply("v99.0.0|v99.0.0");
      await wait(100);
      assert.equal(await p.getByText("Cancel update",{exact:true}).count(),0,"cancelled releases must not auto-stage again");
      await reply("v99.0.1|v99.0.1");
      await p.getByText("Cancel update",{exact:true}).waitFor();
      await automatic.uncheck();
      await wait(250);
      assert.equal(await p.getByText("Cancel update",{exact:true}).count(),0);
      console.log("Opt-in, manual preparation, staged UI and cancel OK");
      return;
    }
    assert.match(await p.locator(".updateNote24").innerText(),/manual updates/);
    await capture("Update-fixture");
    await reply("");
    assert.equal(await badge.count(),0);
    assert.match(await p.locator(".updateNote24").innerText(),/unavailable/);
    await p.keyboard.press("Escape");
    await p.locator('[data-action="settings"]').first().click();
    const settings = p.locator(".update24");
    await settings.scrollIntoViewIfNeeded();
    await capture("Settings");
    assert.ok(await settings.evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
    console.log("Stable update badge, portable fallback and offline response OK");
  } catch (e) {
    console.log(await p.evaluate(()=>[getComputedStyle(document.querySelector("header")).position,document.body.innerText.slice(-460)]));
    await capture("Failure");
    throw e;
  }
};
