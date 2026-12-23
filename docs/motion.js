"use strict";
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (!Element.prototype.animate) return;
  const playing = new Map();
  function rise(el, delay = 0, y = 20, duration = 720) {
    if (!el || reduced.matches) return;
    playing.get(el)?.cancel();
    const anim = el.animate(
      [
        { opacity: 0, translate: "0 " + y + "px" },
        { opacity: 1, translate: "0 0" },
      ],
      {
        delay,
        duration,
        easing: "cubic-bezier(.18,.75,.22,1)",
        fill: "backwards",
      },
    );
    playing.set(el, anim);
    anim.onfinish = () => playing.delete(el);
  }
  window.vantaMotion = rise;
  document.addEventListener("focusin", (e) => {
    for (const [el, a] of playing) if (el.contains(e.target)) a.finish();
  });
  if (!location.hash && scrollY < 30) {
    rise(document.querySelector("header"), 0, -8, 620);
    document
      .querySelectorAll(".hero > :not(.sky):not(#tour)")
      .forEach((el, i) => rise(el, i * 78 + 50, 16));
    rise(document.querySelector(".sky"), 0, 25, 1180);
  }
  if (!("IntersectionObserver" in window)) return;
  const seen = new IntersectionObserver(
    (entries) => {
      let idx = 0;
      for (const hit of entries) {
        if (!hit.isIntersecting) continue;
        seen.unobserve(hit.target);
        if (
          !hit.target.matches(":focus-within") &&
          hit.boundingClientRect.top > 0
        )
          rise(
            hit.target,
            Math.min(idx++ * 62, 210),
            hit.target.matches(".demo,.wallView") ? 30 : 18,
          );
      }
    },
    { rootMargin: "0px 0px 12px 0px" },
  );
  document
    .querySelectorAll(
      "#tour > *, .block > :not(.files,.shortcuts,.focusPair), .files article,.shortcuts article,.focusPair article,footer",
    )
    .forEach((n) => seen.observe(n));
  const sky = document.querySelector(".sky canvas"),
    planet = document.querySelector(".planet");
  let frame = 0;
  function drift() {
    frame = 0;
    if (!sky || !planet) return;
    const y = reduced.matches ? 0 : Math.min(Math.max(scrollY, 0), 1200);
    sky.style.translate = "0 " + y * 0.11 + "px";
    planet.style.translate = "0 " + y * 0.045 + "px";
  }
  if (sky)
    window.addEventListener(
      "scroll",
      () => {
        if (!reduced.matches && !frame && scrollY < 1550)
          frame = requestAnimationFrame(drift);
      },
      { passive: true },
    );
  reduced.addEventListener("change", () => {
    for (const a of playing.values()) a.cancel();
    playing.clear();
    drift();
  });
})();
