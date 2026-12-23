// The site may only request protection for its own tab. Never send text,
// field names, media data, URLs or browser commands across this boundary.
(() => {
  if (window !== window.top) return;
  // Signal a single Shift transition. Rust checks the actual key, window and tab.
  addEventListener(
    "keydown",
    (event) => {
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
    const flags = Number(forms.size > 0) + 2 * Number(streams.size > 0);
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
