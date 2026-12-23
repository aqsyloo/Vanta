import test from "node:test";
import assert from "node:assert/strict";
import {
  nexusBoost,
  pressureLevel,
  sleepMinutes,
  recordGame,
  sampleGame,
  graph,
  addSample,
  chooseWarmTab,
} from "./src/velocity.ts";
import { canSleep } from "./src/alpha.ts";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("Memory pressure has separate entry and exit thresholds", () => {
  let p = 0;
  assert.deepEqual(
    [70, 82, 80, 92, 90, 85, 81, 75].map((x) => (p = pressureLevel(p, x))),
    [0, 1, 1, 2, 2, 1, 1, 0],
  );
  assert.equal(sleepMinutes(0, 0, false), 0);
  assert.equal(sleepMinutes(0, 0, true), 3);
  assert.equal(sleepMinutes(1, 1, false), 1);
  assert.equal(sleepMinutes(20, 2, true), 1);
});
test("A tab with an edit, media stream or playback is never eligible for automatic unload", () => {
  const tab = { id: 1, url: "https://pages.example/test" };
  assert(canSleep(tab, [], [], []));
  for (const patch of [
    { activity: 1 },
    { activity: 2 },
    { activity: 3 },
    { playing: true },
    { busy: true },
    { detached: true },
    { pin: true },
    { protected: true },
  ]) {
    assert.equal(canSleep({ ...tab, ...patch }, [], [], []), false);
  }
  assert(!canSleep(tab, [], [], [{ id: 1 }]));
  assert(!canSleep(tab, [], ["https://pages.example"], []));
});
test("Guard never transmits field contents and tracks overlapping activities", async () => {
  const events = {},
    flags = [];
  class HTMLElement {
    matches() {
      return true;
    }
    get value() {
      throw Error("Read form value");
    }
  }
  const form = {},
    target = Object.assign(new HTMLElement(), { form });
  const stream = {
    active: true,
    addEventListener(k, f) {
      events[k] = f;
    },
  };
  const devices = { getUserMedia: () => Promise.resolve(stream) };
  const sandbox = {
    navigator: { mediaDevices: devices },
    document: {},
    HTMLElement,
    queueMicrotask,
    ipc: { postMessage: (x) => flags.push(x) },
    addEventListener: (k, f) => (events[k] = f),
  };
  sandbox.window = sandbox.top = sandbox;
  vm.runInNewContext(readFileSync("src/activity.js", "utf8"), sandbox);
  events.input({ target, isTrusted: false });
  assert.equal(flags.length, 0);
  events.input({ target, isTrusted: true });
  events.change({ target, isTrusted: true });
  assert.equal(await devices.getUserMedia(), stream);
  events.reset({ target: form, defaultPrevented: true });
  await Promise.resolve();
  assert.deepEqual(flags, ["guard:1", "guard:3"]);
  events.reset({ target: form });
  await Promise.resolve();
  events.inactive();
  assert.deepEqual(flags, ["guard:1", "guard:3", "guard:2", "guard:0"]);
});
test("Warm start obeys the user's limit and never switches spaces or warms private tabs", () => {
  const tabs = [0, 1, 0, 3, 0].map((space, i) => ({
    space,
    id: i + 1,
    pending: i !== 0,
    url: "https://page.example",
  }));
  assert.equal(chooseWarmTab(tabs, 1, 0, 8, 1)?.id, 3);
  assert.equal(chooseWarmTab(tabs, 1, 0, 1, 1), undefined);
  assert.equal(chooseWarmTab(tabs, 1, 3, 0, 1), undefined);
  assert.equal(chooseWarmTab(tabs, 4, 0, 8, 1), undefined);
  assert.equal(chooseWarmTab(tabs, 99, 0, 8, 1), undefined);
});
test("History retains at most an hour, reports missing GPU samples as gaps", () => {
  const history = [];
  for (let i = 0; i < 1400; i++)
    addSample(history, { at: i * 3000, mb: i, cpu: 1, ram: 55 });
  assert.equal(history.length, 1201);
  const now = history.at(-1).at;
  assert.equal(now - history[0].at, 3600000);
  assert(graph(history, "gpu", 60, now).every((v) => v === null));
  assert.equal(graph(history, "cpu", 5, now).at(-1), 1);
  assert.equal(
    graph(
      [
        { at: 0, mb: 22 },
        { at: 1, mb: 10 },
      ],
      "mb",
      1,
      1000,
    ).at(-1),
    16,
  );
  addSample(history, { at: now + 3601000, mb: 2, cpu: 3, ram: 46 });
  assert.equal(history.length, 1);
});
test("Gaming preserves the original sample, captures after settling and keeps eight sessions", () => {
  const log = [];
  recordGame(log, true, "Boost", 100, { mb: 500 }, false);
  sampleGame(log, { mb: 480, at: 400 });
  recordGame(log, true, "Boost", 900, { mb: 480 }, false);
  assert.equal(log[0].before.mb, 500);
  recordGame(log, false, "Boost", 1000, { mb: 480 }, false);
  sampleGame(log, { mb: 501, at: 2000 });
  assert.equal(log[0].after, undefined);
  sampleGame(log, { mb: 520, at: 4000 });
  sampleGame(log, { mb: 490, at: 7000 });
  assert.equal(log[0].after.mb, 520);
  assert.equal(log[0].during.mb, 480);
  for (let i = 1; i <= 9; i++)
    recordGame(log, true, "Game " + i, 10000 + i, undefined, true);
  assert.equal(log.length, 8);
  assert(log[0].nexus);
  assert.equal(log[1].ended, 10009);
});
test("Nexus monitoring never triggers Boost, eco follows only auto mode", () => {
  const boost = { boost: true, mode: "boost" },
    eco = { boost: false, mode: "eco" };
  assert(!nexusBoost("monitor", boost));
  assert(nexusBoost("auto", eco));
  assert(!nexusBoost("boost", eco));
  assert(nexusBoost("boost", boost));
  assert(!nexusBoost("auto", null));
});
