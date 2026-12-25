// The page WebView stays opaque. Only trusted browser chrome can reveal a backdrop.
export const glassDefaults = { desktopGlass: false, glassAlpha: 46 };

export function normalizeGlass(raw: Partial<typeof glassDefaults> | null) {
  const alpha = raw?.glassAlpha;
  // 89 was the original default. Keep custom opacity choices from older profiles.
  const legacyDefault = raw?.desktopGlass === undefined && alpha === 89;
  return {
    desktopGlass: raw?.desktopGlass === true,
    glassAlpha: typeof alpha === "number" && Number.isFinite(alpha) && !legacyDefault
      ? Math.min(100, Math.max(20, Math.round(alpha))) : glassDefaults.glassAlpha,
  };
}

type GlassOptions = {
  glass: number;
  liquidGlass: boolean;
  desktopGlass: boolean;
  lite26: boolean;
  oled16: boolean;
  streamer: boolean;
  material26: string;
};

export function glassPolicy(db: GlassOptions, restricted: boolean, opaque: boolean) {
  const enabled = db.liquidGlass && !db.oled16 && !restricted && !opaque;
  const native = enabled && db.desktopGlass && !db.streamer && !db.lite26 &&
    db.material26 !== "Obsidian" && (db.glass === 2 || db.glass === 3);
  return { enabled, native, mode: native ? db.glass : 1 };
}
