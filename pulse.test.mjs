import test from "node:test";
import assert from "node:assert/strict";
import { recoveryEncoder, strip } from "./src/ultimate.ts";
import { localScene } from "./src/nebula.ts";
import { commands13, titles13, navGroup } from "./src/nav.ts";
test("Pulse schedule follows local hours without changing classic presets", () => {
  assert.deepEqual(
    [0, 6, 10, 17, 21].map((h) => localScene(h, true)),
    [46, 49, 47, 48, 50],
  );
  assert.equal(localScene(0), 43);
});
test("Recovery ignores media changes, excludes private pages and tracks order, titles and removal", () => {
  const encode = recoveryEncoder();
  const tab = { id: 1, url: "https://a.org", title: "A", space: 0 };
  const rows = [tab, { ...tab, id: 2, space: 3, url: "https://secret.org" }];
  const a = encode(rows);
  assert.deepEqual(JSON.parse(a), [tab]);
  assert.equal(encode([{ ...tab, busy: true, track: {} }]), a);
  assert.notEqual(encode([{ ...tab, title: "B" }]), a);
  assert.equal(encode(rows), a);
  assert.equal(encode(rows.slice(1)), "[]");
  assert.equal(strip(rows, true), rows);
});
test("Connect is discoverable in normal browsing only", () => {
  const titles = titles13((r, e) => e);
  assert.equal(commands13(titles, "connect", false)[0], "connect");
  assert.ok(!commands13(titles, "connect", true).includes("connect"));
  assert.ok(!navGroup("sync", true).includes("connect"));
});
