import { test } from "node:test";
import assert from "node:assert/strict";
import { seal, unlock, historyFile, addresses } from "./src/backup.ts";
test("Portable backup round trip with Unicode", async () => {
  const data = {
    version: 1,
    note: "Тест • 東京",
    stars: [{ url: "https://example.org/" }],
  };
  const file = await seal(data, "demo-only-for-tests");
  assert.deepEqual(await unlock(file, "demo-only-for-tests"), data);
  await assert.rejects(unlock(file, "different-passphrase"));
});
test("CSV history and quoted titles", () => {
  let h = historyFile(
    'url,title\nhttps://example.com/,"One, two"\nhttps://example.com/,Duplicate\nfile:///C:/test,Skip',
  );
  assert.equal(h.length, 1);
  assert.equal(h[0].title, "One, two");
});
test("Takeout timestamps are converted to ms", () => {
  assert.equal(
    historyFile(
      JSON.stringify({
        "Browser History": [
          { url: "https://example.org", time_usec: 12000000 },
        ],
      }),
    )[0].time,
    12000,
  );
});
test("Bookmarks keep clippings, skip credentials and normalize URLs", () => {
  const x = addresses([
    { url: "https://example.org", quote: "read later" },
    { url: "https://name@example.org/" },
  ]);
  assert.equal(x.length, 1);
  assert.equal(x[0].url, "https://example.org/");
  assert.equal(x[0].quote, "read later");
});
