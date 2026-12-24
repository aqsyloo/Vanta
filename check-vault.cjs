// Run in a disposable Edge page. All fields are synthetic and all requests are intercepted.
const fs = require("fs"),
  { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  let browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const p = await browser.newPage();
    const read = (f) => fs.readFileSync(f, "utf8");
    const win = read("src/main.rs")
      .split('let script=r#"(([origin,user,pass])=>{')[1]
      .split('})(ARGS)"#')[0];
    const ios = read("ios/Vanta/Vanta.swift")
      .split('let script="""')
      .find((s) => s.trim().startsWith("if(location.origin!==expected"))
      .split('"""')[0];
    const android = read(
      "android/app/src/main/java/io/github/aqsyloo/vanta/EclipseVault.java",
    )
      .split('web.evaluateJavascript("(()=>{')[1]
      .split('})()",')[0]
      .replace(/"\s*\+\s*"/g, "")
      .replace(/"\+JSONObject.quote\((\w+)\)\+"/g, (_, name) =>
        name === "origin" ? "expected" : name === "login" ? "user" : "pass",
      );
    await p.route("**/*", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: "<form><input type=email><input type=password></form>",
      }),
    );
    for (const [platform, script] of Object.entries({ win, ios, android })) {
      for (const [url, attr, expected] of [
        ["https://test.invalid", "", true],
        ["https://other.invalid", "", false],
        ["https://test.invalid:8443", "", false],
        ["https://test.invalid", "hidden", false],
        ["https://test.invalid", "disabled", false],
        ["https://test.invalid", "other", false],
      ]) {
        await p.goto(url);
        const ok = await p.evaluate(
          ({ script, attr }) => {
            if (attr === "other")
              document.forms[0].action = "https://other.invalid";
            else if (attr)
              document.querySelector("[type=password]")[attr] = true;
            return Function(
              "origin",
              "expected",
              "user",
              "pass",
              script,
            )(
              "https://test.invalid",
              "https://test.invalid",
              "example",
              "TEST ONLY",
            );
          },
          { script, attr },
        );
        assert.equal(ok, expected, platform + " " + attr);
        assert.equal(
          await p.locator("[type=password]").inputValue(),
          expected ? "TEST ONLY" : "",
        );
      }
      console.log(
        platform,
        "positive, cross-host, different port, hidden, disabled and external action checks passed",
      );
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
