import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Folder,
  Globe,
  Heart,
  History,
  Image,
  Layers,
  Link2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Star,
  Trash2,
  Upload,
  X,
  Music,
  Activity,
  Bell,
  Timer,
  ExternalLink,
  ChevronDown,
  PanelRight,
  Volume2,
} from "lucide-react";
import type { Data, Tab, Entry } from "./ui";
import { calc } from "./home";
import type { Layout } from "./studio";
import type { Desk } from "./obsidian";
export type Tr = (ru: string, en: string) => string;
type Props = { db: Data; save: (d: Partial<Data>) => void; tr: Tr };
type Nav = { go: (url: string) => void };
type Bridge = (op: string, data?: any) => void;
export type Job = {
  limit41?:number;
  cpu?: number;
  pid?: number;
  mb?: number;
  shared?: boolean;
  sleeping?: boolean;
  fault?: string;
};
export type Stash = { text?: string; file?: File; title: string };
export type Visit = Entry & { image?: string };
const style = {
  gradient: true,
  a: "#08090c",
  b: "#34343c",
  angle: 145,
  stars: true,
  parallax: true,
  motion: "rise",
  target: "",
  caption: "",
  favorites: false,
};
export const eclipse = {
  density: "regular",
  customMenus: true,
  sideSites: [] as string[],
  sideNote: "",
  miners: true,
  strict: true,
  wipe: [] as string[],
  awake: [] as string[],
  sleepAfter: 0,
  batterySaver: true,
  focusEnd: 0,
  focusList: [] as string[],
  days: {} as Record<
    string,
    { total: number; mining: number; ads?: number; tracking?: number }
  >,
  designs: [] as {
    title: string;
    layout: Layout;
    style: typeof style;
    desk: Pick<Desk, "links" | "columns">;
    tone: number;
    dim: number;
    blur: number;
  }[],
  captures: [] as {
    name: string;
    when: number;
    tabs: Tab[];
    active: number;
    tiles: number[];
    x: number;
    y: number;
  }[],
  look: style,
};
export function normalize(raw: string) {
  try {
    let u = new URL(
      /^https?:\/\//i.test(raw.trim()) ? raw.trim() : "https://" + raw.trim(),
    );
    if (
      /^https?:$/.test(u.protocol) &&
      u.hostname &&
      !u.username &&
      !u.password &&
      u.href.length <= 4096
    )
      return u.href;
  } catch {}
  return "";
}
export function host(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
export function day(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}
export function matchHost(url: string, hosts: string[]) {
  const h = host(url).replace(/\.$/, "");
  return hosts.some((d) => h === d || h.endsWith("." + d));
}
export function Background({
  look,
  paused,
}: {
  look: typeof style;
  paused: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!,
      c = el.querySelector("canvas")!,
      g = c.getContext("2d")!;
    let frame = 0,
      x = 0,
      y = 0,
      px = 0,
      py = 0;
    const dots = Array.from({ length: 85 }, (_, i) => [
      Math.sin(i * 553) * 0.5 + 0.5,
      Math.cos(i * 181) * 0.5 + 0.5,
      ((i % 7) + 1) / 7,
    ]);
    function move(e: PointerEvent) {
      px = e.clientX / innerWidth - 0.5;
      py = e.clientY / innerHeight - 0.5;
    }
    function size() {
      c.width = el.clientWidth;
      c.height = el.clientHeight;
    }
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let last = 0;
    function paint(t: number) {
      const delta = Math.min(80, t - last);
      last = t;
      const k = 1 - Math.exp(-delta / 145);
      x += (px - x) * k;
      y += (py - y) * k;
      if (look.parallax)
        el.style.transform = "translate3d(" + x * 22 + "px," + y * 16 + "px,0)";
      if (look.stars) {
        g.clearRect(0, 0, c.width, c.height);
        for (const [u, v, z] of dots) {
          let a = u * c.width + Math.sin(z * 12 + t / 6000) * 12,
            b = v * c.height + Math.cos(u * 60 + t / 7200) * 15;
          const d = Math.hypot(
            a - (px + 0.5) * c.width,
            b - (py + 0.5) * c.height,
          );
          g.fillStyle =
            "rgba(233,237,254," +
            (0.1 + z * 0.44 + Math.max(0, 1 - d / 120) * 0.4) +
            ")";
          g.beginPath();
          g.arc(
            a,
            b,
            0.3 + z * 0.7 + Math.max(0, 1 - d / 100) * 1.6,
            0,
            Math.PI * 2,
          );
          g.fill();
        }
      }
      if (!paused && !reduce && (look.stars || look.parallax))
        frame = requestAnimationFrame(paint);
    }
    size();
    paint(0);
    window.addEventListener("pointermove", move);
    window.addEventListener("resize", size);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("resize", size);
    };
  }, [look.parallax, look.stars, paused]);
  return (
    <div
      ref={ref}
      className="cosmos"
      style={{
        background: look.gradient
          ? "linear-gradient(" +
            look.angle +
            "deg," +
            look.a +
            "," +
            look.b +
            ")"
          : undefined,
      }}
    >
      {look.gradient && (
        <>
          <i className="orbit" />
          <i className="haze" />
        </>
      )}
      <canvas />
    </div>
  );
}
export function StudioPlus({
  db,
  tr,
  save,
  desk,
  apply,
}: { desk: Desk; apply: (i: number) => void } & Props) {
  const [title, name] = useState(""),
    s = db.look,
    patch = (x: Partial<typeof style>) => save({ look: { ...s, ...x } });
  return (
    <>
      <h2>Eclipse</h2>
      <div
        className="gradientSample"
        style={{
          background:
            "linear-gradient(" + s.angle + "deg," + s.a + "," + s.b + ")",
        }}
      >
        <input
          type="color"
          value={s.a}
          onChange={(e) => patch({ a: e.target.value, gradient: true })}
        />
        <input
          type="range"
          min="0"
          max="360"
          value={s.angle}
          onChange={(e) => patch({ angle: +e.target.value })}
        />
        <input
          type="color"
          value={s.b}
          onChange={(e) => patch({ b: e.target.value, gradient: true })}
        />
      </div>
      {(["gradient", "stars", "parallax", "favorites"] as const).map((k, i) => (
        <label key={k}>
          {
            [
              tr("Градиент вместо сцены", "Gradient instead of a scene"),
              tr("Интерактивные частицы", "Interactive particles"),
              tr("Параллакс", "Parallax"),
              tr("Виджет избранного", "Favorites widget"),
            ][i]
          }
          <input
            type="checkbox"
            checked={s[k]}
            onChange={() => patch({ [k]: !s[k] })}
          />
        </label>
      ))}
      <label>
        {tr("Анимация логотипа", "Logo animation")}
        <select
          value={s.motion}
          onChange={(e) => patch({ motion: e.target.value })}
        >
          <option value="rise">Rise</option>
          <option value="breathe">Breathe</option>
          <option value="shine">Shine</option>
          <option value="off">{tr("Нет", "Off")}</option>
        </select>
      </label>
      <label>
        {tr("Обратный отсчёт", "Countdown")}
        <input
          type="datetime-local"
          value={s.target}
          onChange={(e) => patch({ target: e.target.value })}
        />
      </label>
      {s.target && (
        <label>
          {tr("Название", "Title")}
          <input
            value={s.caption}
            maxLength={26}
            onChange={(e) => patch({ caption: e.target.value })}
          />
          <button onClick={() => patch({ target: "" })}>
            <X />
          </button>
        </label>
      )}
      <div className="tools">
        <input
          placeholder={tr("Имя дизайна", "Design name")}
          value={title}
          onChange={(e) => name(e.target.value)}
          maxLength={34}
        />
        <button
          disabled={!title.trim()}
          onClick={() => {
            save({
              designs: [
                {
                  title,
                  layout: db.layout,
                  style: s,
                  desk: { links: desk.links, columns: desk.columns },
                  tone: db.tone,
                  blur: db.blur,
                  dim: db.dim,
                },
                ...db.designs,
              ].slice(0, 16),
            });
            name("");
          }}
        >
          <Plus />
          {tr("Сохранить дизайн", "Save design")}
        </button>
      </div>
      {db.designs.map((d, i) => (
        <div className="entry" key={i}>
          <button onClick={() => apply(i)}>
            <Layers />
            {d.title}
          </button>
          <button
            onClick={() => save({ designs: db.designs.filter((x) => x !== d) })}
          >
            <X />
          </button>
        </div>
      ))}
    </>
  );
}
export function Countdown({ look, tr }: { look: typeof style; tr: Tr }) {
  const [now, set] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const d = Math.max(0, Math.floor((Date.parse(look.target) - now) / 1000));
  return (
    <div className="countdown">
      <CalendarClock />
      <span>
        {look.caption || tr("До события", "Countdown")}
        <b>
          {Math.floor(d / 86400)}
          {tr(" д. ", "d ")}
          {[3600, 60, 1]
            .map((n, i) =>
              String(Math.floor(d / n) % (i ? 60 : 24)).padStart(2, "0"),
            )
            .join(":")}
        </b>
      </span>
    </div>
  );
}
export function Side({
  db,
  save,
  tr,
  url,
  nav,
  close,
  privateTab,
}: {
  url: string;
  nav: (url: string) => void;
  close: () => void;
  privateTab: boolean;
} & Props) {
  const [q, input] = useState(""),
    [mode, set] = useState("sites"),
    [note, write] = useState("");
  function select(m: string) {
    nav("");
    set(m);
    input("");
  }
  return (
    <div className="rail">
      <div className="railTitle">
        <button
          title={tr("Сервисы", "Services")}
          onClick={() => select("sites")}
        >
          <PanelRight />
        </button>
        <span>{url ? host(url) : "VANTA Sidebar"}</span>
        <button onClick={close}>
          <X />
        </button>
      </div>
      {!url && (
        <>
          <div className="chips">
            {["sites", "notes", "calc"].map((m, i) => (
              <button
                key={m}
                className={m === mode ? "on" : ""}
                onClick={() => select(m)}
              >
                {
                  [
                    tr("Сайты", "Sites"),
                    tr("Заметки", "Notes"),
                    tr("Счёт", "Calc"),
                  ][i]
                }
              </button>
            ))}
          </div>
          {mode === "sites" ? (
            <>
              {[
                "https://web.telegram.org/",
                "https://discord.com/app",
                "https://music.youtube.com/",
                "https://translate.google.com/",
                ...db.sideSites,
              ].map((u, i) => (
                <div className="entry" key={i}>
                  <button onClick={() => nav(u)}>
                    <Globe />
                    <span>
                      {[
                        "Telegram Web",
                        "Discord",
                        "YouTube Music",
                        tr("Переводчик", "Translate"),
                      ][i] || host(u)}
                    </span>
                  </button>
                  {i >= 4 && (
                    <button
                      onClick={() =>
                        save({ sideSites: db.sideSites.filter((x) => x !== u) })
                      }
                    >
                      <X />
                    </button>
                  )}
                </div>
              ))}
              {!privateTab && (
                <div className="tools">
                  <input
                    value={q}
                    placeholder="https://"
                    onChange={(e) => input(e.target.value)}
                  />
                  <button
                    disabled={
                      !normalize(q) || db.sideSites.includes(normalize(q))
                    }
                    onClick={() => {
                      save({ sideSites: [...db.sideSites, normalize(q)] });
                      input("");
                    }}
                  >
                    <Plus />
                  </button>
                </div>
              )}
            </>
          ) : mode === "notes" ? (
            <textarea
              placeholder={tr("Заметки", "Notes")}
              value={privateTab ? note : db.sideNote}
              onChange={(e) =>
                privateTab
                  ? write(e.target.value)
                  : save({ sideNote: e.target.value })
              }
            />
          ) : (
            <>
              <input
                className="expression"
                placeholder="24 * 5"
                value={q}
                onChange={(e) => input(e.target.value)}
              />
              <h1>{calc(q) || "—"}</h1>
              <div className="pad">
                {"789/456*123-0.+=×".split("").map((v) => (
                  <button
                    key={v}
                    onClick={() =>
                      input(v === "×" ? "" : v === "=" ? calc(q) || q : q + v)
                    }
                  >
                    {v}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
export function ShieldPlus({
  db,
  save,
  tr,
  origin,
  id,
  send,
}: Props & { origin: string; id: number; send: Bridge }) {
  const [period, pick] = useState(7);
  const totals = Array.from({ length: 30 }, (_, i) => {
    let d = new Date();
    d.setDate(d.getDate() - i);
    return db.days[day(d)] || { total: 0, mining: 0 };
  });
  const sum = (n: number, key: "total" | "mining") =>
    totals.slice(0, n).reduce((a, b) => a + b[key], 0);
  return (
    <>
      <div className="periods">
        {[1, 7, 30].map((n) => (
          <button
            key={n}
            className={n === period ? "on" : ""}
            onClick={() => pick(n)}
          >
            {n === 1 ? tr("Сегодня", "Today") : n + tr(" дней", " days")}
            <strong>{sum(n, "total")}</strong>
          </button>
        ))}
      </div>
      <div className="histogram">
        {totals
          .slice(0, period)
          .reverse()
          .map(({ total }, i, a) => (
            <i
              key={i}
              title={String(total)}
              style={{
                height:
                  Math.max(
                    3,
                    (100 * total) / Math.max(1, ...a.map((x) => x.total)),
                  ) + "%",
              }}
            />
          ))}
      </div>
      <label>
        {tr("Домены майнинга", "Mining domains")} · {sum(period, "mining")}
        <input
          type="checkbox"
          checked={db.miners}
          onChange={() => save({ miners: !db.miners })}
        />
      </label>
      <label>
        {tr(
          "Строгая защита от слежения WebView2",
          "Strict WebView2 tracking prevention",
        )}
        <input
          type="checkbox"
          checked={db.strict}
          onChange={() => save({ strict: !db.strict })}
        />
      </label>
      {origin && (
        <>
          <label>
            {tr(
              "Удалять cookie при закрытии вкладки",
              "Delete cookies on tab close",
            )}{" "}
            · {origin}
            <input
              type="checkbox"
              checked={db.wipe.includes(origin)}
              onChange={() =>
                save({
                  wipe: db.wipe.includes(origin)
                    ? db.wipe.filter((x) => x !== origin)
                    : [...db.wipe, origin],
                })
              }
            />
          </label>
          {origin.startsWith("https:") && (
            <details>
              <summary>{tr("Разрешения сайта", "Site permissions")}</summary>
              {[
                "camera",
                "mic",
                "geo",
                "notifications",
                "clipboard",
                "fonts",
              ].map((k, i) => (
                <label key={k}>
                  {
                    [
                      tr("Камера", "Camera"),
                      tr("Микрофон", "Microphone"),
                      tr("Местоположение", "Location"),
                      tr("Уведомления", "Notifications"),
                      tr("Чтение буфера обмена", "Read clipboard"),
                      tr("Локальные шрифты", "Local fonts"),
                    ][i]
                  }
                  <select
                    value=""
                    onChange={(e) => {
                      const state = e.target.value;
                      if (
                        state !== "allow" ||
                        confirm(
                          tr("Разрешить доступ для ", "Allow access for ") +
                            origin +
                            "?",
                        )
                      )
                        send("permission", { id, origin, kind: k, state });
                    }}
                  >
                    <option value="" disabled>
                      {tr("Изменить", "Change")}
                    </option>
                    <option value="default">{tr("Сбросить", "Reset")}</option>
                    <option value="deny">{tr("Запретить", "Deny")}</option>
                    <option value="allow">{tr("Разрешить", "Allow")}</option>
                  </select>
                </label>
              ))}
            </details>
          )}
        </>
      )}
    </>
  );
}
export function Performance({
  close,
  last,
  db,
  save,
  tr,
  rows,
  jobs,
  send,
  select,
  tiles,
  battery,
}: Props & {
  rows: Tab[];
  jobs: Record<number, Job>;
  close: (id: number) => void;
  last: Map<number, number>;
  send: Bridge;
  select: (id: number) => void;
  tiles: number[];
  battery: boolean;
}) {
  const [offset, setOffset] = React.useState(0);
  const start = Math.min(
    offset,
    Math.max(0, Math.floor((rows.length - 1) / 30) * 30),
  );
  return (
    <>
      <label>
        {tr("Усыпление после простоя", "Sleep after inactivity")}
        <select
          value={db.sleepAfter}
          onChange={(e) => save({ sleepAfter: +e.target.value })}
        >
          {[0, 1, 3, 5, 10, 20, 30, 60].map((n) => (
            <option key={n} value={n}>
              {n ? n + " min" : tr("Выкл.", "Off")}
            </option>
          ))}
        </select>
      </label>
      <label>
        {tr("Экономия энергии от батареи", "Save power on battery")} ·{" "}
        {battery
          ? tr("Батарея", "Battery")
          : tr("Сеть / нет данных", "AC / unknown")}
        <input
          type="checkbox"
          checked={db.batterySaver}
          onChange={() => save({ batterySaver: !db.batterySaver })}
        />
      </label>
      <p>
        {tr(
          "Память процесса отрисовки. У вкладок с одинаковым PID она общая. Звезда исключает сайт из сна.",
          "Renderer memory is shared by tabs with the same PID. Star a site to prevent sleep.",
        )}
      </p>
      <label>
        {tr(
          "Глубокий сон · выгрузка после простоя",
          "Deep sleep · unload after inactivity",
        )}
        <select
          value={db.deepSleep}
          onChange={(e) => save({ deepSleep: +e.target.value })}
        >
          {[0, 5, 15, 30, 60, 120].map((v) => (
            <option key={v} value={v}>
              {v ? v + " min" : tr("Выкл.", "Off")}
            </option>
          ))}
        </select>
      </label>
      <p>
        {tr(
          "Выгрузка может удалить несохранённые данные. CPU и память относятся ко всему процессу. Показания CPU появляются после двух замеров.",
          "Unloading can discard unsaved edits. CPU and memory belong to the entire process. CPU needs two samples.",
        )}
      </p>
      <h2>
        {tr("Диспетчер вкладок", "Tab manager")} · {rows.length}
      </h2>
      {rows.length > 30 && (
        <div className="tools">
          <button disabled={start === 0} onClick={() => setOffset(start - 30)}>
            ← {tr("Назад", "Previous")}
          </button>
          <span>
            {start + 1}–{Math.min(start + 30, rows.length)} / {rows.length}
          </span>
          <button
            disabled={start + 30 >= rows.length}
            onClick={() => setOffset(start + 30)}
          >
            {tr("Далее", "Next")} →
          </button>
        </div>
      )}
      {rows.slice(start, start + 30).map((x) => {
        const j = jobs[x.id] || {},
          site = host(x.url) ? new URL(x.url).origin : "",
          keep = db.awake.includes(site);
        return (
          <div key={x.id} className="entry job taskA">
            <button onClick={() => select(x.id)}>
              <span>
                {x.title || "VANTA"}
                <small>
                  {host(x.url)}　{j.pid ? "PID " + j.pid : ""}
                </small>
                <small>
                  {x.activity
                    ? x.activity & 2
                      ? tr("Звонок · ", "Call · ")
                      : tr("Ввод · ", "Editing · ")
                    : ""}
                  {x.playing ? "♫ " : ""}
                  {x.detached
                    ? tr("Окно", "Window")
                    : tiles.includes(x.id)
                      ? tr("Активна", "Active")
                      : x.pending
                        ? tr("Ожидание", "Standby")
                        : tr("Фон", "Background")}{" "}
                  · {j.cpu != null ? j.cpu + "% CPU · " : ""}
                  {last.has(x.id) && !tiles.includes(x.id)
                    ? Math.floor((Date.now() - last.get(x.id)!) / 60000) +
                      " min"
                    : ""}
                </small>
              </span>
            </button>
            <span>
              {x.pending
                ? tr("Выгружена", "Unloaded")
                : j.fault ||
                  (j.sleeping
                    ? "Zz"
                    : j.mb != null
                      ? j.mb + " MiB" + (j.shared ? " *" : "")
                      : "—")}
            </span>
            <button
              disabled={x.protected}
              title={tr("Закрыть", "Close tab")}
              onClick={() => close(x.id)}
            >
              ×
            </button>
            {site && (
              <>
                <button
                  title={tr("Не усыплять", "Keep awake")}
                  onClick={() =>
                    save({
                      awake: keep
                        ? db.awake.filter((x) => x !== site)
                        : [...db.awake, site],
                    })
                  }
                >
                  <Star fill={keep ? "currentColor" : "none"} />
                </button>
                <button
                  disabled={
                    x.pending ||
                    (!j.sleeping &&
                      (tiles.includes(x.id) ||
                        keep ||
                        !!x.activity ||
                        x.playing ||
                        x.protected ||
                        x.detached ||
                        x.pin ||
                        x.busy))
                  }
                  onClick={() =>
                    send(j.sleeping ? "resume" : "suspend", { id: x.id })
                  }
                >
                  {j.sleeping ? <Play /> : <Pause />}
                </button>
                <button
                  disabled={x.pending}
                  onClick={() => send("reload", { id: x.id })}
                >
                  <RotateCcw />
                </button>
              </>
            )}
          </div>
        );
      })}
    </>
  );
}
