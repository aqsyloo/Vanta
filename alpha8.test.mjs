import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext,Script} from "node:vm";
import {commands13} from "./src/nav.ts";
import {motion37,frames37,motionDefaults37} from "./src/motion37.ts";
const file=path=>readFileSync(new URL(path,import.meta.url),"utf8").replaceAll("\r\n","\n").trim();
const expression=file("src/reflection37.js");
const swatch=(css,meta=[],custom={})=>{
  const window={};window.top=window;
  const document={head:{querySelectorAll:()=>meta},elementFromPoint:(x,y)=>typeof css==="function"?css(x,y):css};
  return runInNewContext(expression,{window,document,matchMedia:()=>({matches:false}),innerWidth:100,innerHeight:100,getComputedStyle:el=>({opacity:"1",...el}),...custom});
};
test("shared reflection source reaches the three targets and stays valid inside activity.js",()=>{
  for(const name of ["android/app/src/main/assets/reflection37.js","ios/Vanta/reflection37.js"])assert.equal(file(name),expression);
  const a=file("src/activity.js").replace("/*READ_COLOR37*/\"\"",()=>expression);
  for(const flag of ["true","false"])new Script(a.replace("/*REFLECT_ENABLED37*/false",flag));
  assert.ok(file("ios/Vanta.xcodeproj/project.pbxproj").includes("path = Vanta/reflection37.js;"));
});
test("reflection follows the visible background when a site has no theme",()=>{
  const sea={backgroundColor:"rgb(16, 228, 215)"},sun={backgroundColor:"rgb(255, 61, 119)"};
  assert.equal(swatch(sea),"#10e4d7");
  assert.equal(swatch(sun),"#ff3d77");
  assert.equal(swatch((x,y)=>y<25?sun:sea),"#10e4d7");
  assert.equal(swatch({backgroundColor:"rgba(4, 5, 6, 0.1)",parentElement:sea}),"#10e4d7");
  assert.equal(swatch({backgroundImage:"linear-gradient(90deg, rgb(255, 61, 119), rgb(0, 0, 0))"}),"#ff3d77");
});
test("theme metadata is validated and takes precedence over CSS",()=>{
  assert.equal(swatch({},[{content:"#AbC"}]),"#aabbcc");
  assert.equal(swatch({},[{content:"#E02b12",media:"print"},{content:"#Ac0104"}]),"#ac0104");
  assert.equal(swatch({},[{content:"url(javascript:bad)"}]),"");
  assert.equal(swatch({backgroundColor:"rgb(400, 0, 3)"}),"");
  assert.equal(swatch({backgroundColor:"rgb(186,187,190)"}),"");
});
test("hidden and child frame documents produce no color",()=>{
  const meta=[{content:"#ff0000"}];
  assert.equal(swatch({},meta,{document:{hidden:true}}),"");
  assert.equal(swatch({},meta,{window:{top:{}}}),"");
  assert.equal(swatch(()=>{throw Error("unavailable")}),"");
});
test("saved motion values are constrained and private mode hides the panel",()=>{
  assert.deepEqual(motion37(null),motionDefaults37);
  assert.deepEqual(motion37({ms:987,slot:-4,size:3,elastic:"yes",dissolve:false}),{ms:560,slot:0,size:2,elastic:true,dissolve:false});
  assert.equal(motion37({ms:NaN}).ms,220);assert.equal(motion37({ms:-8}).ms,110);
  assert.deepEqual(commands13({motion37:"VANTA Motion"},"",true),[]);
});
test("tab transitions converge in either direction",()=>{
  for(const strength of [0,20,45,75,100]){
    for(const closing of [false,true]){
      const f=frames37(strength,closing);
      assert.equal(f.at(-1).opacity,closing?0:1);
      assert.equal(f.at(0).opacity,closing?1:0);
      assert.ok(f.every(v=>Number.isFinite(v.opacity)&&!/(NaN|Infinity)/.test(v.transform)));
    }
  }
});
test("Flow retains the bottom of viewport-sized sections until user input",()=>{
  const js=file("src/activity.js").split("// Only pin a page")[1].split("\n").slice(1).join("\n").split("// Wait until scrolling settles.")[0];
  const handlers={},root={scrollHeight:1600,scrollTop:800,scrollTo(p){this.scrollTop=p.top-context.innerHeight}};
  const context={document:{scrollingElement:root,addEventListener:(name,f)=>handlers[name]=f},innerHeight:800,performance:{now:()=>400},addEventListener:(name,f)=>handlers[name]=f};
  context.window=context;
  context.requestAnimationFrame=f=>f();
  context.clearTimeout=()=>{};
  context.setTimeout=f=>f();
  runInNewContext(js,context);
  handlers.scroll();handlers["vanta-flow37"]();
  for(const height of [363,375,720]){
    context.innerHeight=height;root.scrollHeight=2*height;handlers.resize();
    assert.equal(root.scrollTop,height);
  }
  handlers.wheel();root.scrollTop=122;handlers.scroll();
  context.innerHeight=420;root.scrollHeight=840;handlers.resize();
  assert.equal(root.scrollTop,122);
});
test("page reveal respects motion preferences and leaves site animations alone",()=>{
  const results=[];
  let reduced=false;
  const window={};window.top=window;
  const page={getAnimations:()=>[{id:"page",cancel:()=>assert.fail("cancelled a site animation")}],
    animate:(frames,options)=>results.push({frames,options})};
  const ctx={window,document:{documentElement:page},matchMedia:()=>({matches:reduced})};
  runInNewContext(file("src/reveal37.js"),ctx);
  reduced=true;
  runInNewContext(file("src/reveal37.js"),ctx);
  assert.equal(results.length,1);
  assert.equal(results[0].options.duration,220);
  assert.equal(results[0].frames.at(-1).filter,"brightness(1)");
});
test("desktop glass applies only to the browser shell with protected contexts excluded",()=>{
  const shell=file("src/ui.tsx");
  assert.match(shell,/const clearGlass37=glass.native && db.hyperGlass && db.clearGlass37 && glass.mode===3 && !db.aurora36/);
  assert.match(shell,/nativeGlass && !clearGlass37 && hg.active/);
  const native=file("src/main.rs");
  for (const option of ["with_transparent","with_no_redirection_bitmap"]) {
    assert(native.includes('.'+option+'(matches!(preview,None|Some("hyperglass")) && !safe)'));
  }
  assert.match(file("src/evolution.rs"),/mode==3 && clear && accent37\(h,3\)/);
});
