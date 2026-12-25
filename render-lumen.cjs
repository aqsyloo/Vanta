// Render static fallbacks from the same GLSL used in the live worker.
const { chromium } = require("playwright-core");
const fs = require("node:fs");
const text = fs.readFileSync("src/pulseWall.ts", "utf8");
const shader = (name) => text.split("const " + name + " = `")[1].split("`;")[0];
const ios = "ios/Vanta/Assets.xcassets/",
  android = "android/app/src/main/res/drawable-nodpi/";
(async () => {
  const browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage();
    await page.evaluate(
      ({ vertex, source }) => {
        const cv = document.createElement("canvas");
        cv.width = 1920;
        cv.height = 1080;
        const gl = cv.getContext("webgl2", { alpha: false, preserveDrawingBuffer: true });
        const program = gl.createProgram();
        for (const [type, body] of [
          [gl.VERTEX_SHADER, vertex],
          [gl.FRAGMENT_SHADER, source],
        ]) {
          const s = gl.createShader(type);
          gl.shaderSource(s, body);
          gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
          gl.attachShader(program, s);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        gl.uniform2f(gl.getUniformLocation(program, "size"), 1920, 1080);
        gl.uniform1f(gl.getUniformLocation(program, "time"), 3.2);
        const preview = document.createElement("canvas");
        preview.width = 1000;
        preview.height = 450;
        const ctx = preview.getContext("2d");
        window.render = (id) => {
          gl.uniform1i(gl.getUniformLocation(program, "scene"), id);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          if (gl.getError()) throw Error("Render error");
          const snap = (w, h) => {
            const a = document.createElement("canvas");
            a.width = w;
            a.height = h;
            const c = a.getContext("2d");
            c.imageSmoothingQuality = "high";
            c.drawImage(cv, 0, 0, w, h);
            return a.toDataURL("image/jpeg", 0.91);
          };
          const x = ((id - 93) % 4) * 250,
            y = Math.floor((id - 93) / 4) * 150;
          ctx.fillStyle = "#030609";
          ctx.fillRect(x, y, 250, 150);
          ctx.drawImage(cv, x, y, 249, 148);
          ctx.fillStyle = "#fff";
          ctx.font = "14px sans-serif";
          ctx.fillText(String(id), x + 8, y + 18);
          return [cv.toDataURL("image/webp", 0.92), snap(1280, 720), snap(256, 144)];
        };
        window.sheet = () => preview.toDataURL();
      },
      { vertex: shader("vertex"), source: shader("source") },
    );
    const write = (f, data) => fs.writeFileSync(f, Buffer.from(data.split(",")[1], "base64"));
    for (let id = 93; id <= 104; id++) {
      const [webp, art, mini] = await page.evaluate((i) => window.render(i), id);
      write("docs/continuum/scene" + id + ".webp", webp);
      for (const [name, data] of [
        ["scene" + id, art],
        ["mini" + id, mini],
      ]) {
        write(android + name + ".jpg", data);
        const folder = ios + name + ".imageset/";
        fs.mkdirSync(folder, { recursive: true });
        write(folder + name + ".jpg", data);
        fs.writeFileSync(
          folder + "Contents.json",
          JSON.stringify({
            images: [{ idiom: "universal", filename: name + ".jpg", scale: "1x" }],
            info: { version: 1, author: "xcode" },
          }) + "\n",
        );
      }
      console.log(id, webp.length);
    }
    if (process.argv[2]) write(process.argv[2], await page.evaluate(() => window.sheet()));
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
