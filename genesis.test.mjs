import { test } from "node:test";
import assert from "node:assert/strict";
import { suggest, restoreTabs, summarize } from "./src/responsiveness.ts";

test("Suggestions keep tab priority and stop at six unique matches", () => {
  const tab = { id: 1, title: "Test", url: "https://example.org/" };
  const results = suggest(
    "test",
    [tab],
    [{ ...tab, title: "Test bookmark" }],
    Array.from({ length: 8 }, (_, id) => ({
      title: "test",
      url: "https://example.org/" + id,
    })),
  );
  assert.equal(results.length, 6);
  assert.equal(results[0], tab);
  assert.equal(results[1].url, "https://example.org/0");
  assert.deepEqual(suggest("", [tab]), []);
});
test("Restore skips invalid, duplicate, reserved and private tabs", () => {
  const t = { id: 1, space: 0, title: "Example", url: "https://example.org/" };
  assert.deepEqual(restoreTabs(null), []);
  assert.deepEqual(
    restoreTabs([
      null,
      t,
      t,
      { ...t, id: 2, url: "bad url" },
      { ...t, id: 3, space: 3 },
      { ...t, id: 9000000 },
      { ...t, id: 4, url: "file:///example" },
      { ...t, id: 5, url: "https://user:pass@example.org/" },
    ]),
    [{ ...t, pending: true }],
  );
});
test("Recovery preserves tab order and groups without trusting transient flags", () => {
  const t = {
    id: 8,
    space: 2,
    url: "https://example.org/",
    pin: true,
    folder: "Work",
    group: 3,
    playing: true,
  };
  assert.deepEqual(restoreTabs([t]), [
    {
      id: 8,
      space: 2,
      url: t.url,
      title: "example.org",
      pin: true,
      folder: "Work",
      group: 3,
      pending: true,
    },
  ]);
});
test("Tab response reports median and nearest rank P95 without reordering samples", () => {
  assert.equal(summarize([]), null);
  const values = [7, 1, 4, 2];
  assert.deepEqual(summarize(values), { median: 3, tail: 7 });
  assert.deepEqual(values, [7, 1, 4, 2]);
  assert.equal(summarize(Array.from({ length: 20 }, (_, i) => i + 1)).tail, 19);
});
