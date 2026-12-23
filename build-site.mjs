import { build } from "vite";
import fs from "node:fs";
const [{ output }] = await build({
  configFile: false,
  build: {
    write: false,
    lib: { entry: "site-scenes.ts", formats: ["iife"], name: "VantaScenes" },
    minify: true,
  },
});
fs.writeFileSync(
  "docs/scenes.js",
  "// Built from site-scenes.ts with node build-site.mjs\n" +
    output.find((x) => x.type === "chunk").code,
);
