// Reuse the desktop renderer on the static preview page.
import { build } from "vite";
import fs from "node:fs";
const [{output}] = await build({
  configFile:false,
  build:{write:false,lib:{entry:"src/pulseWall.ts",formats:["iife"],name:"VantaScenes"}}
});
fs.writeFileSync("docs/eclipse.js",output.find(x=>x.type==="chunk").code);
