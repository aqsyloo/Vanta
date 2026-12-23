import test from "node:test";
import assert from "node:assert/strict";
import { report, preferenceReset, importStars } from "./src/polish.ts";
import { restoreTabs } from "./src/responsiveness.ts";
test("RC diagnostics expose only measured fields", () => {
  const d = report(
    5,
    2,
    "ru",
    true,
    -1,
    { median: 2.928, tail: 5.759 },
    "Edg/144.0 secret",
    "1.0.0-rc.2",
  );
  assert(!JSON.stringify(d).includes("secret"));
  assert.equal(d.cpuPercent, null);
  assert.deepEqual(d.uiResponseMs, { median: 2.93, p95: 5.76 });
});
test("Reset never overwrites the vault, security preferences or content", () => {
  const d = {
    lockStart: true,
    clear: true,
    allow: ["local"],
    stars: [{ url: "https://site.test" }],
    tempo: 180,
    scene: 0,
    log: [],
    events: [],
    desk: "note",
  };
  assert.deepEqual(preferenceReset(d, false), { tempo: 180, scene: 0 });
  assert.deepEqual(preferenceReset(d, true), {
    tempo: 180,
    scene: 0,
    stars: [],
  });
});
test("Legacy bookmark transfer accepts distinct web addresses only", () => {
  const list = [
    "https://example.test/",
    "http://user:pw@example.test",
    "file:///c:/",
    "javascript:void(0)",
    "https://example.org",
    "https://example.org/",
  ].map((url) => ({ url, secret: "ignored" }));
  assert.deepEqual(importStars(list, [{ url: "https://example.test/" }]), [
    { title: "example.org", url: "https://example.org/" },
  ]);
  assert.throws(() => importStars(null, []));
});
test("Selective recovery ignores private, non-web and duplicate tabs before the picker", () => {
  const tabs = restoreTabs(
    [0, 1, 2, 3]
      .map((space, i) => ({
        space,
        id: i + 1,
        url: "https://example.test/" + i,
      }))
      .concat([
        { space: 2, id: 1, url: "https://example.net" },
        { space: 0, id: 8, url: "file:///c:/" },
      ]),
  );
  assert.deepEqual(
    tabs.map((x) => x.id),
    [1, 2, 3],
  );
  assert(tabs.every((x) => x.pending));
});
