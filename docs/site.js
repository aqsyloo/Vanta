const isRussian = document.documentElement.lang === "ru";
("use strict");
const views = Array.from(document.querySelectorAll(".switch button[data-src]"));
const shot = document.querySelector("#shot"),
  caption = document.querySelector("#detail");
let request = 0;
async function switchView(button) {
  const id = ++request;
  const next = new Image();
  next.src = button.dataset.src;
  try {
    await next.decode();
  } catch {
    if (request === id)
      caption.textContent = isRussian
        ? "Не удалось загрузить снимок. Выберите экран ещё раз."
        : "The screenshot could not load. Select a view to try again.";
    return;
  }
  if (request !== id) return;
  views.forEach((item) =>
    item.setAttribute("aria-pressed", String(item === button)),
  );
  const prior = shot.parentElement.querySelector(".outgoing");
  prior?.remove();
  if (
    !matchMedia("(prefers-reduced-motion: reduce)").matches &&
    shot.src !== next.src &&
    shot.animate
  ) {
    const old = shot.cloneNode();
    old.removeAttribute("id");
    old.alt = "";
    old.className = "outgoing";
    old.setAttribute("aria-hidden", "true");
    shot.after(old);
    const fade = old.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 420,
      easing: "cubic-bezier(.22,.6,.3,1)",
      fill: "forwards",
    });
    fade.onfinish = () => old.remove();
  }
  shot.alt = "VANTA — " + button.textContent;
  shot.src = next.src;
  caption.textContent = button.dataset.detail;
  window.vantaMotion?.(caption, 0, 5, 270);
}
views.forEach((v, i) => {
  v.onclick = () => switchView(v);
  v.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const index =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? views.length - 1
          : (i + views.length + (e.key === "ArrowRight" ? 1 : -1)) %
            views.length;
    views[index].focus();
    switchView(views[index]);
  };
});
const modal = document.querySelector("dialog");
document.querySelector(".demo").onclick = () => {
  const full = modal.querySelector("img");
  full.src = shot.src;
  full.alt = shot.alt;
  modal.showModal();
};
modal.onclick = (e) => {
  if (e.target !== modal.querySelector("img")) modal.close();
};
document.querySelectorAll(".copy").forEach((button) => {
  const code = button.previousElementSibling;
  let timeout;
  button.onclick = async () => {
    clearTimeout(timeout);
    try {
      await navigator.clipboard.writeText(code.textContent.trim());
      button.textContent = isRussian ? "Скопировано ✓" : "Copied ✓";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = isRussian
        ? "Выделено для копирования"
        : "Selected for copying";
    }
    timeout = setTimeout(
      () =>
        (button.textContent = isRussian
          ? "Скопировать сумму"
          : "Copy checksum"),
      2300,
    );
  };
});
const canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d");
function draw() {
  const w = canvas.offsetWidth,
    h = canvas.offsetHeight,
    r = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * r;
  canvas.height = h * r;
  ctx.scale(r, r);
  let seed = 381;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < w * 0.37; i++) {
    const x = w * random(),
      y = random() * h;
    const a = 0.1 + 0.58 * random() * Math.abs((2 * x) / w - 1);
    ctx.fillStyle = "rgba(215,225,249," + a + ")";
    ctx.beginPath();
    ctx.arc(x, y, 0.23 + random() * 0.83, 0, Math.PI * 2);
    ctx.fill();
  }
}
if (ctx) {
  draw();
  new ResizeObserver(draw).observe(canvas);
}
