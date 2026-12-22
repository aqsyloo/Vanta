import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  PanelLeft,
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
import { Sky } from "./sky";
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
  id: number;
  busy?: boolean;
  back?: boolean;
  next?: boolean;
};
type Data = {
  lang: string;
  tone: number;
  engine: keyof typeof engines;
  stars: Entry[];
  log: Entry[];
};
const defaults: Data = {
  lang: navigator.language.startsWith("ru") ? "ru" : "en",
  tone: 0,
  engine: "DuckDuckGo",
  stars: [],
  log: [],
};
const blank = (id: number): Tab => ({ id, title: "", url: "" });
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
function App() {
  const [db, set] = useState<Data>(defaults),
    [tabs, update] = useState<Tab[]>([blank(1)]),
    [id, pick] = useState(1),
    [panel, pane] = useState(""),
    [bar, input] = useState(""),
    [time, clock] = useState(new Date()),
    [warning, warn] = useState("");
  const counter = useRef(1),
    field = useRef<HTMLInputElement>(null),
    editing = useRef(false);
  const tab = tabs.find((x) => x.id === id)!,
    ru = db.lang === "ru",
    tr = (a: string, b: string) => (ru ? a : b);
  const start = tr("Новая вкладка", "New tab"),
    favorite = db.stars.some((s) => s.url === tab.url);
  const last = useRef(db);
  function save(change: Partial<Data>) {
    const data = { ...last.current, ...change };
    last.current = data;
    set(data);
    send("save", { data });
  }
  function show(k: number) {
    send("show", { id: k });
  }
  useEffect(() => {
    document
      .querySelector(".row.on")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    show(panel || !tab.url ? 0 : id);
  }, [id, panel, !!tab.url]);
  useEffect(() => {
    if (!editing.current) input(tab.url);
  }, [id, tab.url]);
  useEffect(() => {
    const timer = setInterval(() => clock(new Date()), 10000);
    send("ready");
    return () => clearInterval(timer);
  }, []);
  function message(s: string) {
    warn(s);
    setTimeout(() => warn(""), 3200);
  }
  function select(k: number) {
    editing.current = false;
    field.current?.blur();
    pick(k);
    pane("");
    input(tabs.find((v) => v.id === k)?.url || "");
  }
  function create(s = "") {
    let k = ++counter.current;
    update((ts) => [...ts, blank(k)]);
    select(k);
    if (s) go(s, k);
    else setTimeout(() => send("focus"), 60);
  }
  function close(k: number) {
    const rows = tabs.filter((x) => x.id !== k);
    send("drop", { id: k });
    if (!rows.length) {
      let j = ++counter.current;
      update([blank(j)]);
      select(j);
    } else {
      update(rows);
      if (id === k)
        select(rows[Math.max(0, tabs.findIndex((x) => x.id === k) - 1)].id);
    }
  }
  function go(s: string, k = id) {
    let url = destination(s, db.engine);
    if (!url) {
      message(
        tr("Введите адрес HTTP или HTTPS", "Enter an HTTP or HTTPS address"),
      );
      return;
    }
    field.current?.blur();
    editing.current = false;
    input(url);
    pane("");
    update((ts) =>
      ts.map((x) =>
        x.id === k ? { ...x, url, busy: true, title: hostname(url) } : x,
      ),
    );
    send("go", { id: k, url });
    show(k);
  }
  function toggle() {
    if (!tab.url) return;
    save({
      stars: favorite
        ? db.stars.filter((x) => x.url !== tab.url)
        : [{ url: tab.url, title: tab.title }, ...db.stars],
    });
  }
  function key(key: number, shift = false) {
    if (key === 84) create();
    if (key === 87) close(id);
    if (key === 76 || key === 75) send("focus");
    if (key === 68) toggle();
    if (key === 72) pane("log");
    if (key === 82 && tab.url) send("reload", { id });
    if (key === 9)
      select(
        tabs[(tabs.indexOf(tab) + (shift ? -1 : 1) + tabs.length) % tabs.length]
          .id,
      );
    if (key >= 49 && key <= 57)
      select(tabs[key === 57 ? tabs.length - 1 : key - 49]?.id || id);
  }
  (window as any).receive = (m: any) => {
    if (m.op === "init" && m.data) {
      last.current = { ...defaults, ...m.data };
      set(last.current);
    }
    if (m.op === "key") key(m.key, m.shift);
    if (m.op === "select") {
      field.current?.focus();
      field.current?.select();
    }
    if (m.op === "popup" && m.id === id) create(m.url);
    if (m.op === "error")
      message(tr("Не удалось выполнить действие", "Action failed"));
    if (m.op === "title" || m.op === "location") {
      const patch: Partial<Tab> =
        m.op === "title"
          ? { title: m.title }
          : { url: m.url, back: m.back, next: m.next };
      if (m.op === "location" && !/^https?:\/\//.test(m.url)) return;
      if (m.busy !== undefined) patch.busy = m.busy;
      update((ts) => ts.map((x) => (x.id === m.id ? { ...x, ...patch } : x)));
      if (m.busy === false && m.url) {
        let entry = { url: m.url, title: hostname(m.url), time: Date.now() };
        save({
          log: [
            entry,
            ...last.current.log.filter((x) => x.url !== m.url),
          ].slice(0, 200),
        });
      }
    }
  };
  const names = {
    stars: tr("Закладки", "Bookmarks"),
    log: tr("История", "History"),
    settings: tr("Настройки", "Settings"),
  };
  const menu = (key: keyof typeof names, ico: React.ReactNode) => (
    <button
      title={names[key]}
      className={panel === key ? "on" : ""}
      onClick={() => pane(panel === key ? "" : key)}
    >
      {ico}
      <span>{names[key]}</span>
    </button>
  );
  const search = tr("Поиск или адрес сайта", "Search or enter an address");
  const lang = ru ? "ru-RU" : "en-GB";
  return (
    <div
      className="app"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          pane("");
          input(tab.url);
          field.current?.blur();
        }
      }}
    >
      <aside>
        <div className="brand">
          <img width="34" height="34" alt="" src="__MARK__" />
          <strong>VANTA</strong>
        </div>
        <button
          className="new"
          title={start + "  Ctrl+T"}
          onClick={() => create()}
        >
          <Plus />
          <span>{start}</span>
          <kbd>Ctrl T</kbd>
        </button>
        <div className="section">
          {tr("Вкладки", "Tabs")} <b>{tabs.length}</b>
        </div>
        <div
          className="tabs"
          onWheel={(e) => {
            e.currentTarget.scrollLeft += e.deltaY;
          }}
        >
          {tabs.map((x) => (
            <div
              title={x.title || start}
              className={"row " + (x.id === id && !panel ? "on" : "")}
              key={x.id}
              onClick={() => select(x.id)}
              onMouseDown={(e) => {
                if (e.button === 1) close(x.id);
              }}
            >
              {x.busy ? (
                <LoaderCircle className="spin" />
              ) : x.url ? (
                <Globe />
              ) : (
                <House />
              )}
              <span>{x.title || start}</span>
              <button
                aria-label="Close"
                onClick={(e) => {
                  e.stopPropagation();
                  close(x.id);
                }}
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
        <footer>
          {menu("stars", <Star />)}
          {menu("log", <History />)}
          {menu("settings", <Settings />)}
        </footer>
      </aside>
      <header>
        <button
          disabled={!tab.back || !!panel}
          onClick={() => send("back", { id })}
        >
          <ChevronLeft />
        </button>
        <button
          disabled={!tab.next || !!panel}
          onClick={() => send("forward", { id })}
        >
          <ChevronRight />
        </button>
        <button
          disabled={!tab.url || !!panel}
          onClick={() => send(tab.busy ? "stop" : "reload", { id })}
        >
          {tab.busy ? <X /> : <RotateCw />}
        </button>
        <div className="address">
          {tab.url ? <Globe /> : <Search />}
          <input
            aria-label="URL"
            spellCheck={false}
            ref={field}
            placeholder={search}
            value={bar}
            onFocus={(e) => {
              editing.current = true;
              e.target.select();
            }}
            onBlur={() => {
              editing.current = false;
              input(tab.url);
            }}
            onChange={(e) => input(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") go(bar);
            }}
          />
          <button
            disabled={!tab.url}
            title={names.stars + "  Ctrl+D"}
            onClick={toggle}
          >
            <Star fill={favorite ? "#c5b7ff" : "none"} />
          </button>
        </div>
        <button onClick={() => create()} title={start}>
          <Plus />
        </button>
      </header>
      <main>
        {!tab.url && !panel && (
          <>
            <Sky tone={db.tone} />
            <section>
              <div className="clock">
                {time.toLocaleTimeString("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
              <div className="date">
                {time.toLocaleDateString(lang, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </div>
              <div className="search">
                <Search />
                <input
                  placeholder={search}
                  spellCheck={false}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") go(e.currentTarget.value);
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
                  : links.map((x, i) => ({
                      url: "https://" + x,
                      title: labels[i],
                    }))
                ).map((x, i) => (
                  <button key={x.url} title={x.url} onClick={() => go(x.url)}>
                    <i
                      style={{
                        color: [
                          "#fff",
                          "#ff838e",
                          "#c5a6ff",
                          "#ffae79",
                          "#fff",
                          "#90ccff",
                        ][i],
                      }}
                    >
                      {(x.title || hostname(x.url)).slice(0, 1).toUpperCase()}
                    </i>
                    <span>{x.title || hostname(x.url)}</span>
                  </button>
                ))}
              </div>
            </section>
            <button className="custom" onClick={() => pane("settings")}>
              <Settings />
              {tr("Оформление", "Customize")}
            </button>
          </>
        )}
        {panel && (
          <article>
            <div className="head">
              <h1>{names[panel as keyof typeof names]}</h1>
              <button onClick={() => pane("")}>
                <X />
              </button>
            </div>
            {panel === "settings" ? (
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
                  {tr("Поисковая система", "Search engine")}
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
                  {tr("Пейзаж", "Landscape")}
                  <div className="swatches">
                    {["#b59bff", "#50bfcb", "#a1a1ad"].map((x, i) => (
                      <button
                        key={x}
                        style={{ background: x }}
                        onClick={() => save({ tone: i })}
                      >
                        {db.tone === i && <Check />}
                      </button>
                    ))}
                  </div>
                </label>
                <p>VANTA 0.1.0 · Preview · Rust + WebView2</p>
                <p>
                  {tr(
                    "Закладки и 200 последних адресов хранятся на этом компьютере. Очистка истории не удаляет файлы cookie.",
                    "Bookmarks and the last 200 addresses stay on this PC. Clearing history does not remove cookies.",
                  )}
                </p>
                <p>
                  Ctrl+T · {start}　 Ctrl+W · {tr("Закрыть", "Close")}　 Ctrl+L
                  · URL　 Ctrl+D · {names.stars}
                </p>
              </>
            ) : (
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
                clear={panel === "log" ? () => save({ log: [] }) : undefined}
              />
            )}
          </article>
        )}
      </main>
      {warning && <div className="toast">{warning}</div>}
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
