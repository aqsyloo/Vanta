const {chromium}=require("playwright-core"),fs=require("fs"),path=require("path"),http=require("http"),assert=require("node:assert/strict");
const dir=path.resolve("docs"),out=path.resolve(process.env.MIRAGE_OUT||"../VANTA-Lumen-Final");
const server=http.createServer((req,res)=>{
 const file=path.resolve(dir,decodeURIComponent(req.url.split("?")[0].slice(1)));
 if(!file.startsWith(dir+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 res.setHeader("Content-Type",({html:"text/html",js:"text/javascript",css:"text/css",svg:"image/svg+xml",mp4:"video/mp4",png:"image/png",webp:"image/webp",jpg:"image/jpeg"})[file.split(".").at(-1)]||"application/octet-stream");fs.createReadStream(file).pipe(res)
});
server.listen(0,"127.0.0.1",async()=>{
let browser;
try{
 browser=await chromium.launch({channel:"msedge",headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 page.on("response",r=>{if(r.status()>=400)errors.push(r.url())});
 const base="http://127.0.0.1:"+server.address().port+"/lumen.html";
 const shot=async n=>{await page.waitForTimeout(380);await page.screenshot({path:path.join(out,"Site-"+n+".png")})};
 await page.goto(base);await page.waitForTimeout(450);await shot("Home");
 console.log(await page.evaluate(()=>[!!gl,!!renderPlanet]));
 await page.locator("#watch").click({timeout:3000});await page.waitForSelector("video:visible");await page.keyboard.press("Escape");
 await page.emulateMedia({reducedMotion:"reduce"});
 for(const [w,h] of [[1440,900],[390,844],[320,568],[844,390],[1024,768]]){
 await page.setViewportSize({width:w,height:h});
 for(let n=0;n<8;n++){
  await page.evaluate(n=>go(n),n);await page.waitForFunction(n=>cur===n,n,{timeout:3500});
  const rect=await page.evaluate(n=>{
    const box=n=>document.querySelector(n).getBoundingClientRect();
    const r=box(n?"#story":"#homeTitle");
    return [document.documentElement.scrollWidth>innerWidth,r.left<0||r.right>innerWidth+1,r.bottom>box("footer").top+2,r.top<box("header").bottom];
  },n);assert.deepEqual(rect,[false,false,false,false],[w,h,n,rect].join(" "));
  if(n===3&&(w===1440||w===390))await shot("Saturn"+w);
  if(n===7&&(w===1440||w===390)){
    await page.click("#demo",{timeout:3000});await page.click(".select29 button:last-child");
    await page.waitForFunction(()=>[...document.querySelectorAll(".pair29 img")].every(i=>i.complete&&i.naturalWidth>0));
    await shot("Devices"+w);await page.keyboard.press("Escape")
  }
  if(n===5&&w===1440){await page.click("#demo",{timeout:3000});await page.click(".finishes button:last-child");await shot("Glass");await page.keyboard.press("Escape")}
 }
 console.log(w,h,"8 chapters");
 }
 await page.goto(base.replace("lumen.html","lumen-link.html?lang=ru"));await shot("Link");
 await page.goto(require("url").pathToFileURL(path.resolve(dir,"lumen.html")).href+"?lang=ru#glass");
 await page.waitForTimeout(550);await shot("Offline");assert.deepEqual(errors,[]);
 console.log("Site rendering and local layout passed");
}catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}
})
