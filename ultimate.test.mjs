import { test } from "node:test";
import assert from "node:assert/strict";
import { strip, pageWindow, customHosts, eta, translation } from "./src/ultimate.ts";

test("Grouping keeps pinned and manual tabs separate and preserves saved order", () => {
  const tabs = ["a", "a", "b", "a", "www.a", "b"].map((host, id) => ({
    id, url: "https://" + host + ".example/", pin: id === 0, folder: id === 3 ? "Work" : "",
  }));
  assert.deepEqual(strip(tabs, true).map(x => x.id), [0, 1, 4, 2, 5, 3]);
  assert.equal(strip(tabs, false), tabs);
  assert.deepEqual(tabs.map(x => x.id), [0, 1, 2, 3, 4, 5]);
});

test("Tab arrows reach every tab in a session of 100", () => {
  const tabs = Array.from({ length: 100 }, (_, i) => ({ id: i + 1 }));
  let page = pageWindow(tabs, 1);
  const seen = [];
  for (let i = 0; i < 7; i++) {
    assert.ok(page.shown.length <= 16);
    seen.push(...page.shown);
    if (!page.next) break;
    const next = pageWindow(tabs, page.next);
    assert.equal(next.previous, page.shown.at(-1).id);
    page = next;
  }
  assert.deepEqual(seen, tabs);
  assert.equal(page.next, undefined);
  assert.equal(pageWindow([], 1).previous, undefined);
});

test("Custom hosts are normalized, deduplicated and bounded", () => {
  assert.deepEqual(customHosts("A.example., a.example\nb.example"), ["a.example", "b.example"]);
  for (const host of ["bad", "https://a.example", "-a.example", "a..example", "*.example"])
    assert.throws(() => customHosts(host));
  assert.throws(() => customHosts(Array.from({ length: 257 }, (_, i) => i + ".example").join(",")));
});

test("Remaining time requires an active transfer and known length", () => {
  assert.equal(eta(36022, 10, 10), "01:00:02");
  for (const args of [[0, 0, 1], [1, 0, 0], [1, 1, 1]]) assert.equal(eta(...args), "");
});

test("Text translation omits the page address and URL translation encodes query data", () => {
  const link = "https://site.example/?a=1&b=2";
  const text = new URL(translation(link, " A & B ", "ru"));
  assert.equal(text.searchParams.get("text"), "A & B");
  assert.ok(!text.href.includes("site.example"));
  assert.equal(new URL(translation(link, "", "en")).searchParams.get("u"), link);
  for (const url of ["file:///document", "https://user@site.example", "about:blank"])
    assert.equal(translation(url, "", "en"), "");
});
