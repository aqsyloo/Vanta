import test from "node:test";
import assert from "node:assert/strict";
import {percent36,select36,back36,swap36,read36} from "./src/flow36.ts";
import {commands13} from "./src/nav.ts";
const rows=Array.from({length:6},(_,i)=>({id:i+1,url:"https://site"+i+".org/"}));
test("Flow supports 2, 3 and 4 slots and removes blank, detached and duplicate pages",()=>{
  for(let n=2;n<=4;n++)assert.equal(select36([1,1],rows,n).length,n);
  assert.deepEqual(select36([2,4,4],[{id:7,url:""},{id:8,url:"https://a.org/",detached:true},...rows],8),[2,4,1,3]);
  assert.deepEqual(swap36([3,5,4,6],3),[6,5,4,3]);
  assert.deepEqual(commands13({flow36:"VANTA Flow"},"",true),[]);
});
test("restore a floating slot only if the other tabs are still in place",()=>{
  const ids=[2,4,6,3];
  for(let id of ids)assert.deepEqual(back36(ids,id,ids.filter(i=>i!==id),rows),ids);
  assert.deepEqual(back36(ids,4,[2,3,6],rows),[]);
  assert.deepEqual(back36(ids,4,[2,6,3],rows.slice(0,5)),[]);
  assert.deepEqual(back36(ids,4,[2,6,3],rows.map(t=>({...t,detached:t.id===6}))),[]);
});
test("width and height use native limits, persist separately, reject invalid settings",()=>{
  for(const x of [28,42,50,67,72])for(const y of [28,33,50,72])assert.deepEqual(read36(JSON.parse(JSON.stringify({x,y}))),{x,y});
  assert.equal(percent36(NaN),50);assert.equal(percent36(0),28);assert.equal(percent36(80),72);
  assert.deepEqual(read36({y:"33"}),{x:50,y:50});
});
import {focus36} from "./src/prism.ts";
test("Focus handles midnight, end boundary, overlapping timers, and empty lists",()=>{
  const config={focusEnd:0,focusList:["site.org"],focusFrom:"22:15",focusTo:"06:30",focusDaily:true};
  const at=(d,h,m)=>new Date(2026,1,d,h,m);
  const end=+at(2,6,30);
  assert.equal(focus36(config,at(1,22,14)).until,0);
  assert.equal(focus36(config,at(1,22,15)).until,end);
  assert.equal(focus36(config,at(2,6,29)).until,end);
  assert.equal(focus36(config,at(2,6,30)).until,0);
  assert.equal(focus36({...config,focusList:[]},at(1,23,0)).until,0);
  assert.equal(focus36({...config,focusEnd:end+10000},at(2,3,0)).until,end+10000);
  assert.equal(focus36({...config,focusDaily:false,focusEnd:end-60000},at(2,3,0)).until,end-60000);
});
test("private windows leave scene and layout tools out of the command list",()=>{
  assert.deepEqual(commands13({aurora36:"Polar lights",flow36:"VANTA Flow"},"",true),[]);
});
