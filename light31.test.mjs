import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lightStrip,lightTracks,stripLayout} from './src/workspace30.ts';
test("Keep ordinary layout for small sessions and when glass is off",()=>{
 for(const w of [560,600,659,660,840,979,980,1024,1280,1440,1920,3840]){
  const original=stripLayout(w);
  assert.deepEqual(lightStrip(w,4,true),{...original,compact:false});
  assert.deepEqual(lightStrip(w,64,false),{...original,compact:false});
  const dense=lightStrip(w,64,true);
  assert.ok(dense.size>=original.size && dense.size<=16 && dense.size%2===0);
 }
 assert.equal(lightStrip(1280,13,true).size,12);
});
test("The active title can expand without moving the logo, even on odd pages",()=>{
 for(let n=1;n<=16;n++){
  const half=Math.ceil(n/2);
  for(let i=0;i<n;i++){
   const sides=lightTracks(half,i,true).split(" 48px ");
   assert.equal(sides.length,2);
   for(const side of sides){
    const repeat=side.match(/^repeat\((\d+),/);
    const units=repeat?Number(repeat[1]):[...side.matchAll(/([\d.]+)fr/g)].reduce((a,v)=>a+Number(v[1]),0);
    assert.ok(Math.abs(units-half)<0.00001);
   }
  }
 }
});

import {lightVisitImages,lightPreviewSize} from './src/aurora.ts';
test("Pressure removes images, never the history or its order",()=>{
 const rows=Array.from({length:40},(_,i)=>({url:String(i),image:i%3===0 ? undefined : "jpeg:"+i}));
 const limited=lightVisitImages(rows,8);
 assert.deepEqual(limited.filter(x=>x.image),rows.filter(x=>x.image).slice(0,8));
 assert.equal(lightVisitImages(limited,8),limited);
 const cleared=lightVisitImages(limited,0);
 assert.equal(cleared.some(x=>x.image),false);
 assert.deepEqual(cleared.map(x=>x.url),rows.map(x=>x.url));
 assert.equal(rows[38].image,"jpeg:38");
});
test("Light previews fit a 320x240 box without upscaling or distorting aspect ratio",()=>{
 assert.deepEqual(lightPreviewSize(1920,1080),[320,180]);
 assert.deepEqual(lightPreviewSize(600,1200),[120,240]);
 assert.deepEqual(lightPreviewSize(250,110),[250,110]);
 assert.deepEqual(lightPreviewSize(10000,1),[320,1]);
});
