import { test } from "node:test";
import assert from "node:assert/strict";
import {
  inWindow,
  cleanTracking,
  lensLink,
  validDir,
  readPreset,
  rcScenes,
  palette,
} from "./src/candidate.ts";
import { transferPlan } from "./src/alpha.ts";
test("Download hours cross midnight and exclude the exact end", () => {
  const at = (h, m = 0) => new Date(2026, 1, 1, h, m);
  assert(inWindow("23:00", "04:00", at(23)));
  assert(inWindow("23:00", "04:00", at(3, 59)));
  assert(!inWindow("23:00", "04:00", at(4)));
  assert(!inWindow("08:00", "18:00", at(7, 59)));
  assert(inWindow("08:00", "08:00", at(4)));
});
test("Priority, manual pause and the schedule do not steal each other's transfers", () => {
  const run = [1, 2, 3].map((key) => ({ key, paused: key === 1 }));
  const a = transferPlan(run, true, false, new Set(), 3);
  assert.deepEqual(a.actions, [{ key: 2, resume: false }]);
  const b = transferPlan(
    run.map((v) => ({ ...v, paused: v.key !== 3 })),
    true,
    true,
    a.next,
    3,
  );
  assert.deepEqual(b.actions, [{ key: 3, resume: false }]);
  const c = transferPlan(
    run.map((v) => ({ ...v, paused: true })),
    false,
    false,
    b.next,
  );
  assert.deepEqual(c.actions, [
    { key: 2, resume: true },
    { key: 3, resume: true },
  ]);
});
test("Subdirectories are single portable Windows names", () => {
  for (const s of [
    "",
    "..",
    "Downloads/Other",
    "a\\b",
    "C:",
    "NUL",
    "lpt1",
    "LPT²",
    "con ",
    " bad",
    "a".repeat(49),
  ])
    assert(!validDir(s), s);
  assert(validDir("Книги 2026"));
});
test("Cleaning keeps repeated keys, encoding, fragments and signed URLs", () => {
  assert.equal(
    cleanTracking("https://a.org/?utm_medium=w&q=x%20y&fbclid=b&q=2#p"),
    "https://a.org/?q=x%20y&q=2#p",
  );
  for (const s of [
    "https://a.org/?utm_x=1&X-Amz-Signature=abc",
    "file:///files?gclid=2",
    "hello?gclid=x",
  ])
    assert.equal(cleanTracking(s), s);
});
test("Lens accepts HTTPS image links and omits the fragment", () => {
  for (const s of [
    "http://a.org",
    "https://127.0.0.1/x",
    "https://user:pass@a.com",
    "https://192.168.10.1/",
    "https://host.local/a",
    "javascript:void(0)",
  ])
    assert.equal(lensLink(s), "");
  assert.equal(
    new URL(lensLink("https://a.org/a.jpg#a")).searchParams.get("url"),
    "https://a.org/a.jpg",
  );
});
test("Only validated wallpaper settings are imported", () => {
  const scene = {
    scene: 32,
    fps: 60,
    pace: 1,
    particles: 3,
    intensity: 85,
    ink: "#fffFFF",
    cycle: true,
    cursorFx: true,
    reactive: false,
    blur: 2,
    dim: 15,
  };
  const file = { type: "vanta.wallpaper.1", ...scene, updates: true };
  assert.deepEqual(readPreset(file), scene);
  for (let id = 51; id <= 57; id++)
    assert.equal(readPreset({ ...file, scene: id }).scene, id);
  for (const bad of [
    { type: "backup" },
    { scene: 58 },
    { pace: NaN },
    { particles: 9 },
    { fps: 900 },
    { ink: "url(x)" },
    { reactive: 1 },
  ])
    assert.throws(() => readPreset({ ...file, ...bad }));
  assert.equal(new Set(rcScenes).size, 12);
  assert.equal(palette.length, rcScenes.length);
});
