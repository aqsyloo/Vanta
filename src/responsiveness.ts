import type { Tab } from "./ui";

// Keep the switch-to-tab result ahead of bookmarks and history.
export function suggest<T extends { url: string; title: string }>(
  text: string,
  ...groups: T[][]
) {
  const result: T[] = [],
    seen = new Set<string>(),
    query = text.toLowerCase();
  if (!query) return result;
  for (const group of groups)
    for (const x of group) {
      if (!x.url || seen.has(x.url)) continue;
      seen.add(x.url);
      if ((x.url + x.title).toLowerCase().includes(query)) {
        result.push(x);
        if (result.length === 6) return result;
      }
    }
  return result;
}

export function restoreTabs(raw: unknown): Tab[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>(),
    tabs: Tab[] = [];
  for (const x of raw) {
    if (
      !x ||
      !Number.isSafeInteger(x.id) ||
      x.id < 1 ||
      x.id >= 9000000 ||
      seen.has(x.id) ||
      ![0, 1, 2].includes(x.space) ||
      typeof x.url !== "string"
    )
      continue;
    try {
      const url = new URL(x.url);
      if (
        !["https:", "http:"].includes(url.protocol) ||
        url.username ||
        url.password
      )
        continue;
      seen.add(x.id);
      tabs.push({
        id: x.id,
        space: x.space,
        url: x.url,
        title: typeof x.title === "string" ? x.title : url.hostname,
        ...(x.protected===true?{protected:true}:{}),
        ...(x.pin === true ? { pin: true } : {}),
        ...(typeof x.folder === "string" ? { folder: x.folder } : {}),
        ...(Number.isInteger(x.group) && x.group >= 0 && x.group <= 3
          ? { group: x.group }
          : {}),
        ...(Number.isSafeInteger(x.parent24)?{parent24:x.parent24}:{}),
        pending: true,
      });
    } catch {
      continue;
    }
  }
  // Recovery accepts reordered branches. Prune missing, cross-space and
  // cyclic references once, without traversing each chain for every tab.
  if(tabs.some(t=>t.parent24!==undefined)){
    const index=new Map(tabs.map(t=>[t.id,t]));
    const resolved=new Set<number>();
    for(const root of tabs){
      if(resolved.has(root.id))continue;
      const path=new Set<number>();
      let row=root;
      while(row.parent24!==undefined&&!resolved.has(row.id)){
        path.add(row.id);
        const parent=index.get(row.parent24);
        if(!parent||parent.space!==row.space||path.has(parent.id)){
          delete row.parent24;
          break;
        }
        row=parent;
      }
      for(const id of path)resolved.add(id);
    }
  }
  return tabs;
}

export function summarize(samples: number[]) {
  if (!samples.length) return null;
  const sorted = samples.slice().sort((a, b) => a - b);
  return {
    median:
      (sorted[Math.floor((sorted.length - 1) / 2)] +
        sorted[Math.floor(sorted.length / 2)]) /
      2,
    tail: sorted[Math.ceil(sorted.length * 0.95) - 1],
  };
}
