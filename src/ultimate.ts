import type { Tab } from "./ui";

export const ultimate = {
  autoDomains: true,
  compactURL: false,
  barShape: 0,
  tabPeek: 300,
  homeTools: true,
  foregroundMemory: true,
  blockedHosts: [] as string[],
  downloadNotices: true,
  keepDownloads: true,
  quietStart: true,
  gameHud: false,
};

export function domain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

// Group only repeated hosts in the current space without changing saved folders.
export function strip(rows: Tab[], enabled: boolean) {
  if (!enabled) return rows;
  const buckets = new Map<string, Tab[]>(),
    groups: Tab[][] = [];
  for (const tab of rows) {
    const key = tab.url && !tab.pin && !tab.folder ? domain(tab.url) : "";
    const bucket = key ? buckets.get(key) : undefined;
    if (bucket) {
      bucket.push(tab);
      continue;
    }
    const items = [tab];
    if (key) buckets.set(key, items);
    groups.push(items);
  }
  return groups.flat();
}

export function pageWindow(rows: Tab[], id: number) {
  const size = 16,
    active = Math.max(
      0,
      rows.findIndex((x) => x.id === id),
    );
  const start = Math.floor(active / size) * size;
  return {
    shown: rows.slice(start, start + size),
    previous: rows[start - 1]?.id,
    next: rows[start + size]?.id,
    start,
    total: rows.length,
  };
}
export function customHosts(text: string) {
  const lines = text.split(/[\s,]+/).filter(Boolean);
  const unique = new Set<string>();
  for (const item of lines) {
    const name = item.toLowerCase().replace(/\.$/, "");
    if (
      name.length > 253 ||
      !name.includes(".") ||
      !name
        .split(".")
        .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
    )
      throw Error(item);
    unique.add(name);
  }
  if (unique.size > 256) throw Error("256");
  return Array.from(unique);
}
export function eta(total: number, done: number, speed: number) {
  if (total <= 0 || speed <= 0 || done >= total) return "";
  let left = Math.ceil((total - done) / speed);
  return [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function translation(url: string, text: string, lang: string) {
  const query = text.trim();
  if (!query && !/^https?:\/\//i.test(url)) return "";
  if (!query && new URL(url).username) return "";
  const to = new URL(
    query
      ? "https://translate.google.com/"
      : "https://translate.google.com/translate",
  );
  to.searchParams.set("sl", "auto");
  to.searchParams.set("tl", lang);
  to.searchParams.set(query ? "text" : "u", query || url);
  if (query) to.searchParams.set("op", "translate");
  return to.href;
}
