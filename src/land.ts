import { paint, landscapes as scenes } from "./motion";
type Scene = (typeof scenes)[number];
const tau = 2 * Math.PI;
export function render(
  canvas: HTMLCanvasElement,
  scene: Scene,
  small: boolean,
  wide: boolean,
) {
  const c = canvas.getContext("2d", { alpha: false })!;
  const w = (canvas.width = small
    ? 288
    : Math.min(
        1920,
        Math.max(800, Math.round(canvas.clientWidth * devicePixelRatio)),
      ));
  const h = (canvas.height = Math.round(
    Math.min(
      2160,
      w * Math.max(0.2, canvas.clientHeight / Math.max(1, canvas.clientWidth)),
    ),
  ));
  const id = scenes.findIndex((s) => s === scene);
  if (id >= 3) return paint(c, id, w, h, small);
  const sunset = scene === "Afterglow",
    silk = scene === "Silk";
  const sky = c.createLinearGradient(0, 0, 0, h);
  const colors = sunset
    ? ["#190f3b", "#77457e", "#f7757c", "#ffc387"]
    : silk
      ? ["#050c21", "#141433", "#241041", "#060b22"]
      : ["#060f29", "#153d69", "#2877a3", "#a0f4e2"];
  colors.forEach((v, i) => sky.addColorStop(i * 0.29, v));
  let seed = 217;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stars = Array.from({ length: small ? 50 : 210 }, () => [
    rnd() * w,
    rnd() * h * 0.64,
    0.25 + rnd() * 1.35,
    rnd() * tau,
  ]);
  const hills = document.createElement("canvas");
  hills.width = w;
  hills.height = h;
  const b = hills.getContext("2d")!;
  if (!silk)
    for (let k = 0; k < 4; k++) {
      const hill = new Path2D();
      hill.moveTo(0, h);
      let noise = 0;
      const ys = [];
      for (let i = 0; i <= 260; i++) {
        const x = i / 260;
        noise = noise * 0.88 + (rnd() - 0.5) * 0.034;
        const y =
          h *
          (0.565 +
            k * 0.104 +
            Math.sin(x * 11 + k * 4) * 0.068 +
            Math.cos(x * 24 + k) * 0.044 +
            noise);
        ys.push(y);
        hill.lineTo(x * w, y);
      }
      hill.lineTo(w, h);
      hill.closePath();
      b.fillStyle = (
        sunset
          ? ["#ac5065", "#693569", "#382951", "#121732"]
          : ["#397194", "#215278", "#132f55", "#07152e"]
      )[k];
      b.fill(hill);
      if (k >= 2)
        for (let i = 0; i < 380; i++) {
          const x = rnd() * w,
            y = ys[Math.floor((x / w) * 260)] + 0.03 * h,
            s = h * (0.025 + rnd() ** 4 * (k === 3 ? 0.15 : 0.06));
          b.beginPath();
          for (let j = 0; j < 3; j++) {
            b.moveTo(x, y - s * (1 - j * 0.25));
            b.lineTo(x - s * (0.11 + j * 0.03), y - s * (0.53 - j * 0.25));
            b.lineTo(x + s * (0.11 + j * 0.03), y - s * (0.53 - j * 0.25));
          }
          b.fill();
        }
    }
  const sunX = w * (wide ? 0.73 : 0.66),
    sunY = h * (sunset ? 0.5 : 0.36),
    r = h * (sunset ? 0.137 : 0.077);
  const halo = c.createRadialGradient(sunX, sunY, 0, sunX, sunY, r * 3.7);
  halo.addColorStop(0, sunset ? "#ffdf95" : "#9defffaf");
  halo.addColorStop(1, "#b5e3ff00");
  const wave = c.createLinearGradient(0, 0, w, h * 0.4);
  const ribbon = silk
    ? ["#46def7", "#4b83ff", "#a666ff", "#ff79c4"]
    : ["#47dcbc", "#6effdc", "#53bfff", "#a277ff"];
  ribbon.forEach((v, i) => wave.addColorStop(i / 3, v));
  return (time: number) => {
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    for (const [x, y, size, phase] of stars) {
      c.fillStyle = "white";
      c.globalAlpha = 0.55 + 0.35 * Math.sin(time + phase);
      c.fillRect(x, y, size, size);
    }
    c.globalAlpha = 1;
    if (!sunset) {
      c.globalCompositeOperation = "lighter";
      c.strokeStyle = wave;
      for (let layer = 0; layer < (silk ? 3 : 2); layer++) {
        const count = small ? 20 : 28;
        for (let k = 0; k < count; k++) {
          const u = k / count;
          c.globalAlpha =
            (silk ? 0.09 : 0.046) * (1 - u) ** 1.5 * (small ? 1.8 : 1.42);
          c.lineWidth = Math.max(1, h * (silk ? 0.004 : 0.013));
          c.beginPath();
          const phase = time * 0.35 + layer * 2.7;
          for (let j = 0; j <= 64; j++) {
            const x = j / 64;
            const y =
              (silk ? 0.53 : 0.36) +
              Math.sin(6 * x + phase + u * 0.85) * (0.18 + 0.05 * layer) +
              Math.sin(11 * x + phase * 1.3 + u) * 0.06 +
              u * (silk ? 0.18 : -0.37);
            c.lineTo(x * w, y * h);
          }
          c.stroke();
        }
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
    }
    if (!silk) {
      c.fillStyle = halo;
      c.fillRect(0, 0, w, h);
      c.fillStyle = sunset ? "#fff0bd" : "#cefffa";
      c.beginPath();
      c.arc(sunX, sunY, r, 0, tau);
      c.fill();
      if (sunset) {
        c.fillStyle = "#ffd6aa66";
        for (let j = 0; j < 8; j++) {
          const x = (((0.32 + j * 0.191 + time * 0.008) % 1.3) - 0.14) * w,
            y = (0.23 + (j % 4) * 0.084) * h;
          c.beginPath();
          c.ellipse(x, y, w * (0.034 + 0.009 * j), h * 0.005, 0, 0, tau);
          c.fill();
        }
      }
      c.drawImage(hills, 0, 0);
    }
  };
}
