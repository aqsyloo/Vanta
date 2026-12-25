// Render the shipped WebGL code. No network requests or external artwork.
import { chromium } from "playwright-core";
import fs from "node:fs";
const code = fs.readFileSync("src/pulseWall.ts", "utf8");
const literal = (k) => code.split("const " + k + " = `")[1].split("`")[0];
const shaders = [literal("vertex"), literal("source")];
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage();
  await page.evaluate(async ([vert, frag, data]) => {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2", {
      preserveDrawingBuffer: true,
      alpha: false,
    });
    if (!gl) throw Error("WebGL 2 unavailable");
    const p = gl.createProgram();
    for (const [type, body] of [
      [gl.VERTEX_SHADER, vert],
      [gl.FRAGMENT_SHADER, frag],
    ]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, body);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    const im=new Image();
    im.src="data:image/jpeg;base64,"+data;
    await im.decode();
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
    const loc = (k) => gl.getUniformLocation(p, k);
    window.render = (id, mobile) => {
      const w = (c.width = mobile === "mini" ? 280 : mobile ? 896 : 1280),
        h = (c.height = mobile === "mini" ? 210 : mobile ? 1344 : 720);
      gl.viewport(0, 0, w, h);
      gl.uniform2f(loc("size"), w, h);
      gl.uniform1i(loc("scene"), id);
      gl.uniform1f(loc("time"), 3.2);
      gl.uniform2f(loc("cursor"), 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (gl.getError() !== 0) throw Error("Render error " + id);
      return c
        .toDataURL(mobile ? "image/jpeg" : "image/webp", 0.92)
        .split(",")[1];
    };
  }, [...shaders,fs.readFileSync("src/orbit/2k_earth_nightmap.jpg","base64")]);
  const save = (path, data) => {
    fs.mkdirSync(path.slice(0, path.lastIndexOf("/")), { recursive: true });
    fs.writeFileSync(path, data);
  };
  const output = "ios/Vanta/Assets.xcassets/";
  for (let id = 1; id <= 62; id++) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(String(id)))
      continue;
    const name = "scene" + id;
    const [web, mobile, mini] = await page.evaluate(
      (n) => [
        window.render(n, false),
        window.render(n, true),
        window.render(n, "mini"),
      ],
      id,
    );
    save("docs/continuum/" + name + ".webp", Buffer.from(web, "base64"));
    for (const [key, data] of [
      [name, mobile],
      ["mini" + id, mini],
    ]) {
      const jpeg = Buffer.from(data, "base64");
      save("android/app/src/main/res/drawable-nodpi/" + key + ".jpg", jpeg);
      save(output + key + ".imageset/" + key + ".jpg", jpeg);
      save(
        output + key + ".imageset/Contents.json",
        JSON.stringify({
          images: [{ idiom: "universal", filename: key + ".jpg", scale: "1x" }],
          info: { version: 1, author: "xcode" },
        }) + "\n",
      );
    }
    console.log(id, web.length, mobile.length, mini.length);
  }
} finally {
  await browser.close();
}
