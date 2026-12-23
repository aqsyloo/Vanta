import { test } from "node:test";
import assert from "node:assert/strict";
import { smartColor, recentPreviews, orbitNames } from "./src/aurora.ts";
import { existsSync } from "node:fs";

test("Smart Colors ignores grey, transparent pixels and isolated outliers", () => {
  const ignored = [0, 255, 255, 20, 255, 255, 255, 255];
  assert.equal(smartColor(new Uint8ClampedArray(ignored)), "");
  const pixels = new Uint8ClampedArray([
    ...ignored,
    255,
    0,
    0,
    255,
    0,
    0,
    255,
    255,
    0,
    0,
    255,
    255,
  ]);
  assert.equal(smartColor(pixels), "rgb(102,102,255)");
  assert.equal(smartColor(pixels, true), "rgb(0,0,138)");
});
test("Preview cache stays bounded through replacement and tab churn", () => {
  let data = {};
  for (let id = 1; id <= 500; id++) data = recentPreviews(data, id, "a");
  data = recentPreviews(data, 499, "b");
  assert.equal(Object.keys(data).length, 16);
  assert.equal(data[499], "b");
  assert.equal(data[1], undefined);
});
test("All seven planets have local fallback images", () => {
  assert.equal(orbitNames.length, 7);
  orbitNames.forEach((name, i) =>
    assert.ok(existsSync("src/orbit/thumb" + (i + 1) + ".webp"), name),
  );
});
