// Packages, links and layout checks for the Lumen home and installation pages.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), { pathToFileURL } = require("node:url");
const live = process.argv.includes("--live");
const out = process.env.MIRAGE_OUT || "../VANTA-Lumen-Final";
const root = live ? "https://aqsyloo.github.io/Vanta/" : pathToFileURL(path.resolve("docs") + path.sep).href;
const sums = fs.readFileSync("SHA256SUMS.txt","utf8").trim().split(/\r?\n/).map(x=>x.split("  "));
const links = sums.map(([,name])=>"https://github.com/aqsyloo/Vanta/releases/download/v2.0.0/"+name).sort();
(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true});
 const issues=[];
 try{
  for(const [width,height] of [[1440,900],[390,844],[320,568],[844,390]]){
   const phone=width<600, locale=phone?"?lang=ru":"";
   const p=await browser.newPage({viewport:{width,height},hasTouch:phone,reducedMotion:"reduce"});
   p.setDefaultTimeout(11000);
   p.on("pageerror",e=>issues.push(e.message));
   p.on("response",r=>{if(r.status()>=400 && new URL(r.url()).hostname==="aqsyloo.github.io")issues.push([r.status(),r.url().split("?")[0]])});
   const shot=async n=>{
    await p.evaluate(()=>document.fonts.ready);
    await p.waitForTimeout(300);
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    if(overflow>1)issues.push([n,width,overflow]);
    await p.screenshot({path:path.join(out,(live?"Live-":"Local-")+n+"-"+width+".png"),timeout:8000});
   };
   await p.goto(root+(live?"":"index.html")+locale,{waitUntil:"domcontentloaded",timeout:25000});
   assert.equal(await p.title(),"VANTA Browser · 2.0.0 Lumen");
   await p.locator("header .primary").click();
   await p.locator("#download").waitFor();
   const urls = sel=>p.locator(sel).evaluateAll(els=>els.map(e=>e.href).sort());
   assert.deepEqual(await urls("#download [data-file]"),links);
   assert.equal(await p.locator("#download a[data-file]:visible").count(),5);
   await shot("download");
   await p.locator(".more29 a").first().click();
   await p.waitForURL(/download(-ru)?\.html/);
   assert.equal(await p.locator("html").getAttribute("lang"),phone?"ru":"en");
   const install=p.locator("#install");
   assert.deepEqual(await urls('#install a[href*="/releases/download/"]'),links);
   assert.deepEqual(await install.locator('code').evaluateAll(els=>els.map(e=>e.textContent).filter(t=>/^[A-F0-9]{64}$/.test(t))),sums.map(([sha])=>sha));
   await shot("top");
   await install.evaluate(e=>e.scrollIntoView());
   await shot("install");
   await p.close();console.log(width, height, live?"live":"local", "packages, locale, checksums, layout");
  }
  assert.deepEqual(issues,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err); process.exitCode=1});
