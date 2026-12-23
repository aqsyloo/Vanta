import { test } from "node:test";
import assert from "node:assert/strict";
import { article, nextZoom } from "./src/reading.ts";
const page = { space: 0, title: "Тест", url: "https://example.org/1" };
test("Zoom steps, reset and limits", () => {
  assert.equal(nextZoom(100, 1), 110);
  assert.equal(nextZoom(110, -1), 100);
  assert.equal(nextZoom(125, 0), 100);
  assert.equal(nextZoom(30, -1), 30);
  assert.equal(nextZoom(300, 1), 300);
  assert.equal(nextZoom(-2, 1), 100);
});
test("Offline copies stay in their space and never accept private tabs", () => {
  const a = article(page, "文");
  assert.notEqual(a.key, article({ ...page, space: 1 }, "文").key);
  assert.equal(a.text, "文");
  assert.equal(a.minutes, 1);
  assert.equal(a.progress, 0);
  assert.throws(() => article({ ...page, space: 3 }, "secret"));
  assert.throws(() => article({ ...page, url: "" }, "test"));
  assert.throws(() => article(page, "  "));
});
test("Article length stays within the native reader limit", () => {
  const data = article(page, "word ".repeat(38000));
  assert.ok(data.text.length <= 180000);
  assert.ok(data.minutes > 1);
});
