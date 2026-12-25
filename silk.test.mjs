import {test} from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {byTopic,topic,profileLabels} from "./src/silk23.ts";
import {pageWindow} from "./src/ultimate.ts";

test("topic strip preserves pinned, user grouped, protected and private tabs",()=>{
  const t=(id,host,opt={})=>({id,space:0,title:"",url:"https://"+host+"/",...opt});
  const rows=[t(1,"steam.com",{pin:true}),t(2,"github.com"),t(3,"example.com",{title:"Музыка"}),t(4,"youtu.be",{folder:"Room"}),t(5,"crates.io"),t(6,"github.com",{protected:true}),t(7,"gitlab.com",{space:3})];
  assert.deepEqual(byTopic(rows).map(t=>t.id),[1,2,5,4,3,6,7]);
  assert.deepEqual(rows.map(t=>t.id),[1,2,3,4,5,6,7]);
  assert.equal(topic(t(8,"unknown.org",{url:"file:///game"})),-1);
  assert.equal(topic(t(9,"youtube.com",{title:"game"})),1);
  assert.equal(topic(t(10,"docs.org",{detached:true})),-1);
});
test("profile labels tolerate old and malformed data",()=>{
  assert.equal(profileLabels(undefined).length,4);
  assert.deepEqual(profileLabels([null, {avatar:-3,name:42}])[1],{name:"",avatar:1});
  assert.equal(profileLabels([{name:"a".repeat(90)}])[0].name.length,24);
});
test("large topic groups can reach every page of the strip",()=>{
  const tabs=byTopic(Array.from({length:1000},(_,id)=>({id,space:0,title:"",url:id%2?"https://github.com":"https://youtube.com"})));
  for (const id of [999,0,500,51,100])assert.ok(pageWindow(tabs,id).shown.some(t=>t.id===id));
});
test("scroll IPC ignores synthetic events and zoom, rate limits direction signals",()=>{
  const messages=[],events={};
  let now=500;
  const ctx={document:{},navigator:{},performance:{now:()=>now},ipc:{postMessage:v=>messages.push(v)},addEventListener:(k,fn)=>{events[k]=fn}};
  ctx.window=ctx.top=ctx;
  vm.runInNewContext(readFileSync("src/activity.js","utf8"),ctx);
  const event={deltaX:0,deltaY:84,isTrusted:true};
  events.wheel({...event,isTrusted:false});events.wheel({...event,ctrlKey:true});
  assert.equal(messages.length,0);
  events.wheel(event);events.wheel(event);now+=350;
  events.wheel({...event,deltaY:-80});
  assert.deepEqual(messages,["silk-down","silk-up"]);
});
