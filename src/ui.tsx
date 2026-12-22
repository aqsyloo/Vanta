import {
  Widget,
  layout,
  Studio,
  Meter,
  Dial,
  QR,
  wallpaper,
  bookmarks,
} from "./studio";
import {
  Ellipsis,
  ScanLine,
  Printer,
  BookOpen,
  QrCode,
  Maximize2,
  Activity,
  Pause,
  Palette,
  Folder,
  AudioLines,
} from "lucide-react";
import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  ChevronDown,
  Shield,
  Download,
  Languages,
  Volume2,
  VolumeX,
  Gamepad2,
  Music,
  Columns2,
  Minus,
  Square,
  Pin,
  LockKeyhole,
  SlidersHorizontal,
  EyeOff,
  Play,
  PictureInPicture,
  ArrowDownUp,
  CloudSun,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Plus,
  Star,
  History,
  Settings,
  House,
  Search,
  X,
  Globe,
  ArrowRight,
  Check,
  Trash2,
  LoaderCircle,
} from "lucide-react";
import { Wallpaper, calc, BrandIcon } from "./home";
import { landscapes } from "./motion";
const send = (op: string, data = {}) =>
  (window as any).ipc?.postMessage(JSON.stringify({ op, ...data }));
const engines = {
  DuckDuckGo: "https://duckduckgo.com/?q=",
  Google: "https://www.google.com/search?q=",
  Яндекс: "https://yandex.ru/search/?text=",
};
function destination(raw: string, engine: keyof typeof engines) {
  const s = raw.trim();
  if (!s) return "";
  if (
    /^(?:https?:\/\/|localhost[:/]|\[[0-9a-f:]+\]|[^\s/]+\.[^\s/]+)/i.test(s) &&
    !s.includes(" ")
  ) {
    try {
      const u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
      if (!["http:", "https:"].includes(u.protocol) || u.username || u.password)
        return "";
      return u.href;
    } catch {
      return "";
    }
  }
  if (/^\w+:/.test(s)) return "";
  return engines[engine] + encodeURIComponent(s);
}
type Entry = { url: string; title: string; time?: number };
type Tab = Entry & {
  playing?: boolean;
  track?: { artist: string; title: string; png: string };
  hits?: number;
  folder?: string;
  space: number;
  pin?: boolean;
  mute?: boolean;
  icon?: string;
  group?: number;
  pending?: boolean;
  id: number;
  busy?: boolean;
  back?: boolean;
  next?: boolean;
};
type Data = {
  layout: typeof layout;
  glass: number;
  adaptive: boolean;
  hidden: string[];
  allow: string[];
  denySites: string[];
  popups: boolean;
  filters: boolean;
  limit: number;
  sets: { name: string; space: number; items: Tab[] }[];
  pairs: { a: string; b: string; r: number; space: number }[];
  accent: string;
  theme: string;
  radius: number;
  restore: boolean;
  session: Tab[];
  sleep: boolean;
  auto: boolean;
  block: boolean;
  deny: boolean;
  clear: boolean;
  updates: boolean;
  daily: boolean;
  clock: boolean;
  dim: number;
  blur: number;
  region: string;
  order: number[];
  files: string[];
  lang: string;
  tone: number;
  engine: keyof typeof engines;
  stars: Entry[];
  log: Entry[];
};
const defaults: Data = {
  layout,
  glass: 2,
  adaptive: true,
  hidden: [],
  allow: [],
  denySites: [],
  popups: true,
  filters: true,
  limit: 0,
  sets: [],
  lang: navigator.language.startsWith("ru") ? "ru" : "en",
  pairs: [],
  tone: 0,
  accent: "#e3e3e6",
  theme: "dark",
  radius: 14,
  restore: false,
  session: [],
  sleep: false,
  auto: true,
  block: true,
  deny: false,
  clear: false,
  updates: true,
  daily: false,
  clock: true,
  dim: 15,
  blur: 0,
  region: "",
  files: [],
  order: [0, 1, 2, 3, 4, 5],
  engine: "DuckDuckGo",
  stars: [],
  log: [],
};
const blank = (id: number): Tab => ({ id, space: 0, title: "", url: "" });
const links = [
  "github.com",
  "youtube.com",
  "twitch.tv",
  "reddit.com",
  "wikipedia.org",
  "store.steampowered.com",
];
const labels = ["GitHub", "YouTube", "Twitch", "Reddit", "Wikipedia", "Steam"];
function hostname(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

const mark = "__MARK__",
  word = "__WORD__";
function App() {
  const [db, set] = useState(defaults),
    [tabs, update] = useState<Tab[]>([blank(1)]),
    [id, pick] = useState(1),
    [panel, pane] = useState(""),
    [bar, input] = useState(""),
    [time, clock] = useState(new Date()),
    [warning, warn] = useState(""),
    [second, pair] = useState(0),
    [ratio, divide] = useState(0.5),
    [context, menu] = useState(0),
    [focus, edit] = useState(false),
    [query, filter] = useState(""),
    [boost, turbo] = useState(false),
    [count, blocks] = useState(0),
    [video, media] = useState(""),
    [auto, gaming] = useState(false),
    [weather, forecast] = useState(""),
    [version, latest] = useState(""),
    [text, translate] = useState(""),
    [ready, init] = useState(false);
  const [hover, over] = useState(0),
    [previews, thumb] = useState<Record<number, string>>({}),
    [progress, transfer] = useState<any>(null),
    [folder, path] = useState("");
  const counter = useRef(1),
    field = useRef<HTMLInputElement>(null),
    closed = useRef<Tab[]>([]),
    last = useRef(db),
    drag = useRef(0),
    timer = useRef(0);
  const tab = tabs.find((x) => x.id === id)!,
    space = tab.space,
    ru = db.lang === "ru",
    tr = (a: string, b: string) => (ru ? a : b),
    privateTab = space === 3,
    fast = boost || (db.auto && auto);
  const [stats, meter] = useState({ cpu: -1, ram: -1 }),
    [filters, rules] = useState({ count: 0, failed: false }),
    [picked, markTabs] = useState<number[]>([]),
    [folded, fold] = useState<string[]>([]),
    [name, rename] = useState(""),
    [reading, read] = useState(""),
    [studio, design] = useState(false),
    [draft, change] = useState(layout),
    [chosen, choose] = useState(0),
    [qr, code] = useState(false),
    [tint, color] = useState("");
  const origin = hostname(tab.url) ? new URL(tab.url).origin : "";
  const recent = useRef<number[]>([]),
    coords = useRef(new Map<string, number>()),
    hoverTimer = useRef(0),
    mouse = useRef(0);
  const spaces = [
    tr("Личное", "Personal"),
    tr("Работа", "Work"),
    tr("Игры", "Gaming"),
    tr("Инкогнито", "Private"),
  ];
  const rows = tabs
    .filter((x) => x.space === space)
    .sort((a, b) => Number(!!b.pin) - Number(!!a.pin));
  const site = (k: "allow" | "denySites") =>
    save({
      [k]: db[k].includes(origin)
        ? db[k].filter((y) => y !== origin)
        : [...db[k], origin],
    });
  const shown = rows.filter(
    (x) =>
      !x.folder || !folded.includes(space + x.folder) || x.id === id || x.pin,
  );
  const mediaRows = rows.filter((x) => x.track || x.playing);
  const shortcut = useRef(-1);
  const current =
    (tab.playing ? tab : rows.find((x) => x.playing)) ||
    (tab.track ? tab : rows.find((x) => x.track));
  const l = studio ? draft : db.layout;
  function bg(f?: File) {
    media((prev) => {
      if (prev) URL.revokeObjectURL(prev.replace(/^video/, ""));
      return f
        ? (f.type.startsWith("video") ? "video" : "") + URL.createObjectURL(f)
        : "";
    });
  }
  function batch(list: Tab[]) {
    const ids = new Set(list.map((x) => x.id));
    if (!ids.size) return;
    const rest = tabs.filter((x) => !ids.has(x.id));
    list.forEach((x) => send("drop", { id: x.id }));
    closed.current = [
      ...list.filter((x) => x.url && x.space !== 3),
      ...closed.current,
    ].slice(0, 20);
    thumb((c) =>
      Object.fromEntries(Object.entries(c).filter(([k]) => !ids.has(+k))),
    );
    if (!rest.some((x) => x.space === space))
      rest.push({ ...blank(++counter.current), space });
    if (ids.has(id)) select(rest.find((x) => x.space === space)!.id);
    if (ids.has(second)) pair(0);
    update(rest);
    markTabs([]);
    menu(0);
  }
  function discard(list: Tab[]) {
    const ids = new Set(
      list
        .filter(
          (x) =>
            x.url &&
            !x.pending &&
            x.id !== id &&
            x.id !== second &&
            !x.playing &&
            !x.busy &&
            !x.pin &&
            progress?.id !== x.id,
        )
        .map((x) => x.id),
    );
    if (!ids.size) return;
    ids.forEach((id) => send("drop", { id }));
    update((t) =>
      t.map((x) =>
        ids.has(x.id)
          ? { ...x, pending: true, track: undefined, back: false, next: false }
          : x,
      ),
    );
  }
  const start = tr("Новая вкладка", "New tab"),
    favorite = db.stars.some((x) => x.url === tab.url),
    search = tr("Поиск или адрес сайта", "Search or enter an address");
  const names: Record<string, string> = {
    tools: tr("Инструменты", "Tools"),
    reader: tr("Чтение", "Reader"),
    stars: tr("Закладки", "Bookmarks"),
    log: tr("История", "History"),
    settings: tr("Настройки", "Settings"),
    tabs: tr("Все вкладки", "All tabs"),
    media: tr("Медиа", "Media"),
    privacy: "VANTA Shield",
    translate: tr("Перевод", "Translate"),
    downloads: tr("Загрузки", "Downloads"),
    split: tr("Второй сайт", "Second site"),
    site: tr("Подключение", "Connection"),
    boost: "VANTA Boost",
  };
  const preview = previews[context || hover];
  const ctx = tabs.find((x) => x.id === context);

  function save(change: Partial<Data>) {
    const data = { ...last.current, ...change };
    last.current = data;
    set(data);
    send("save", { data });
  }
  function message(s: string) {
    warn(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => warn(""), 3200);
  }
  function patch(k: number, obj: Partial<Tab>) {
    update((ts) => ts.map((x) => (x.id === k ? { ...x, ...obj } : x)));
  }
  function openPanel(q = "") {
    clearTimeout(hoverTimer.current);
    over(0);
    design(false);
    code(false);
    pane(q === panel ? "" : q);
    menu(0);
    filter("");
    edit(false);
  }
  function launch(x: Tab) {
    send("go", { id: x.id, url: x.url, space: x.space });
    if (x.mute) send("mute", { id: x.id, value: true });
    patch(x.id, { pending: false, busy: true });
  }
  function select(k: number) {
    clearTimeout(hoverTimer.current);
    over(0);
    design(false);
    markTabs([]);
    translate("");
    field.current?.blur();
    edit(false);
    pick(k);
    pane("");
    menu(0);
    pair(0);
  }
  function create(s = "", at = space) {
    const k = ++counter.current;
    update((ts) => [...ts, { ...blank(k), space: at }]);
    select(k);
    if (s) go(s, k, at);
    else send("focus");
  }
  function close(k: number) {
    over(0);
    thumb((cache) => {
      const next = { ...cache };
      delete next[k];
      return next;
    });
    const item = tabs.find((x) => x.id === k);
    if (item?.url && item.space !== 3)
      closed.current = [item, ...closed.current].slice(0, 20);
    let ts = tabs.filter((x) => x.id !== k);
    send("drop", { id: k });
    menu(0);
    if (k === second) pair(0);
    if (id === k) {
      let next =
        rows.filter((x) => x.id !== k)[Math.max(0, rows.indexOf(tab) - 1)] ||
        ts[0];
      if (!next) {
        next = blank(++counter.current);
        ts.push(next);
      }
      select(next.id);
    }
    update(ts);
  }
  function reopen() {
    let x = closed.current.shift();
    if (x) create(x.url, x.space);
  }
  function go(s: string, k = id, at = space) {
    const url = destination(s, db.engine);
    if (!url) {
      message(
        tr("Введите адрес HTTP или HTTPS", "Enter an HTTP or HTTPS address"),
      );
      return;
    }
    field.current?.blur();
    edit(false);
    input(url);
    pane("");
    menu(0);
    patch(k, {
      url,
      title: hostname(url),
      busy: true,
      icon: "",
      pending: false,
    });
    send("go", { id: k, url, space: at });
    send("show", { id: k, second: k === id ? second : 0, ratio });
  }
  function toggle() {
    if (!tab.url || privateTab) return;
    save({
      stars: favorite
        ? db.stars.filter((x) => x.url !== tab.url)
        : [{ url: tab.url, title: tab.title }, ...db.stars],
    });
  }
  function mute(x: Tab) {
    send("mute", { id: x.id, value: !x.mute });
    patch(x.id, { mute: !x.mute });
  }
  function key(k: number, shift: boolean) {
    if (k === 122) send("full");
    if (k === 84) shift ? reopen() : create();
    if (k === 87) close(id);
    if (k === 76 || k === 75) send("focus");
    if (k === 68) toggle();
    if (k === 72 && !privateTab) openPanel("log");
    if (k === 74) downloads();
    if (k === 82 && tab.url) send("reload", { id });
    if (k === 9)
      select(
        rows[(rows.indexOf(tab) + (shift ? -1 : 1) + rows.length) % rows.length]
          .id,
      );
    if (k >= 49 && k <= 57)
      select(rows[k === 57 ? rows.length - 1 : k - 49]?.id || id);
  }
  function recall(a: string, b: string, r: number) {
    let k = ++counter.current,
      j = ++counter.current;
    update((ts) => [
      ...ts,
      { ...blank(k), space, url: a, title: hostname(a), pending: true },
      { ...blank(j), space, url: b, title: hostname(b), pending: true },
    ]);
    select(k);
    pair(j);
    divide(r);
  }
  function downloads() {
    openPanel("downloads");
  }
  useEffect(() => {
    send("ready");
    wallpaper()
      .then((f) => {
        if (f) bg(f);
      })
      .catch(() => {});
    let i = setInterval(() => clock(new Date()), 10000);
    return () => clearInterval(i);
  }, []);
  useEffect(() => {
    if (!focus) input(tab.url);
  }, [id, tab.url, focus]);
  useEffect(() => {
    if (!ready) return;
    send("prefs", {
      block: db.block,
      deny: db.deny,
      sleep: fast || db.sleep,
      auto: db.auto,
      clear: db.clear,
    });
  }, [ready, db.block, db.deny, fast, db.sleep, db.auto, db.clear]);
  useEffect(() => {
    if (!ready) return;
    let visible = !(panel || focus || context);
    if (visible) {
      for (let x of tabs)
        if ((x.id === id || x.id === second) && x.pending) launch(x);
    }
    send("show", {
      id: visible && tab.url ? id : 0,
      second: visible ? second : 0,
      ratio,
    });
    document
      .querySelector(".row.on")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [id, second, panel, context, focus, !!tab.url, ratio, ready]);
  useEffect(() => {
    if (ready)
      send("policy", { sites: { allow: db.allow, denySites: db.denySites } });
  }, [ready, db.allow, db.denySites]);
  useEffect(() => {
    if (ready) send("glass", { mode: db.glass });
  }, [ready, db.glass]);
  useEffect(() => {
    if (!ready) return;
    const refresh = () => send("filters", { update: db.filters && db.block });
    refresh();
    const t = setInterval(refresh, 86400000);
    return () => clearInterval(t);
  }, [db.filters, db.block, ready]);
  useEffect(() => {
    color("");
    if (!db.adaptive || !tab.icon) return;
    let a = new Image();
    a.onload = () => {
      const c = document.createElement("canvas").getContext("2d")!;
      c.drawImage(a, 0, 0, 8, 8);
      let d = c.getImageData(0, 0, 8, 8).data,
        best = 40;
      for (let i = 0; i < d.length; i += 4) {
        let [r, g, b, h] = d.slice(i, i + 4),
          v = Math.max(r, g, b) - Math.min(r, g, b);
        if (h > 200 && v > best) {
          best = v;
          color(
            "rgb(" +
              [r, g, b].map((n) => Math.round(115 + n * 0.54)).join(",") +
              ")",
          );
        }
      }
    };
    a.src = tab.icon;
    return () => {
      a.onload = null;
    };
  }, [tab.icon, db.adaptive]);
  const order = shown.map((x) => x.id).join(",");
  React.useLayoutEffect(() => {
    const pos = new Map<string, number>();
    document.querySelectorAll<HTMLElement>(".row").forEach((el) => {
      let k = el.dataset.id!,
        left = el.offsetLeft,
        prev = coords.current.get(k);
      pos.set(k, left);
      if (
        prev != null &&
        prev !== left &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        el.animate(
          [
            { transform: "translateX(" + (prev - left) + "px)" },
            { transform: "translateX(0)" },
          ],
          { duration: 245, easing: "cubic-bezier(.22,1,.36,1)" },
        );
    });
    coords.current = pos;
  }, [order]);
  useEffect(() => {
    recent.current = [
      id,
      ...recent.current.filter((k) => k !== id && tabs.some((x) => x.id === k)),
    ];
  }, [id, tabs.length]);
  useEffect(() => {
    if (!db.limit) return;
    const loaded = recent.current
      .map((k) => tabs.find((x) => x.id === k))
      .filter((x): x is Tab => !!x && !!x.url && !x.pending);
    if (loaded.length > db.limit) discard(loaded.slice(db.limit));
  }, [db.limit, id, second, tabs, progress]);
  useEffect(() => {
    if (!current?.playing) return;
    const i = setInterval(() => send("track", { id: current.id }), 7000);
    return () => clearInterval(i);
  }, [current?.id, current?.playing]);
  useEffect(() => {
    const v = document.querySelector<HTMLVideoElement>(".wall video");
    if (!v) return;
    if (fast || panel) v.pause();
    else void v.play().catch(() => {});
  }, [fast, panel, video, !!tab.url]);
  const session = JSON.stringify(
    tabs
      .filter((x) => x.space !== 3 && x.url)
      .map(({ id, space, url, title, pin, group, folder }) => ({
        id,
        space,
        url,
        title,
        pin,
        group,
        folder,
      })),
  );
  useEffect(() => {
    if (ready && db.restore && session !== JSON.stringify(last.current.session))
      save({ session: JSON.parse(session) });
  }, [session, ready, db.restore]);
  (window as any).receive = (m: any) => {
    if (m.op === "init") {
      const d: Data = { ...defaults, ...m.data };
      last.current = d;
      set(d);
      if (d.restore && d.session.length) {
        let ts = d.session
          .filter((x) => x.space < 3)
          .map((x) => ({ ...x, pending: true }));
        if (ts.length) {
          counter.current = Math.max(...ts.map((x) => x.id));
          update(ts);
          pick(ts[0].id);
        }
      }
      if (m.arg) {
        const x = {
          ...blank(++counter.current),
          url: m.arg,
          title: hostname(m.arg),
          pending: true,
        };
        update((t) => (t.length === 1 && !t[0].url ? [x] : [...t, x]));
        pick(x.id);
      }
      if (d.updates) send("updates");
      if (d.region) send("weather", { city: d.region });
      init(true);
    }
    if (m.op === "stats") meter(m);
    if (m.op === "rules") rules(m);
    if (m.op === "cookiesDone")
      message(tr("Удалено cookie", "Cookies removed") + " · " + m.count);
    if (m.op === "sound") patch(m.id, { playing: m.playing });
    if (m.op === "answer") {
      if (m.kind === "track" && typeof m.data?.title === "string")
        patch(m.id, {
          track: {
            title: m.data.title.slice(0, 140),
            artist: String(m.data.artist || "").slice(0, 80),
            png:
              /^data:image\/png;base64,/.test(m.data.png) &&
              m.data.png.length < 65536
                ? m.data.png
                : "",
          },
        });
      if (m.id === id && typeof m.data === "string") {
        if (m.kind === "selection") translate(m.data.slice(0, 1500));
        if (m.kind === "reader") read(m.data.slice(0, 180000));
      }
    }
    if (m.op === "thumbnail" && tabs.some((x) => x.id === m.id)) {
      const image = new Image();
      image.onload = () => {
        let c = document.createElement("canvas");
        c.width = 400;
        c.height = Math.max(
          1,
          Math.min(300, Math.round((400 * image.height) / image.width)),
        );
        c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
        const data = c.toDataURL("image/jpeg", 0.78);
        thumb((cache) => ({
          ...Object.fromEntries(Object.entries(cache).slice(-39)),
          [m.id]: data,
        }));
      };
      image.src = "data:image/jpeg;base64," + m.data;
    }
    if (m.op === "saved") message(tr("Папка сохранена", "Folder saved"));
    if (m.op === "progress") transfer(m);
    if (m.op === "ended") transfer(null);
    if (m.op === "installer")
      message(
        m.status === "current"
          ? tr("У вас последняя версия", "Up to date")
          : m.status === "setup"
            ? tr("Закройте браузер для установки", "Close VANTA to install")
            : tr("Не удалось получить обновление", "Could not fetch update"),
      );
    if (m.op === "missing")
      message(
        tr(
          "Nexus не найден в папке Programs",
          "Nexus was not found in Programs",
        ),
      );
    if (m.op === "auto") gaming(m.value);
    if (m.op === "weather-result") forecast(m.value);
    if (m.op === "updates-result") {
      latest(m.value);
      if (
        /^v\d+\.\d+\.\d+$/.test(m.value) &&
        m.value
          .slice(1)
          .split(".")
          .reduce((n: number, v: string) => n * 1000 + Number(v), 0) > 3000
      )
        message("GitHub · " + m.value);
    }
    if (m.op === "blocked") {
      blocks((n) => n + 1);
      update((t) =>
        t.map((x) => (x.id === m.id ? { ...x, hits: (x.hits || 0) + 1 } : x)),
      );
    }
    if (m.op === "cleared") {
      closed.current = [];
      save({ log: [] });
      message(tr("Данные удалены", "Data cleared"));
    }
    if (m.op === "file" && m.ok && m.name) {
      save({ files: [m.name, ...last.current.files].slice(0, 100) });
      message(m.name);
    }
    if (m.op === "favicon")
      patch(m.id, { icon: "data:image/png;base64," + m.data });
    if (m.op === "key") key(m.key, m.shift);
    if (m.op === "select") {
      field.current?.focus();
      field.current?.select();
    }
    if (m.op === "popup" && (m.id === id || m.id === second)) {
      if (db.popups && !m.user && !db.allow.includes(m.origin)) {
        message(tr("Всплывающее окно заблокировано", "Pop-up blocked"));
        blocks((n) => n + 1);
      } else create(m.url);
    }
    if (m.op === "error" && m.id)
      patch(m.id, { busy: false, url: "", title: "" });
    if (m.op === "error")
      message(tr("Действие недоступно", "Action unavailable"));
    if (m.op === "title") patch(m.id, { title: m.title });
    if (m.op === "location" && /^https?:/.test(m.url)) {
      if (m.busy === false)
        setTimeout(() => send("preview", { id: m.id }), 180);
      patch(m.id, {
        ...(m.busy === true
          ? { playing: false, track: undefined, hits: 0 }
          : {}),
        url: m.url,
        back: m.back,
        next: m.next,
        ...(m.busy === undefined ? {} : { busy: m.busy }),
      });
      if (m.busy === false && tabs.some((x) => x.id === m.id && x.space !== 3))
        save({
          log: [
            { url: m.url, title: hostname(m.url), time: Date.now() },
            ...last.current.log.filter((x) => x.url !== m.url),
          ].slice(0, 200),
        });
    }
  };
  const suggestions = [...rows, ...db.stars, ...(privateTab ? [] : db.log)]
    .filter(
      (x, i, all) =>
        all.findIndex((v) => v.url === x.url) === i &&
        x.url &&
        (x.url + x.title).toLowerCase().includes(bar.toLowerCase()),
    )
    .slice(0, 6);
  const action = (q: string, ico: React.ReactNode, fn = () => openPanel(q)) => (
    <button
      hidden={db.hidden.includes(q)}
      className={panel === q ? "on" : ""}
      title={names[q]}
      onClick={fn}
    >
      {ico}
    </button>
  );
  const flag = (
    k:
      | "filters"
      | "popups"
      | "adaptive"
      | "block"
      | "deny"
      | "auto"
      | "sleep"
      | "updates"
      | "restore"
      | "clock"
      | "daily"
      | "clear",
    s: string,
  ) => (
    <label>
      {s}
      <input
        type="checkbox"
        checked={db[k]}
        onChange={() =>
          save({
            [k]: !db[k],
            ...(k === "restore" && db.restore ? { session: [] } : {}),
          })
        }
      />
    </label>
  );

  return (
    <div
      className={"app " + db.theme + (db.glass !== 1 ? " glass" : "")}
      style={
        {
          "--accent": tint || db.accent,
          "--r": db.radius + "px",
        } as React.CSSProperties
      }
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          design(false);

          field.current?.blur();
          menu(0);
          pane("");
          edit(false);
        }
      }}
    >
      <aside
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && e.button === 0) send("drag");
        }}
        onDoubleClick={(e) => {
          if (e.target === e.currentTarget) send("max");
        }}
      >
        <button
          className="brand"
          title={spaces[space]}
          onClick={() => openPanel("tabs")}
        >
          <img width={29} src={mark} />
          {privateTab ? <EyeOff /> : <ChevronDown />}
        </button>
        <div
          className="tabs"
          onDragOver={(e) => {
            const start = shown.findIndex((y) => y.id === drag.current);
            if (start < 0) return;
            e.preventDefault();
            const strip = e.currentTarget,
              items = Array.from(strip.querySelectorAll<HTMLElement>(".row")),
              pos =
                e.clientX -
                strip.getBoundingClientRect().left +
                strip.scrollLeft;
            const end = items.findIndex(
              (el) => pos <= el.offsetLeft + el.offsetWidth + 2,
            );
            if (end < 0) return;
            const w = items[start].offsetWidth + 4;
            items.forEach((el, i) => {
              let move =
                i > start && i <= end ? -w : i < start && i >= end ? w : 0;
              el.style.translate = move + "px";
            });
          }}
          onDrop={(e) => {
            e.preventDefault();
            let v = rows.find((y) => y.id === drag.current);
            if (!v) return;
            const strip = e.currentTarget,
              items = Array.from(strip.querySelectorAll<HTMLElement>(".row")),
              pos =
                e.clientX -
                strip.getBoundingClientRect().left +
                strip.scrollLeft;
            const x =
              shown[
                items.findIndex(
                  (el) => pos <= el.offsetLeft + el.offsetWidth + 2,
                )
              ] || shown.at(-1)!;
            items.forEach((el) => {
              el.style.transition = "none";
              el.style.removeProperty("translate");
              requestAnimationFrame(() =>
                el.style.removeProperty("transition"),
              );
            });
            if (v === x) return;
            const ts = tabs.filter((y) => y !== v);
            ts.splice(tabs.indexOf(x), 0, { ...v, pin: x.pin });
            coords.current.clear();
            update(ts);
          }}
          onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}
        >
          {shown.map((x) => (
            <div
              key={x.id}
              data-id={x.id}
              draggable
              title={(x.folder || "") + " " + x.title + " " + x.url}
              className={
                "row " + (x.id === id ? "on " : "") + (x.pin ? "pinned" : "")
              }
              style={{
                borderBottomColor: [
                  "transparent",
                  "#ac94ff",
                  "#6ddcbb",
                  "#fda875",
                ][x.group || 0],
              }}
              onMouseEnter={(e) => {
                if (x.url && !x.pending) {
                  mouse.current = e.currentTarget.getBoundingClientRect().left;
                  clearTimeout(hoverTimer.current);
                  hoverTimer.current = window.setTimeout(() => {
                    over(x.id);
                    if (!previews[x.id]) send("preview", { id: x.id });
                  }, 360);
                }
              }}
              onMouseLeave={() => {
                clearTimeout(hoverTimer.current);
                over(0);
              }}
              onDragStart={() => {
                clearTimeout(hoverTimer.current);
                over(0);
                drag.current = x.id;
              }}
              onDragEnd={() => {
                drag.current = 0;
                document
                  .querySelectorAll<HTMLElement>(".row")
                  .forEach((el) => el.style.removeProperty("translate"));
              }}
              onClick={(e) => {
                if (e.ctrlKey) {
                  markTabs(
                    picked.includes(x.id)
                      ? picked.filter((y) => y !== x.id)
                      : [...picked, x.id],
                  );
                  pane("tabs");
                } else select(x.id);
              }}
              onMouseDown={(e) => {
                if (e.button === 1) close(x.id);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                over(0);
                if (x.url && !x.pending) send("preview", { id: x.id });
                menu(x.id);
                pane("");
              }}
            >
              {x.busy ? (
                <LoaderCircle className="spin" />
              ) : x.mute ? (
                <VolumeX />
              ) : x.icon ? (
                <img width="17" src={x.icon} />
              ) : x.url ? (
                <Globe />
              ) : (
                <House />
              )}
              {!x.pin && (
                <>
                  <span>
                    {x.folder ? x.folder + " / " : ""}
                    {x.title || start}
                  </span>
                  <button
                    aria-label="Close"
                    onClick={(e) => {
                      e.stopPropagation();
                      close(x.id);
                    }}
                  >
                    <X />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
        <button
          className="new"
          title={start + " Ctrl+T"}
          onClick={() => create()}
        >
          <Plus />
        </button>
        <div className={"island " + (current?.playing ? "live" : "")}>
          <button
            title={tr("Остров", "Island")}
            onClick={() => openPanel(progress ? "downloads" : "media")}
          >
            {progress ? (
              <>
                <Download />
                {progress.total > 0
                  ? Math.round((progress.done / progress.total) * 100) + "%"
                  : "…"}
              </>
            ) : current ? (
              <>
                {(current.track?.png || current.icon) && (
                  <img width="23" src={current.track?.png || current.icon} />
                )}
                <span>{current.track?.title || current.title}</span>
              </>
            ) : (
              <>
                <Activity />
                {stats.ram < 0 ? "—" : stats.ram + "%"} RAM
              </>
            )}
          </button>
          {current && !progress && (
            <button
              title={tr("Воспроизведение", "Playback")}
              onClick={() => send("media", { id: current.id })}
            >
              {current.playing ? <Pause /> : <Play />}
            </button>
          )}
          {!progress && current && mediaRows.length > 1 && (
            <button
              title={tr("Следующая медиавкладка", "Next media tab")}
              onClick={() =>
                select(
                  mediaRows[(mediaRows.indexOf(current) + 1) % mediaRows.length]
                    .id,
                )
              }
            >
              <ChevronRight />
            </button>
          )}
        </div>
        <footer>
          {action("stars", <Star />)}
          {action("log", <History />)}
          {action("settings", <Settings />)}
        </footer>
        <div className="win">
          <button onClick={() => send("min")}>
            <Minus />
          </button>
          <button onClick={() => send("max")}>
            <Square />
          </button>
          <button onClick={() => send("exit")}>
            <X />
          </button>
        </div>
      </aside>
      <header>
        <button disabled={!tab.back} onClick={() => send("back", { id })}>
          <ChevronLeft />
        </button>
        <button disabled={!tab.next} onClick={() => send("forward", { id })}>
          <ChevronRight />
        </button>
        <button
          disabled={!tab.url}
          onClick={() => send(tab.busy ? "stop" : "reload", { id })}
        >
          {tab.busy ? <X /> : <RotateCw />}
        </button>
        <div className="address">
          <span role="button" onClick={() => openPanel("site")}>
            {tab.url ? <Globe /> : <Search />}
          </span>
          <input
            aria-label="URL"
            spellCheck={false}
            ref={field}
            placeholder={search}
            value={bar}
            onFocus={(e) => {
              edit(true);
              e.target.select();
            }}
            onBlur={() => edit(false)}
            onChange={(e) => input(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (calc(bar)) input(calc(bar));
                else go(bar);
              }
            }}
          />
          <button
            title={names.stars}
            disabled={!tab.url || privateTab}
            onClick={toggle}
          >
            <Star fill={favorite ? "currentColor" : "none"} />
          </button>
        </div>
        {action("privacy", <Shield className={db.block ? "accent" : ""} />)}
        {action("translate", <Languages />)}
        {action("downloads", <Download />, downloads)}
        {action("media", <Music />)}
        {action("split", <Columns2 />, () => openPanel("split"))}
        {action("boost", <Gamepad2 className={fast ? "green" : ""} />)}
        {action("tools", <Ellipsis />)}
        {action("tabs", <Layers />)}
        {tab.busy && <i className="loading" />}
        {hover !== 0 && !!tab.url && preview && !ctx && !panel && !focus && (
          <div
            className="miniPreview"
            style={{ left: Math.min(innerWidth - 300, mouse.current) }}
          >
            <img src={preview} />
            <span>{rows.find((x) => x.id === hover)?.title}</span>
          </div>
        )}
      </header>
      <main>
        {!tab.url && (
          <>
            <div
              className="wall"
              style={{
                filter:
                  "blur(" +
                  db.blur +
                  "px) brightness(" +
                  (1 - db.dim / 100) +
                  ")",
              }}
            >
              {video ? (
                video.startsWith("video") ? (
                  <video src={video.slice(5)} muted loop autoPlay={!fast} />
                ) : (
                  <img src={video} />
                )
              ) : (
                <Wallpaper
                  theme={db.theme}
                  mode={
                    db.daily
                      ? 1 + (time.getDate() % landscapes.length)
                      : db.tone
                  }
                  paused={fast || !!panel}
                />
              )}
            </div>
            <Widget
              {...{
                i: 0,
                l,
                change,
                editing: studio,
                selected: chosen,
                choose,
              }}
            >
              <section>
                <img className="symbol" src={mark} />
                <img className="type" alt="VANTA" src={word} />
                <div className="search">
                  <Search />
                  <input
                    placeholder={search}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        let v = e.currentTarget.value;
                        if (calc(v)) e.currentTarget.value = calc(v);
                        else go(v);
                      }
                    }}
                  />
                  <button
                    onClick={(e) =>
                      go(
                        e.currentTarget.parentElement!.querySelector("input")!
                          .value,
                      )
                    }
                  >
                    <ArrowRight />
                  </button>
                </div>
                <div className="links">
                  {(db.stars.length
                    ? db.stars.slice(0, 6)
                    : db.order.map((i) => ({
                        title: labels[i],
                        url: "https://" + links[i],
                      }))
                  ).map((x, i) => (
                    <button
                      key={x.url}
                      draggable
                      onDragStart={() => (shortcut.current = i)}
                      onDragEnd={() => (shortcut.current = -1)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        let a = shortcut.current;
                        if (a < 0) return;
                        if (a < 0 || a >= 6) return;
                        if (db.stars.length) {
                          let stars = db.stars.slice();
                          if (!stars[a]) return;
                          stars.splice(i, 0, ...stars.splice(a, 1));
                          save({ stars });
                        } else {
                          let order = db.order.slice();
                          order.splice(i, 0, ...order.splice(a, 1));
                          save({ order });
                        }
                      }}
                      title={x.url}
                      onClick={() => go(x.url)}
                    >
                      <i>
                        {db.stars.length ? (
                          (x.title || "?")[0]
                        ) : (
                          <BrandIcon i={db.order[i]} />
                        )}
                      </i>
                      <span>{x.title}</span>
                    </button>
                  ))}
                </div>
              </section>
            </Widget>
            {(db.clock || studio) && (
              <Widget
                {...{
                  i: 1,
                  l,
                  change,
                  editing: studio,
                  selected: chosen,
                  choose,
                }}
              >
                <div className="time">
                  {l.analog ? (
                    <Dial date={time} />
                  ) : (
                    <>
                      <strong>
                        {time.toLocaleTimeString("en-GB", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </strong>
                      <span>
                        {time.toLocaleDateString(ru ? "ru" : "en-GB", {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                        })}
                      </span>
                    </>
                  )}
                  {weather && <span>{weather}</span>}
                </div>
              </Widget>
            )}
            {(l.stats || studio) && (
              <Widget
                {...{
                  i: 2,
                  l,
                  change,
                  editing: studio,
                  selected: chosen,
                  choose,
                }}
              >
                <Meter {...stats} />
              </Widget>
            )}
            {studio && (
              <Studio
                l={draft}
                {...{ change, tr, i: chosen, choose }}
                done={() => {
                  save({ layout: draft });
                  design(false);
                }}
              />
            )}
            <div className="bottom">
              <button
                title="VANTA Studio"
                onClick={() => {
                  change(db.layout);
                  design(true);
                }}
              >
                <Palette />
              </button>
              <button onClick={() => openPanel("settings")}>
                <SlidersHorizontal />
              </button>
            </div>
          </>
        )}
        {focus && !!bar && (
          <div className="cover" onMouseDown={() => field.current?.blur()}>
            <div className="suggest" onMouseDown={(e) => e.preventDefault()}>
              {calc(bar) && (
                <button onClick={() => input(calc(bar))}>= {calc(bar)}</button>
              )}
              <button onClick={() => go(bar)}>
                <Search />
                {db.engine} · <span>{bar || search}</span>
              </button>
              {suggestions.map((x, i) => (
                <button
                  key={i}
                  onClick={() => ("id" in x ? select(Number(x.id)) : go(x.url))}
                >
                  <Globe />
                  <span>
                    {x.title}　{x.url}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        {hover !== 0 && !tab.url && preview && !ctx && !panel && !focus && (
          <div className="peek">
            <img className="thumb" src={preview} />
          </div>
        )}
        {ctx && (
          <div className="cover" onClick={() => menu(0)}>
            <div className="context">
              {preview && <img className="thumb" src={preview} />}
              <b>{ctx.title || start}</b>
              <button onClick={() => patch(ctx.id, { pin: !ctx.pin })}>
                <Pin />
                {ctx.pin ? tr("Открепить", "Unpin") : tr("Закрепить", "Pin")}
              </button>
              {ctx.url && (
                <button onClick={() => mute(ctx)}>
                  <Volume2 />
                  {ctx.mute
                    ? tr("Включить звук", "Unmute")
                    : tr("Выключить звук", "Mute")}
                </button>
              )}
              <div className="swatches">
                {["#555", "#ac94ff", "#6ddcbb", "#fda875"].map((color, i) => (
                  <button
                    key={i}
                    style={{ background: color }}
                    onClick={() => patch(ctx.id, { group: i })}
                  />
                ))}
              </div>
              <input
                className="folder"
                value={ctx.folder || ""}
                maxLength={24}
                placeholder={tr("Имя группы", "Group name")}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => patch(ctx.id, { folder: e.target.value })}
              />
              <button onClick={() => create(ctx.url)}>
                {tr("Дублировать", "Duplicate")}
              </button>
              <button disabled={!closed.current.length} onClick={reopen}>
                {tr("Вернуть закрытую", "Reopen closed tab")}
              </button>
              <button
                onClick={() =>
                  batch(rows.slice(0, rows.indexOf(ctx)).filter((x) => !x.pin))
                }
              >
                {tr("Закрыть слева", "Close to left")}
              </button>
              <button
                onClick={() =>
                  batch(rows.slice(rows.indexOf(ctx) + 1).filter((x) => !x.pin))
                }
              >
                {tr("Закрыть справа", "Close to right")}
              </button>
              <button onClick={() => close(ctx.id)}>
                {tr("Закрыть", "Close")}
              </button>
            </div>
          </div>
        )}
        {panel && (
          <article key={panel}>
            <div className="head">
              <h1>{names[panel]}</h1>
              <button onClick={() => pane("")}>
                <X />
              </button>
            </div>
            {panel === "tools" && (
              <>
                <div className="tiles">
                  <button
                    onClick={() => {
                      pane("");
                      setTimeout(() => send("snip"), 380);
                    }}
                  >
                    <ScanLine />
                    {tr("Снимок области", "Capture region")}
                  </button>
                  <button
                    disabled={!tab.url}
                    onClick={() => {
                      pane("");
                      setTimeout(() => send("print", { id }), 220);
                    }}
                  >
                    <Printer />
                    {tr("Печать / PDF", "Print / PDF")}
                  </button>
                  <button disabled={!tab.url} onClick={() => code(!qr)}>
                    <QrCode />
                    QR
                  </button>
                  <button
                    disabled={!tab.url}
                    onClick={() => {
                      read("");
                      send("reader", { id });
                      pane("reader");
                    }}
                  >
                    <BookOpen />
                    {names.reader}
                  </button>
                  <button
                    disabled={!tab.url}
                    onClick={() => {
                      translate("");
                      send("selection", { id });
                      pane("translate");
                    }}
                  >
                    <Languages />
                    {tr("Перевести выделенное", "Translate selection")}
                  </button>
                  <button
                    onClick={() => {
                      pane("");
                      send("full");
                    }}
                  >
                    <Maximize2 />
                    F11
                  </button>
                </div>
                {qr && (
                  <div className="qr">
                    <QR url={tab.url} />
                    <p>{hostname(tab.url)}</p>
                  </div>
                )}
                <h2>{tr("Импорт закладок", "Import bookmarks")}</h2>
                <p>Chrome · Edge · Firefox — HTML / JSON / Bookmarks</p>
                <input
                  type="file"
                  onChange={async (e) => {
                    try {
                      const items = await bookmarks(e.target.files![0]);
                      if (!items.length) throw Error();
                      const added = items.filter(
                        (x) => !last.current.stars.some((y) => y.url === x.url),
                      );
                      save({ stars: [...last.current.stars, ...added] });
                      message("★ +" + added.length);
                    } catch {
                      message(tr("Нет закладок", "No bookmarks found"));
                    }
                  }}
                />
              </>
            )}
            {panel === "reader" && (
              <div className="reader">
                <small>{hostname(tab.url)}</small>
                <h2>{tab.title}</h2>
                {reading || tr("Нет текста", "No text")}
              </div>
            )}
            {panel === "media" && (
              <>
                <Meter {...stats} />
                {current && (
                  <div className="album">
                    {(current.track?.png ||
                      current.icon ||
                      previews[current.id]) && (
                      <img
                        src={
                          current.track?.png ||
                          previews[current.id] ||
                          current.icon
                        }
                      />
                    )}
                    <span>
                      {current.track?.title || current.title}
                      <small>
                        {current.track?.artist || hostname(current.url)}
                      </small>
                    </span>
                    <button onClick={() => send("media", { id: current.id })}>
                      {current.playing ? <Pause /> : <Play />}
                    </button>
                  </div>
                )}
              </>
            )}
            {panel === "settings" && (
              <>
                <label>
                  {tr("Язык", "Language")}
                  <select
                    value={db.lang}
                    onChange={(e) => save({ lang: e.target.value })}
                  >
                    <option value="ru">Русский</option>
                    <option value="en">English</option>
                  </select>
                </label>
                <label>
                  {tr("Поиск", "Search")}
                  <select
                    value={db.engine}
                    onChange={(e) =>
                      save({ engine: e.target.value as Data["engine"] })
                    }
                  >
                    {Object.keys(engines).map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {tr("Тема", "Theme")}
                  <select
                    value={db.theme}
                    onChange={(e) => save({ theme: e.target.value })}
                  >
                    <option value="dark">Graphite</option>
                    <option value="oled">OLED</option>
                    <option value="light">Pearl</option>
                  </select>
                </label>
                <label>
                  {tr("Акцент", "Accent")}
                  <input
                    type="color"
                    value={db.accent}
                    onChange={(e) => save({ accent: e.target.value })}
                  />
                </label>
                {(["radius", "dim", "blur"] as const).map((k, i) => (
                  <label key={k}>
                    {
                      [
                        tr("Скругление", "Corners"),
                        tr("Затемнение", "Dim"),
                        tr("Размытие", "Blur"),
                      ][i]
                    }
                    <input
                      type="range"
                      min="0"
                      max={i === 1 ? 85 : 24}
                      value={db[k]}
                      onChange={(e) => save({ [k]: +e.target.value })}
                    />
                  </label>
                ))}
                <label>
                  Nexus Wallpaper Engine
                  <select
                    value={db.tone}
                    onChange={(e) => {
                      bg();
                      void wallpaper(null).catch(() =>
                        message("Studio · Error"),
                      );
                      save({ tone: +e.target.value, daily: false });
                    }}
                  >
                    {["VANTA", ...landscapes].map((x, i) => (
                      <option value={i} key={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {tr("Локальное фото или видео", "Local photo or video")}
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={(e) => {
                      let f = e.target.files?.[0];
                      if (f) {
                        bg(f);
                        wallpaper(f).catch(() =>
                          message(
                            tr(
                              "Не удалось сохранить фон",
                              "Could not save background",
                            ),
                          ),
                        );
                      }
                    }}
                  />
                </label>
                <button
                  onClick={() => {
                    bg();
                    wallpaper(null).catch(() => message("Studio · Error"));
                  }}
                >
                  {tr("Убрать свой фон", "Remove custom wallpaper")}
                </button>
                {flag("daily", tr("Менять обои ежедневно", "Daily wallpaper"))}
                {flag("clock", tr("Часы", "Clock"))}
                <label>
                  {tr("Город для погоды · wttr.in", "Weather city · wttr.in")}
                  <input
                    defaultValue={db.region}
                    placeholder="London"
                    onBlur={(e) => {
                      let city = e.target.value.trim();
                      save({ region: city });
                      forecast("");
                      if (city) send("weather", { city });
                    }}
                  />
                </label>
                <label>
                  {tr("Материал окна", "Window backdrop")}
                  <select
                    value={db.glass}
                    onChange={(e) => save({ glass: +e.target.value })}
                  >
                    <option value="1">{tr("Сплошной", "Solid")}</option>
                    <option value="2">Mica</option>
                    <option value="3">Acrylic</option>
                  </select>
                </label>
                {flag(
                  "adaptive",
                  tr("Цвет сайта из иконки", "Site accent from favicon"),
                )}
                <h2>{tr("Панель инструментов", "Toolbar")}</h2>
                <div className="chips">
                  {[
                    "privacy",
                    "translate",
                    "downloads",
                    "media",
                    "split",
                    "boost",
                  ].map((k) => (
                    <button
                      key={k}
                      className={db.hidden.includes(k) ? "" : "on"}
                      onClick={() =>
                        save({
                          hidden: db.hidden.includes(k)
                            ? db.hidden.filter((y) => y !== k)
                            : [...db.hidden, k],
                        })
                      }
                    >
                      {names[k]}
                    </button>
                  ))}
                </div>
                <label>
                  {tr("Лимит загруженных вкладок", "Loaded tab target")}
                  <select
                    value={db.limit}
                    onChange={(e) => save({ limit: +e.target.value })}
                  >
                    {[0, 4, 8, 12, 20].map((v) => (
                      <option key={v} value={v}>
                        {v || tr("Без лимита", "Off")}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  {tr(
                    "Выгрузка перезагрузит сайт при возврате. Несохранённые данные могут пропасть. Активные, закреплённые и звучащие вкладки остаются.",
                    "Unloaded pages reload when revisited. Unsaved edits can be lost. Active, pinned and audible pages stay loaded.",
                  )}
                </p>
                <button onClick={() => send("default")}>
                  {tr(
                    "Браузер по умолчанию в Windows",
                    "Default apps in Windows",
                  )}
                </button>
                {flag("restore", tr("Восстанавливать вкладки", "Restore tabs"))}
                {flag(
                  "updates",
                  tr(
                    "Проверять обновления при запуске",
                    "Check for updates at launch",
                  ),
                )}
                <button
                  onClick={() => {
                    if (
                      confirm(
                        tr(
                          "Проверить и открыть установщик новой стабильной версии с GitHub?",
                          "Check GitHub and open the installer if a newer stable build is available?",
                        ),
                      )
                    ) {
                      send("update");
                      message(tr("Проверка…", "Checking…"));
                    }
                  }}
                >
                  {tr("Обновить VANTA", "Update VANTA")}
                </button>
                <button
                  onClick={() =>
                    create("https://github.com/aqsyloo/Vanta/releases")
                  }
                >
                  VANTA 0.3.0　{version || "GitHub Releases"} <ArrowRight />
                </button>
              </>
            )}
            {panel === "privacy" && (
              <>
                <p>
                  {tr("Заблокировано запросов", "Requests blocked")} · {count}
                </p>
                {flag(
                  "block",
                  tr(
                    "Блокировать известные рекламные домены",
                    "Block known advertising domains",
                  ),
                )}
                {flag(
                  "popups",
                  tr("Блокировать всплывающие окна", "Block pop-ups"),
                )}
                {flag(
                  "filters",
                  tr(
                    "Обновлять списки доменов ежедневно",
                    "Refresh domain lists daily",
                  ),
                )}
                <label>
                  EasyList + EasyPrivacy · {filters.count}{" "}
                  {filters.failed ? "⚠" : ""}
                  <button
                    onClick={() => {
                      send("filters", { update: true, force: true });
                      message(tr("Загрузка…", "Refreshing…"));
                    }}
                  >
                    {tr("Обновить", "Refresh")}
                  </button>
                </label>
                {origin && (
                  <>
                    <h2>{origin}</h2>
                    <p>
                      {tr("Заблокировано на странице", "Blocked on page")} ·{" "}
                      {tab.hits || 0}
                    </p>
                    <label>
                      {tr("Разрешить рекламу и окна", "Allow ads and pop-ups")}
                      <input
                        type="checkbox"
                        checked={db.allow.includes(origin)}
                        onChange={() => site("allow")}
                      />
                    </label>
                    <label>
                      {tr(
                        "Запретить новые разрешения",
                        "Deny new permission requests",
                      )}
                      <input
                        type="checkbox"
                        checked={db.denySites.includes(origin)}
                        onChange={() => site("denySites")}
                      />
                    </label>
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            tr(
                              "Удалить доступные странице cookie?",
                              "Delete cookies available to this URL?",
                            ),
                          )
                        )
                          send("cookies", { id });
                      }}
                    >
                      {tr("Удалить cookie сайта", "Remove site cookies")}
                    </button>
                  </>
                )}
                {flag(
                  "deny",
                  tr(
                    "Запрещать новые запросы разрешений",
                    "Deny new permission requests",
                  ),
                )}
                {flag(
                  "clear",
                  tr(
                    "Очищать историю VANTA при выходе",
                    "Clear VANTA history on exit",
                  ),
                )}
                <button onClick={() => create("", 3)}>
                  <EyeOff />
                  {spaces[3]}
                </button>
                <button
                  disabled={!tab.url}
                  onClick={() => {
                    if (
                      confirm(
                        tr(
                          "Удалить все данные сайтов в этом пространстве и всю историю VANTA?",
                          "Clear all site data in this space and all VANTA history?",
                        ),
                      )
                    )
                      send("clear", { id });
                  }}
                >
                  {tr(
                    "Удалить данные профиля и историю",
                    "Clear profile data and history",
                  )}
                </button>
                <p>
                  {tr(
                    "Для очистки откройте сайт в нужном пространстве.",
                    "Open a site in the selected space to clear its data.",
                  )}
                </p>
              </>
            )}
            {panel === "boost" && (
              <>
                <div className="tools">
                  <button onClick={() => send("nexus")}>
                    {tr("Открыть Nexus", "Launch Nexus")}
                  </button>
                  <button
                    disabled={!tab.url}
                    onClick={() => send("tasks", { id })}
                  >
                    {tr("Процессы WebView2", "WebView2 tasks")}
                  </button>
                </div>
                <label>
                  {tr("Игровой режим", "Gaming mode")}
                  <input
                    type="checkbox"
                    checked={boost}
                    onChange={() => turbo(!boost)}
                  />
                </label>
                {flag(
                  "auto",
                  tr(
                    "Автоматически при полноэкранном приложении",
                    "Activate for fullscreen apps",
                  ),
                )}
                {flag(
                  "sleep",
                  tr("Усыплять скрытые вкладки", "Suspend hidden tabs"),
                )}
                <p>
                  {fast ? "● ON" : "○ OFF"} ·{" "}
                  {tr(
                    "Режим запрашивает приостановку фоновых вкладок и останавливает живые обои.",
                    "Requests suspension for background tabs and pauses live wallpaper.",
                  )}
                </p>
              </>
            )}
            {panel === "site" && (
              <>
                <h2>{hostname(tab.url) || "VANTA"}</h2>
                <p>{tab.url.split(":")[0].toUpperCase()}</p>
                <button onClick={() => openPanel("privacy")}>
                  {names.privacy}
                </button>
              </>
            )}
            {panel === "downloads" && (
              <>
                {progress && progress.id === id && (
                  <div>
                    <b>{progress.name}</b>
                    <p>
                      {(progress.speed / 1048576).toFixed(1)} MB/s ·{" "}
                      {progress.total > 0
                        ? Math.ceil(
                            (progress.total - progress.done) /
                              Math.max(progress.speed, 1),
                          ) + " s"
                        : "…"}
                    </p>
                    <progress
                      value={progress.done}
                      max={
                        progress.total > 0 ? progress.total : progress.done + 1
                      }
                    />
                  </div>
                )}
                <p>
                  {tr(
                    "Откройте эту панель на вкладке с загрузкой. Пауза и продолжение доступны в окне WebView2.",
                    "Open this panel from the downloading tab. WebView2 provides pause and resume controls.",
                  )}
                </p>
                <div className="tools">
                  <input
                    placeholder={tr("Путь к папке", "Folder path")}
                    value={folder}
                    onChange={(e) => path(e.target.value)}
                  />
                  <button
                    disabled={!folder || !tab.url}
                    onClick={() => send("folder", { id, path: folder })}
                  >
                    {tr("Выбрать папку", "Use folder")}
                  </button>
                </div>
                <button
                  disabled={!tab.url}
                  onClick={() => {
                    pane("");
                    setTimeout(() => send("downloads", { id }), 180);
                  }}
                >
                  {tr("Открыть загрузки WebView2", "Open WebView2 downloads")}
                </button>
                {db.files.map((x, i) => (
                  <label key={i}>{x}</label>
                ))}
                <button onClick={() => save({ files: [] })}>
                  {tr("Очистить список", "Clear list")}
                </button>
              </>
            )}
            {panel === "translate" && (
              <>
                <p>
                  {tr(
                    "Google Translate получит текст или адрес только после нажатия кнопки.",
                    "Google Translate receives the text or URL only when you press a button.",
                  )}
                </p>
                <textarea
                  value={text}
                  onChange={(e) => translate(e.target.value)}
                  maxLength={1500}
                />
                {["ru", "en", "de", "es", "fr", "zh-CN"].map((lang) => (
                  <label key={lang}>
                    {lang.toUpperCase()}
                    <button
                      disabled={!text.trim() && !tab.url}
                      onClick={() => {
                        let s = text.trim()
                          ? "https://translate.google.com/?sl=auto&tl=" +
                            lang +
                            "&text=" +
                            encodeURIComponent(text.trim()) +
                            "&op=translate"
                          : "https://translate.google.com/translate?sl=auto&tl=" +
                            lang +
                            "&u=" +
                            encodeURIComponent(tab.url);
                        translate("");
                        create(s);
                      }}
                    >
                      {text.trim()
                        ? tr("Перевести текст", "Translate text")
                        : tr("Перевести сайт", "Translate page")}
                      <ArrowRight />
                    </button>
                  </label>
                ))}
              </>
            )}
            {["tabs", "split", "media"].includes(panel) && (
              <>
                {panel === "tabs" && (
                  <div className="tools">
                    {spaces.map((s, i) => (
                      <button
                        key={i}
                        className={space === i ? "on" : ""}
                        onClick={() => {
                          let x = tabs.find((x) => x.space === i);
                          x ? select(x.id) : create("", i);
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
                {panel === "tabs" && (
                  <>
                    <div className="chips">
                      <button
                        onClick={() =>
                          markTabs(picked.length ? [] : rows.map((x) => x.id))
                        }
                      >
                        {picked.length
                          ? tr("Снять выбор", "Deselect")
                          : tr("Выбрать все", "Select all")}
                      </button>
                      <button
                        onClick={() => {
                          let seen = new Set<string>();
                          batch(
                            [tab, ...rows.filter((x) => x !== tab)].filter(
                              (x) => {
                                if (!x.url) return false;
                                if (seen.has(x.url)) return !x.pin;
                                seen.add(x.url);
                                return false;
                              },
                            ),
                          );
                        }}
                      >
                        {tr("Убрать дубликаты", "Remove duplicates")}
                      </button>
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              tr(
                                "Несохранённые данные могут пропасть. Выгрузить фоновые вкладки?",
                                "Unload background tabs? Unsaved edits can be lost.",
                              ),
                            )
                          )
                            discard(
                              rows.filter(
                                (x) => !picked.length || picked.includes(x.id),
                              ),
                            );
                        }}
                      >
                        {tr("Выгрузить", "Unload")}
                      </button>
                      {!!picked.length && (
                        <button
                          onClick={() =>
                            batch(rows.filter((x) => picked.includes(x.id)))
                          }
                        >
                          {tr("Закрыть", "Close")} · {picked.length}
                        </button>
                      )}
                    </div>
                    <div className="tools">
                      <input
                        placeholder={tr(
                          "Имя группы или набора",
                          "Folder or set name",
                        )}
                        maxLength={24}
                        value={name}
                        onChange={(e) => rename(e.target.value)}
                      />
                      <button
                        disabled={!picked.length}
                        onClick={() => {
                          update((t) =>
                            t.map((x) =>
                              picked.includes(x.id)
                                ? { ...x, folder: name.trim() }
                                : x,
                            ),
                          );
                          markTabs([]);
                        }}
                      >
                        <Folder />
                        {tr("Группа", "Group")}
                      </button>
                      {!privateTab && (
                        <button
                          disabled={
                            !name.trim() ||
                            !rows.some(
                              (x) =>
                                x.url &&
                                (!picked.length || picked.includes(x.id)),
                            )
                          }
                          onClick={() => {
                            save({
                              sets: [
                                {
                                  space,
                                  name: name.trim(),
                                  items: rows
                                    .filter(
                                      (x) =>
                                        x.url &&
                                        (!picked.length ||
                                          picked.includes(x.id)),
                                    )
                                    .map(
                                      ({
                                        url,
                                        title,
                                        folder,
                                        pin,
                                        group,
                                        id,
                                        space,
                                      }) => ({
                                        id,
                                        space,
                                        url,
                                        title,
                                        folder,
                                        pin,
                                        group,
                                      }),
                                    ),
                                },
                                ...db.sets,
                              ].slice(0, 20),
                            });
                            rename("");
                          }}
                        >
                          {tr("Сохранить набор", "Save set")}
                        </button>
                      )}
                    </div>
                    <div className="chips">
                      {db.sets
                        .filter((s) => s.space === space)
                        .map((s, i) => (
                          <div className="tools" key={i}>
                            <button
                              onClick={() => {
                                let next = s.items.map((x) => ({
                                  ...x,
                                  id: ++counter.current,
                                  pending: true,
                                }));
                                update((t) => [...t, ...next]);
                                select(next[0].id);
                              }}
                            >
                              <Layers />
                              {s.name} · {s.items.length}
                            </button>
                            <button
                              onClick={() =>
                                save({ sets: db.sets.filter((y) => s !== y) })
                              }
                            >
                              <X />
                            </button>
                          </div>
                        ))}
                    </div>
                    <div className="chips">
                      {Array.from(
                        new Set(
                          rows
                            .map((x) => x.folder)
                            .filter((f): f is string => !!f),
                        ),
                      ).map((f) => (
                        <button
                          key={f}
                          onClick={() =>
                            fold(
                              folded.includes(space + f)
                                ? folded.filter((k) => k !== space + f)
                                : [...folded, space + f],
                            )
                          }
                        >
                          <Folder />
                          {f}
                          {folded.includes(space + f) ? (
                            <ChevronRight />
                          ) : (
                            <ChevronDown />
                          )}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {panel === "split" && (
                  <>
                    {!!second && (
                      <div className="tools">
                        <button
                          onClick={() => {
                            pair(0);
                            pane("");
                          }}
                        >
                          {tr("Один сайт", "Exit split")}
                        </button>
                        <button
                          onClick={() => {
                            pick(second);
                            pair(id);
                            pane("");
                          }}
                        >
                          {tr("Поменять местами", "Swap sides")}
                        </button>
                        {!privateTab && (
                          <button
                            onClick={() => {
                              save({
                                pairs: [
                                  {
                                    a: tab.url,
                                    b: tabs.find((x) => x.id === second)!.url,
                                    r: ratio,
                                    space,
                                  },
                                  ...db.pairs,
                                ].slice(0, 12),
                              });
                              pane("");
                            }}
                          >
                            {tr("Сохранить пару", "Save pair")}
                          </button>
                        )}
                      </div>
                    )}
                    {db.pairs
                      .filter((v) => v.space === space)
                      .map((v, i) => (
                        <div className="entry" key={i}>
                          <button onClick={() => recall(v.a, v.b, v.r)}>
                            {hostname(v.a)} + {hostname(v.b)}
                          </button>
                          <button
                            onClick={() =>
                              save({ pairs: db.pairs.filter((y) => y !== v) })
                            }
                          >
                            <X />
                          </button>
                        </div>
                      ))}
                    <label>
                      {tr("Ширина", "Width")}
                      <input
                        type="range"
                        min="28"
                        max="72"
                        value={ratio * 100}
                        onChange={(e) => divide(+e.target.value / 100)}
                      />
                    </label>
                    <p>
                      {tr(
                        "Откройте два сайта в одном пространстве и выберите второй.",
                        "Open two sites in one space and choose the second.",
                      )}
                    </p>
                  </>
                )}
                {panel === "tabs" && (
                  <div className="tools">
                    <input
                      placeholder={search}
                      value={query}
                      onChange={(e) => filter(e.target.value)}
                    />
                    <button onClick={reopen}>Ctrl Shift T</button>
                  </div>
                )}
                {rows
                  .filter((x) =>
                    panel === "split"
                      ? x.id !== id && x.url && tab.url
                      : panel === "media"
                        ? x.url && !x.pending
                        : (!x.folder ||
                            !folded.includes(space + x.folder) ||
                            !!query) &&
                          (x.title + x.url + (x.folder || ""))
                            .toLowerCase()
                            .includes(query.toLowerCase()),
                  )
                  .map((x) => (
                    <div className="entry" key={x.id}>
                      {panel === "tabs" && (
                        <input
                          type="checkbox"
                          checked={picked.includes(x.id)}
                          onChange={() =>
                            markTabs(
                              picked.includes(x.id)
                                ? picked.filter((y) => y !== x.id)
                                : [...picked, x.id],
                            )
                          }
                        />
                      )}
                      {panel === "tabs" && x.folder && (
                        <small>{x.folder}</small>
                      )}
                      {x.pending && <small>zZ</small>}
                      {x.playing && <AudioLines />}
                      <button
                        onClick={() => {
                          if (panel === "split") {
                            pair(x.id);
                            pane("");
                          } else select(x.id);
                        }}
                      >
                        {x.icon ? <img width={22} src={x.icon} /> : <Globe />}
                        <span>
                          {(panel === "media" && x.track?.title) ||
                            x.title ||
                            start}
                          <small>
                            {(panel === "media" && x.track?.artist) || x.url}
                          </small>
                        </span>
                      </button>
                      {panel === "media" && (
                        <>
                          <button onClick={() => mute(x)}>
                            {x.mute ? <VolumeX /> : <Volume2 />}
                          </button>
                          <button onClick={() => send("media", { id: x.id })}>
                            <Play />
                          </button>
                          <button
                            title="Picture in Picture"
                            onClick={() =>
                              send("media", { id: x.id, action: "pip" })
                            }
                          >
                            <PictureInPicture />
                          </button>
                          <input
                            type="range"
                            onChange={(e) =>
                              send("media", {
                                id: x.id,
                                action: "volume",
                                volume: +e.target.value / 100,
                              })
                            }
                            defaultValue={100}
                          />
                        </>
                      )}
                    </div>
                  ))}
              </>
            )}
            {(panel === "stars" || panel === "log") && (
              <Library
                key={panel}
                items={panel === "stars" ? db.stars : db.log}
                tr={tr}
                open={go}
                remove={(url) =>
                  panel === "stars"
                    ? save({ stars: db.stars.filter((x) => x.url !== url) })
                    : save({ log: db.log.filter((x) => x.url !== url) })
                }
                clear={
                  panel === "log"
                    ? () => {
                        save({ log: [] });
                        closed.current = [];
                      }
                    : undefined
                }
              />
            )}
          </article>
        )}
      </main>
      {warning && <div className="toast">{warning}</div>}
      {["n", "s", "e", "w", "ne", "nw", "se", "sw"].map((dir) => (
        <div
          key={dir}
          className={"edge " + dir}
          style={{ cursor: dir + "-resize" }}
          onMouseDown={() => send("resize", { dir })}
        />
      ))}
    </div>
  );
}

function Library({
  items,
  tr,
  open,
  remove,
  clear,
}: {
  items: Entry[];
  tr: (a: string, b: string) => string;
  open: (s: string) => void;
  remove: (s: string) => void;
  clear?: () => void;
}) {
  const [q, filter] = useState(""),
    [sure, ask] = useState(false);
  return (
    <>
      <div className="tools">
        <input
          placeholder={tr("Найти", "Filter")}
          value={q}
          onChange={(e) => filter(e.target.value)}
        />
        {clear && items.length > 0 && (
          <button onClick={() => (sure ? clear() : ask(true))}>
            {sure ? tr("Подтвердить", "Confirm") : tr("Очистить", "Clear")}
          </button>
        )}
      </div>
      {!items.length && <p>{tr("Пока пусто", "Nothing here yet")}</p>}
      {items
        .filter((x) =>
          (x.title + " " + x.url).toLowerCase().includes(q.toLowerCase()),
        )
        .map((x) => (
          <div className="entry" key={x.url}>
            <button onClick={() => open(x.url)}>
              <Globe />
              <span>
                {x.title}
                <small>{x.url}</small>
              </span>
            </button>
            {x.time && <small>{new Date(x.time).toLocaleDateString()}</small>}
            <button onClick={() => remove(x.url)}>
              <Trash2 />
            </button>
          </div>
        ))}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
