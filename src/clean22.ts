type Entry = { id: number; url: string; space: number };
// Retain at least one copy per space, preferring a protected or visible tab.
export function review22<T extends Entry>(items: readonly T[], eligible: (t:T)=>boolean,
  idle: ReadonlyMap<number,number>, now: number) {
  const safe = new Set<number>();
  const seen = new Set<string>();
  const duplicates:number[] = [], inactive:number[] = [];
  for (const t of items) {
    if (!t.url) continue;
    if (eligible(t)) safe.add(t.id);
    else seen.add(t.space+"|"+t.url);
  }
  for (const t of items) {
    if (!safe.has(t.id)) continue;
    const key = t.space+"|"+t.url;
    if (seen.has(key)) duplicates.push(t.id);
    seen.add(key);
    const since = idle.get(t.id);
    if (since !== undefined && now-since >= 30*60000) inactive.push(t.id);
  }
  return {duplicates,inactive};
}
