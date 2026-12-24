import { build } from "vite";
import fs from "node:fs";
const [{ output }] = await build({
  configFile: false,
  build: { write: false, lib: { entry: "src/continuum.ts", formats: ["es"] } },
});
fs.writeFileSync(
  "docs/catalogue.js",
  output.find((c) => c.type === "chunk").code,
);
