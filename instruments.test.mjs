import test from "node:test";
import assert from "node:assert/strict";
import * as api from "./src/conversions.ts";
test("Link keeps fragments and functional query parameters", () => {
  assert.equal(
    api.clean("https://example.com/a?utm_source=abc&b=hi&gclid=q#x"),
    "https://example.com/a?b=hi#x",
  );
  assert.equal(api.clean("file:///C:/"), "");
  assert.equal(api.clean("https://name@example.com/"), "");
});
test("URL hints flag insecure or unusual URLs", () => {
  assert.equal(api.risk("http://example.org"), true);
  assert.equal(api.risk("https://example.org/path"), false);
  assert.equal(api.risk("https://example.org/setup.exe"), true);
});
test("unit families and currency reference rates", () => {
  assert.equal(api.convert("1.5 km to m", {}), "1500 m");
  assert.equal(api.convert("100 C to F", {}), "212 f");
  assert.equal(api.convert("5 min to g", {}), "");
  assert.equal(api.convert("3 USD to EUR", { usd: 1, eur: 0.75 }), "2.25 eur");
});
test("color channels", () => {
  assert.match(api.colors("#ff0000"), /hsl\(0, 100%, 50%\)/);
  assert.match(api.colors("#ffffff"), /rgb\(255, 255, 255\)/);
});
