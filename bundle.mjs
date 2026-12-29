import { build } from "vite";
import fs from "node:fs";
const [{ output }] = await build({
  configFile: false,
  build: {
    write: false,
    lib: { entry: "src/ui.tsx", formats: ["iife"], name: "Vanta" },
    minify: true,
  },
  define: { "process.env.NODE_ENV": '"production"' },
});
const js = output
  .find((x) => x.type === "chunk")
  .code.replace(/(["'`])__PLANET_SHADER__\1/, () =>
    JSON.stringify(fs.readFileSync("src/orbit/planet.glsl", "utf8")),
  )
  .replace(
    "__WORD__",
    "data:image/svg+xml;base64," +
      fs.readFileSync("wordmark.svg").toString("base64"),
  )
  .replaceAll(
    "__MARK__",
    "data:image/svg+xml;base64," +
      fs.readFileSync("mark.svg").toString("base64"),
  );
if (!js.includes("vec3 continuum("))
  throw new Error("Missing Continuum shader");
fs.writeFileSync(
  "ui.html",
  "<!doctype html><meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; media-src blob:; worker-src blob:; connect-src https://api.github.com https://open.er-api.com; base-uri 'none'; form-action 'none'\"><style>" +
    fs.readFileSync("src/style.css", "utf8") +
    fs.readFileSync("src/phantom.css", "utf8") +
    fs.readFileSync("src/horizon.css", "utf8") +
    fs.readFileSync("src/infinity.css", "utf8") +
    fs.readFileSync("src/genesis.css", "utf8") +
    fs.readFileSync("src/rc.css", "utf8") +
    fs.readFileSync("src/ultimate.css", "utf8") +
    fs.readFileSync("src/alpha.css", "utf8") +
    fs.readFileSync("src/candidate.css", "utf8") +
    fs.readFileSync("src/polish.css", "utf8") +
    fs.readFileSync("src/aurora.css", "utf8") +
    fs.readFileSync("src/nebula.css", "utf8") +
    fs.readFileSync("src/velocity.css", "utf8") +
    fs.readFileSync("src/nav.css", "utf8") +
    fs.readFileSync("src/phantom14.css", "utf8") +
    fs.readFileSync("src/pulse.css", "utf8") +
    fs.readFileSync("src/continuum.css","utf8") +
    fs.readFileSync("src/spectra.css","utf8") +
    fs.readFileSync("src/aurora19.css","utf8") +
    fs.readFileSync("src/glass20.css","utf8") +
    fs.readFileSync("src/prism21.css","utf8") +
    fs.readFileSync("src/obsidian22.css","utf8") +
    fs.readFileSync("src/silk23.css","utf8") +
    fs.readFileSync("src/mirage24.css","utf8") +
    fs.readFileSync("src/relay25.css","utf8") +
    fs.readFileSync("src/glide26.css","utf8") +
    fs.readFileSync("src/liquid.css","utf8") +
    fs.readFileSync("src/lumen.css","utf8") +
    fs.readFileSync("src/beta.css","utf8") +
    fs.readFileSync("src/lumenRC.css","utf8") +
    fs.readFileSync("src/hyperGlass.css","utf8") +
    fs.readFileSync("src/workbench.css","utf8") +
    fs.readFileSync("src/workspace30.css","utf8") +
    fs.readFileSync("src/alpha3.css","utf8") +
    fs.readFileSync("src/alpha4.css","utf8") +
    fs.readFileSync("src/alpha5.css","utf8") +
    fs.readFileSync("src/alpha6.css","utf8") +
    fs.readFileSync("src/alpha7.css","utf8") +
    fs.readFileSync("src/alpha8.css","utf8") +
    fs.readFileSync("src/alpha9.css","utf8") +
    fs.readFileSync("src/alpha10.css","utf8") +
    fs.readFileSync("src/alpha11.css","utf8") +
    fs.readFileSync("src/alpha12.css","utf8") +
    fs.readFileSync("src/alpha13.css","utf8") +
    fs.readFileSync("src/light31.css","utf8") +
    '</style><div id="root"></div><script>' +
    js.replaceAll("</script", "<\\/script") +
    "</script>",
);
