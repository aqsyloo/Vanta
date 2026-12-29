// Use dominant coloured pixels instead of a single saturated outlier.
export function smartColor(rgba: Uint8ClampedArray, light = false) {
  const groups = new Map<number, number[]>();
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i],
      g = rgba[i + 1],
      b = rgba[i + 2];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    if (rgba[i + 3] < 160 || chroma < 32) continue;
    const key = (r >> 6) * 16 + (g >> 6) * 4 + (b >> 6);
    const q = groups.get(key) || [0, 0, 0, 0];
    const weight = (chroma * rgba[i + 3]) / 255;
    q[0] += r * weight;
    q[1] += g * weight;
    q[2] += b * weight;
    q[3] += weight;
    groups.set(key, q);
  }
  const best = [...groups.values()].sort((a, b) => b[3] - a[3])[0];
  if (!best) return "";
  return (
    "rgb(" +
    best
      .slice(0, 3)
      .map((n) =>
        Math.round(light ? (n / best[3]) * 0.54 : 102 + (n / best[3]) * 0.6),
      )
      .join(",") +
    ")"
  );
}
export const orbitNames = [
  "Neptune",
  "Mars · Olympus",
  "Saturn",
  "Earth",
  "Mercury",
  "Venus",
  "Uranus",
];
export function recentPreviews(
  cache: Record<number, string>,
  id: number,
  data: string,
) {
  const keys = Object.keys(cache)
    .map(Number)
    .filter((n) => n !== id)
    .slice(-7);
  return { ...Object.fromEntries(keys.map((k) => [k, cache[k]])), [id]: data };
}

// Retain the timeline metadata even after a screenshot is no longer needed.
export function lightVisitImages<T extends {image?:string}>(rows:T[], limit:number):T[] {
  let retained=0;
  if (!rows.some(row=>row.image && ++retained>limit)) return rows;
  retained=0;
  return rows.map(row=>row.image && ++retained>limit ? {...row,image:undefined} : row);
}
export function lightPreviewSize(width:number, height:number) {
  const scale=Math.min(1,320 / Math.max(1,width),240 / Math.max(1,height));
  return [Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))];
}
