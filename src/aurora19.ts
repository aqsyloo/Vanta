export type Record19 = { url: string; title: string };
export type Clip19 = Record19 & { quote: string; time: number };
export type Hit19 = Record19 & {
  kind: "tab" | "mark" | "visit" | "clip";
  id?: number;
};
export function web19(raw: string) {
  try {
    const u = new URL(raw);
    return (
      raw.length <= 8192 &&
      /^https?:$/.test(u.protocol) &&
      !u.username &&
      !u.password
    );
  } catch {
    return false;
  }
}
export function keepClips(list: unknown): Clip19[] {
  return Array.isArray(list)
    ? list
        .filter(
          (c) =>
            c &&
            typeof c.quote === "string" &&
            c.quote.length <= 3000 &&
            c.quote.trim() &&
            typeof c.title === "string" &&
            typeof c.url === "string" &&
            web19(c.url) &&
            Number.isFinite(c.time),
        )
        .slice(0, 100)
    : [];
}
export function spotlight19(
  raw: string,
  hidden: boolean,
  tabs: (Record19 & { id: number; space: number })[],
  marks: Record19[],
  history: Record19[],
  clips: Clip19[],
) {
  const q = raw.toLowerCase().trim(),
    seen = new Set<string>(),
    out: Hit19[] = [];
  if (hidden || !q) return out;
  function find(items: Record19[], kind: Hit19["kind"]) {
    for (const entry of items) {
      if (out.length >= 8) break;
      if (
        !entry ||
        typeof entry.url !== "string" ||
        seen.has(entry.url) ||
        (kind === "tab" && (entry as { space?: number }).space === 3)
      )
        continue;
      const title = kind === "clip" ? (entry as Clip19).quote : entry.title;
      if (
        !((title || "") + " " + entry.url).toLowerCase().includes(q) ||
        !web19(entry.url)
      )
        continue;
      seen.add(entry.url);
      out.push({
        kind,
        url: entry.url,
        title: title || entry.url,
        id: kind === "tab" ? (entry as Hit19).id : undefined,
      });
    }
  }
  find(tabs, "tab");
  find(marks, "mark");
  find(clips, "clip");
  find(history, "visit");
  return out;
}
export function neighbor19<T extends { id: number; pending?: boolean }>(
  tabs: T[],
  id: number,
) {
  const at = tabs.findIndex((x) => x.id === id);
  if (at < 0) return null;
  return [tabs[at + 1], tabs[at - 1]].find((t) => t?.pending) || null;
}
