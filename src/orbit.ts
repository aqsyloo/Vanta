// Scene IDs 33–39 use the same planet material as the website.
const fragment = "__PLANET_SHADER__";
const textures = new Map<number, Promise<HTMLImageElement>>();
function load(index: number) {
  let promise = textures.get(index);
  if (!promise) {
    const img = new Image();
    img.src = "/orbit/" + index;
    promise = img.decode().then(() => img);
    textures.set(index, promise);
    promise.catch(() => textures.delete(index));
    if (textures.size > 5) textures.delete(textures.keys().next().value!);
  }
  return promise;
}
export function mountPlanet(
  canvas: HTMLCanvasElement,
  id: number,
  paused: boolean,
  pace: number,
  fps: number,
  pointer: boolean,
  level: () => number,
) {
  let dead = false,
    frame = 0,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0;
  let dispose = () => {};
  function tilt(event: PointerEvent) {
    const b = canvas.getBoundingClientRect();
    tx = Math.max(
      -1,
      Math.min(1, (2 * (event.clientX - b.left)) / b.width - 1),
    );
    ty = Math.max(
      -1,
      Math.min(1, (2 * (event.clientY - b.top)) / b.height - 1),
    );
  }
  async function start() {
    const ids = [0, id, id === 3 ? 10 : id === 4 ? 8 : 0, id === 4 ? 9 : 0];
    const maps = await Promise.all(ids.map(load));
    if (dead) return;
    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      powerPreference: "low-power",
    });
    if (!gl) return;
    const program = gl.createProgram()!;
    const buf = gl.createBuffer(),
      allocated: WebGLTexture[] = [];
    dispose = () => {
      for (const tex of allocated) gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
    };
    function shader(type: number, source: string) {
      const sh = gl!.createShader(type)!;
      gl!.shaderSource(sh, source);
      gl!.compileShader(sh);
      if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS))
        throw Error("Material");
      gl!.attachShader(program, sh);
      gl!.deleteShader(sh);
    }
    shader(
      gl.VERTEX_SHADER,
      "attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}",
    );
    shader(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error("Link");
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const v = gl.getAttribLocation(program, "v");
    gl.enableVertexAttribArray(v);
    gl.vertexAttribPointer(v, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(program, name);
    maps.forEach((im, i) => {
      const unit = ids[i] === 0 ? 0 : i;
      gl.uniform1i(
        u(["terrain", "surfaceMap", "detailMap", "nightMap"][i]),
        unit,
      );
      if (i !== unit) return;
      let image: TexImageSource = im;
      if (ids[i] === 10) {
        const strip = document.createElement("canvas");
        strip.width = 2048;
        strip.height = 16;
        strip.getContext("2d")!.drawImage(im, 0, 0, 2048, 16);
        image = strip;
      }
      gl.activeTexture(gl.TEXTURE0 + unit);
      const tex = gl.createTexture()!;
      allocated.push(tex);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        image,
      );
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_WRAP_S,
        ids[i] === 10 ? gl.CLAMP_TO_EDGE : i ? gl.REPEAT : gl.MIRRORED_REPEAT,
      );
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_WRAP_T,
        i ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
    });
    const clock = u("clock"),
      center = u("center"),
      radius = u("radius");
    gl.uniform1i(u("body"), id);
    gl.uniform1f(u("opacity"), 1);
    let due = 0,
      startTime = performance.now();
    const render = (now: number) => {
      if (dead || gl.isContextLost()) return;
      if (!paused) frame = requestAnimationFrame(render);
      if (now + 0.8 < due) return;
      const step = 1000 / Math.max(1, Math.min(240, fps || 30));
      due = due && now - due < step ? due + step : now + step;
      x += (tx - x) * (1 - Math.exp(-step * 0.0047));
      y += (ty - y) * (1 - Math.exp(-step * 0.0047));
      const w = canvas.width,
        h = canvas.height;
      gl.viewport(0, 0, w, h);
      const radiusPx =
        Math.min(h * 0.393, w * 0.278) *
        (id === 3 ? 0.64 : id === 7 ? 0.74 : 1) *
        (1 + level() * 0.024);
      gl.uniform1f(clock, (now - startTime) * 0.001 * pace + x * 2.7);
      gl.uniform2f(center, w * (0.727 + x * 0.022), h * (0.52 - y * 0.035));
      gl.uniform1f(radius, radiusPx);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      const side = radiusPx * (id === 3 ? 2.36 : id === 7 ? 2 : 1.2);
      gl.scissor(
        Math.floor(w * (0.727 + x * 0.022) - side),
        Math.floor(h * (0.52 - y * 0.035) - side),
        Math.ceil(side * 2 + 2),
        Math.ceil(side * 2 + 2),
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      if (!canvas.dataset.live) canvas.dataset.live = "true";
    };
    function size() {
      const d = Math.min(
        1.5,
        devicePixelRatio,
        1800 / Math.max(1, canvas.clientWidth),
      );
      const width = Math.max(1, Math.round(canvas.clientWidth * d));
      const height = Math.max(1, Math.round(canvas.clientHeight * d));
      if (
        canvas.dataset.live &&
        canvas.width === width &&
        canvas.height === height
      )
        return;
      canvas.width = width;
      canvas.height = height;
      due = 0;
      cancelAnimationFrame(frame);
      render(performance.now());
    }
    const observer = new ResizeObserver(size);
    observer.observe(canvas);
    size();
    const free = dispose;
    dispose = () => {
      observer.disconnect();
      free();
    };
    if (pointer && !paused) window.addEventListener("pointermove", tilt);
  }
  const lost = () => delete canvas.dataset.live;
  canvas.addEventListener("webglcontextlost", lost);
  start().catch(() => {
    dispose();
    lost();
  });
  return () => {
    dead = true;
    cancelAnimationFrame(frame);
    canvas.removeEventListener("webglcontextlost", lost);
    window.removeEventListener("pointermove", tilt);
    dispose();
    lost();
  };
}
