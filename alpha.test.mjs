import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activityTime,
  canSleep,
  moveTile,
  preset,
  transferPlan,
} from "./src/alpha.ts";
import { restoreTabs } from "./src/responsiveness.ts";
import { pageWindow } from "./src/ultimate.ts";
test("Home presets do not share user edits", () => {
  const a = preset("Productivity"),
    b = preset("Productivity");
  const moved = moveTile(a.items, "note", "calendar");
  assert.equal(moved[0], "note");
  a.items.pop();
  assert.deepEqual(b.items, ["calendar", "tasks", "note", "timer"]);
  assert.deepEqual(preset("Cinema").items, []);
  assert.equal(activityTime(3789000), "01:03:09");
});
test("Game mode pauses only active transfers and leaves manual pauses alone", () => {
  const items = [
    { key: 1, paused: false },
    { key: 2, paused: true },
    { key: 3, paused: false },
  ];
  let first = transferPlan(items, false, true, new Set());
  assert.deepEqual(first.actions, [
    { key: 1, resume: false },
    { key: 3, resume: false },
  ]);
  const paused = items.map((x) => ({ ...x, paused: true }));
  let exit = transferPlan(paused, true, false, first.next);
  assert.deepEqual(exit.actions, [{ key: 1, resume: true }]);
  assert.deepEqual([...exit.next], [3]);
  assert.deepEqual(
    transferPlan(paused.slice(2), true, false, exit.next).actions,
    [{ key: 3, resume: true }],
  );
});
test("Protected pages, visible tiles and ongoing downloads stay resident", () => {
  const x = { id: 1, url: "https://site.test/path" };
  const sleep = (tab, visible = [], awake = [], dl = []) =>
    canSleep(tab, visible, awake, dl);
  assert.equal(sleep(x), true);
  assert.equal(sleep(x, [1]), false);
  assert.equal(sleep(x, [], ["https://site.test"]), false);
  assert.equal(sleep(x, [], [], [{ id: 1 }]), false);
  for (const key of [
    "protected",
    "pin",
    "detached",
    "playing",
    "busy",
    "pending",
  ])
    assert.equal(sleep({ ...x, [key]: true }), false, key);
});
test("A 200-tab restore keeps locks but excludes private and detached state", () => {
  const tabs = Array.from({ length: 200 }, (_, i) => ({
    id: i + 1,
    space: 0,
    url: "https://site.test/" + i,
    protected: i === 199,
    detached: true,
  }));
  const restored = restoreTabs([...tabs, { ...tabs[0], id: 201, space: 3 }]);
  assert.equal(restored.length, 200);
  assert.equal(restored.at(-1).protected, true);
  assert.ok(restored.every((t) => t.pending && !t.detached));
  assert.deepEqual(
    pageWindow(restored, 200).shown.map((t) => t.id),
    [193, 194, 195, 196, 197, 198, 199, 200],
  );
});
