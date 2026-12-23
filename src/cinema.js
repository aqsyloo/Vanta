([rate, gain, mode, bands]) => {
  const v = [
    ...document.querySelectorAll(mode === "eq" ? "audio,video" : "video"),
  ].sort(
    (a, b) =>
      Number(a.paused) - Number(b.paused) || b.clientWidth - a.clientWidth,
  )[0];
  if (!v && mode !== "quiet") return;
  if (mode === "speed") {
    v.playbackRate = rate;
    return;
  }
  if (mode === "quiet") {
    document.querySelectorAll("audio,video").forEach((x) => x.pause());
    return;
  }
  if (mode === "gain" || mode === "eq") {
    if (mode === "gain" && gain <= 1 && !v.vantaAudio) {
      v.volume = gain;
      return;
    }
    if (!v.vantaAudio) {
      if (
        !v.crossOrigin &&
        /^https?:/.test(v.currentSrc) &&
        new URL(v.currentSrc).origin !== location.origin
      )
        return;
      const ctx = new AudioContext(),
        node = ctx.createGain();
      let chain = ctx.createMediaElementSource(v);
      const filters = [80, 300, 1200, 4000, 12000].map((freq) => {
        const f = ctx.createBiquadFilter();
        f.type = "peaking";
        f.frequency.value = freq;
        chain.connect(f);
        chain = f;
        return f;
      });
      chain.connect(node).connect(ctx.destination);
      v.vantaAudio = { ctx, node, filters };
    }
    v.vantaAudio.ctx.resume();
    if (mode === "eq") {
      v.vantaAudio.filters.forEach((f, i) =>
        f.gain.setTargetAtTime(
          Math.max(-12, Math.min(12, Number(bands[i]) || 0)),
          v.vantaAudio.ctx.currentTime,
          0.015,
        ),
      );
      return;
    }
    v.volume = 1;
    v.vantaAudio.node.gain.value = gain;
    return;
  }
  if (mode === "seek") {
    v.currentTime += 10;
    return;
  }
  if (mode === "pip") {
    if (document.pictureInPictureElement) document.exitPictureInPicture();
    else v.requestPictureInPicture();
    return;
  }
  const old = document.querySelector("#vanta-halo");
  if (old) {
    old.remove();
    return;
  }
  let d = document.createElement("div"),
    c = document.createElement("canvas"),
    g = c.getContext("2d", { willReadFrequently: true });
  c.width = 4;
  c.height = 2;
  d.id = "vanta-halo";
  d.style.cssText =
    "position:fixed;pointer-events:none;z-index:2147483646;outline:200vmax solid #000c;transition:box-shadow .45s";
  document.body.appendChild(d);
  let tint = true;
  function render() {
    if (!v.isConnected || !d.isConnected) {
      d.remove();
      return;
    }
    let r = v.getBoundingClientRect();
    Object.assign(d.style, {
      left: r.left + "px",
      top: r.top + "px",
      width: r.width + "px",
      height: r.height + "px",
      visibility: r.width ? "visible" : "hidden",
    });
    if (tint) {
      try {
        g.drawImage(v, 0, 0, 4, 2);
        const rgb = (x) =>
          "rgb(" +
          Array.from(g.getImageData(x, 1, 1, 1).data.slice(0, 3)).join(",") +
          ")";
        d.style.boxShadow =
          "-24px 0 90px " +
          rgb(0) +
          ",24px 0 90px " +
          rgb(3) +
          ",0 25px 80px " +
          rgb(2);
      } catch {
        tint = false;
        d.style.boxShadow = "0 0 80px #acaaff80";
      }
    }
    setTimeout(render, 180);
  }
  render();
};
