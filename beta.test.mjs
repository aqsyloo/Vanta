import test from "node:test";
import assert from "node:assert/strict";
import {clean28,profiles,materials,encodeLook,parseLook,effectiveCap,percent} from "./src/beta.ts";
test("Link 4 canonical round trips for each built-in look",()=>{
  for(let scene=1;scene<=104;scene++)for(const material26 of materials)
    assert.deepEqual(parseLook(encodeLook(scene,material26)),{scene,material26})
});
test("Plain text and untrusted values never set a wallpaper",()=>{
 for(const s of ["","VANTA:L4:00:2","VANTA:L4:105:1","VANTA:L4:1:4","VANTA:L4:2:1\n","VANTA:L4:1:3:1","https://example.com/"])
   assert.equal(parseLook(s),null);
 assert.equal(encodeLook(104,"bad"),"");
});
test("Lumen budgets respond to pressure and preserve low frame limits",()=>{
 for(const p of profiles)assert.ok(effectiveCap(p,60,true)<=30);
 assert.equal(effectiveCap("Ultra",30,false),60);
 assert.equal(effectiveCap("Gaming",10,false),10);
 assert.equal(effectiveCap("Eco",60,false),24);
 assert.equal(clean28({profile28:"?",clock28:-1}).profile28,"Balanced");
 assert.equal(percent(0,0),null);
 assert.equal(percent(101,100),100)
});
