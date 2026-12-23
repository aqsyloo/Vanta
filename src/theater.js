(() => {
  const previous = document.getElementById("vanta-dim-video");
  if (previous?.dataset.vantaTheater === "1") {
    previous.dispatchEvent(new Event("vanta:off"));
    return 0;
  }
  const candidates = [
    ...document.querySelectorAll(
      "video,iframe[src*='youtube.com/embed/'],iframe[src*='player.vimeo.com/']",
    ),
  ];
  const area = (v) => v.clientWidth * v.clientHeight;
  const video = candidates
    .filter((v) => area(v) > 0)
    .sort(
      (a, b) => Number(!!a.paused) - Number(!!b.paused) || area(b) - area(a),
    )[0];
  if (!video || !document.body) return -1;
  const mask = document.createElement("div");
  mask.id = "vanta-dim-video";
  mask.dataset.vantaTheater = "1";
  mask.style.cssText =
    "position:fixed;pointer-events:none;z-index:2147483646;box-shadow:0 0 0 200vmax rgba(0,0,0,.91);opacity:0;transition:opacity .32s ease";
  document.body.appendChild(mask);
  let frame = 0;
  function place() {
    frame = 0;
    const box = video.getBoundingClientRect();
    const visible =
      box.bottom > 0 &&
      box.right > 0 &&
      box.left < innerWidth &&
      box.top < innerHeight &&
      box.width > 0 &&
      box.height > 0;
    Object.assign(mask.style, {
      left: box.left + "px",
      top: box.top + "px",
      width: box.width + "px",
      height: box.height + "px",
      opacity: visible && !document.fullscreenElement ? "1" : "0",
    });
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(place);
  }
  const resize = new ResizeObserver(queue);
  resize.observe(video);
  const life = new MutationObserver(() => {
    if (!video.isConnected || !mask.isConnected) stop();
    else queue();
  });
  life.observe(document.body, { childList: true, subtree: true });
  function stop() {
    resize.disconnect();
    life.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("scroll", queue, true);
    window.removeEventListener("resize", queue);
    document.removeEventListener("fullscreenchange", queue);
    mask.remove();
  }
  mask.addEventListener("vanta:off", stop, { once: true });
  window.addEventListener("scroll", queue, true);
  window.addEventListener("resize", queue);
  document.addEventListener("fullscreenchange", queue);
  queue();
  return 1;
})();
