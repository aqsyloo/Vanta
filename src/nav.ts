type Tr = (ru: string, en: string) => string;
export const compact = {
  miniKey: 0,
  homeShortcuts: false,
  pinned: ["tabs", "privacy", "downloads", "boost"] as string[],
  mutedActions: [] as string[],
};
export const redirects: Record<string, string> = {
  ultimate: "settings",
  control: "command",
  phantom: "command",
  boost: "gaming",
  changes: "hub",
  clean: "library",
};
export function destinationFor(key: string) {
  return Object.hasOwn(redirects, key) ? redirects[key] : key;
}
export const sections13 = [
  ["tabs", "trails24", "infinity", "overview", "spaces", "replay", "snapshot", "rewind"],
  ["library", "quotes19", "stars", "log", "offline"],
  ["media", "studioAudio", "sound", "cinema"],
  ["gaming", "performance"],
  ["engine", "gallery", "custom", "motion", "portal", "ambience"],
  ["hub", "diagnostics", "welcome"],
  ["privacy", "vault", "ghostMode", "site"],
  ["tools", "capture", "link", "drop", "bench"],
  ["sync", "connect", "import7"],
];
export const titles13 = (tr: Tr) => ({
  tabs: tr("Вкладки", "Tabs"),
  trails24: "VANTA Trails",
  overview: tr("Обзор", "Overview"),
  infinity: tr("Поиск вкладок", "Find tabs"),
  spaces: tr("Пространства", "Spaces"),
  replay: tr("Сеансы", "Sessions"),
  snapshot: tr("Снимки сеанса", "Saved sessions"),
  rewind: tr("Недавние", "Recent tabs"),
  library: tr("Библиотека", "Library"),
  offline: tr("Офлайн", "Offline reading"),
  studioAudio: tr("Плеер", "Player"),
  sound: tr("Звук вкладок", "Tab volume"),
  cinema: tr("Кино", "Cinema"),
  gaming: tr("Игровой режим", "Gaming"),
  performance: tr("Производительность", "Performance Lab"),
  boost: "Boost",
  engine: tr("Обои", "Wallpapers"),
  gallery: tr("Оформление", "Design"),
  custom: tr("Панели", "Toolbar"),
  motion: tr("Эффекты", "Effects"),
  portal: tr("Виджеты", "Widgets"),
  ambience: tr("Звуки", "Sounds"),
  hub: tr("О VANTA", "About VANTA"),
  privacy: tr("Защита", "Shield"),
  ghostMode: tr("Приватные вкладки", "Private tabs"),
  site: tr("Подключение", "Connection"),
  capture: tr("Снимок и запись", "Capture"),
  link: tr("Ссылки", "Links"),
  drop: "VANTA Shelf",
  bench: tr("Разработчику", "Developer tools"),
  connect: "VANTA Link",
  sync: tr("Резервная копия", "Folder backup"),
  pulse: tr("Время на сайтах", "Site activity"),
  mini: tr("Мини-окно", "Mini"),
  focusMode: tr("Фокус", "Focus"),
  searchPlus: tr("Поиск и конвертер", "Search & convert"),
  sidebar: tr("Боковая панель", "Sidebar"),
  split: tr("Разделить окно", "Split view"),
  control: tr("Главное меню", "Main menu"),
  command: "VANTA Command",
  vault: tr("Хранилище", "Vault"),
  configure: "VANTA Studio",
});
const aliases: Record<string, string> = {
  command:
    "control center центр управления horizon phantom spectre phantom · spectre",
  settings: "vanta profiles профили ultimate vanta ultimate яркость настройки settings",
  library: "clean очистка дубликаты объединить",
  gaming: "gaming 6.0 vanta boost игровые профили hud nexus link",
  performance:
    "лаборатория производительности performance lab память ram cpu gpu",
  engine: "wallpaper engine 5.0 фон обои",
  custom: "customize персонализация значки порядок кнопок",
  gallery: "studio 3.0 студия",
  motion: "liquid glass motion liquid glass · motion анимации",
  hub: "vanta hub changes что нового what's new обновления",
  ghostMode: "ghost инкогнито",
  connect: "vanta drop vanta connect vanta link передача телефон qr wifi mobile android ios",
  sync: "vanta sync onedrive",
  bench: "workbench json diff regexp base64 html hex rgb",
  pulse: "vanta pulse",
  tabs: "smart tabs группы по темам все вкладки all tabs vanta clean idle дубликаты без действий",
  overview: "обзор вкладок tab overview time machine",
  privacy: "vanta shield 2.0",
  split: "vanta split второй сайт second site flow",
  media: "музыка медиа видео",
  studioAudio: "медиацентр media center эквалайзер",
  sound: "split audio vanta audio",
  drop: "drop quick look",
  infinity: "vanta infinity",
  capture: "vanta lens ocr распознать скриншот webm",
  quotes19: "clips выделение цитаты фрагменты заметки",
  replay: "vanta rewind replay контрольные точки",
  searchPlus: "vanta search конвертер валют",
  configure: "studio new tab layout новая вкладка домашняя страница home оформление стартовая",
};
export const quick13 = [
  "tabs",
  "library",
  "gaming",
  "performance",
  "media",
  "engine",
  "tools",
  "settings",
];
export function commands13(
  names: Record<string, string>,
  query: string,
  privateTab: boolean,
) {
  const q = query.trim().toLowerCase();
  const accessible = (key: string) =>
    !privateTab ||
    !["quotes19","connect", "log", "offline", "rewind", "pulse"].includes(key);
  const list = Object.keys(names).filter(
    (k) => !Object.hasOwn(redirects, k) && k !== "reader" && accessible(k),
  );
  if (!q) return list.filter((k) => k !== "command");
  const ru = titles13((x) => x),
    en = titles13((_, x) => x);
  function rank(k: string) {
    if (Object.hasOwn(redirects,q) && redirects[q]===k) return 5;
    if (k.toLowerCase() === q || names[k].toLowerCase() === q) return 4;
    if (
      [ru[k as keyof typeof ru], en[k as keyof typeof en]].some(
        (label) => label?.toLowerCase() === q,
      )
    )
      return 3;
    if (names[k].toLowerCase().startsWith(q)) return 2;
    return k.toLowerCase().startsWith(q) ? 1 : 0;
  }
  const translated: Record<string, string> = { ...ru };
  for (const [k, v] of Object.entries(en)) translated[k] += " " + v;
  return list
    .filter((k) =>
      (
        names[k] +
        " " +
        k +
        " " +
        (aliases[k] || "") +
        " " +
        (translated[k] || "")
      )
        .toLowerCase()
        .includes(q),
    )
    .sort((a, b) => rank(b) - rank(a));
}
export function catalog13(keys: string[], tr: Tr) {
  const groups: [string, string[]][] = [
    [
      tr("Вкладки и сеансы", "Tabs and sessions"),
      [...sections13[0], "split", "sidebar"],
    ],
    [
      tr("Библиотека и файлы", "Library and files"),
      [
        ...sections13[1],
        "downloads",
        "pdf",
        "drop",
        "journal",
        "import7",
        "sync",
        "connect",
      ],
    ],
    [
      tr("Игры и медиа", "Gaming and media"),
      [...sections13[3], ...sections13[2]],
    ],
    [tr("Оформление", "Appearance"), ["configure", ...sections13[4], "solar"]],
    [
      tr("Конфиденциальность", "Privacy"),
      [...sections13[6], "pulse", "focusMode"],
    ],
    [
      tr("Инструменты", "Tools"),
      ["tools", "searchPlus", "capture", "bench", "link", "translate", "mini"],
    ],
    [
      tr("Настройки и справка", "Settings and help"),
      ["settings", ...sections13[5]],
    ],
  ];
  const remaining = new Set(keys);
  const result = groups
    .map(([label, ids]) => ({
      label,
      ids: ids.filter((k) => remaining.delete(k)),
    }))
    .filter((g) => g.ids.length);
  if (remaining.size)
    result.push({
      label: tr("Другие команды", "Other actions"),
      ids: [...remaining],
    });
  return result;
}
export function navGroup(panel: string, privateTab: boolean) {
  return (sections13.find((a) => a.includes(panel)) || []).filter(
    (k) => !privateTab || !["connect", "log", "offline", "rewind"].includes(k),
  );
}
export function pinned13(raw: any) {
  const legacy = [
    "privacy",
    "translate",
    "downloads",
    "media",
    "split",
    "boost",
    "command",
    "tools",
    "tabs",
  ];
  const list = Array.isArray(raw?.pinned)
    ? raw.pinned
    : Array.isArray(raw?.toolbar) && raw.toolbar.join() !== legacy.join()
      ? raw.toolbar
      : compact.pinned;
  const hidden = Array.isArray(raw?.hidden) ? raw.hidden : [];
  const allowed = new Set([
    ...Object.keys(titles13((x) => x)),
    "solar",
    "pdf",
    "journal",
    "import7",
    "diagnostics",
    "welcome",
    "media",
    "tools",
    "stars",
    "log",
    "settings",
    "translate",
    "downloads",
  ]);
  return [
    ...new Set<string>(
      list.filter(
        (k: unknown) =>
          typeof k === "string" &&
          allowed.has(k) &&
          k !== "command" &&
          k !== "control" &&
          !hidden.includes(k),
      ),
    ),
  ].slice(0, 7);
}
export function toolbar13(
  pins: string[],
  muted: string[],
  lang: string,
  source: string | undefined,
  playing: boolean,
) {
  const visible = [...pins];
  for (const k of [
    ...(source && source !== lang ? ["translate"] : []),
    ...(playing ? ["media"] : []),
  ])
    if (!visible.includes(k) && !muted.includes(k) && visible.length < 7)
      visible.push(k);
  return [...visible, "command"];
}
