import test from "node:test";
import assert from "node:assert/strict";
import {platform38,compare38,bulk38} from "./src/origin38.ts";
test("Origin identifies final package suffixes only",()=>{
 for(const n of ["setup.ExE","C:\\apps\\vanta.msixbundle","x/app.msi","x.AppX","x.appxbundle","app.msix"])assert.equal(platform38(n),"Windows");
 assert.equal(platform38("x/Origin.APK"),"Android");
 assert.equal(platform38("x\\Origin.ipa"),"iOS");
 for(const n of ["a.apk.jpg","a.ipa?x",".exe","c:/a.msi/readme","a\u202eb.exe","a\u2067.exe","a.exe ",""])assert.equal(platform38(n),"");
});
test("Origin compares the full SHA-256, case insensitive",()=>{
 const a="abc1".repeat(16);
 for(const [b,r] of [["","empty"],[" "+a.toUpperCase()+"\n","match"],[a.slice(0,63)+"0","mismatch"],["1".repeat(63),"invalid"],["z".repeat(64),"invalid"],[a+"1","invalid"]])assert.equal(compare38(a,b),r);
});
test("Bulk actions count eligible direct downloads only",()=>{
 assert.deepEqual(bulk38(["active","queued","paused","error","changed","stopping","done"].map(state=>({state}))),{pause:2,resume:1,stopping:true});
 assert.deepEqual(bulk38([]),{pause:0,resume:0,stopping:false});
});
