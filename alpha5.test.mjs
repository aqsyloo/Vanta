import test from "node:test";
import assert from "node:assert/strict";
import {ratio34,controls34,policy34} from "./src/queue34.ts";
import {directURL} from "./src/workbench.ts";
test("no restart or deletion while a segment is being written",()=>{
  for(const name of ["active","stopping"]){
    assert.equal(controls34(name).remove,false);
    assert.equal(controls34(name).resume,false);
  }
  assert.equal(controls34("changed").resume,false);
  assert.equal(controls34("network").resume,true);
  assert.equal(controls34("queued").first,true);
});
test("progress survives an unknown content length",()=>{
  for(const [done,total,state,result] of [[6,0,"active",0],[0,0,"done",1],[150,100,"active",1],[3,4,"paused",.75]])
    assert.equal(ratio34({done,total,state}),result);
});
test("gaming, history and schedule holds are independent",()=>{
  for(let n=0;n<16;n++)assert.equal(policy34(!!(n&1),!!(n&2),!!(n&4),!!(n&8)),!!(n&9)||(n&6)===2);
});
test("no tokens or local paths accepted for the persistent queue",()=>{
  for(const url of ["https://user@example.com/a","https://example.com/a?token=redacted","file:///c:/demo","https://127.0.0.1/a"])assert.equal(directURL(url),"");
});
