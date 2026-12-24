import test from "node:test";
import assert from "node:assert/strict";
import { spotlight19, neighbor19, keepClips } from "./src/aurora19.ts";
const page = { url: "https://site.test", title: "Aurora" };
test("Spotlight respects privacy and deduplicates results across sources", () => {
  const items = [
    { ...page, id: 1, space: 2 },
    { ...page, url: "https://secret.test", id: 2, space: 3 },
  ];
  assert.deepEqual(spotlight19("aur", true, items, [page], [page], []), []);
  assert.deepEqual(
    spotlight19("Aur", false, items, [page], [page], []).map((h) => h.id),
    [1],
  );
  assert.equal(
    spotlight19(
      "aur",
      false,
      [],
      [],
      Array.from({ length: 20 }, (_, i) => ({
        ...page,
        url: page.url + "/" + i,
      })),
      [],
    ).length,
    8,
  );
});
test("Clips validates stored records and excludes non-web addresses", () => {
  const x = { ...page, time: 2, quote: "Example" };
  assert.deepEqual(
    keepClips([
      null,
      x,
      { ...x, url: "javascript:0" },
      { ...x, url: "https://user:pass@example.org" },
      { ...x, quote: "" },
    ]),
    [x],
  );
  assert.equal(spotlight19("ample", false, [], [], [], [x])[0].kind, "clip");
});
test("Preload prioritizes the next tab then the previous one", () => {
  const tabs = [{ id: 1, pending: true }, { id: 2 }, { id: 3, pending: true }];
  assert.equal(neighbor19(tabs, 2).id, 3);
  tabs[2].pending = false;
  assert.equal(neighbor19(tabs, 2).id, 1);
  assert.equal(neighbor19(tabs, 8), null);
});
