import test from "node:test";
import assert from "node:assert/strict";
import {encode40,decode40,merge40} from "./src/clip40.ts";
test("Origin clipboard has a single explicit UTF-8 item with original whitespace",()=>{
 const value="  VANTA · Палитра 🌌\n#A8F4DE\n";
 assert.equal(encode40(value),"VANTA:C1:"+value);assert.equal(decode40(encode40(value)),value);
 assert.equal(encode40("a".repeat(4096)).length,4105);
 assert.equal(decode40("VANTA:W1:"+value),"");
});
test("Sensitive clipboard items, control characters, pairing links and long input stay out",()=>{
 for(const s of ["","   ","access_token=123","secret: text","password=foo","https://u:p@example.org/","vanta://pair?a=1","123456","Bearer example","text\u202etest","x\0","key=12345","пароль=пароль","a".repeat(4097),"\udfff"]){
  assert.equal(encode40(s),"");assert.equal(decode40("VANTA:C1:"+s),"");
 }
});
test("Keeping an item is explicit, deduplicated and bounded to 20",()=>{
 const items=Array.from({length:20},(_,i)=>({text:"Line "+i}));
 assert.equal(merge40(items,""),items);
 const next=merge40(items,"Line 3");assert.equal(next[0].text,"Line 3");
 assert.equal(next.length,20);assert.equal(merge40(next,"New").at(-1).text,"Line 18");
});
