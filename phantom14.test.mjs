import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import {
  duplicateTab,
  groupSnapshot,
  pageJobs,
  frameLimit,
  minutes,
  wallTint,
} from "./src/phantom14.ts";
import { strip } from "./src/ultimate.ts";
import { cleanTracking } from "./src/candidate.ts";
const row = (id, host = "chat", values = {}) => ({
  id,
  space: 1,
  url: "https://" + host + ".test/a",
  title: "Page " + id,
  ...values,
});
test("Reusing tabs stays inside a space and never discloses a private tab", () => {
  const tabs = [
    row(1, "chat", { space: 3 }),
    row(2, "chat", { detached: true }),
    row(3),
  ];
  assert.equal(duplicateTab(tabs, tabs[2].url, 3, 0), undefined);
  assert.equal(duplicateTab(tabs, tabs[2].url, 1, 0)?.id, 3);
  assert.equal(duplicateTab(tabs, tabs[2].url, 1, 3), undefined);
  assert.equal(duplicateTab(tabs, tabs[2].url + "#next", 1, 0), undefined);
});
test("Undo keeps group metadata without capturing media or private pages", () => {
  const pages = groupSnapshot(
    [
      row(1, "a", {
        folder: "Team",
        group: 2,
        track: { title: "hidden" },
        playing: true,
      }),
      row(2, "b", { protected: true }),
      row(3, "c", { space: 3 }),
      row(4, "d", { detached: true }),
    ],
    1,
  );
  assert.equal(pages.length, 1);
  assert.equal(pages[0].folder, "Team");
  assert.equal(pages[0].group, 2);
  assert.ok(
    !("track" in pages[0]) && !("playing" in pages[0]) && !("id" in pages[0]),
  );
  assert.deepEqual(groupSnapshot([row(1, "a", { space: 3 })], 3), []);
});
test("Domain grouping is stable, pins keep their order and folders remain separate", () => {
  const a = [
    row(1, "a", { pin: true }),
    row(2, "b"),
    row(3, "c"),
    row(4, "b", { folder: "Team" }),
    row(5, "b"),
  ];
  assert.deepEqual(
    strip(a, true).map((x) => x.id),
    [1, 2, 5, 3, 4],
  );
  assert.equal(strip(a, false), a);
});
test("Text lookup only requests loaded ordinary HTTP pages", () => {
  const a = [
    row(1),
    row(2, "x", { pending: true }),
    row(3, "x", { space: 3 }),
    row(4, "x", { busy: true }),
    row(5, "x", { url: "" }),
  ];
  assert.deepEqual(pageJobs(a), [[1, a[0].url]]);
  const search = readFileSync("src/search14.js", "utf8");
  const nodes = ["message", "secret"].map((text, i) => ({
    nodeValue: text,
    parentElement: { closest: (q) => i && q.includes("[contenteditable]") },
  }));
  const walker = {
    nextNode() {
      return (this.currentNode = nodes.shift());
    },
  };
  const found = runInNewContext(search, {
    document: { body: {}, createTreeWalker: () => walker },
    NodeFilter: { SHOW_TEXT: 4 },
  });
  assert.equal(found.trim(), "message");
});
test("Playback actions target one source and handle streams without seeking", () => {
  const code = readFileSync("src/transport14.js", "utf8")
    .trim()
    .replace(/;$/, "");
  const items = [
    { paused: true, readyState: 2 },
    {
      currentTime: 0,
      paused: false,
      readyState: 4,
      duration: 20,
      pause() {
        this.paused = true;
      },
    },
  ];
  const command = runInNewContext("(" + code + ")", {
    document: { querySelectorAll: () => items },
  });
  assert.equal(command("seek", 0.25), "ok");
  assert.equal(items[1].currentTime, 5);
  items[1].duration = Infinity;
  assert.equal(command("seek", 0.5), "live");
  assert.equal(items[1].currentTime, 5);
  command("toggle");
  assert(items[1].paused);
  assert.equal(command("pip"), "missing");
  assert.equal(minutes(65.8), "1:05");
  assert.equal(minutes(Infinity), "–:––");
});
test("Wallpaper limits preserve manual low rates and sample visible pixels", () => {
  assert.equal(frameLimit(15, "eco", false), 15);
  assert.equal(frameLimit(165, "full", true), 165);
  assert.equal(frameLimit(144, "auto", true), 30);
  assert.equal(frameLimit(60, "eco", false), 24);
  assert.equal(
    wallTint(new Uint8ClampedArray([0, 0, 0, 255, 255, 0, 0, 0])),
    "",
  );
  assert.equal(wallTint(new Uint8ClampedArray([0, 255, 0, 255])), "#5ff55f");
});
test("Cleaning keeps signed links and leaves query bytes in order", () => {
  const signed = "https://video.test/path?utm_source=abc&X-Amz-Signature=x";
  assert.equal(cleanTracking(signed), signed);
  assert.equal(
    cleanTracking("https://store.test/q?term=a%20b&gclid=q&term=c#here"),
    "https://store.test/q?term=a%20b&term=c#here",
  );
});
