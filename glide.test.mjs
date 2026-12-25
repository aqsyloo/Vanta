import {test} from "node:test";
import assert from "node:assert/strict";
import {dailyGlide, switchOrder, pinURL, normalize26, validInbox, restMinutes, gameOptions} from "./src/glide26.ts";

test("Glide Switch stays inside one space, omits detached and closed tabs, and keeps unseen rows",()=>{
  const rows=[1,2,3,4,5,6].map(id=>({id,space:id===3?3:0,detached:id===6}));
  const recent=[3,6,2,5,2,7];
  assert.deepEqual(switchOrder(rows,recent,4,0),[4,2,5,1]);
  assert.deepEqual(switchOrder(rows,recent,3,3),[3]);
  assert.deepEqual(recent,[3,6,2,5,2,7]);
});
test("Dock validates stored pins, deduplicates canonical HTTPS and filters unknown commands",()=>{
  for (const raw of ["", null, [], "file:///C:/test", "http://example.org", "https://a:b@example.org", "javascript:void(0)", "x".repeat(2050)])
    assert.equal(pinURL(raw),"");
  const pins=["example.org","https://EXAMPLE.org/",...Array.from({length:8},(_,i)=>"example.org/"+i)];
  const result=normalize26({pins26:pins,tools26:["media","a","media","gaming"],material26:"No",game26:"x"});
  assert.equal(result.material26,"Crystal");
  assert.equal(result.pins26.length,6);
  assert.equal(result.pins26[1],"https://example.org/0");
  assert.deepEqual(result.tools26,["media","gaming"]);
  assert.equal(result.dock26,false);
  assert.equal(result.game26,"auto");
});
test("Inbox ignores expired and future offers and limits visible items",()=>{
  const now=2000000000,day=86400000;
  const items=Array.from({length:45},(_,i)=>({url:"https://example.org/"+i,at:now-i}));
  const bad=[now-day*7, now+1].map(at=>({at,url:"https://example.org/dead"}));
  assert.deepEqual(validInbox([...bad,{url:"file:///a",at:now},...items],now),items.slice(0,30));
  assert.equal(validInbox(items,now+day*7).length,0);
});
test("Wallpaper schedule covers the 12 new scenes at exact local time boundaries",()=>{
  const scenes=new Set();
  for(let day=1;day<=3;day++){
    for(let hour=0;hour<24;hour++)scenes.add(dailyGlide(hour,day));
    for(const boundary of [6,11,17,22])assert.notEqual(dailyGlide(boundary-1,day),dailyGlide(boundary,day));
    assert.equal(dailyGlide(23,day),dailyGlide(0,day));
  }
  assert.deepEqual([...scenes].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>51+i));
});
test("Automatic rest respects manual timing and retains recent pages for longer",()=>{
  assert.equal(restMinutes(false,false,false,0,false),0);
  assert.equal(restMinutes(true,true,true,15,true),22.5);
  assert.deepEqual([[true,true,false],[false,true,false],[false,false,false],[false,false,true]]
    .map(args=>restMinutes(...args,0,true)),[.25,1,1.5,3]);
  assert.equal(gameOptions("competitive").pause,true);
  assert.equal(gameOptions("stream").hud,false);
  assert.equal(gameOptions("balanced").quiet,false);
  assert.equal(gameOptions("auto"),undefined);
});
