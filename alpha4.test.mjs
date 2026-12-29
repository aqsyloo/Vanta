import test from "node:test";
import assert from "node:assert/strict";
import {recordMoment} from "./src/lumen.ts";
import {packProject,matchSnapshot,selectedProject,readProject,linkProject,projectHeader} from "./src/workspace30.ts";
const rows=["https://example.org/a","https://example.org/a","https://example.com/","https://example.org/?q=sample"].map((url,i)=>({url,space:1,id:i+1,folder:"Дизайн",pin:i===1}));
const m=recordMoment(rows,1,[1,3],.56,.5,23,"example");
test("compare before selecting a missing second copy, ignore other spaces and detached windows",()=>{
  const existing=matchSnapshot(m,[{...rows[0],id:15},{...rows[1],space:3},{...rows[2],detached:true}]);
  assert.deepEqual([...existing],[[1,15]]);
  assert.equal(selectedProject(m,new Set()),null);
  const p=selectedProject(m,new Set([2,3,200]));
  assert.deepEqual(p.panes,[3]);assert.equal(existing.has(p.pages[0].id),false);
  assert.deepEqual(packProject(p).pages.map(v=>v.id),[1,2]);
  assert.equal(m.pages.length,4);
});
test("Link 5 travels as a legacy text payload and JSON stays portable",()=>{
  const p=linkProject(m);
  assert.equal(p.skipped,1);assert.ok(p.canSend);
  assert.ok(p.text.startsWith("VANTA:W1:"));assert.ok(!p.text.includes("sample"));
  for(const raw of [p.text,p.data]){
    const target=readProject(raw,2);assert.equal(target.pages.length,3);assert.equal(target.pages[1].pin,true);
    assert.deepEqual(target.panes,[1,3]);assert.equal(target.pages[0].folder,"Дизайн");
    assert.equal(readProject(raw,3),null);
  }
  assert.equal(linkProject(null),null);
});
test("invalid transport, mixed invalid addresses and excessive UTF8 byte size fail closed",()=>{
  const p=JSON.parse(packProject(m).data);
  for(const url of ["https://@example.org/","https://e%78ample.org/","https://user:pw@example.org","http://example.org","https://example.org/#x","file:///private"]){
    const pages=[p.pages[0],{...p.pages[1],url}];
    assert.equal(readProject(projectHeader+JSON.stringify({...p,pages,panes:[]}),1),null)
  }
  assert.equal(readProject("VANTA:W2:"+JSON.stringify(p),1),null);
  assert.equal(readProject(JSON.stringify({...p,x:"?"}),1),null);
  assert.equal(readProject(JSON.stringify({...p,note:"я".repeat(262144)}),1),null);
});
