export const candidate = {
  liquidGlass: true,
  sessionPermissions:false,
  savedClips: [] as import("./aurora19").Clip19[],
  seenBuild: "",
  intensity: 85,
  cursorFx: true,
  rotateEvery: 0,
  hours: false,
  from: "08:00",
  untilHour: "23:00",
  directories: ["Images", "Media", "Archives", "Documents", "Apps", "Other"],
  clearFiles: false,
  clearShield: false,
  stripTracking: true,
  clipboardShelf: false,
};
export const rcScenes = [
  "Black Hole",
  "Liquid Metal",
  "Dark Ocean",
  "Neon Rain",
  "Silver Waves",
  "Eclipse",
  "Deep Space",
  "Northern Lights",
  "Chrome Liquid",
  "Abstract Glass",
  "Black Particles",
  "Cyber Grid",
];
export const palette = [
  "#ffa664",
  "#b6cffc",
  "#709ed4",
  "#40ffce",
  "#d3def0",
  "#ffcd8a",
  "#997aff",
  "#50fdb7",
  "#f2f5ff",
  "#a89cff",
  "#b3c2d7",
  "#59bbff",
];
export function inWindow(from: string, to: string, now: Date) {
  const value =
    String(now.getHours()).padStart(2, "0") +
    ":" +
    String(now.getMinutes()).padStart(2, "0");
  return (
    from === to ||
    (from < to ? from <= value && value < to : value >= from || value < to)
  );
}
export function cleanTracking(raw: string) {
  try {
    const u = new URL(raw);
    if (
      !/^https?:$/.test(u.protocol) ||
      u.username ||
      u.password ||
      !u.search ||
      [...u.searchParams.keys()].some((k) =>
        /signature|^sig$|^token$|^x-amz-|^x-goog-/i.test(k),
      )
    )
      return raw;
    const hash = raw.indexOf("#"),
      base = hash < 0 ? raw : raw.slice(0, hash),
      start = base.indexOf("?");
    const rows = base.slice(start + 1).split("&"),
      left = rows.filter(
        (v) =>
          !/^(utm_[a-z0-9_]+|gclid|dclid|fbclid|ttclid|twclid|gbraid|wbraid|srsltid|msclkid|yclid|mc_cid|mc_eid|igshid|_openstat)$/i.test(
            v.split("=")[0],
          ),
      );
    return left.length === rows.length
      ? raw
      : base.slice(0, start) +
          (left.length ? "?" + left.join("&") : "") +
          (hash < 0 ? "" : raw.slice(hash));
  } catch {
    return raw;
  }
}
export function lensLink(input: string) {
  try {
    let u = new URL(input);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      !u.hostname.includes(".") ||
      /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)|\.(local|internal)$/i.test(
        u.hostname,
      )
    )
      return "";
    u.hash = "";
    return (
      "https://lens.google.com/uploadbyurl?url=" + encodeURIComponent(u.href)
    );
  } catch {
    return "";
  }
}
export function validDir(s: string) {
  return (
    /^[\p{L}\p{N} _-]{1,48}$/u.test(s) &&
    s.trim() === s &&
    !/^(con|nul|prn|aux|com[0-9¹²³]|lpt[0-9¹²³])$/i.test(s)
  );
}
export function readPreset(value: unknown) {
  const x = value as Record<string, any>;
  if (
    !x ||
    x.type !== "vanta.wallpaper.1" ||
    !Number.isInteger(x.scene) ||
    x.scene < 1 ||
    x.scene > 57 ||
    ![15, 24, 30, 60, 90, 120, 144, 165, 240].includes(x.fps) ||
    !Number.isFinite(x.pace) ||
    x.pace < 0.25 ||
    x.pace > 3 ||
    !Number.isInteger(x.particles) ||
    x.particles < 0 ||
    x.particles > 4 ||
    !Number.isFinite(x.intensity) ||
    x.intensity < 0 ||
    x.intensity > 100 ||
    typeof x.ink !== "string" ||
    !/^($|#[a-f0-9]{6}$)/i.test(x.ink) ||
    ![x.cycle, x.cursorFx, x.reactive].every((v) => typeof v === "boolean") ||
    ![x.blur, x.dim].every((v) => Number.isFinite(v) && v >= 0 && v <= 100)
  )
    throw Error("preset");
  const {
    scene,
    fps,
    pace,
    particles,
    intensity,
    ink,
    cycle,
    cursorFx,
    reactive,
    blur,
    dim,
  } = x;
  return {
    scene,
    fps,
    pace,
    particles,
    intensity,
    ink,
    cycle,
    cursorFx,
    reactive,
    blur,
    dim,
  };
}
