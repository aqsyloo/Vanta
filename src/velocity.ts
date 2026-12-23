export const velocity = {
  adaptiveMemory: true,
  stagedRestore: false,
  gameTrim: true,
  nexusMode: "auto",
};
export function nexusBoost(
  mode: string,
  state: { boost: boolean; mode: string } | null,
) {
  if (!state || mode === "monitor") return false;
  return (
    state.boost ||
    state.mode === "boost" ||
    (mode === "auto" && state.mode === "eco")
  );
}
export type Sample = {
  at: number;
  mb?: number;
  cpu: number;
  ram: number;
  gpu?: number | null;
};
export type Pressure = 0 | 1 | 2;
export function pressureLevel(previous: Pressure, ram: number): Pressure {
  if (ram >= 92 || (previous === 2 && ram >= 86)) return 2;
  if (ram >= 82 || (previous !== 0 && ram >= 76)) return 1;
  return 0;
}
export function sleepMinutes(
  configured: number,
  pressure: Pressure,
  battery: boolean,
) {
  const suggested = pressure === 2 ? 1 : pressure === 1 ? 3 : battery ? 3 : 0;
  return suggested && configured
    ? Math.min(suggested, configured)
    : suggested || configured;
}
export function addSample(samples: Sample[], value: Sample) {
  samples.push(value);
  // One hour of three-second samples with a hard cap if the system clock changes.
  while (samples.length > 1201 || samples[0].at < value.at - 3600000)
    samples.shift();
}
export type GameSession = {
  started: number;
  ended?: number;
  name: string;
  before?: Sample;
  during?: Sample;
  after?: Sample;
  unloaded: number;
  nexus: boolean;
};
export function recordGame(
  list: GameSession[],
  running: boolean,
  name: string,
  at: number,
  baseline: Sample | undefined,
  nexus: boolean,
) {
  const current = list[0];
  if (current && !current.ended && (!running || current.name !== name))
    current.ended = at;
  if (running && (!current || current.ended)) {
    list.unshift({ started: at, name, before: baseline, unloaded: 0, nexus });
    list.length = Math.min(8, list.length);
  }
}
export function sampleGame(list: GameSession[], value: Sample) {
  const last = list[0];
  if (!last) return;
  if (!last.ended) last.during = value;
  else if (!last.after && value.at - last.ended >= 3000) last.after = value;
}
export function chooseWarmTab<
  T extends { id: number; space: number; url: string; pending?: boolean },
>(tabs: T[], active: number, already: number, limit: number, count: number) {
  if (already >= 3 || (limit > 0 && count >= limit)) return;
  const i = tabs.findIndex((t) => t.id === active);
  if (i < 0 || tabs[i].space === 3) return;
  for (let distance = 1; distance < tabs.length; distance++) {
    const tab = tabs[(i + distance) % tabs.length];
    if (tab.space === tabs[i].space && tab.pending && tab.url) return tab;
  }
}
export function graph(
  samples: Sample[],
  key: "mb" | "cpu" | "ram" | "gpu",
  minutes: number,
  now: number,
) {
  const range = minutes * 60000;
  const count = Math.min(90, minutes * 15);
  const buckets = Array.from({ length: count }, () => ({ sum: 0, n: 0 }));
  for (const s of samples) {
    const value = s[key];
    if (
      value == null ||
      !Number.isFinite(value) ||
      value < 0 ||
      s.at < now - range ||
      s.at > now
    )
      continue;
    const i = Math.min(
      count - 1,
      Math.floor(((s.at - now + range) * count) / range),
    );
    buckets[i].sum += value;
    buckets[i].n++;
  }
  return buckets.map((b) => (b.n ? b.sum / b.n : null));
}
