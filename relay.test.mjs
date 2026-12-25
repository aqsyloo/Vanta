import { test } from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import { restoreTabs } from "./src/responsiveness.ts";
import { recoveryEncoder } from "./src/ultimate.ts";
import { releaseNotes, releaseTags, newer } from "./src/release.ts";

const hook=registerHooks({resolve(spec,ctx,next) {
  return next(spec==="./mirage24"?"./mirage24.ts":spec,ctx);
}});
const { trail25, decode25 }=await import("./src/relay25.ts");
hook.deregister();
const row=(id,space=0,parent24=undefined)=>({id,space,parent24,title:"Test",url:"https://example.org/"+id});
test("A trail preserves parent indices with reordered and private rows",()=>{
  const rows=[row(7,0,9),row(8,3,9),row(9),row(11,0,7),row(12,1,7)];
  const wire=trail25(rows,9);
  assert.deepEqual(wire.map(x=>x.parent),[-1,0,1]);
  assert.deepEqual(decode25(JSON.stringify(wire)),wire);
  assert.deepEqual(trail25(rows,8),[]);
  assert.deepEqual(trail25([row(1),{...row(2,0,1),url:"http://example.org/"}],1),[]);
});
test("Reject cycles, malformed parents, credentials, overlong lists and oversized UTF-8 data",()=>{
  const url="https://example.org/";
  for (const bad of [[{url,parent:0}],[{url,parent:-2}],[{url,parent:"-1"}],[{url,parent:0.2}],[{url,parent:-1,token:""}],Array(51).fill({url,parent:-1}),[{url:"https://me@test.example",parent:-1}],[{url:url+"界".repeat(3000),parent:-1}]]) {
    assert.deepEqual(decode25(JSON.stringify(bad)),[]);
  }
  assert.equal(decode25(JSON.stringify(Array(50).fill({url,parent:-1}))).length,50);
});
test("Session encoding preserves links and ignores cross-space and cyclic references",()=>{
  const encode=recoveryEncoder();
  const tabs=[row(2,0,1),row(1),row(3,3,1),row(4,1,1)];
  const stored=JSON.parse(encode(tabs));
  assert.equal(stored.length,3);
  assert.equal(restoreTabs(stored)[0].parent24,1);
  assert.equal(restoreTabs(stored)[2].parent24,undefined);
  assert.equal(restoreTabs([row(1,0,2),row(2,0,1)]).filter(x=>x.parent24).length,1);
  assert.equal(JSON.parse(encode([row(2),...tabs.slice(1)]))[0].parent24,undefined);
});
test("Stable, beta and RC selection and safe text notes",()=>{
  assert.equal(newer("v1.16.0-rc.2","1.15.0"),true);
  assert.equal(newer("v1.16.0-rc.2","1.16.0"),false);
  assert.equal(newer("v1.16.0-beta.3","1.16.0-rc.1"),false);
  assert.equal(newer("v1.16.0-rc.2","1.16.0-rc.1"),true);
  assert.equal(releaseTags("v1.16.0-rc.1|v1.16.0-beta.1").stable,"");
  assert.equal(releaseNotes("a|b|"+Buffer.from("Обновление").toString("base64")),"Обновление");
  assert.equal(releaseNotes("x|y|??"),"");
});
