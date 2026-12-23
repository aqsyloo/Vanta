import test from "node:test";
import assert from "node:assert/strict";
import {
  calculate,
  localScene,
  safeLater,
  laterTime,
  exempt,
  rememberAt,
} from "./src/nebula.ts";
import { nextFrame } from "./src/motion.ts";
import { readPreset } from "./src/candidate.ts";
import { readFileSync } from "node:fs";
test("Arithmetic respects parentheses, decimals, percentages and powers", () => {
  for (const [x, r] of [
    ["1 + 3 * 4", "13"],
    ["=(5,25 + .75) × 4", "24"],
    ["100*15%", "15"],
    ["2^3^2", "512"],
    ["2^-3", "0.125"],
    ["-2^2", "-4"],
    ["12÷(4-4)", ""],
    ["(2+3", ""],
    ["abc+1", ""],
    ["1..2 +2", ""],
    ["example.org/1", ""],
    ["2*3 4", ""],
  ])
    assert.equal(calculate(x), r, x);
});
test("Keep-awake hosts match DNS boundaries and ignore paths", () => {
  for (const [url, ok] of [
    ["https://discord.com/messages", true],
    ["https://web.discord.com/", true],
    ["https://discord.com.example.org", false],
    ["https://example.org/discord.com", false],
    ["https://fakediscord.com", false],
    ["", false],
  ])
    assert.equal(exempt(url, ["discord.com"]), ok);
});
test("Snooze restores only web addresses in normal spaces", () => {
  const t = {
    url: "https://example.org",
    title: "Example",
    space: 0,
    wake: 1000,
  };
  assert.deepEqual(
    safeLater([
      t,
      { ...t, space: 3 },
      { ...t, url: "file:///tmp/x" },
      { ...t, url: "https://user:pass@example.org/" },
      { ...t, wake: NaN },
      null,
    ]),
    [t],
  );
  const date = new Date(2026, 1, 25, 20);
  assert.equal(laterTime(0, +date), +new Date(2026, 1, 26, 19));
  assert.equal(laterTime(-1, +date), +new Date(2026, 1, 26, 9));
  assert.equal(laterTime(5, +date), +date + 300000);
});
test("Reading history is bounded and forgets finished articles", () => {
  let m = {};
  for (let n = 0; n < 250; n++) m = rememberAt(m, "site/" + n, 0.53);
  assert.equal(Object.keys(m).length, 200);
  assert(!m["site/0"]);
  assert(!rememberAt(m, "site/249", 1)["site/249"]);
});
test("Local wallpaper schedule switches across midnight", () => {
  assert.deepEqual(
    [0, 5, 6, 9, 10, 16, 17, 20, 21, 23].map(localScene),
    [43, 43, 42, 42, 36, 36, 35, 35, 44, 44],
  );
});
test("Synthetic frame clocks over two seconds at 144, 165 and 240 Hz", () => {
  for (const hz of [144, 165, 240])
    for (const fps of [30, 60, 90, 120, 144, 240]) {
      let n = 0,
        d = 0;
      for (let k = 0; k < 2 * hz; k++) {
        const next = nextFrame(1000 + (1000 * k) / hz, d, fps);
        if (next !== null) {
          n++;
          d = next;
        }
      }
      assert(
        Math.abs(n - Math.min(hz, fps) * 2) < 2,
        hz + " / " + fps + " -> " + n,
      );
    }
});
test("Chrome remains backed by an opaque surface including the compact strip", () => {
  const css = readFileSync("src/nebula.css", "utf8");
  assert.match(css, /--chrome-height: 106px/);
  assert.match(
    css,
    /background-image: linear-gradient\(var\(--base\), var\(--base\)\)/,
  );
  assert.match(css, /--chrome-height: 6px/);
});
