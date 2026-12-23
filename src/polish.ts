import type { Data } from "./ui";
export function report(
  count: number,
  loaded: number,
  language: string,
  safe: boolean,
  cpu: number,
  sample: { median: number; tail: number } | null,
  engine: string,
  build: string,
) {
  const ms = (v: number) => Number(v.toFixed(2));
  return {
    product: "VANTA",
    version: build,
    platform: "Windows x64",
    runtime: engine.match(/Edg\/[\d.]+/)?.[0] ?? "WebView2",
    language: language === "ru" ? "ru" : "en",
    safeMode: safe,
    regularTabs: count,
    loadedTabs: loaded,
    cpuPercent: cpu >= 0 ? ms(cpu) : null,
    uiResponseMs: sample
      ? { median: ms(sample.median), p95: ms(sample.tail) }
      : null,
  };
}
export function preferenceReset(
  defaults: Data,
  removeStars: boolean,
): Partial<Data> {
  const keys = [
    "theme",
    "skin",
    "accent",
    "radius",
    "dim",
    "blur",
    "tone",
    "scene",
    "depth",
    "pace",
    "ink",
    "cycle",
    "particles",
    "intensity",
    "rotateEvery",
    "cursorFx",
    "reactive",
    "fps",
    "glass",
    "glassBlur",
    "reflections",
    "brightness",
    "hidden",
    "pinned",
    "mutedActions",
    "miniKey",
    "homeShortcuts",
    "order",
    "adaptive",
    "liquidGlass",
    "fontChoice",
    "iconWeight",
    "density",
    "tempo",
    "boardOpacity",
    "customBase",
    "customPanel",
    "engine",
    "barShape",
    "tabPeek",
    "autoDomains",
    "compactURL",
    "homeTools",
    "quietStart",
    "floatingTabs",
    "dayOrbit",
    "pulseDay",
    "gameKeep",
    "sleep",
    "deepSleep",
    "limit",
    "preload",
    "auto",
    "gameHud",
    "gameSilent",
    "gamePause",
    "gameUnload",
    "downloadNotices",
    "directories",
    "hours",
    "from",
    "untilHour",
    "queue",
    "sortDownloads",
    "clipboardShelf",
    "alerts",
    "pack",
    "hudScale",
    "hudAlpha",
    "shortcuts",
    "magnify",
    "clock",
    "daily",
    "portal",
    "spaceWall",
    "look",
    "layout",
    "boards",
    "effects",
    "autoEffects",
  ];
  return {
    ...Object.fromEntries(
      keys
        .filter((k) => Object.hasOwn(defaults, k))
        .map((k) => [k, defaults[k as keyof Data]]),
    ),
    ...(removeStars ? { stars: [] } : {}),
  };
}
export function importStars(
  raw: unknown,
  existing: { url: string; title: string }[],
) {
  if (!Array.isArray(raw)) throw Error("stars");
  const seen = new Set(existing.map((x) => x.url));
  const stars: { url: string; title: string }[] = [];
  for (const item of raw.slice(0, 20000)) {
    if (typeof item?.url !== "string" || item.url.length > 8192) continue;
    try {
      const u = new URL(item.url);
      if (
        !/^https?:$/.test(u.protocol) ||
        u.username ||
        u.password ||
        seen.has(u.href)
      )
        continue;
      seen.add(u.href);
      stars.push({
        title:
          typeof item.title === "string"
            ? item.title.slice(0, 300)
            : u.hostname,
        url: u.href,
      });
    } catch {}
  }
  return stars;
}
