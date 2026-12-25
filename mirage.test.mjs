import { test } from "node:test";
import assert from "node:assert/strict";
import { branch24, roots24, copyTrail24, pack24, shortcut24 } from "./src/mirage24.ts";

test("Explicit provider shortcuts preserve the query and never reinterpret a URL", () => {
  assert.equal(shortcut24(" @GitHub  C++ & café ").url, "https://github.com/search?q=C%2B%2B%20%26%20caf%C3%A9");
  assert.equal(shortcut24("@steam игра").url, "https://store.steampowered.com/search/?term="+encodeURIComponent("игра"));
  assert.equal(shortcut24("@youtube a?b").url, "https://www.youtube.com/results?search_query=a%3Fb");
  for (const q of ["@steam ", "me@github site","@other q", "https://example.com/@youtube hello"]) assert.equal(shortcut24(q),null);
});

const tab = (id, parent24, space=0) => ({id, parent24, title:"Example",url:"https://example.org/"+id,space});
test("Trails respect spaces, preserve sibling order and stop at cycles", () => {
  const tabs=[tab(1),tab(2,1),tab(3,1),tab(4,2),tab(5,2,3),tab(6,87)];
  assert.deepEqual(roots24(tabs).map(x=>x.id),[1,5,6]);
  assert.deepEqual(branch24(tabs,1).map(x=>[x.item.id,x.depth]),[[1,0],[2,1],[4,2],[3,1]]);
  assert.deepEqual(branch24(tabs,7),[]);
  assert.equal(branch24([tab(1,2),tab(2,1)],1).length,2);
  assert.equal(branch24(Array.from({length:5000},(_,i)=>tab(i+1,i)),1).length,5000);
});

test("Restoring a subtree remaps local IDs and drops unrelated state", () => {
  let n=20;
  const branch=pack24([{...tab(7,3),draft:"never serialize",form:true},tab(8,7)]);
  assert.equal("draft" in branch[0],false);
  assert.equal("form" in branch[0],false);
  const reopened=copyTrail24(branch,()=>++n);
  assert.equal(reopened[0].parent24,undefined);
  assert.equal(reopened[1].parent24,21);
  assert.ok(reopened.every(row=>row.pending));
  assert.equal(branch[1].parent24,7);
});
