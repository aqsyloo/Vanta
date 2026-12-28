import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preview42,response42,status42} from './src/prisma42.ts';
test("Prisma previews the exact canonical URL and rejects ambiguous destinations",()=>{
  assert.deepEqual(preview42(" https://EXAMPLE.org/File.zip "),{href:"https://example.org/File.zip",host:"example.org",file:"File.zip"});
  for(const raw of ["", "http://example.org/a","https://example.org/", "https://a.org/../", "https://localhost/a", "https://192.168.3.8/b", "https://u@a.org/f", "https://@a.org/f","https://a.org/f?secret=1","https://a.org/f#c","https://a.org/a\u202eb","https://a.org/"+"x".repeat(4096)])
    assert.equal(preview42(raw),undefined,raw);
});
test("A queue check, a duplicate and a missing response are not delivery receipts",()=>{
  const ru=s=>s;
  assert.equal(response42("check","connected"),"connected");
  assert.equal(response42("local","",""),"vanta");
  assert.equal(response42("local","","duplicate"),"duplicate");
  assert.equal(response42("local",""),"failed");
  assert.equal(response42("prism","ok"),"prism");
  assert.equal(response42("prism",""),"unknown");
  assert.equal(status42("bad",ru),"");
  assert.match(status42("vanta",ru),/на паузе/);
})
