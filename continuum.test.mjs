import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync as file, readdirSync as ls } from "node:fs";
import { scenes, colors, sceneId, scheduled } from "./src/continuum.ts";
import { shelfRange } from "./src/shelf.ts";
const text = (path) => file(path, "utf8");
const ios = "ios/Vanta/Assets.xcassets/";
const android = "android/app/src/main/res/drawable-nodpi/";
test("Continuum ships the same 104 unique scenes in each picker and static fallback", async () => {
  assert.equal(new Set(scenes).size, 104);
  assert.equal(colors.length, scenes.length);
  const site = await import(
    "data:text/javascript;base64," +
      file("docs/catalogue.js").toString("base64")
  );
  assert.deepEqual(site.scenes, scenes);
  for (const [source, start, end] of [
    ["ios/Vanta/Vanta.swift", "let continuumNames = [", "]"],
    [
      "android/app/src/main/java/io/github/aqsyloo/vanta/BrowserActivity.java",
      "WALL_NAMES={",
      "}",
    ],
  ]) {
    const labels = text(source).split(start)[1].split(end)[0];
    assert.deepEqual(JSON.parse("[" + labels + "]"), scenes);
  }
  for (const path of [ios, android, "docs/continuum"])
    assert.equal(ls(path).filter((x) => /^scene\d+\./.test(x)).length, 104);
  for (const [i, name] of scenes.entries()) {
    const mini = "mini" + (i + 1);
    const thumbs = ios + mini + ".imageset/";
    const image = JSON.parse(text(thumbs + "Contents.json")).images[0].filename;
    assert.deepEqual(file(thumbs + image), file(android + mini + ".jpg"));
    assert(
      text(
        "android/app/src/main/java/io/github/aqsyloo/vanta/BrowserActivity.java",
      ).includes("R.drawable." + mini),
    );
    const id = "scene" + (i + 1),
      suffix = id + ".webp",
      dir = ios + id + ".imageset/";
    assert(text("docs/aurora.js").includes('"' + name + '"'));
    const jpg = JSON.parse(text(dir + "Contents.json")).images[0].filename;
    assert.deepEqual(file(dir + jpg), file(android + id + ".jpg"));
    assert.equal(
      file("docs/continuum/" + suffix).toString("ascii", 8, 12),
      "WEBP",
    );
    assert(text("src/orbit.rs").includes('"/continuum/' + suffix + '"'));
  }
});
test("Custom images survive migration and every old built-in maps into the new library", () => {
  assert.equal(sceneId(0), 0);
  assert.equal(sceneId(NaN), 0);
  for (let id = 1; id <= 57; id++) assert.ok(scenes[sceneId(id) - 1]);
  for (let hour = 0; hour < 24; hour++)
    for (const second of [true, false])
      assert.ok(scenes[scheduled(hour, second) - 1]);
});
test("Tab shelf windows very large sessions and clamps a filtered search", () => {
  for (const n of [1, 3, 5]) {
    const end = shelfRange(1000, 1e6, 420, n, 64);
    assert.equal(end.last, 1000);
    assert(end.first >= 1000 - 11 * n);
    const few = shelfRange(2, 1e6, 420, n, 64);
    assert.equal(few.first, 0);
    assert.equal(few.last, 2);
    assert.deepEqual(shelfRange(0, 200, 420, n, 64), {
      first: 0,
      last: 0,
      total: 0,
    });
  }
});

test("Wallpaper preferences stay local to each scene and accept only bounded display options", async () => {
  const { cleanStudio, sceneView } = await import("./src/continuum.ts");
  const prefs = cleanStudio({
    starredScenes: [1, 3, 3, scenes.length+1, -4],
    sceneProfiles: {
      2: {
        fps: 144,
        ink: "#23da80",
        pace: 2,
        reactive: true,
        dim: 110,
        autoInstall: true,
      },
      3: { fps: 999, pace: -1, ink: "bad" },
      [scenes.length+2]: { pace: 2 },
    },
  });
  assert.deepEqual(prefs.starredScenes, [1, 3]);
  assert.deepEqual(prefs.sceneProfiles, {
    2: { fps: 144, ink: "#23da80", pace: 2, reactive: true },
  });
  const base = { ...prefs, scene: 1, fps: 30 };
  assert.equal(sceneView(base, 2).fps, 144);
  assert.equal(sceneView(base, 3).fps, 30);
  assert.equal(base.fps, 30);
});
test("Auto mode caps the GPU budget and honors lower chosen rates", async () => {
  const { frameLimit } = await import("./src/phantom14.ts");
  assert.equal(frameLimit(240, "auto", false), 144);
  assert.equal(frameLimit(240, "auto", true), 30);
  assert.equal(frameLimit(15, "auto", true), 15);
  assert.equal(frameLimit(240, "full", false), 240);
});
