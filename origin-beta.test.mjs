import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localTransfer,preview42,status42} from './src/prisma42.ts';
test("Prisma preserves the speed limit, number of streams and explicit start choice",()=>{
 const {href}=preview42(" https://example.org/Origin.zip ");
 for (const lanes of [1,2,4]) for (const rate of [0,256,1024,4096]) for (const mode of ["later","now"])
   assert.deepEqual(localTransfer(href,mode,19,lanes,rate),{action:"add",request:19,url:href,lanes,rate,later:mode==="later"});
});
test("Link confirms cancellation in both languages",()=>{
 assert.equal(status42("cancelled",x=>x),"Отменено");
 assert.equal(status42("cancelled",(_,x)=>x),"Cancelled");
});
