import { mountPulse } from "./src/pulseWall";
const view = document.querySelector<HTMLElement>(".wallView")!;
const canvas = view.querySelector("canvas")!,
  pause = view.querySelector("button")!;
const chips = document.querySelectorAll<HTMLButtonElement>("[data-scene]");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const ru = document.documentElement.lang === "ru";
let frozen = reduce.matches,
  active: ReturnType<typeof mountPulse> | undefined;
function sync() {
  pause.textContent = frozen ? "▶" : "Ⅱ";
  pause.setAttribute(
    "aria-label",
    frozen ? (ru ? "Воспроизвести" : "Play") : ru ? "Пауза" : "Pause",
  );
  active?.setPaused(frozen);
}
function pick(chip: HTMLButtonElement) {
  active?.dispose();
  const id = Number(chip.dataset.scene);
  chips.forEach((b) => b.setAttribute("aria-pressed", String(chip === b)));
  view.querySelector("strong")!.textContent = chip.textContent;
  active = mountPulse(canvas, id, frozen, false, 30, 1, true);
  if (!frozen)
    canvas.animate([{ opacity: 0.32 }, { opacity: 1 }], {
      duration: 280,
      easing: "ease-out",
    });
  sync();
}
pause.onclick = () => {
  frozen = !frozen;
  sync();
};
reduce.onchange = () => {
  frozen = reduce.matches;
  sync();
};
chips.forEach((b) => (b.onclick = () => pick(b)));
new IntersectionObserver(
  ([entry], watcher) => {
    if (entry.isIntersecting) {
      if (!active) pick(chips[0]);
      watcher.disconnect();
    }
  },
  { rootMargin: "200px" },
).observe(view);
