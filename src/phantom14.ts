import type { Tab } from "./ui";

export const controls14 = {
  minimal14: false,
  warnDuplicate: true,
  wallpaperTint: true,
  wallBudget: "auto" as "auto" | "eco" | "full",
  spark14: false,
  glassAlpha: 89,
  searchPlace: "center",
  finish22: 0,
  layout23:"tiles",
  smart23:false,
  cinema23:false,
  hover23:false,
  limit23:4,
  profiles23:[] as {name:string;avatar:number}[],
  gamePause22: false,
  depthPrism: true,
  cleanPrism: false,
  focusDaily: false,
  focusFrom: "09:00",
  focusTo: "11:00",
};

export function duplicateTab(
  tabs: Tab[],
  url: string,
  space: number,
  except: number,
) {
  if (!url || space === 3) return;
  return tabs.find(
    (t) => t.id !== except && t.space === space && !t.detached && t.url === url,
  );
}

// Group undo never keeps thumbnails, audio state or native view identifiers.
export function groupSnapshot(list: Tab[], space: number) {
  if (space === 3) return [];
  return list
    .filter(
      (t) =>
        t.space === space &&
        !t.protected &&
        !t.detached &&
        /^https?:\/\//i.test(t.url),
    )
    .map(({ title, url, folder, group, pin }) => ({
      title,
      url,
      folder,
      group,
      pin,
      space,
    }));
}
export function frameLimit(fps: number, mode: string, pressure: boolean) {
  return Math.min(
    fps,
    mode === "eco" ? 24 : mode === "auto" ? (pressure ? 30 : 144) : 240,
  );
}
export function minutes(seconds: number) {
  return Number.isFinite(seconds) && seconds >= 0
    ? Math.floor(seconds / 60) +
        ":" +
        String(Math.floor(seconds % 60)).padStart(2, "0")
    : "–:––";
}
export function wallTint(data: Uint8ClampedArray) {
  let r = 0,
    g = 0,
    b = 0,
    w = 0;
  for (let i = 0; i < data.length; i += 4) {
    const c = data[i],
      d = data[i + 1],
      e = data[i + 2],
      hi = Math.max(c, d, e),
      lo = Math.min(c, d, e);
    if (hi < 28 || data[i + 3] < 170) continue;
    const k = 1 + Math.pow((hi - lo) / 40, 2);
    r += k * c;
    g += k * d;
    b += k * e;
    w += k;
  }
  if (!w) return "";
  const top = Math.max(r, g, b);
  return (
    "#" +
    [r, g, b].map((x) => Math.round(95 + (150 * x) / top).toString(16)).join("")
  );
}
export function pageJobs(rows: Tab[]) {
  return rows
    .filter(
      (x) =>
        x.space !== 3 && !x.busy && !x.pending && /^https?:\/\//i.test(x.url),
    )
    .map((x) => [x.id, x.url] as const);
}
