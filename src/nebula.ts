export type Snooze = {
  url: string;
  space: number;
  title: string;
  wake: number;
};
export type Rule = {
  accent?: string;
  dark?: boolean;
  remember?: boolean;
  keep?: boolean;
};
export const nebula = {
  floatingTabs: true,
  dayOrbit: false,
  pulseDay: false,
  places: {} as Record<string, number>,
  rules12: {} as Record<string, Rule>,
  later: [] as Snooze[],
  gameKeep: ["discord.com", "open.spotify.com"] as string[],
};
export function localScene(hour: number, pulse: unknown = false) {
  if (pulse === true)
    return hour < 6
      ? 46
      : hour < 10
        ? 49
        : hour < 17
          ? 47
          : hour < 21
            ? 48
            : 50;
  return hour < 6 ? 43 : hour < 10 ? 42 : hour < 17 ? 36 : hour < 21 ? 35 : 44;
}
export function laterTime(kind: number, now: number) {
  if (kind > 0) return now + kind * 60000;
  const d = new Date(now);
  if (kind === -1 || d.getHours() >= 19) d.setDate(d.getDate() + 1);
  d.setHours(kind === -1 ? 9 : 19, 0, 0, 0);
  return d.getTime();
}
export function safeLater(value: unknown): Snooze[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((t) => {
      if (
        !t ||
        ![0, 1, 2].includes(t.space) ||
        typeof t.title !== "string" ||
        typeof t.url !== "string" ||
        !Number.isSafeInteger(t.wake)
      )
        return false;
      try {
        const u = new URL(t.url);
        return (
          !u.username && !u.password && ["https:", "http:"].includes(u.protocol)
        );
      } catch {
        return false;
      }
    })
    .slice(0, 100);
}
export function exempt(url: string, hosts: string[]) {
  try {
    const h = new URL(url).hostname;
    return hosts.some((v) => h === v || h.endsWith("." + v));
  } catch {
    return false;
  }
}
export function calculate(raw: string) {
  const src = raw
    .trim()
    .replace(/^=/, "")
    .replace(/,/g, ".")
    .replace(/[×]/g, "*")
    .replace(/÷/g, "/");
  if (
    src.length > 120 ||
    !/[+*/%^-]/.test(src) ||
    /[^0-9+*/().%\s^-]/.test(src)
  )
    return "";
  const parts = src.match(/(?:\d+\.?\d*|\.\d+)|\S/g) || [];
  let i = 0;
  function atom(): number {
    const c = parts[i++];
    if (c === "-" || c === "+") return (c === "-" ? -1 : 1) * atom();
    let n: number;
    if (c === "(") {
      n = sum();
      if (parts[i++] !== ")") return NaN;
    } else n = Number(c);
    if (parts[i] === "%") {
      i++;
      n /= 100;
    }
    if (parts[i] === "^") {
      i++;
      n = n ** atom();
    }
    return n;
  }
  function product() {
    let n = atom();
    while (["/", "*"].includes(parts[i]))
      n = parts[i++] === "*" ? n * atom() : n / atom();
    return n;
  }
  function sum() {
    let n = product();
    while (["+", "-"].includes(parts[i]))
      n = parts[i++] === "+" ? n + product() : n - product();
    return n;
  }
  const result = sum();
  return i === parts.length && Number.isFinite(result)
    ? String(+result.toPrecision(12))
    : "";
}
export function rememberAt(
  places: Record<string, number>,
  key: string,
  n: number,
) {
  const copy = { ...places };
  delete copy[key];
  if (n > 0.01 && n < 0.995) copy[key] = n;
  return Object.fromEntries(Object.entries(copy).slice(-200));
}
