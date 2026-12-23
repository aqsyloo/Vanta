import { renderRC } from "./src/artwork";
import { palette } from "./src/candidate";
const view = document.querySelector<HTMLElement>(".wallView")!;
const canvas = view.querySelector("canvas")!,
  g = canvas.getContext("2d");
const buttons = document.querySelectorAll<HTMLButtonElement>("[data-scene]");
const paused = view.querySelector("button")!,
  name = view.querySelector("strong")!;
const ru = document.documentElement.lang === "ru",
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
let scene = 5,
  active = false,
  stopped = reduced.matches,
  frame = 0,
  last = 0,
  t = 0,
  mx = 0,
  my = 0,
  x = 0,
  y = 0;
function draw(now: number) {
  if (!g) return;
  t += last ? Math.min(0.08, (now - last) / 1000) : 0;
  last = now;
  x += (mx - x) * 0.12;
  y += (my - y) * 0.12;
  renderRC(g, scene, t, palette[scene], 0.85, x, y);
}
function tick(now: number) {
  if (now - last > 31) draw(now);
  frame = requestAnimationFrame(tick);
}
function sync() {
  cancelAnimationFrame(frame);
  last = 0;
  const label = stopped
    ? ru
      ? "Воспроизвести"
      : "Play"
    : ru
      ? "Пауза"
      : "Pause";
  paused.textContent = stopped ? "▶" : "Ⅱ";
  paused.setAttribute("aria-label", label);
  paused.title = label;
  if (!active || document.hidden) return;
  draw(performance.now());
  if (!stopped) frame = requestAnimationFrame(tick);
}
function resize() {
  const ratio = Math.min(
    1.5,
    devicePixelRatio,
    1440 / Math.max(1, canvas.clientWidth),
  );
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  sync();
}
new ResizeObserver(resize).observe(view);
new IntersectionObserver(([hit]) => {
  active = hit.isIntersecting;
  sync();
}).observe(view);
document.addEventListener("visibilitychange", sync);
paused.onclick = () => {
  stopped = !stopped;
  sync();
};
reduced.addEventListener("change", () => {
  stopped = reduced.matches;
  sync();
});
view.onpointermove = (e) => {
  if (stopped) return;
  const r = view.getBoundingClientRect();
  mx = ((e.clientX - r.left) / r.width) * 2 - 1;
  my = ((e.clientY - r.top) / r.height) * 2 - 1;
};
view.onpointerleave = () => {
  mx = 0;
  my = 0;
};
buttons.forEach(
  (b) =>
    (b.onclick = () => {
      if (scene === Number(b.dataset.scene)) return;
      if (!reduced.matches && canvas.animate) {
        view.querySelector(".prior")?.remove();
        const old = canvas.cloneNode() as HTMLCanvasElement;
        old.className = "prior";
        old.getContext("2d")?.drawImage(canvas, 0, 0);
        canvas.after(old);
        old.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 420,
          fill: "forwards",
        }).onfinish = () => old.remove();
      }
      scene = Number(b.dataset.scene);
      name.textContent = b.textContent;
      buttons.forEach((el) =>
        el.setAttribute("aria-pressed", String(b === el)),
      );
      draw(performance.now());
    }),
);
