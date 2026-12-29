// Only narrow signals from the top frame are accepted. Never send text,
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
      // Only pin a page that was already at its bottom when Flow resized it.
      // No DOM paths, scroll positions or document dimensions leave this view.
      let pinnedUntil=0, edge=false, height=window.innerHeight, lastResize=-Infinity;
      let hiddenEdge=false;
      const atEnd=()=>{
        const root=document.scrollingElement;
        return !!root && root.scrollHeight>innerHeight+2 &&
          Math.abs(root.scrollHeight-innerHeight-root.scrollTop)<=2;
      };
      const restoreEdge=()=>{
        const root=document.scrollingElement;
        if(performance.now()<pinnedUntil && root && root.scrollHeight>innerHeight && !atEnd())
          root.scrollTo({top:root.scrollHeight,behavior:"instant"});
      };
      const settle=()=>{
        restoreEdge();
        // Chromium can apply scroll anchoring after the resize callback.
        requestAnimationFrame(restoreEdge);
        clearTimeout(settle.timer);
        settle.timer=setTimeout(restoreEdge,90);
      };
      addEventListener("scroll",()=>{
        const now=performance.now();
        if(innerHeight===height && now>pinnedUntil && now-lastResize>200)edge=atEnd();
      },{passive:true});
      addEventListener("resize",()=>{
        if(innerHeight===height)return;
        height=innerHeight;
        lastResize=performance.now();
        if(lastResize<pinnedUntil)settle();
      });
      document.addEventListener?.("visibilitychange",()=>{
        if(document.hidden)hiddenEdge=edge || atEnd();
      });
      addEventListener("vanta-flow37",()=>{
        const now=performance.now();
        if(hiddenEdge || atEnd() || now<pinnedUntil || (edge && (now-lastResize<240 || height!==innerHeight))){
          pinnedUntil=now+1200;
          edge=true;
          settle();
        }
      });
      for(const type of ["wheel","touchstart","pointerdown","keydown","pagehide"]){
        addEventListener(type,()=>{pinnedUntil=0;edge=false;hiddenEdge=false},{capture:true,passive:true});
      }
      // Wait until scrolling settles. Recheck animated and single-page sites
      // at a low rate. Background and private surfaces do not sample.
      if (/*REFLECT_ENABLED37*/false && document.head) {
        let queued, prior, watch;
        const read = () => {
          queued = undefined;
          if (document.hidden) return;
          const hex = /*READ_COLOR37*/"";
          const color = /^#[a-f0-9]{6}$/i.test(hex) ? hex.slice(1).toLowerCase() : "";
          if (color !== prior) {
            window.ipc?.postMessage("tone36:" + color);
            prior=color;
          }
        };
        const queue = () => {if (!queued && !document.hidden) queued=setTimeout(read,260)};
        const visibility = () => {
          clearInterval(watch);clearTimeout(queued);queued=undefined;
          if(!document.hidden){prior=undefined;queue();watch=setInterval(queue,1700)}
        };
        const observer=new MutationObserver(queue);
        observer.observe(document.head,{subtree:true,childList:true,attributes:true,attributeFilter:["content","name","media"]});
        for(const node of [document.body,document.documentElement]){
          if(node)observer.observe(node,{attributeFilter:["class","style","data-theme"]});
        }
        document.addEventListener("scroll",queue,{capture:true,passive:true});
        document.addEventListener("visibilitychange",visibility);
        addEventListener("pageshow",visibility);
        addEventListener("pagehide",()=>{clearInterval(watch);clearTimeout(queued)});
        visibility();
      }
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
