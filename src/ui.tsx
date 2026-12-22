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
  const spaces = [
    tr("Личное", "Personal"),
    tr("Работа", "Work"),
    tr("Игры", "Gaming"),
    tr("Инкогнито", "Private"),
  ];
  const rows = tabs
    .filter((x) => x.space === space)
    .sort((a, b) => Number(!!b.pin) - Number(!!a.pin));
  const start = tr("Новая вкладка", "New tab"),
    favorite = db.stars.some((x) => x.url === tab.url),
    search = tr("Поиск или адрес сайта", "Search or enter an address");
  const names: Record<string, string> = {
    stars: tr("Закладки", "Bookmarks"),
    log: tr("История", "History"),
    settings: tr("Настройки", "Settings"),
    tabs: tr("Все вкладки", "All tabs"),
    media: tr("Медиа", "Media"),
    privacy: tr("Защита", "Protection"),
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
    pane(q === panel ? "" : q);
    menu(0);
    filter("");
    edit(false);
  }
  function launch(x: Tab) {
    send("go", { id: x.id, url: x.url, space: x.space });
    patch(x.id, { pending: false, busy: true });
  }
  function select(k: number) {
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
    else setTimeout(() => send("focus"), 60);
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
      if (d.updates) send("updates");
      if (d.region) send("weather", { city: d.region });
      init(true);
    }
    if (m.op === "thumbnail" && tabs.some((x) => x.id === m.id))
      thumb((cache) => ({
        ...Object.fromEntries(Object.entries(cache).slice(-12)),
        [m.id]: "data:image/jpeg;base64," + m.data,
      }));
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
          .reduce((n: number, v: string) => n * 1000 + Number(v), 0) > 2000
      )
        message("GitHub · " + m.value);
    }
    if (m.op === "blocked") blocks((n) => n + 1);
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
    if (m.op === "popup" && (m.id === id || m.id === second)) create(m.url);
    if (m.op === "error" && m.id)
      patch(m.id, { busy: false, url: "", title: "" });
    if (m.op === "error")
      message(tr("Действие недоступно", "Action unavailable"));
    if (m.op === "title") patch(m.id, { title: m.title });
    if (m.op === "location" && /^https?:/.test(m.url)) {
      if (m.busy === false)
        setTimeout(() => send("preview", { id: m.id }), 300);
      patch(m.id, {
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
    <button className={panel === q ? "on" : ""} title={names[q]} onClick={fn}>
      {ico}
    </button>
  );
  const flag = (
    k:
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
      className={"app " + db.theme}
      style={
        {
          "--accent": db.accent,
          "--r": db.radius + "px",
        } as React.CSSProperties
      }
      onKeyDown={(e) => {
        if (e.key === "Escape") {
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
          onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}
        >
          {rows.map((x) => (
            <div
              key={x.id}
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
              onMouseEnter={() => {
                if (x.url && !x.pending) {
                  over(x.id);
                  send("preview", { id: x.id });
                }
              }}
              onMouseLeave={() => over(0)}
              onDragStart={() => (drag.current = x.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                let v = rows.find((y) => y.id === drag.current);
                if (!v || v === x) return;
                let ts = tabs.filter((y) => y !== v);
                ts.splice(tabs.indexOf(x), 0, { ...v, pin: x.pin });
                update(ts);
              }}
              onClick={() => select(x.id)}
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
        {action("tabs", <Layers />)}
      </header>
      <main>
        {!panel && !tab.url && (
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
                  paused={fast}
                />
              )}
            </div>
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
                    onDragStart={() => (drag.current = i)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      let a = drag.current;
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
            <div className="bottom">
              {db.clock && (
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
              <button onClick={() => close(ctx.id)}>
                {tr("Закрыть", "Close")}
              </button>
            </div>
          </div>
        )}
        {panel && (
          <article>
            <div className="head">
              <h1>{names[panel]}</h1>
              <button onClick={() => pane("")}>
                <X />
              </button>
            </div>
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
                      media("");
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
                  {tr(
                    "Фото или видео до перезапуска",
                    "Photo or video for this session",
                  )}
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={(e) => {
                      let f = e.target.files?.[0];
                      if (f)
                        media(
                          (f.type.startsWith("video") ? "video" : "") +
                            URL.createObjectURL(f),
                        );
                    }}
                  />
                </label>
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
                  VANTA 0.2.0　{version || "GitHub Releases"} <ArrowRight />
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
                        : (x.title + x.url + (x.folder || ""))
                            .toLowerCase()
                            .includes(query.toLowerCase()),
                  )
                  .map((x) => (
                    <div className="entry" key={x.id}>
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
                          {x.title || start}
                          <small>{x.url}</small>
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
