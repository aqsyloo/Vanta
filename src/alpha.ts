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
export function sleepReason35(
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
  if(!t.url||t.pending)return "unloaded";
  if(visible.includes(t.id))return "visible";
  if(t.detached)return "window";
  if((t.activity||0)&2)return "capture";
  if(t.activity)return "form";
  if(downloads.some(d=>d.id===t.id))return "download";
  if(t.playing)return "media";
  if(t.busy)return "loading";
  if(t.pin||t.protected)return "kept";
  try {
    const u=new URL(t.url);
    return !["https:","http:"].includes(u.protocol)||awake.includes(u.origin)?"kept":"idle";
  }catch{return "kept"}
}
export function canSleep(...args:Parameters<typeof sleepReason35>){
  return sleepReason35(...args)==="idle";
}
export function load35(cpu:number,gpu:number,pressure:number){
  if(cpu>85 || gpu>88 || pressure>0)return "high";
  if(cpu>=0 && cpu<67 && gpu<70)return "low";
  return "steady";
}
export function eco35(profile:string,battery:boolean,automatic:boolean,load:boolean){
  if(profile==="Eco")return "manual";
  if(battery&&automatic)return "battery";
  return load?"load":"normal";
}
// Smart Sleep normally starts after 90 seconds. Power saving must not lengthen this delay.
export function ecoDelay35(minutes:number,automatic:boolean,fast:boolean){
  if(!automatic||!minutes)return minutes;
  return Math.min(minutes,fast ? .25 : 1);
}
