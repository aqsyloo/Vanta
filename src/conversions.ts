export function clean(raw: string) {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return "";
    for (const key of [...u.searchParams.keys()])
      if (/^(utm_.+|fbclid|gclid|msclkid|yclid|igshid|mc_eid)$/i.test(key))
        u.searchParams.delete(key);
    return u.href;
  } catch {
    return "";
  }
}
export function risk(s: string) {
  try {
    let u = new URL(s);
    return (
      u.protocol !== "https:" ||
      !!u.username ||
      !!u.password ||
      /(^|\.)xn--|^\d+\.\d+\.\d+\.\d+$/.test(u.hostname) ||
      /\.(scr|exe|msi|cmd|bat|ps1|vbs)$/i.test(u.pathname)
    );
  } catch {
    return false;
  }
}
const units: Record<string, [string, number]> = {
  km: ["m", 1000],
  m: ["m", 1],
  cm: ["m", 0.01],
  mm: ["m", 0.001],
  ft: ["m", 0.3048],
  in: ["m", 0.0254],
  mi: ["m", 1609.344],
  kg: ["g", 1000],
  g: ["g", 1],
  lb: ["g", 453.59237],
  mb: ["mb", 1],
  gb: ["mb", 1024],
  tb: ["mb", 1048576],
  min: ["s", 60],
  h: ["s", 3600],
  s: ["s", 1],
};
export function convert(s: string, rates: Record<string, number>) {
  const m = s
    .trim()
    .toLowerCase()
    .match(/^(-?[\d.,]+)\s*([a-z]+)\s+(?:to|in|в|->)\s*([a-z]+)$/);
  if (!m) return "";
  let [, a, b, c] = m,
    x = Number(a.replace(",", ".")),
    from = units[b],
    to = units[c],
    y = NaN;
  if (from && to && from[0] === to[0]) y = (x * from[1]) / to[1];
  else if (b === "c" && c === "f") y = x * 1.8 + 32;
  else if (b === "f" && c === "c") y = (x - 32) / 1.8;
  else if (rates[b] && rates[c]) y = (x * rates[c]) / rates[b];
  return Number.isFinite(y) ? +y.toFixed(5) + " " + c : "";
}
export async function exchange() {
  const v = await (
    await fetch("https://open.er-api.com/v6/latest/USD", {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(8000),
    })
  ).json();
  if (!v.rates?.EUR) throw Error();
  return Object.fromEntries(
    Object.entries(v.rates)
      .filter(
        ([a, b]) => /^[A-Z]{3}$/.test(a) && typeof b === "number" && b > 0,
      )
      .map(([a, b]) => [a.toLowerCase(), Number(b)]),
  );
}
export function colors(hex: string) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)!
    .map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    l = (max + min) / 2,
    d = max - min;
  const h = !d
    ? 0
    : max === r
      ? (g - b) / d
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4;
  return [
    hex,
    "rgb(" + [r, g, b].map((x) => Math.round(x * 255)).join(", ") + ")",
    "hsl(" +
      Math.round((h * 60 + 360) % 360) +
      ", " +
      Math.round(d ? (100 * d) / (1 - Math.abs(2 * l - 1)) : 0) +
      "%, " +
      Math.round(100 * l) +
      "%)",
  ].join("\n");
}
