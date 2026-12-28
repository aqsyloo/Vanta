import test from "node:test";
import assert from "node:assert/strict";
import {central39,entries39,plan39,archive39} from "./src/archive39.ts";
function make64(count=1){
 const len=51*count,bytes=new Uint8Array(len+98),view=new DataView(bytes.buffer);
 const u16=(p,v)=>view.setUint16(p,v,true),u32=(p,v)=>view.setUint32(p,v,true),u64=(p,v)=>view.setBigUint64(p,BigInt(v),true);
 for(let i=0;i<count;i++){const p=51*i;u32(p,0x02014b50);u16(p+28,5);bytes.set(new TextEncoder().encode("a.txt"),p+46)}
 u32(len,0x06064b50);u64(len+4,44);u64(len+24,count);u64(len+32,count);u64(len+40,len);
 u32(len+56,0x07064b50);u64(len+64,len);u32(len+72,1);
 u32(len+76,0x06054b50);u16(len+84,65535);u16(len+86,65535);u32(len+88,0xffffffff);u32(len+92,0xffffffff);
 return bytes;
}
test("ZIP64 reads full directory beyond 500, without entry data",async()=>{
 const names=await central39(new Blob([make64(650)]));assert.equal(names.length,650);assert.equal(names[649],"a.txt");
 assert.deepEqual(await central39(new Blob([make64(0)])),[]);
});
test("ZIP64 rejects bad offsets, oversized, split and truncated records",async()=>{
 for(const index of [0,28,51,55,67,75,91,107,115,123,127]){
  const bytes=make64();bytes[index]^=255;await assert.rejects(central39(new Blob([bytes])));
 }
 await assert.rejects(central39(new Blob([make64(10001)])));
});
test("Archive filter is case-insensitive, treats names as labels",()=>{
 assert.deepEqual(entries39(["Фото/Зима.PNG","folder/2.txt","a\u202eb.png"],"PNG"),["Фото/Зима.PNG","a�b.png"]);
 for(const name of ["r.RAR","x.7z","выбор.ZiP64"])assert.ok(archive39(name));
 assert.equal(archive39("sample.rar.exe"),false);
});
test("A dropped item gets a review, not an overwrite",()=>{
 assert.equal(plan39("VANTA.md",[],0,1),"review");
 assert.equal(plan39("VANTA.md",["vanta.MD"],1,0),"exists");
 assert.equal(plan39("source",[],1,1),"invalid");
 assert.equal(plan39("",[],0,1),"invalid");
});
