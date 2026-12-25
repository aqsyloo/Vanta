// The timeline is local, scoped to a space, and contains only restorable fields.
type Page = {
  id: number;
  space: number;
  url: string;
  title: string;
  folder?: string;
  pin?: boolean;
  detached?: boolean;
};
export type Moment = {
  space: number;
  when: number;
  label: string;
  pages: Page[];
  panes: number[];
  x: number;
  y: number;
  wall: number;
};
export const lumen = {
  moments: [] as Moment[],
  traceLight: true,
  spareGlass: true,
  compactHud: true,
  spaceAccent: ["", "", ""],
  shortCamera: true,
  privateIdle: false,
  galleryClock: false,
  lumenClean: false,
  homeSize: 6,
  rememberMove: true,
};
export const palettes = ["#91c9ff", "#c0aaff", "#73eac3", "#ffaf91", "#ff96be"];
export const series = ["Lumen", "Cosmos", "Horizon", "Mineral", "Wave", "Lenticular", "Celestial"];
export function galleryScene(hour: number, day: number) {
  const block = hour < 6 || hour >= 22 ? 1 : hour < 10 ? 2 : hour < 15 ? 0 : hour < 19 ? 3 : 4;
  return 63 + block * 6 + ((day - 1) % 6);
}
export function activityPressure(fast: boolean, saver: boolean, pressure: number, overdue: boolean) {
  return fast || saver || pressure > 0 || overdue;
}
export function recordMoment(
  list: Page[],
  space: number,
  panes: number[],
  x: number,
  y: number,
  wall: number,
  label: string,
  when = Date.now(),
): Moment | null {
  if (![0, 1, 2].includes(space) || !Array.isArray(list) || !Number.isSafeInteger(when) || when < 1)
    return null;
  const pages: Page[] = [],
    ids = new Set<number>();
  for (const t of list) {
    if (
      !t ||
      t.space !== space ||
      t.detached ||
      !Number.isSafeInteger(t.id) ||
      t.id < 1 ||
      ids.has(t.id) ||
      typeof t.url !== "string" ||
      t.url.length > 4096
    )
      continue;
    let u: URL;
    try {
      u = new URL(t.url);
    } catch {
      continue;
    }
    if (u.protocol !== "https:" || u.username || u.password) continue;
    ids.add(t.id);
    pages.push({
      id: t.id,
      space,
      url: u.href,
      title: String(t.title || u.hostname).slice(0, 128),
      folder: typeof t.folder === "string" ? t.folder.slice(0, 32) : "",
      pin: t.pin === true,
    });
    if (pages.length === 64) break;
  }
  if (!pages.length) return null;
  const ratio = (n: number) => (Number.isFinite(n) ? Math.min(0.8, Math.max(0.2, n)) : 0.5);
  return {
    space,
    when,
    pages,
    panes: [...new Set(Array.isArray(panes) ? panes : [])].filter((n) => ids.has(n)).slice(0, 4),
    x: ratio(x),
    y: ratio(y),
    wall: Number.isInteger(wall) && wall >= 1 && wall <= 104 ? wall : -1,
    label:
      typeof label === "string" && label.trim() ? label.trim().slice(0, 44) : pages[0].title.slice(0, 44),
  };
}
export function normalizeLumen(input: Partial<typeof lumen> | null) {
  const d = input || {};
  const moments = (Array.isArray(d.moments) ? d.moments : []).slice(0, 12).flatMap((m) => {
    const clean = m && recordMoment(m.pages, m.space, m.panes, m.x, m.y, m.wall, m.label, m.when);
    return clean ? [clean] : [];
  });
  return {
    moments,
    traceLight: d.traceLight !== false,
    spareGlass: d.spareGlass !== false,
    compactHud: d.compactHud !== false,
    shortCamera: d.shortCamera !== false,
    privateIdle: d.privateIdle === true,
    galleryClock: d.galleryClock === true,
    lumenClean: d.lumenClean === true,
    rememberMove: d.rememberMove !== false,
    homeSize: [4, 5, 6, 7, 8].includes(d.homeSize!) ? d.homeSize! : 6,
    spaceAccent: [0, 1, 2].map((n) => palettes.find((c) => c === d.spaceAccent?.[n]) || ""),
  };
}
export function hostRule(text: string) {
  const v = text.trim();
  if (!v || v.length > 253 || /[\s@?#]/.test(v)) return "";
  try {
    const url = new URL(v.includes("://") ? v : "https://" + v);
    if (!/^https?:$/.test(url.protocol) || url.pathname !== "/" || url.port || !url.hostname) return "";
    return url.hostname.toLowerCase();
  } catch {
    return "";
  }
}
export function weekly(
  days: Record<string, { ads?: number; tracking?: number; total: number }>,
  now = new Date(),
) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - 6 + i);
    const key = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");
    const row = days[key] || { total: 0 };
    return { key, day: d.getDate(), ads: row.ads || 0, tracking: row.tracking || 0, total: row.total || 0 };
  });
}
