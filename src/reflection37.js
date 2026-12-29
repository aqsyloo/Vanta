// Standalone expression for WebView2, Android WebView and WKWebView.
// Only CSS colors are read. Return a single opaque sRGB swatch, or nothing.
(() => {
  try {
    if (window !== window.top || document.hidden) return "";
    const meta = Array.from(document.head?.querySelectorAll('meta[name="theme-color" i]') || [])
      .find(m => !m.media || matchMedia(m.media).matches);
    const specified = (meta?.content || "").trim();
    if (/^#[0-9a-f]{6}$/i.test(specified)) return specified.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(specified)) return specified.toLowerCase().replace(/[\da-f]/g, c => c+c);
    const w=innerWidth,h=innerHeight;
    if (w<8 || h<8) return "";
    const cache=new Map(), buckets=new Map();
    function color(rgb) {
      const m=/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/.exec(rgb);
      if(!m || Number(m[4]??1)<.72)return null;
      const v=[+m[1],+m[2],+m[3]];
      return v.every(n=>n<256)?v:null;
    }
    function sample(el) {
      if(cache.has(el))return cache.get(el);
      const style=getComputedStyle(el);
      let c=null;
      if (Number(style.opacity)>=.65) {
        const image=style.backgroundImage||"";
        if (/^(linear|radial|conic)-gradient\(/.test(image)) {
          const first=image.slice(0,200).match(/rgba?\([^)]+\)/)?.[0];
          if(first)c=color(first);
        }
        if(!c)c=color(style.backgroundColor);
      }
      cache.set(el,c);
      return c;
    }
    for (const y of [.12,.42,.71]) {
      for (const x of [.18,.5,.82]) {
        let el=document.elementFromPoint(w*x,h*y);
        for(let i=0;el && i<9;i++,el=el.parentElement){
          const c=sample(el);
          if(!c)continue;
          const chroma=Math.max(...c)-Math.min(...c);
          if (chroma>=18) {
            const hex="#"+c.map(v=>v.toString(16).padStart(2,"0")).join("");
            const weight=(y<.2?1.2:1)*(1+chroma/190);
            buckets.set(hex,(buckets.get(hex)||0)+weight);
          }
          break;
        }
      }
    }
    return [...buckets].sort((a,b)=>b[1]-a[1])[0]?.[0] || "";
  } catch {return ""}
})()
