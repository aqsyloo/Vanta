// The site may only request protection for its own tab. Never send text,
// field names, media data, URLs or browser commands across this boundary.
(() => {
  if (window !== window.top) return;
  // No target, URL or page content crosses IPC. A preview is resolved by
  // the host only when a user has explicitly turned on hover previews.
  let dwell, target, sent = false;
  function cancelPreview() {
    clearTimeout(dwell);
    if (sent) window.ipc?.postMessage("silk-leave");
    target = null;
    sent = false;
  }
  addEventListener("pointerover", e => {
    if (!e.isTrusted || e.pointerType !== "mouse" || e.buttons || e.shiftKey) return;
    const link = e.target.closest?.("a[href]:not([download])");
    if (link === target) return;
    if (target) cancelPreview();
    if (!link || location.protocol !== "https:" || link.origin !== location.origin) return;
    target = link;
    dwell = setTimeout(() => {
      if (!document.hidden && document.hasFocus() && link.matches(":hover")) {
        sent = true;
        window.ipc?.postMessage("silk-hover");
      }
    }, 680);
  }, {passive:true,capture:true});
  addEventListener("pointerout", e => {
    if (target && !target.contains(e.relatedTarget)) cancelPreview();
  }, true);
  for (const event of ["pointerdown","pagehide","blur"]) addEventListener(event,cancelPreview);
  let travel = 0, lastScroll = 0;
  addEventListener("wheel", e => {
    if (!e.isTrusted || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX)>=Math.abs(e.deltaY)) return;
    if (target) cancelPreview();
    const dy = e.deltaY * (e.deltaMode ? 30 : 1);
    travel = (dy * travel > 0 ? travel : 0) + dy;
    const now = performance.now();
    if (Math.abs(travel) < 52 || now-lastScroll < 260) return;
    window.ipc?.postMessage(travel > 0 ? "silk-down" : "silk-up");
    travel = 0;
    lastScroll = now;
  }, {passive:true});
  // Signal a single Shift transition. Rust checks the actual key, window and tab.
  addEventListener(
    "keydown",
    (event) => {
      if (target) cancelPreview();
      if (event.isTrusted && event.key === "Shift" && !event.repeat)
        window.ipc?.postMessage("peek-shift");
    },
    true,
  );
  addEventListener(
    "DOMContentLoaded",
    () => {
      const lang = document.documentElement.lang.split("-")[0].toLowerCase();
      if (/^[a-z]{2,3}$/.test(lang)) window.ipc?.postMessage("lang:" + lang);
    },
    { once: true },
  );
  const forms = new Set(),
    streams = new Set();
  let last = 0;
  const signal = () => {
    let flags = Number(forms.size > 0) + 2 * Number(streams.size > 0);
    for(const stream of streams) {
      for(const track of stream.getTracks?.() || []){
        if(track.readyState!=="live")continue;
        flags |= track.kind==="audio"?4:8;
      }
    }
    if (flags !== last && window.ipc?.postMessage) {
      window.ipc.postMessage("guard:" + flags);
      last = flags;
    }
  };
  function edited(event) {
    if (!event.isTrusted) return;
    const el = event.target;
    if (
      !(el instanceof HTMLElement) ||
      !(
        el.matches("input:not([type=hidden]),textarea,select") ||
        el.isContentEditable
      )
    )
      return;
    forms.add(el.form || document);
    signal();
  }
  addEventListener("input", edited, true);
  addEventListener("change", edited, true);
  addEventListener(
    "reset",
    (e) =>
      queueMicrotask(() => {
        if (!e.defaultPrevented && forms.delete(e.target)) signal();
      }),
    true,
  );
  // Keep the flag on failed or prevented submissions until reset/navigation.
  addEventListener("pageshow", (e) => {
    if (e.persisted) {
      last = -1;
      signal();
    }
  });
  function watch(stream) {
    if (!stream?.active || streams.has(stream)) return;
    streams.add(stream);
    for(const track of stream.getTracks?.() || [])track.addEventListener("ended",signal,{once:true});
    signal();
    stream.addEventListener(
      "inactive",
      () => {
        streams.delete(stream);
        signal();
      },
      { once: true },
    );
  }
  const devices = navigator.mediaDevices;
  for (const key of ["getUserMedia", "getDisplayMedia"]) {
    const original = devices?.[key];
    if (typeof original !== "function") continue;
    try {
      devices[key] = function (...args) {
        const result = Reflect.apply(original, this, args);
        result.then(watch, () => {});
        return result;
      };
    } catch {}
  }
})();
