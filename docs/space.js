// Shared by the Windows wallpaper renderer and the public planet explorer.
// Distances, angular rates and radii are scaled for navigation.
export const planets = [
  ["Mercury", "Меркурий", 37, 0.043, "#dfd2c8"],
  ["Venus", "Венера", 38, 0.061, "#ffba71"],
  ["Earth", "Земля", 36, 0.066, "#88c9ff"],
  ["Mars", "Марс", 34, 0.053, "#ff9068"],
  ["Jupiter", "Юпитер", 45, 0.125, "#edceb3"],
  ["Saturn", "Сатурн", 35, 0.102, "#efd6ad"],
  ["Uranus", "Уран", 39, 0.085, "#8efff2"],
  ["Neptune", "Нептун", 33, 0.082, "#8eafff"],
];
const TAU = Math.PI * 2,
  clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function surface(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function haze(g, x, y, r, color, alpha = 1) {
  let grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(0.28, color + "70");
  grad.addColorStop(1, color + "00");
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.globalAlpha = 1;
}
function sky(w, h) {
  const c = surface(w, h),
    g = c.getContext("2d"),
    rand = random(1677);
  g.fillStyle = "#040509";
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 65; i++) {
    const x = rand(),
      y = 1 - x * 0.85 + (rand() - 0.5) * 0.49;
    haze(
      g,
      x * w,
      y * h,
      h * (0.04 + rand() * 0.32),
      "#9395a9",
      rand() * 0.075,
    );
  }
  for (let i = 0; i < Math.min(5800, w * h * 0.004); i++) {
    let x = rand() * w,
      y = rand() * h,
      r = rand() ** 7;
    g.fillStyle = "rgba(226,234,255," + (0.14 + rand() * 0.64) + ")";
    g.fillRect(x, y, 0.5 + r * 1.35, 0.5 + r * 1.35);
    if (r > 0.93) haze(g, x + 0.5, y + 0.5, 6, "#dbe3ff", 0.32);
  }
  return c;
}
// Banded sphere projected onto a circular disc with a displaced storm.
function jovian() {
  const c = surface(800, 800),
    g = c.getContext("2d"),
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
          0.055 + 0.96 * Math.max(0, 0.54 * z - 0.75 * x - 0.39 * y) ** 0.58;
      const k = 4 * (i + 800 * j);
      data.data[k] = (151 + 111 * f) * light;
      data.data[k + 1] = (80 + 165 * f) * light;
      data.data[k + 2] = (52 + 184 * f) * light;
      data.data[k + 3] = 255;
    }
  g.putImageData(data, 0, 0);
  return c;
}
let giant;
export function universe(
  canvas,
  {
    scene = 40,
    paused = false,
    pace = 1,
    fps = 60,
    ru = false,
    interactive = false,
    pick,
    load,
    focus = -1,
  } = {},
) {
  let w,
    h,
    back,
    frame = 0,
    last = 0,
    due = 0,
    time = 0,
    dead = false,
    spin = 0.18,
    tilt = 0.48,
    zoom = 1,
    selected = focus,
    drag,
    items = [],
    targets = [],
    dirty = true;
  const g = canvas.getContext("2d"),
    rand = random(711);
  const stars = Array.from({ length: 850 }, () => [
    rand() * TAU,
    rand(),
    rand(),
  ]);
  const worlds =
    scene !== 40 && scene !== 45
      ? []
      : planets.map((p, i) => {
          if (scene === 45 && i !== 4) return null;
          if (i === 4) return giant ?? (giant = jovian());
          const im = new Image();
          im.onload = () => {
            dirty = true;
            wake();
          };
          im.src = load(p[2] - 32);
          return im;
        });
  let cameraX = 0,
    cameraY = 0,
    cameraScale = 1;
  function world(i, x, y, r) {
    const img = worlds[i],
      size = r * (i === 5 ? 4.95 : i === 6 ? 3.7 : i === 4 ? 2 : 2.86);
    if (img.width) g.drawImage(img, x - size / 2, y - size / 2, size, size);
    else haze(g, x, y, r, planets[i][4]);
  }
  function atlas(t, dt) {
    const unit = Math.min(w * 0.426, h * 0.609);
    const px = (i, a) => (0.185 + 0.116 * i) * unit * Math.cos(a);
    const py = (i, a) => (0.185 + 0.116 * i) * unit * Math.sin(a) * tilt;
    const point = (i) => {
      const a =
        spin +
        [2.96, 0.65, 5.42, 3.65, 4.62, 0.31, 2.33, 5.47][i] +
        t * (0.018 + 0.12 / (i + 1));
      return [px(i, a), py(i, a), Math.sin(a)];
    };
    const [cx, cy] = selected < 0 ? [0, 0] : point(selected),
      targetScale = zoom * (selected < 0 ? 1 : 2.45);
    const f = paused || !dt ? 1 : 1 - Math.exp(-dt * 6.6);
    cameraX += (cx - cameraX) * f;
    cameraY += (cy - cameraY) * f;
    cameraScale += (targetScale - cameraScale) * f;
    const scale = cameraScale,
      ox = w * 0.5 - cameraX * scale,
      oy = h * 0.49 - cameraY * scale;
    g.save();
    g.translate(ox, oy);
    g.scale(scale, scale);
    g.lineWidth = 1 / scale;
    items = planets
      .map((p, i) => {
        const a = (0.185 + 0.116 * i) * unit;
        g.strokeStyle = i === selected ? p[4] + "77" : "#c3d7ff32";
        g.beginPath();
        g.ellipse(0, 0, a, a * tilt, 0, 0, TAU);
        g.stroke();
        const [x, y, z] = point(i);
        return { i, x, y, z, r: p[3] * unit * (0.94 + 0.08 * z) };
      })
      .sort((a, b) => a.z - b.z);
    const sun = 0.091 * unit;
    haze(g, 0, 0, 6 * sun, "#ff812c", 0.4);
    haze(g, 0, 0, 2.6 * sun, "#ffbf6f");
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, sun);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.8, "#ffedb9");
    grad.addColorStop(1, "#ff9b37");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, sun, 0, TAU);
    g.fill();
    targets = [];
    for (const { i, x, y, r } of items) {
      world(i, x, y, r);
      targets.push({ x: ox + x * scale, y: oy + y * scale, i, r: r * scale });
    }
    g.restore();
    if (interactive) {
      const ratio = w / canvas.clientWidth;
      g.textAlign = "center";
      g.font =
        "500 " + Math.max(11 * ratio, w * 0.009) + "px Segoe UI, sans-serif";
      const occupied = [];
      for (const a of targets
        .slice()
        .sort((a, b) => Number(b.i === selected) - Number(a.i === selected))) {
        const text = planets[a.i][ru ? 1 : 0],
          tw = g.measureText(text).width / 2 + 6 * ratio,
          y = a.y + a.r + 19 * ratio;
        if (
          Math.hypot(a.x - ox, y - oy) < sun * scale + tw * 0.7 ||
          a.x < tw ||
          a.x > w - tw ||
          y < 18 * ratio ||
          y > h - 9 * ratio ||
          occupied.some(
            (b) =>
              Math.abs(a.x - b.x) < tw + b.tw && Math.abs(y - b.y) < 19 * ratio,
          ) ||
          targets.some(
            (b) => b !== a && Math.hypot(a.x - b.x, y - b.y) < b.r + tw * 0.58,
          )
        )
          continue;
        occupied.push({ x: a.x, y, tw });
        g.fillStyle = a.i === selected ? "white" : "#d4d8e6";
        g.fillText(text, a.x, y);
      }
    }
  }
  function paint(t, dt) {
    g.drawImage(back, 0, 0);
    if (scene === 40) return atlas(t, dt);
    if (scene === 45) {
      g.save();
      g.translate(w * 0.7, h * 0.49);
      g.rotate(-0.16 + 0.032 * Math.sin(t * 0.19));
      world(
        4,
        0,
        0,
        Math.min(w * 0.28, h * 0.4) * (1 + 0.018 * Math.sin(0.28 * t)),
      );
      g.restore();
      return;
    }
    g.save();
    const u = Math.min(w, h);
    if (scene === 44) {
      g.translate(w * 0.57, h * 0.46);
      g.rotate(t * 0.026);
      g.globalCompositeOperation = "lighter";
      haze(g, 0, 0, u * 0.5, "#6550b8", 0.44);
      for (let j = 0; j < stars.length; j++) {
        const [angle, z, s] = stars[j],
          depth = ((1 + z - ((t * 0.062) % 1)) % 1) + 0.05;
        const a = angle * 0.12 + ((j % 4) * TAU) / 4 + depth * 4.8,
          r = ((0.04 + s * 0.32) * u) / depth;
        const x = r * Math.cos(a),
          y = r * Math.sin(a) * 0.67;
        if (j % 11 === 0)
          haze(g, x, y, 0.177 * u, j % 2 ? "#637fff" : "#c669c2", 0.095);
        g.fillStyle = j % 3 ? "#d1daff" : "#fad9ba";
        g.globalAlpha = Math.min(1, 0.22 / depth + 0.08);
        g.beginPath();
        g.arc(x, y, Math.min(3, 0.47 / depth), 0, TAU);
        g.fill();
      }
      haze(g, 0, 0, u * 0.17, "#ffd1b6", 0.72);
    } else if (scene === 43) {
      g.globalCompositeOperation = "lighter";
      for (let band = 0; band < 3; band++)
        for (let i = 0; i < 260; i++) {
          const a = i / 260,
            x = a * w,
            b = band * 1.8 + t * 0.18,
            y =
              h *
              (0.51 +
                0.115 * Math.sin(b + a * 7) +
                0.042 * Math.sin(14 * a - b) +
                0.02 * Math.sin(a * 27 + b) +
                0.08 * band);
          const length =
            h *
            (0.22 +
              0.22 * Math.sin(a * 6 + t * 0.24) ** 2 +
              0.08 * randStatic(i));
          const grad = g.createLinearGradient(x, y - length, x, y);
          grad.addColorStop(0, "#09132400");
          grad.addColorStop(0.67, band === 1 ? "#6b4dbf14" : "#45f9c514");
          grad.addColorStop(0.94, band === 1 ? "#7c93ff3a" : "#58ffc436");
          grad.addColorStop(1, "#56ffd000");
          g.fillStyle = grad;
          g.fillRect(x, y - length, w / 260 + 1, length);
        }
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#060810";
      g.beginPath();
      g.moveTo(0, h);
      for (let i = 0; i <= w; i += 2)
        g.lineTo(
          i,
          h *
            (0.87 +
              0.04 * Math.sin(i * 0.012) +
              0.019 * Math.sin(i * 0.045) +
              0.019 * randStatic(i)),
        );
      g.lineTo(w, h);
      g.fill();
    } else {
      const black = scene === 41;
      g.translate(w * (black ? 0.65 : 0.55), h * 0.51);
      g.rotate(black ? -0.19 : 0);
      const r = u * (black ? 0.19 : 0.318),
        tone = black ? "#ff8b38" : "#e6f4ff";
      haze(g, 0, 0, r * 2.88, tone, 0.6);
      if (black) {
        g.globalCompositeOperation = "lighter";
        for (let i = 240; i >= 0; i--) {
          const d = i / 240,
            a = r * (1.025 + 2.6 * d),
            b = r * (1.01 + d * 0.24),
            glow =
              (1 - d) ** 2 *
              (0.035 + 0.13 * randStatic(i) + 0.046 * Math.sin(i * 0.7 + t));
          g.strokeStyle = i < 21 ? "#fff1c8" : tone;
          g.globalAlpha = Math.max(0, glow);
          g.lineWidth = r * 0.04;
          g.beginPath();
          g.ellipse(0, 0, a, a * 0.16, 0, 0, TAU);
          g.stroke();
          g.beginPath();
          g.ellipse(0, 0, a, b, 0, Math.PI, TAU);
          g.stroke();
          g.beginPath();
          g.ellipse(0, 0, a, b * 0.87, 0, 0, Math.PI);
          g.stroke();
        }
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
      } else {
        g.globalAlpha = 0.07;
        g.strokeStyle = tone;
        for (const [a, d, s] of stars) {
          const x = Math.cos(a),
            y = Math.sin(a),
            l = 1 + d ** 4 * 0.45 * (0.74 + 0.24 * Math.sin(a * 9 + t * 0.25));
          g.lineWidth = 1 + s * r * 0.024;
          g.beginPath();
          g.moveTo(r * x, r * y);
          g.lineTo(r * l * x, r * l * y);
          g.stroke();
        }
        g.globalAlpha = 1;
      }
      g.fillStyle = "#020204";
      g.strokeStyle = "#fffbe9";
      g.shadowBlur = r * 0.1;
      g.shadowColor = tone;
      g.lineWidth = r * 0.016;
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.fill();
      g.stroke();
      g.shadowBlur = 0;
      if (black) {
        g.globalCompositeOperation = "lighter";
        for (let i = 0; i < 100; i++) {
          let d = i / 100;
          g.beginPath();
          g.ellipse(
            0,
            -r * 0.055,
            r * (1.05 + d * 2.6),
            r * (0.11 + 0.42 * d),
            0,
            0,
            Math.PI,
          );
          g.globalAlpha =
            (1 - d) *
            (0.04 + 0.25 * randStatic(i) + 0.04 * Math.sin(t * 2 + i));
          g.strokeStyle = i < 11 ? "#fffbd9" : "#ff9348";
          g.lineWidth = r * 0.035;
          g.stroke();
        }
      } else {
        let a = -2 + t * 0.081;
        g.globalCompositeOperation = "lighter";
        for (const f of [0.62, 0.34, 0.15, 0.08])
          haze(g, r * Math.cos(a), r * Math.sin(a), r * f, "#fcfeff", 0.9);
      }
    }
    g.restore();
  }
  function randStatic(i) {
    return 0.5 + 0.5 * Math.sin(i * 139.4);
  }
  function tick(n) {
    frame = 0;
    if (dead) return;
    if (!paused && !document.hidden) wake();
    if (!dirty && n + 0.8 < due) return;
    const step = 1000 / clamp(fps, 1, 240),
      dt = last ? Math.min(0.1, (n - last) / 1000) : 0;
    due = !due || n - due > step ? n + step : due + step;
    last = n;
    if (!paused) time += dt * pace;
    paint(time, dt);
    dirty = false;
  }
  function wake() {
    if (!frame && !dead) frame = requestAnimationFrame(tick);
  }
  function resize() {
    const ratio = Math.min(
      1.65,
      devicePixelRatio,
      (interactive ? 1800 : 1400) / Math.max(1, canvas.clientWidth),
    );
    canvas.width = w = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    back = sky(w, h);
    dirty = true;
    wake();
  }
  const obs = new ResizeObserver(resize);
  obs.observe(canvas);
  resize();
  const events = [];
  function listen(el, key, fn, opt) {
    el.addEventListener(key, fn, opt);
    events.push(() => el.removeEventListener(key, fn, opt));
  }
  function choose(i) {
    selected = i;
    zoom = 1;
    dirty = true;
    wake();
  }
  function magnify(r) {
    zoom = clamp(zoom * r, 0.5, 4);
    dirty = true;
    wake();
  }
  listen(document, "visibilitychange", wake);
  if (interactive) {
    listen(canvas, "pointerdown", (e) => {
      drag = { x: e.clientX, y: e.clientY, a: spin, b: tilt };
      canvas.setPointerCapture(e.pointerId);
    });
    listen(canvas, "pointermove", (e) => {
      if (!drag) return;
      spin = drag.a + (e.clientX - drag.x) * 0.007;
      tilt = clamp(drag.b + (e.clientY - drag.y) * 0.003, 0.16, 0.91);
      dirty = true;
      wake();
    });
    listen(canvas, "pointercancel", () => (drag = null));
    listen(canvas, "pointerup", (e) => {
      if (!drag) return;
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) {
        const b = canvas.getBoundingClientRect(),
          rx = w / b.width;
        const hit = targets
          .slice()
          .reverse()
          .find(
            (a) =>
              Math.hypot(
                a.x - (e.clientX - b.left) * rx,
                a.y - (e.clientY - b.top) * rx,
              ) < Math.max(19 * rx, a.r * 1.21),
          );
        const i = hit?.i ?? -1;
        choose(i);
        pick?.(i);
      }
      drag = null;
    });
    listen(
      canvas,
      "wheel",
      (e) => {
        e.preventDefault();
        magnify(Math.exp(-clamp(e.deltaY, -150, 150) * 0.002));
      },
      { passive: false },
    );
  }
  return {
    choose,
    magnify,
    dispose() {
      dead = true;
      obs.disconnect();
      events.forEach((f) => f());
      cancelAnimationFrame(frame);
    },
  };
}
