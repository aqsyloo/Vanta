import test from "node:test";
import assert from "node:assert/strict";
import {
  recordMoment,
  normalizeLumen,
  hostRule,
  weekly,
  galleryScene,
  activityPressure,
} from "./src/lumen.ts";
const item = (id, url = "https://example.test/" + id) => ({
  id,
  space: 2,
  url,
  title: "Test " + id,
  folder: "Studio",
  track: { title: "Excluded" },
  activity: 8,
});
test("Lumen saves a bounded, single-space layout without page activity or media", () => {
  const data = recordMoment(
    [
      item(8),
      item(9),
      item(8),
      { ...item(10), space: 3 },
      item(11, "data:text/plain,no"),
      item(12, "https://a:b@example.test"),
      { ...item(13), detached: true },
      item(14, "http://example.test"),
    ],
    2,
    [8, 9, 10, 9, 14],
    0.55,
    0.61,
    74,
    " Studio ",
    42,
  );
  assert.equal(data.label, "Studio");
  assert.deepEqual(data.panes, [8, 9]);
  assert.deepEqual(
    data.pages.map((t) => t.id),
    [8, 9],
  );
  assert.equal(data.pages[1].folder, "Studio");
  assert.equal("track" in data.pages[0], false);
  assert.equal("activity" in data.pages[0], false);
  assert.equal(recordMoment([{ ...item(1), space: 3 }], 3, [1], 0.5, 0.5, 63, ""), null);
  assert.deepEqual(normalizeLumen({ moments: [data] }).moments, [data]);
});
test("Malformed or oversized history and out-of-range values are sanitized", () => {
  const pages = Array.from({ length: 100 }, (_, i) => item(i + 1));
  const m = recordMoment(pages, 2, [2, 3, 4, 5, 6], 12, NaN, 105, "");
  const cfg = normalizeLumen({
    moments: Array(50).fill(m),
    spaceAccent: ["garbage", "#91c9ff"],
    homeSize: 94,
  });
  assert.equal(cfg.moments.length, 12);
  assert.deepEqual(cfg.spaceAccent, ["", "#91c9ff", ""]);
  assert.equal(m.pages.length, 64);
  assert.equal(m.panes.length, 4);
  assert.equal(m.x, 0.8);
  assert.equal(m.y, 0.5);
  assert.equal(m.wall, -1);
  assert.deepEqual(normalizeLumen({ moments: [null, 1, "", {}, []] }).moments, []);
  assert.equal(cfg.homeSize, 6);
});
test("Space routing accepts hostnames only", () => {
  for (const bad of [
    "",
    "javascript:alert(1)",
    "https://u:p@domain.test",
    "localhost:8085",
    "https://example.test/path",
    "a b",
    "a?b",
    "file://test",
  ])
    assert.equal(hostRule(bad), "");
  assert.equal(hostRule("https://EXAMPLE.test/"), "example.test");
  assert.equal(hostRule("пример.рф"), "xn--e1afmkfd.xn--p1ai");
});
test("Protection totals use local date keys across month and year boundaries", () => {
  const days = weekly(
    { "2025-12-31": { total: 7, tracking: 4 }, "2026-1-2": { total: 2 } },
    new Date(2026, 0, 2, 12),
  );
  assert.equal(days.length, 7);
  assert.equal(days[4].tracking, 4);
  assert.equal(days[6].total, 2);
});
test("Time-aware wallpaper rotation covers every Lumen wallpaper and honors load", () => {
  const all = new Set();
  for (let day = 1; day <= 6; day++) for (let hour = 0; hour < 24; hour++) all.add(galleryScene(hour, day));
  assert.deepEqual(
    [...all].sort((a, b) => a - b),
    Array.from({ length: 30 }, (_, i) => 63 + i),
  );
  assert(!activityPressure(false, false, 0, false));
  for (let k = 0; k < 4; k++) assert(activityPressure(k === 0, k === 1, Number(k === 2), k === 3));
});
