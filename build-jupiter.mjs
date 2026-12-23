// Regenerate the shared lossless texture after changing the projection.
// This optional offline tool uses the same Edge canvas as the desktop app.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";

const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage();
  const png = await page.evaluate(() => {
    const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
    // Banded sphere projected onto a circular disc with a displaced storm.
    function jovian() {
      const c = document.createElement("canvas");
      c.width = c.height = 800;
      const g = c.getContext("2d"),
        data = g.createImageData(800, 800);
      for (let j = 0; j < 800; j++)
        for (let i = 0; i < 800; i++) {
          const x = i / 400 - 1,
            y = j / 400 - 1,
            z = Math.sqrt(1 - x * x - y * y);
          if (!z) continue;
          const lon = Math.atan2(x, z),
            lat = Math.asin(y),
            dx = (lon + 0.32) * 0.45,
            dy = lat - 0.32,
            d = Math.hypot(dx, dy);
          const v =
            lat +
            0.012 * Math.sin(13 * lon + 5 * lat) +
            0.005 * Math.sin(lon * 32 + 8 * Math.sin(8 * lat)) +
            0.003 * Math.sin(55 * lon + lat * 92) +
            0.14 * Math.exp(-d * d * 30) * Math.sin(38 * d);
          const band =
            0.5 +
            0.22 * Math.sin(32 * v) +
            0.14 * Math.cos(88 * v) +
            0.075 * Math.sin(283 * v + Math.sin(lon * 8)) +
            0.09 * Math.sin(15 * v);
          const f = clamp(band - 0.57 * Math.exp(-d * d * 107), 0, 1),
            light =
              0.055 +
              0.96 * Math.max(0, 0.54 * z - 0.75 * x - 0.39 * y) ** 0.58;
          const k = 4 * (i + 800 * j);
          data.data[k] = (151 + 111 * f) * light;
          data.data[k + 1] = (80 + 165 * f) * light;
          data.data[k + 2] = (52 + 184 * f) * light;
          data.data[k + 3] = 255;
        }
      g.putImageData(data, 0, 0);
      return c;
    }

    return jovian().toDataURL("image/png").split(",")[1];
  });
  writeFileSync(
    new URL("./docs/jupiter.png", import.meta.url),
    Buffer.from(png, "base64"),
  );
} finally {
  await browser.close();
}
