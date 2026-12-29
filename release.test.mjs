import { Script } from "node:vm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import {
  published as build,
  build as preview,
  newer,
  releaseTags,
  site,
  repository,
} from "./src/release.ts";
const text = (file) => readFileSync(file, "utf8");
const mobile = build;
const html = text("docs/download.html");

test("Release checks distinguish latest and stable versions", () => {
  assert.deepEqual(releaseTags("v0.9.5|v0.9.1"), {
    latest: "v0.9.5",
    stable: "v0.9.1",
  });
  assert.deepEqual(releaseTags("v0.9.5|"), { latest: "v0.9.5", stable: "" });
  assert.deepEqual(releaseTags("invalid|v1.0.0-rc"), {
    latest: "",
    stable: "",
  });
  assert.equal(newer("v" + build), false);
  assert.equal(newer("v1.0.0"), false);
  assert.equal(newer("v2.0.1", build), false);
  assert.equal(newer("v3.0.1", build), false);
  assert.equal(newer("v1.2.1", preview), false);
  assert.equal(newer("v1.16.0", preview), false);
  assert.equal(newer("v1.0.0", "1.0.0-rc.2"), true);
  assert.equal(newer("v2.0.0-rc.1","2.0.0-beta.1"),true);
  assert.equal(newer("v2.0.0","2.0.0-rc.1"),true);
  assert.equal(newer("v3.0.0",preview),false);
  assert.equal(newer("v3.1.0-light.2",preview),false);
  assert.equal(newer("v3.1.0-light.1",preview),false);
  assert.equal(newer("v3.1.0",preview),false);
  assert.equal(newer("v3.1.1",preview),true);
  assert.equal(newer("v3.1.0","3.0.0"),true);
  assert.equal(build,"3.1.0");
  assert.equal(preview,build);
  assert.equal(newer("v2.0.0-beta.2","2.0.0-rc.1"),false);
  assert.equal(newer("v2.0.0-rc.1","2.0.0"),false);
  assert.equal(newer("v0.10.0", "0.9.9"), true);
  assert.equal(newer("v0.9.5", "1.0.0"), false);
  assert.equal(newer("v1.0.0-beta"), false);
});
test("Light installer, updater and public downloads share the stable version", () => {
  assert.ok(text("Cargo.toml").includes('version = "' + preview + '"'));
  assert.ok(
    text("Setup.cs").includes(
      'AssemblyInformationalVersion("' + build + '")',
    ),
  );
  assert.ok(
    text("THIRD-PARTY-NOTICES.txt").startsWith(
      "VANTA " + preview.split("-")[0] + " |",
    ),
  );
  assert.ok(text("src/update.ps1").includes("$installed='" + preview + "'"));
  assert.ok(text("docs/index.html").includes('href="' + site + '"'));
  for (const file of [
    "Vanta-Setup-x64.exe",
    "Vanta-Windows-x64.zip",
    "Vanta-Light-" + mobile + "-Android.apk",
    "Vanta-unsigned.ipa",
    "Vanta-AppOnly-unsigned.ipa",
  ]) {
    const version = /\.(apk|ipa)$/.test(file) ? mobile : build;
    const link = repository + "/releases/download/v" + version + "/" + file;
    assert.equal(html.split(link).length - 1, 2);
    assert.ok(text("README.md").includes(link));
    assert.ok(text("docs/index.html").includes(link));
    assert.equal(text("docs/download-ru.html").split(link).length - 1, 2);
  }
  const files = text("SHA256SUMS.txt")
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split("  ")[1]);
  assert.deepEqual(files, [
    "Vanta-Setup-x64.exe",
    "Vanta-Windows-x64.zip",
    "Vanta-Light-" + mobile + "-Android.apk",
    "Vanta-unsigned.ipa",
    "Vanta-AppOnly-unsigned.ipa",
  ]);
  assert.equal(html.match(/[A-F0-9]{64}/g)?.length, 5);
  assert.deepEqual(
    html.match(/[A-F0-9]{64}/g),
    text("SHA256SUMS.txt").match(/[A-F0-9]{64}/g),
  );
  assert.ok(existsSync("docs/lumen-film.mp4"));
  assert.match(text("docs/lumen.html"), /location\.replace\("index\.html"/);
  assert.ok(text("src/main.rs").includes('(_, false) => "VantaBrowser"'));
  assert.ok(text("src/main.rs").includes('env!("CARGO_PKG_VERSION")'));
  assert.ok(text("src/ui.tsx").includes("!m.hyperPreview && !m.lumenPreview"));
  assert(!text("docs/lumen.js").includes("/actions/runs/"));
  assert(!text("docs/index.html").includes("Lumen RC"));
});
test("Gallery and navigation are self-contained", () => {
  const images = Array.from(html.matchAll(/data-src="([^"]+)"/g), (v) => v[1]);
  assert.equal(images.length, 6);
  for (const src of [
    ...images,
    "social.png",
    "site.css",
    "site.js",
    "mark.svg",
    "wordmark.svg",
  ])
    assert.ok(existsSync("docs/" + src), src);
  for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g))
    assert.ok(html.includes('id="' + anchor + '"'));
});

test("Both languages offer the same release, checksums and roadmap", () => {
  const ru = text("docs/download-ru.html");
  assert.ok(ru.includes('lang="ru"'));
  assert.deepEqual(ru.match(/[A-F0-9]{64}/g), html.match(/[A-F0-9]{64}/g));
  for (const file of ["Vanta-Setup-x64.exe", "Vanta-Windows-x64.zip"]) {
    const link = repository + "/releases/download/v" + build + "/" + file;
    assert.equal(ru.split(link).length - 1, 2);
  }
  for (const [page, map] of [
    [html, "roadmap.html"],
    [ru, "roadmap-ru.html"],
  ]) {
    assert.ok(page.includes('href="' + map + '"'));
    assert.equal(text("docs/" + map).match(/<article\b/g)?.length, 3);
    assert.ok(page.includes("live.js"));
    assert.ok(
      page.includes('class="latest99" href="' + repository + '/releases"'),
    );
  }
});
test("The flight embeds fonts and loads local artwork on demand", () => {
  const document = text("docs/index.html");
  const scripts = [...document.matchAll(/<script defer src="([\w.-]+\.js)(?:\?[^"]*)?"/g)].map(m=>m[1]);
  assert.deepEqual(scripts,["prism-geometry.js","prism-light.js","beyond.js","worlds.js","orbit.js","origin-orbit.js","origin.js"]);
  for(const file of scripts) new Script(text("docs/"+file));
  const bundles = [...scripts,"beyond.css","spectra-fonts.css"];
  for(const file of bundles) assert(document.includes('"'+file),file);
  const page = [document, ...bundles.map((file) => text("docs/" + file))].join(
    "\n",
  );
  // Geometry and baked Blender lighting are independent of the page's logic and fonts.
  const scene = ["prism-geometry.js","prism-light.js"].map(f=>Buffer.byteLength(text("docs/"+f)));
  assert(scene[0]<80000 && scene[1]<350000);
  assert(Buffer.byteLength(page)-scene[0]-scene[1] < 250000);
  assert(Buffer.byteLength(document) < 50000);
  const files = new Set(page.match(/flight\/[\w.-]+/g));
  assert(files.size >= 20);
  for (const file of files) assert(existsSync("docs/" + file), file);
  for (const name of ["#studio","#tour","#download","smoothFlight","prefers-reduced-motion",
    "data:font/woff2","light-home.png","origin-prisma.jpg","webgl","stillWorld","VANTA Light"])
    assert(page.includes(name), name);
});

test("The interactive preview, downloads and release archive stay connected", () => {
  const page = text("docs/index.html");
  assert.ok(page.includes('id="packages"'));
  for(const os of ["win","android","ios"])assert.ok(page.includes('data-os="'+os+'"'));
  assert.ok(page.includes(repository+"/releases/tag/v"+build));
  for (const file of ["demo.html", "history.html"]) {
    const view = text("docs/" + file);
    assert.ok(view.includes("aurora.js") && view.includes("aurora.css"));
    for (const g of [html, text("docs/download-ru.html")])
      assert.ok(g.includes(file));
  }
  assert.ok(text("docs/demo.html").includes("lumen-film.mp4"));
  assert.ok(text("docs/demo.html").includes("eclipse.js"));
  new Script(text("docs/eclipse.js"));
  assert.ok(text("docs/aurora.js").includes(build + " Light"));
  for (let i = 1; i <= 7; i++)
    assert.ok(existsSync("docs/thumb" + i + ".webp"));
});

test("Silk comparison uses real start and detail screens for all platforms", () => {
  for (const language of [html, text("docs/download-ru.html")]) {
    assert.match(language, /id="pulse15"/);
    assert.ok(language.includes("pulse.js"));
    assert.ok(language.includes("pulse.css"));
    assert.ok(language.includes("compare15"));
    assert.ok(language.includes("Xcode"));
  }
  for (const file of ["pulse.js", "live.js", "aurora.js"])
    new Script(text("docs/" + file));
  for (const device of ["windows", "android", "iphone", "ipad"]) {
    for (const state of ["", "-detail"]) {
      const file = "docs/pulse/" + device + state + ".png";
      assert.equal(readFileSync(file).readUInt32BE(), 0x89504e47, file);
      const encoded=readFileSync(file.replace(".png",".webp"));
      assert.equal(encoded.toString("ascii",8,12), "WEBP");
      assert.ok(encoded.length < 400000, file);
    }
  }
});

test("The rate limit fallback describes only the published Windows package",()=>{
 const feed=JSON.parse(text("docs/windows-update.json"));
 assert.equal(feed.tag_name,"v"+build);
 assert.equal(feed.prerelease,false);
 assert.equal(feed.draft,false);
 assert.equal(feed.assets.length,1);
 const [asset]=feed.assets;
 assert.equal(asset.browser_download_url,repository+"/releases/download/v"+build+"/Vanta-Setup-x64.exe");
 assert.equal(asset.name,"Vanta-Setup-x64.exe");
 assert.ok(asset.size>0&&asset.size<=268435456);
 assert.equal(asset.digest,"sha256:"+text("SHA256SUMS.txt").slice(0,64).toLowerCase());
});
