// Run with node check-address.cjs en --glide in the isolated WebView2 test profile.
const assert=require("node:assert/strict"),path=require("node:path");
module.exports=async(p)=>{
  const ru=process.argv.includes("ru"), delay=n=>p.waitForTimeout(n);
  const event=data=>p.evaluate(m=>window.receive(m),data);
  const shot=async n=>{
    await delay(410);
    if(process.env.MIRAGE_OUT)await p.screenshot({path:path.join(process.env.MIRAGE_OUT,n+(ru?"-RU":"")+".png")});
  };
  const action=async k=>{await p.locator('[data-action="'+k+'"]').first().click();await delay(310)};
  const close=async()=>{await p.keyboard.press("Escape");await delay(250)};
  const tabs=p.locator(".tabs .row");
  p.setDefaultTimeout(5800);
  try{
    await delay(850);
    for(const n of [1,2,0]){await tabs.nth(n).click();await delay(n===1?2600:1290)}
    await p.locator(".new").click();
    await delay(1350);
    await close();
    await shot("Home");
    const page=p.locator(".tabs .row.on");
    const before=await page.getAttribute("data-id");
    const cycle=()=>event({op:"key",key:9,shift:false,id:0});
    await cycle();await p.locator(".switch26").waitFor();
    await shot("Switch");
    assert.equal(await p.locator(".cards26 button[aria-pressed=true]").count(),1);
    await event({op:"switchFinish26",cancel:true});
    await p.locator(".switch26").waitFor({state:"detached"});
    assert.equal(await page.getAttribute("data-id"),before);
    await cycle();await event({op:"switchFinish26",cancel:false});
    await delay(210);
    assert.notEqual(await page.getAttribute("data-id"),before);
    await cycle();await event({op:"switchFinish26",cancel:false});
    await delay(260);assert.equal(await page.getAttribute("data-id"),before);
    console.log("Recent order, quick switch, hold, Escape OK");
    await action("settings");
    assert.equal(await p.locator("[data-category]").count(),1);
    const search=p.locator(".search2 input");
    await search.fill(ru?"Облегчённое стекло":"Lightweight glass");
    await p.locator("#settings-list22 [role=option]").first().waitFor();
    await search.press("Enter");
    await p.locator(".design26 input[type=checkbox]").first().waitFor();
    assert.equal(await p.locator("[data-category]").count(),6);
    console.log("Settings search indexed deferred sections and opened Appearance");
    const material=p.locator(".materials26 button");
    for(const n of [1,2,0]){
      await material.nth(n).click();
      assert.equal(await material.nth(n).getAttribute("aria-pressed"),"true");
    }
    await p.locator(".design26 input[type=checkbox]").nth(1).click();
    await p.locator(".design26").evaluate(e=>e.scrollIntoView({block:"start"}));
    await shot("Glass");
    await close();
    const area=await p.locator(".app").boundingBox();
    await p.mouse.move(area.width/2,area.height-2);
    await p.locator(".open26").waitFor();
    await shot("Dock");
    await p.locator(".dock26 button").nth(4).click();
    await p.locator("article").waitFor();
    await close();
    await action("settings");
    await p.locator(".settingsNav button").nth(3).click();
    await p.getByRole("button",{name:ru?"Игровой режим":"Gaming",exact:true}).first().click();
    await p.locator(".game26 button").nth(1).click();
    await p.locator(".game26").evaluate(e=>e.scrollIntoView({block:"center"}));
    await shot("Gaming");
    await close();
    console.log("Glass, Dock shortcut and gaming preset OK");
    await p.locator('[data-action="command"],[title="VANTA Command"]').first().click();
    await p.locator(".connectCall15").click();
    await p.locator(".linkHero15").waitFor();
    const item={kind:"link",seq:28,title:"Article",data:"https://example.org/article",size:27};
    const mock={op:"pulse15",state:"ready",ttl:480,code:"test",devices:[{approved:true,recognition:"",id:12,name:"Apple",finger:"f0acda",online:true,incoming:item}]};
    await event(mock);
    await p.locator(".in15 button").nth(2).click();
    await event({...mock,payload:item,queued26:true});
    await p.locator(".inbox26").waitFor();
    await close();
    await p.locator('[data-action="command"],[title="VANTA Command"]').first().click();
    await p.locator(".connectCall15").click();
    await shot("Inbox");
    await p.locator(".inbox26 button").last().click();
    await p.locator(".inbox26").waitFor({state:"detached"});
    console.log("Link queue, panel close, reopen and delete OK");
  }catch(e){await shot("GlideFail");console.log(await p.evaluate(()=>document.body.innerText.slice(0,320)));throw e}
};
