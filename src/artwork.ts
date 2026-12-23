// Scene coordinates use CSS-independent proportions. The seed stays fixed between frames.
const seed = (n: number) => {
  const a = Math.sin(n * 72.536) * 54321;
  return a - Math.floor(a);
};
const circle = Math.PI * 2;
export function renderRC(
  g: CanvasRenderingContext2D,
  i: number,
  t: number,
  c: string,
  power: number,
  mx: number,
  my: number,
) {
  const { width: w, height: h } = g.canvas;
  if (!w || !h) return;
  const s = Math.min(w, h),
    cx = w * (0.5 + 0.09 * mx),
    cy = h * (0.47 + 0.09 * my);
  function halo(x: number, y: number, r: number, a: string) {
    const b = g.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, c + a);
    b.addColorStop(1, c + "00");
    g.fillStyle = b;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function orb(x: number, y: number, r: number) {
    g.beginPath();
    g.arc(x, y, r, 0, circle);
    g.fill();
  }
  g.save();
  g.fillStyle = "#030509";
  g.fillRect(0, 0, w, h);
  halo(cx, cy, s * 0.95, "30");
  g.globalAlpha = 0.35 + power * 0.65;
  if ([0, 5, 6, 10].includes(i)) {
    const deep = i === 6,
      dust = i === 10;
    if (deep) {
      halo(w * 0.18, h * (0.45 + 0.15 * Math.sin(t * 0.2)), s * 0.7, "63");
      halo(w * 0.91, h * 0.8, s * 0.8, "6f");
    }
    for (let n = 0; n < (dust ? 290 : 480); n++) {
      const f = seed(n + 16),
        z = (f + t * 0.035) % 1;
      const x = deep
        ? cx + 1.6 * w * (seed(n + 300) - 0.5) * z
        : w * seed(n + 191) + 12 * mx * f + Math.sin(n + t * 0.22) * 14;
      const y = deep
        ? cy + 1.6 * h * (seed(n + 630) - 0.5) * z
        : ((seed(n + 23) * h - ((t * (dust ? 15 : 3) * f) % h) + h) % h) +
          my * 12 * f;
      g.globalAlpha =
        (0.28 + 0.18 * Math.cos(t + n)) * (deep ? z : 1) * (0.3 + power);
      g.fillStyle = c;
      orb(x, y, Math.max(0.35, s * (dust ? 0.008 : 0.002) * f));
    }
    if (i === 0 || i === 5) {
      const r = s * (i === 5 ? 0.32 : 0.206) * (1 + 0.018 * Math.sin(t));
      g.globalAlpha = 1;
      halo(cx, cy, r * 1.95, "d0");
      halo(
        cx + r * Math.cos(t * 0.22),
        cy + r * Math.sin(t * 0.22),
        r * 0.57,
        "fe",
      );
      g.fillStyle = "#030407";
      orb(cx, cy, r);
      g.strokeStyle = c;
      g.lineWidth = 1.5;
      g.stroke();
      if (!i) {
        g.translate(cx, cy);
        g.rotate(-0.27);
        for (let n = 0; n < 65; n++) {
          const q = n / 65;
          g.beginPath();
          g.ellipse(
            0,
            0,
            r * (1.08 + q * 1.6),
            r * (0.11 + q * 0.17),
            0,
            0,
            Math.PI,
          );
          g.globalAlpha =
            (1 - q) * (0.4 + 0.26 * Math.cos(n * 4 + t * 2)) * power;
          g.strokeStyle = n % 4 ? c : "#fff";
          g.stroke();
        }
        g.fillStyle = "#fff";
        for (let n = 0; n < 120; n++) {
          const a = ((seed(n) + t * 0.1) % 1) * Math.PI;
          orb(
            Math.cos(a) * r * (1.16 + seed(n + 22)),
            Math.sin(a) * r * 0.18,
            s * 0.0016,
          );
        }
      }
    }
  } else if (i === 1 || i === 8 || i === 9) {
    for (let n = 0; n < (i === 9 ? 10 : 5); n++) {
      const f = n * 1.48 + t * 0.23,
        x = cx + w * 0.36 * Math.sin(f),
        y = cy + h * 0.37 * Math.cos(f * 0.7 + n);
      const r = s * (0.19 + seed(n + 30) * 0.22);
      const grad = g.createLinearGradient(x - r, y - r, x + r, y + r);
      ["#02040a", c, "#141b2a", "#f4fcff", "#21212a", c, "#080a10"].forEach(
        (col, j) => grad.addColorStop(j / 6, col),
      );
      g.globalAlpha = i === 9 ? 0.2 + power * 0.12 : 0.44 + power * 0.43;
      g.fillStyle = grad;
      g.strokeStyle = c;
      g.beginPath();
      for (let j = 0; j <= 96; j++) {
        const a = (j * circle) / 96,
          rad =
            r *
            (1 + 0.19 * Math.cos(a * 3 + f) + 0.09 * Math.sin(5 * a + t * 0.6));
        g.lineTo(
          x + Math.cos(a) * rad * (i === 1 ? 1.5 : 1),
          y + Math.sin(a) * rad * (i === 8 ? 0.72 : 1),
        );
      }
      g.closePath();
      g.fill();
      g.stroke();
    }
  } else if (i === 3) {
    for (let n = 0; n < 150; n++) {
      const k = seed(n + 2),
        x = seed(n + 300) * w,
        y = ((seed(n + 18) + t * (0.09 + 0.24 * k)) % 1) * (h + 180) - 90;
      const len = 12 + 90 * k;
      const a = g.createLinearGradient(x, y - len, x, y);
      a.addColorStop(0, c + "00");
      a.addColorStop(1, c);
      g.strokeStyle = a;
      g.globalAlpha = k * power;
      g.lineWidth = 1 + 1.5 * k;
      g.beginPath();
      g.moveTo(x + len * (0.15 + 0.09 * mx), y - len);
      g.lineTo(x, y);
      g.stroke();
    }
  } else if (i === 11) {
    const y = cy;
    halo(cx, y, h * 0.44, "9a");
    g.lineWidth = 1.15;
    g.strokeStyle = c;
    for (let k = -22; k <= 22; k++) {
      g.beginPath();
      g.moveTo(cx + (k * w) / 28, y);
      g.lineTo(w * 0.5 + (k * w) / 8, h);
      g.stroke();
    }
    for (let n = 0; n < 21; n++) {
      let z = ((n + t * 1.7) % 21) / 21;
      g.globalAlpha = (0.15 + 0.8 * z) * power;
      g.fillStyle = c;
      g.fillRect(0, y + (h - y) * z * z, w, 1.3);
    }
  } else {
    const aurora = i === 7,
      ocean = i === 2;
    for (let n = 0; n < (ocean ? 74 : 55); n++) {
      const q = n / (ocean ? 74 : 55);
      g.beginPath();
      for (let j = 0; j <= 100; j++) {
        const x = j / 100;
        let y = ocean ? 0.47 + q * 0.57 : 0.28 + 0.35 * q;
        y +=
          Math.sin(x * 6 + t * 0.43 + q * 3 + mx) * (0.04 + 0.1 * q) +
          Math.cos(x * (ocean ? 25 : 10) - t * 0.66 + q * 4) *
            (0.02 + q * 0.04) +
          my * 0.06;
        g.lineTo(x * w, h * y);
      }
      g.lineWidth = aurora ? h * 0.015 : ocean ? 1 : 1.55;
      g.strokeStyle = n % 6 ? c : "#fff";
      g.globalAlpha = power * (aurora ? 0.075 : 0.16 + 0.4 * seed(n));
      g.stroke();
    }
  }
  g.restore();
}
