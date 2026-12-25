import test from "node:test";
import assert from "node:assert/strict";
import { glassDefaults, glassPolicy, normalizeGlass } from "./src/liquid.ts";

const regular = {
  glass: 3, desktopGlass: true, lite26: false, oled16: false,
  liquidGlass: true, streamer: false, material26: "Crystal",
};
test("Liquid Glass uses the app scene until a native backdrop is selected", () => {
  assert.deepEqual(normalizeGlass(null), glassDefaults);
  assert.deepEqual(normalizeGlass({glassAlpha:89}), glassDefaults);
  assert.deepEqual(normalizeGlass({desktopGlass:false,glassAlpha:89}), {desktopGlass:false,glassAlpha:89});
  assert.equal(normalizeGlass({glassAlpha:62}).glassAlpha,62);
  assert.equal(normalizeGlass({glassAlpha:Infinity}).glassAlpha,glassDefaults.glassAlpha);
  assert.equal(normalizeGlass({glassAlpha:-2}).glassAlpha,20);
  assert.equal(normalizeGlass({glassAlpha:117}).glassAlpha,100);
  assert.equal(normalizeGlass({desktopGlass:"true"}).desktopGlass,false);
  for (const mode of [2,3])
    assert.deepEqual(glassPolicy({...regular,glass:mode},false,false),{enabled:true,native:true,mode});
});
test("A desktop backdrop is disabled for private, locked, opaque and low-cost surfaces", () => {
  for (const patch of [
    {desktopGlass:false},{streamer:true},{liquidGlass:false},{oled16:true},
    {material26:"Obsidian"},{lite26:true},{glass:1},{glass:4},
  ]) assert.equal(glassPolicy({...regular,...patch},false,false).mode,1);
  for (const [restricted,opaque] of [[true,false],[false,true],[true,true]])
    assert.deepEqual(glassPolicy(regular,restricted,opaque),{enabled:false,native:false,mode:1});
});
