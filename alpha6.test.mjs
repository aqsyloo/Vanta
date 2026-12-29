import test from "node:test";
import assert from "node:assert/strict";
import {grants35,run35,apps35,origin35,web35,catalog35,clean35} from "./src/actions35.ts";
import {toolbar13,commands13,suggestions35} from "./src/nav.ts";
const input="https://docs.example.org/page?%75tm_source=a&tag=c%2Bd&tag=b+e&FBCLID=a#here";
test("no access without an enabled grant of the supported API version",()=>{
  for(const key of catalog35)for(const v of [0,null,2,-1,-2,undefined,true,"1",NaN])assert.equal(run35(key,{[key]:v},input,"Title"),"");
  assert.deepEqual(grants35({unknown:1,clean:2,citation:-1,inspect:1}),{citation:-1,inspect:1});
  assert.deepEqual(grants35(null),{});
});
test("only remove tracking fields, preserve query byte order and fragment",()=>{
  assert.equal(run35("clean",{clean:1},input,""),"https://docs.example.org/page?tag=c%2Bd&tag=b+e#here");
  for(const u of ["https://example.org/a#?utm_x=2","https://example.org/?bad=%3F&source=q","http://example.org/test"])assert.equal(clean35(u),u);
  assert.equal(clean35("https://a.org/?gclid=2#hash"),"https://a.org/#hash");
});
test("Markdown escapes titles, inspector hides query values and limits output",()=>{
  assert.equal(run35("citation",{citation:1},"https://example.org/","Text ](link)"),"[Text \\](link)](<https://example.org/>)");
  assert.equal(run35("inspect",{inspect:1},input,""),"HTTPS  ·  docs.example.org\n/page\nutm_source  ·  tag  ·  FBCLID");
});
test("never allow an internal scheme or embedded credentials",()=>{
  for(const url of ["https://u@a.org/","javascript:hi","file:///c:/","https://a.org\\b","https://a.org\n","https://@a.org","https:///a.org",null,{}]){
    assert.equal(web35(url),undefined);assert.equal(run35("clean",{clean:1},url,""),"");
  }
});
test("mini apps persist only HTTPS roots, restore most recent first and cap pins",()=>{
  const pins=apps35([input,"https://docs.example.org/","http://other.org/","https://other.org:8080/a","https://example.org/a?auth=z"]);
  assert.deepEqual(pins,["https://docs.example.org/","https://example.org/"]);
  assert.deepEqual(apps35(JSON.parse(JSON.stringify([pins[1],...pins]))),pins.reverse());
  assert.equal(apps35(Array.from({length:10},(_,i)=>"https://s"+i+".org/")).length,8);
  assert.equal(origin35("https://localhost/a"),"");
});
test("context actions respect language, media, muted actions and seven pins",()=>{
  assert.deepEqual(suggestions35("ru","RU-ru",false,[]),[]);
  assert.deepEqual(suggestions35("ru","und",true,[]),["media"]);
  assert.deepEqual(suggestions35("ru","en-US",true,[]),["translate","media"]);
  assert.deepEqual(toolbar13(["tabs"],["translate"],"ru","es",true),["tabs","media","command"]);
  assert.deepEqual(toolbar13(["media"],[],"ru","es",true),["media","translate","command"]);
  assert.equal(toolbar13(["a","b","c","d","e","f","g"],[],"en","ru",true).length,8);
});
test("extensions and mini apps excluded from private Spotlight",()=>{
  assert.deepEqual(commands13({tools35:"Tools",apps35:"Apps"},"",true),[]);
});

import {canSleep,sleepReason35,load35,eco35,ecoDelay35} from "./src/alpha.ts";
import {pressureLevel,sleepMinutes} from "./src/velocity.ts";
import {restMinutes} from "./src/glide26.ts";
import {readFileSync} from "node:fs";
import vm from "node:vm";
test("sleep reasons, native protection and eviction follow the same rules",()=>{
  const base={id:3,url:"https://site.org/a"};
  for(const [extra,reason] of [[{activity:1},"form"],[{activity:6},"capture"],[{activity:15},"capture"],[{playing:true},"media"],
      [{busy:true},"loading"],[{pending:true},"unloaded"],[{detached:true},"window"],[{pin:true},"kept"],[{protected:true},"kept"],
      [{url:"invalid"},"kept"],[{url:"file:///c:/"},"kept"]]){
    assert.equal(sleepReason35({...base,...extra},[],[],[]),reason);
    assert.equal(canSleep({...base,...extra},[],[],[]),false);
  }
  assert.equal(sleepReason35(base,[],[],[{id:3}]),"download");
  assert.equal(canSleep(base,[],["https://site.org"],[]),false);
  assert.equal(canSleep(base,[0,1,2,3],[],[]),false);
  assert.equal(canSleep(base,[],[],[{id:4}]),true);
});
test("real page script holds a draft during a call and releases after reset",async()=>{
  const listeners={},log=[],callEvents={},form={};
  class HTMLElement {form=form; matches(){return true}}
  const active={active:true,getTracks:()=>["audio","video"].map(kind=>({kind,readyState:"live",addEventListener(){}})),
    addEventListener(name,fn){callEvents[name]=fn}};
  const ctx={document:{},HTMLElement,queueMicrotask,navigator:{mediaDevices:{getUserMedia:async()=>active}},
    ipc:{postMessage:v=>log.push(v)},addEventListener:(event,fn)=>listeners[event]=fn};
  ctx.window=ctx.top=ctx;
  vm.runInNewContext(readFileSync("src/activity.js","utf8"),ctx);
  listeners.change({target:new HTMLElement(),isTrusted:false});
  assert.deepEqual(log,[]);
  listeners.input({target:new HTMLElement(),isTrusted:true});
  await ctx.navigator.mediaDevices.getUserMedia();
  listeners.reset({target:form,defaultPrevented:true});await Promise.resolve();
  callEvents.inactive();listeners.reset({target:form});await Promise.resolve();
  assert.deepEqual(log,["guard:1","guard:15","guard:1","guard:0"]);
});
test("Eco reacts to battery and pressure, respects opt-out and manual profile",()=>{
  assert.equal(eco35("Balanced",true,true,false),"battery");
  assert.equal(eco35("Balanced",true,false,false),"normal");
  assert.equal(eco35("Eco",false,false,false),"manual");
  assert.equal(eco35("Balanced",false,true,true),"load");
  assert.equal(eco35("Balanced",false,true,false),"normal");
  assert.deepEqual([[86,1,0],[1,89,0],[4,4,1],[72,50,0],[65,68,0]].map(args=>load35(...args)),["high","high","high","steady","low"]);
  let pressure=0;
  assert.deepEqual([70,83,93,88,84,76,75].map(r=>pressure=pressureLevel(pressure,r)),[0,1,2,2,1,1,0]);
  assert.deepEqual([false,true,false].map(b=>restMinutes(false,false,false,ecoDelay35(sleepMinutes(0,0,b),true,false),true)),[1.5,1,1.5]);
  assert.equal(ecoDelay35(3,false,false),3);
  assert.equal(ecoDelay35(3,true,true),.25);
  assert.equal(sleepMinutes(5,2,true),1);
});
