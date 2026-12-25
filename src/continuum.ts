export const scenes = [
  "Helix",
  "Tidal Glass",
  "Blue Hour",
  "Copper Dunes",
  "Opaline",
  "Echo Chamber",
  "Solaris",
  "Viridian",
  "Prism",
  "Vesper Drive",
  "Cloud Atlas",
  "Silica",
  "Bloom",
  "Cinder",
  "Highline",
  "Frost Moon",
  "Alloy",
  "Orbitals",
  "Lanterns",
  "Cathedral",
  "Aurora Borealis","Singularity","Earth at Night","Rain on Glass","Mercury Pool","Totality","Polar Night","Carina","Rose Titanium","Abyss","Iris","Jade Rings","Ember","Petal","Ion",
  "Prismatic Sand","Afterglow","Inkfall","Chromatic Tide","Eventide","Ice Arches","Dawn Lake","Signal Rain","Rose Quartz","Halo Drift","Eclipse Bay","Ion Veil","Solar Loom","Black Pearl","Lunar Path",
  "Mercury Arc","Pearl Lens","Blue Chrome","Penumbra","Quiet Orbit","Dark Meridian","Amber Fold","Rose Veil","Midnight Satin","Arctic Curtain","Jade Crown","Violet Drift","Ionic","Azure Fold","Celadon","Rosewater","Citrus","Iridescence","Umbra","Kepler","Saturn Blue","Pale Sun","Marsrise","Equinox","Mist Lake","Northern Fjord","Coral Dawn","Silent Peaks","Salt Flats","Last Light","Cobalt","Burnished Gold","Ice Petals","Malachite","Amethyst","Silk Road","Silver Wake","Moon Jelly","Indigo Current","Solar Wind","Sea Glass","After Midnight",
  "Caustic","Petal Glass","Polar Arc","Obsidian Tide","Verdigris","Dune Line","Selene","Twin Suns","Ion Transit","Pearl Drift","Event Silk","Midnight Iris",
];
export const colors = [
  "#ae9aff",
  "#efb0c5",
  "#8aceff",
  "#ffa479",
  "#f0b2f6",
  "#be99ff",
  "#ff9f72",
  "#7fdcc6",
  "#cfd6ff",
  "#ff87bc",
  "#ffb5a1",
  "#c9d49e",
  "#df95fd",
  "#ff7b5f",
  "#80d7ec",
  "#91d5fb",
  "#b3c9df",
  "#92bdff",
  "#ff996f",
  "#deb775",
  "#64ffb9","#ffad62","#8ebfff","#7fe0ff","#b7cfef","#ffecc4","#978eff","#d481ff","#f58c74","#52dadc","#8a72ff","#20f5be","#fc7044","#f69ae3","#95c7ff",
  "#f4a478","#f27873","#8aa7ff","#8cffdb","#9f8afe","#87cdff","#f4ae6e","#74c3ff","#f294cc","#9cdcff","#67deda","#81adff","#ffca6c","#bacbdf","#98b5ff",
  "#9cdffc","#f9d8c5","#81adff","#ffc489","#b3cede","#fff3d4","#f6a778","#efa6c4","#88baff","#8bece0","#9ee8af","#c5adfc",
  "#8fd6ff","#699fff","#78ffe1","#ff94ce","#ffb653","#b995ff","#b6cbff","#f9be70","#7eaaff","#eae4ff","#ff8668","#8bf4d6","#83c6ff","#72e3de","#ff9486","#afa4ff","#ffc886","#eb7eb0","#86abff","#ffd09d","#96ebff","#8bdfb5","#cda0ff","#f79f83","#cadcff","#68f9db","#9498ff","#ffaf71","#69cbff","#ed8cc6",
  "#86d8ff","#ff9bb5","#82fae7","#a3b6ff","#65e8c1","#ffae78","#c8c0ff","#ffb065","#90cfff","#c9d6ff","#da8afd","#7c99ff",
];

export function sceneId(n: unknown) {
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1) return 0;
  return ((n - 1) % scenes.length) + 1;
}
export function scheduled(hour: number, second: boolean) {
  const block =
    hour < 6 ? 0 : hour < 10 ? 1 : hour < 17 ? 2 : hour < 21 ? 3 : 4;
  return (second ? [6, 8, 12, 19, 17] : [18, 3, 11, 2, 15])[block];
}

// Only display preferences can be applied to a scene. Never spread a saved
// profile over the app's settings without validating its keys.
export const knobs = [
  "fps",
  "pace",
  "blur",
  "dim",
  "particles",
  "intensity",
  "cycle",
  "ink",
  "cursorFx",
  "reactive",
] as const;
export type SceneProfile = Partial<
  Record<(typeof knobs)[number], number | boolean | string>
>;
export const studio = {
  starredScenes: [] as number[],
  sceneProfiles: {} as Record<number, SceneProfile>,
};
export function cleanStudio(data: Partial<typeof studio>) {
  const starredScenes = Array.isArray(data.starredScenes)
    ? [
        ...new Set(
          data.starredScenes.filter((id) => id > 0 && sceneId(id) === id),
        ),
      ]
    : [];
  const sceneProfiles: Record<number, SceneProfile> = {};
  for (let id = 1; id <= scenes.length; id++) {
    const p = data.sceneProfiles?.[id];
    if (!p || typeof p !== "object") continue;
    const clean: SceneProfile = {};
    for (const key of knobs) {
      const v = p[key];
      if (key === "ink") {
        if (typeof v === "string" && /^($|#[0-9a-f]{6}$)/i.test(v))
          clean.ink = v;
      } else if (key === "cycle" || key === "cursorFx" || key === "reactive") {
        if (typeof v === "boolean") clean[key] = v;
      } else if (typeof v === "number" && Number.isFinite(v)) {
        if (key === "fps") {
          if ([15, 24, 30, 60, 90, 120, 144, 165, 240].includes(v))
            clean.fps = v;
        } else if (key === "pace") {
          if (v >= 0.25 && v <= 3) clean.pace = v;
        } else if (
          Number.isInteger(v) &&
          v >= 0 &&
          v <= (key === "particles" ? 4 : key === "blur" ? 30 : 100)
        )
          clean[key] = v;
      }
    }
    if (Object.keys(clean).length) sceneProfiles[id] = clean;
  }
  return { starredScenes, sceneProfiles };
}
export function sceneView<T extends typeof studio & { scene: number }>(
  base: T,
  id: number,
): T {
  return base.scene === id && !base.sceneProfiles[id]
    ? base
    : { ...base, ...base.sceneProfiles[id], scene: id };
}
