export type Tile =
  | "clock"
  | "weather"
  | "calendar"
  | "note"
  | "tasks"
  | "music"
  | "system"
  | "files"
  | "recent"
  | "links"
  | "timer"
  | "inbox"
  | "pulse";
export type Board = {
  preset: string;
  items: Tile[];
  wide: Tile[];
  opacity: number;
};
export const presets: Record<string, Tile[]> = {
  Minimal: ["clock"],
  Gaming: ["system", "music", "timer", "links"],
  Productivity: ["calendar", "tasks", "note", "timer"],
  Cinema: [],
  Custom: ["clock", "system", "timer", "recent"],
};
export const themes = {
  eclipse: "Eclipse",
  obsidian: "Obsidian",
  dark: "Graphite",
  frost: "Frost",
  midnight: "Midnight",
  oled: "OLED",
  custom: "Custom",
  carbon: "Carbon",
  titanium: "Titanium",
  light: "Pearl",
  moonlight:"Moonlight", aurora17:"Aurora", amethyst:"Amethyst", pure17:"Pure OLED",
};
export function preset(name: string): Board {
  return { preset: name, items: [...presets[name]], wide: [], opacity: 70 };
}
export const alpha = {
  boards: {} as Record<number, Board>,
  customBase: "#15181e",
  customPanel: "#252b37",
  deepSleep: 0,
  gamePause: false,
  gameSilent: true,
  hudScale: 100,
  hudAlpha: 92,
  linkNexus: false,
};
export function moveTile(list: Tile[], from: Tile, to: Tile) {
  const a = list.indexOf(from),
    b = list.indexOf(to);
  if (a < 0 || b < 0 || a === b) return list;
  const next = list.slice();
  next.splice(a, 1);
  next.splice(b, 0, from);
  return next;
}
export function activityTime(ms: number) {
  const s = Math.floor(Math.max(0, ms) / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
export function transferPlan(
  items: { key: number; paused: boolean }[],
  queue: boolean,
  hold: boolean,
  owned: Set<number>,
  priority = 0,
) {
  const active = items
    .slice()
    .sort(
      (a, b) =>
        Number(b.key === priority) - Number(a.key === priority) ||
        a.key - b.key,
    );
  let running = false;
  const actions: { key: number; resume: boolean }[] = [];
  const next = new Set<number>();
  active.forEach(({ key, paused }) => {
    if (paused && !owned.has(key)) return;
    const shouldPause = hold || (queue && running);
    if (!shouldPause) running = true;
    if (shouldPause) {
      if (owned.has(key) || !paused) next.add(key);
      if (!paused && !owned.has(key)) actions.push({ key, resume: false });
    } else if (owned.has(key)) actions.push({ key, resume: true });
  });
  return { actions, next };
}
export function canSleep(
  t: {
    id: number;
    url: string;
    busy?: boolean;
    activity?: number;
    pin?: boolean;
    playing?: boolean;
    pending?: boolean;
    protected?: boolean;
    detached?: boolean;
  },
  visible: number[],
  awake: string[],
  downloads: { id: number }[],
) {
  if (
    !t.url ||
    t.pending ||
    t.busy ||
    t.activity ||
    t.pin ||
    t.playing ||
    t.protected ||
    t.detached ||
    visible.includes(t.id) ||
    downloads.some((d) => d.id === t.id)
  )
    return false;
  try {
    return !awake.includes(new URL(t.url).origin);
  } catch {
    return false;
  }
}
