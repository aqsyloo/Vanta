import React, { useState, useEffect } from "react";
import {
  PanelsTopLeft,
  AudioLines,
  Camera,
  Gamepad2,
  Palette,
  NotebookPen,
  CloudSun,
  Download,
  Clapperboard,
  SlidersHorizontal,
  AppWindow,
  ArrowUpRight,
  HardDrive,
  Brush,
} from "lucide-react";
import type { Data, Tab } from "./ui";
import { type Desk, type Transfer } from "./obsidian";
import type { Tr } from "./eclipse";
import { SceneLab } from "./scenes";
import { Importer } from "./sync";
export const fonts = [
  "Segoe UI Variable",
  "Segoe UI",
  "Verdana",
  "Georgia",
  "Consolas",
];
export const horizon = {
  scene: 0,
  ink: "",
  particles: 0,
  pace: 1,
  cycle: false,
  reactive: false,
  fps: 60,
  profiles: [] as {
    name: string;
    style: Partial<
      Pick<
        DataStyle,
        | "accent"
        | "opacity"
        | "skin"
        | "radius"
        | "fontChoice"
        | "scene"
        | "density"
        | "theme"
        | "iconWeight"
        | "tempo"
        | "ink"
      >
    >;
  }[],
  fontChoice: 0,
  iconWeight: 1.7,
  brightness: 100,
  streamer: false,
  exclusive: false,
  shortcuts: ["control", "journal", "capture", "engine"],
  hideQuick: [] as string[],
  customIcons: {} as Record<string, string>,
  toolbar: [
    "privacy",
    "translate",
    "downloads",
    "media",
    "split",
    "boost",
    "command",
    "tools",
    "tabs",
  ],
  events: [] as {
    what: string;
    when: number;
    done: boolean;
    sent: boolean;
    space: number;
  }[],
  notes: {} as Record<string, string>,
  readSize: 19,
  readPaper: 0,
  gameProfiles: {} as Record<
    string,
    {
      limit: number;
      quiet: boolean;
      pause?: boolean;
      silent?: boolean;
      hud?: boolean;
      cap?: number;
      keep?: string[];
      resume24?:boolean;
    }
  >,
};
type DataStyle = {
  accent: string;
  opacity: number;
  skin: number;
  radius: number;
  fontChoice: number;
  scene: number;
  density: string;
  theme: string;
  iconWeight: number;
  tempo: number;
  ink: string;
};
export function nav7(tr: Tr) {
  return {
    control: tr("Центр управления", "Control Center"),
    engine: "Wallpaper Engine 8.0",
    journal: tr("Блокнот", "Notebook"),
    custom: tr("Персонализация", "Customize"),
    gaming: "Gaming 7.0",
    sync: "VANTA Sync",
    import7: tr("Перенос данных", "Import"),
    studioAudio: tr("Медиацентр", "Media Center"),
  };
}
type Props = {
  nexus: {
    down: number;
    up: number;
    mode: string;
    count: number;
    boost: boolean;
  } | null;
  db: Data;
  tr: Tr;
  save: (v: Partial<Data>) => void;
  message: (v: string) => void;
  openPanel: (s?: string) => void;
  panel: string;
  tab: Tab;
  desk: Desk;
  saveDesk: (s: Partial<Desk>) => void;
  game: string;
  fast: boolean;
  hud: boolean;
  turbo: (b: boolean) => void;
  boost: boolean;
  stats: { cpu: number; ram: number; gpu?: number; mb?: number };
  tabs: Tab[];
  send: (op: string, data?: any) => void;
  names: Record<string, string>;
  syncView: React.ReactNode;
  load: (f?: File) => void;
  transfers: Transfer[];
  volume: Record<number, number>;
  setVolume: (k: number, v: number) => void;
  release: () => void;
  immersive: () => void;
  take: () => void;
  floatNote: (text: string) => void;
  current?: Tab;
  detach: (s: string) => void;
};
function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      {text.split("\n").map((l, i) => {
        const a = l
          .replace(/^#{1,3} |^- /, "")
          .split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/)
          .map((s, k) =>
            s.startsWith("**") ? (
              <strong key={k}>{s.slice(2, -2)}</strong>
            ) : s.startsWith("`") ? (
              <code key={k}>{s.slice(1, -1)}</code>
            ) : s.startsWith("*") ? (
              <em key={k}>{s.slice(1, -1)}</em>
            ) : (
              s
            ),
          );
        return /^#{1,3} /.test(l) ? (
          <h2 key={i}>{a}</h2>
        ) : (
          <div key={i}>
            {l.startsWith("- ") ? "• " : ""}
            {a}
            <br />
          </div>
        );
      })}
    </div>
  );
}
function keepList(raw: string) {
  return [
    ...new Set(
      raw
        .toLowerCase()
        .split(/[,\s]+/)
        .filter((h) => /^[a-z0-9.-]+$/.test(h) && h.includes(".")),
    ),
  ].slice(0, 40);
}
export function Horizon(p: Props) {
  const {
    db,
    tr,
    save,
    message,
    openPanel,
    panel,
    tab,
    desk,
    saveDesk,
    game,
    boost,
    fast,
    turbo,
    stats,
    tabs,
    send,
    names,
    current,
  } = p;
  const [a, A] = useState(""),
    [date, D] = useState(""),
    [limit, L] = useState(4),
    [kb, setKb] = useState(0),
    [hosts, setHosts] = useState(db.gameKeep.join(", ")),
    [pause, pauseSet] = useState(db.gamePause),
    [silent, silentSet] = useState(db.gameSilent),
    [hudGame, setHudGame] = useState(db.gameHud),
    [resume24,setResume24]=useState(db.gameReturn24),
    [quiet, Q] = useState(true),
    [site, S] = useState(false),
    [bands, B] = useState([0, 0, 0, 0, 0]),
    [track, T] = useState(current?.id || tab.id);
  const key = tab.space + "-" + (tab.url ? new URL(tab.url).origin : ""),
    note = site ? db.notes[key] || "" : desk.note;
  const quick = [
    "engine",
    "studioAudio",
    "journal",
    "gaming",
    "custom",
    "sync",
    "import7",
    "mini",
    "cinema",
    "capture",
    "downloads",
    "settings",
  ];
  const glyph = [
    CloudSun,
    AudioLines,
    NotebookPen,
    Gamepad2,
    Palette,
    HardDrive,
    ArrowUpRight,
    AppWindow,
    Clapperboard,
    Camera,
    Download,
    SlidersHorizontal,
  ];
  function toggle(
    k: "streamer" | "exclusive" | "quiet" | "auto" | "autoHide" | "sleep",
    name: string,
  ) {
    return (
      <button
        className={db[k] ? "on" : ""}
        onClick={() => save({ [k]: !db[k] })}
      >
        {name}　{db[k] ? "●" : "○"}
      </button>
    );
  }
  function range(
    k: "iconWeight" | "radius" | "opacity" | "brightness" | "readSize",
    title: string,
    min: number,
    max: number,
    step = 1,
  ) {
    return (
      <label>
        {title}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={db[k]}
          onChange={(e) => save({ [k]: +e.target.value })}
        />
        <b>{db[k]}</b>
      </label>
    );
  }
  const meters = (
    <div className="meters7">
      {["CPU", "RAM", "GPU"].map((n, i) => {
        let v = [stats.cpu, stats.ram, stats.gpu][i];
        return (
          <div key={n}>
            <small>{n}</small>
            <b>{v != null && v >= 0 ? Math.round(v) + "%" : "—"}</b>
            <progress value={v || 0} max={100} />
          </div>
        );
      })}
    </div>
  );
  const sources = tabs.filter(
    (x) =>
      x.space === tab.space && x.url && !x.pending && (x.track || x.playing),
  );
  const player = sources.find((x) => x.id === track) || current || tab;
  const cover = player.track?.png || player.icon;
  const controls = (
    <div className="hline">
      <select
        value={player.id}
        onChange={(e) => {
          T(+e.target.value);
          B([0, 0, 0, 0, 0]);
        }}
      >
        {sources.map((x) => (
          <option key={x.id} value={x.id}>
            {db.streamer ? "Tab " + x.id : x.title}
          </option>
        ))}
      </select>
      {["prev", "play", "next"].map((action, i) => (
        <button
          key={i}
          onClick={() => send("media", { id: player.id, action })}
        >
          {["‹", player.playing ? "Ⅱ" : "▶", "›"][i]}
        </button>
      ))}
      <input
        aria-label="Volume"
        type="range"
        value={p.volume[player.id] ?? 100}
        onChange={(e) => p.setVolume(player.id, +e.target.value)}
      />
    </div>
  );
  switch (panel) {
    case "sync":
      return p.syncView;
    case "import7":
      return <Importer {...p} />;
    case "engine":
      return <SceneLab {...p} msg={message} />;
    case "studioAudio":
      if (!sources.length)
        return (
          <p>
            {tr(
              "Начните воспроизведение в одной из вкладок.",
              "Play audio or video in a tab to use the player.",
            )}
          </p>
        );
      return (
        <div className="hz">
          <div className="cover7">
            {cover && !db.streamer && (
              <>
                <img src={cover} />
                <img src={cover} />
              </>
            )}
            <div>
              <h2>
                {db.streamer
                  ? "VANTA"
                  : player.track?.title ||
                    player.title ||
                    tr("Откройте медиа", "Open media")}
              </h2>
              {!db.streamer && player.track?.artist}
            </div>
            <canvas id="levels" />
          </div>
          {controls}
          <div className="hline">
            <button onClick={() => p.detach("music")}>
              {tr("Плеер поверх окон", "Floating player")}
            </button>
            {toggle("exclusive", tr("Один источник", "Solo audio"))}
          </div>
          <h2>{tr("Эквалайзер", "Equalizer")}</h2>
          {[80, 300, 1200, 4000, 12000].map((f, i) => (
            <label key={f}>
              {f} Hz
              <input
                type="range"
                min="-12"
                max="12"
                value={bands[i]}
                onChange={(e) => {
                  const next = bands.slice();
                  next[i] = +e.target.value;
                  B(next);
                  send("cinema", { id: player.id, mode: "eq", bands: next });
                }}
              />
              {bands[i]} dB
            </label>
          ))}
          <button
            onClick={() => {
              const bands = [0, 0, 0, 0, 0];
              B(bands);
              send("cinema", { id: player.id, mode: "eq", bands });
            }}
          >
            {tr("Сброс", "Reset")}
          </button>
          <p>
            {tr(
              "Только совместимые медиа на основной странице. Индикатор показывает звук системы.",
              "For compatible top-level media. The meter shows system output.",
            )}
          </p>
        </div>
      );
    case "journal":
      return tab.space === 3 ? (
        <p>{tr("Недоступно в Ghost", "Unavailable in Ghost")}</p>
      ) : (
        <div className="hz">
          <div className="hline">
            <button className={!site ? "on" : ""} onClick={() => S(false)}>
              {tr("Пространство", "Workspace")}
            </button>
            <button
              disabled={!tab.url}
              className={site ? "on" : ""}
              onClick={() => S(true)}
            >
              {tab.url ? new URL(tab.url).hostname : tr("Сайт", "Site")}
            </button>
            <button disabled={!note} onClick={() => p.floatNote(note)}>
              {tr("Поверх окон", "Float note")}
            </button>
            <button disabled={!tab.url} onClick={p.take}>
              {tr("В библиотеку из выделения", "Save selection")}
            </button>
          </div>
          <div className="journal7">
            <textarea
              maxLength={30000}
              placeholder="# Markdown"
              value={note}
              onChange={(e) =>
                site
                  ? save({ notes: { ...db.notes, [key]: e.target.value } })
                  : saveDesk({ note: e.target.value })
              }
            />
            <Markdown text={note} />
          </div>
          <h2>{tr("Календарь и задачи", "Calendar & tasks")}</h2>
          <div className="hline">
            <input
              placeholder={tr("Событие", "Event")}
              maxLength={140}
              value={a}
              onChange={(e) => A(e.target.value)}
            />
            <input
              type="datetime-local"
              value={date}
              onChange={(e) => D(e.target.value)}
            />
            <button
              disabled={!a.trim() || !date}
              onClick={() => {
                save({
                  events: [
                    ...db.events,
                    {
                      what: a,
                      space: tab.space,
                      when: Date.parse(date),
                      done: false,
                      sent: false,
                    },
                  ].sort((a, b) => a.when - b.when),
                });
                A("");
              }}
            >
              ＋
            </button>
          </div>
          {db.events.map(
            (v, i) =>
              v.space === tab.space && (
                <label key={i}>
                  <input
                    type="checkbox"
                    checked={v.done}
                    onChange={() =>
                      save({
                        events: db.events.map((x) =>
                          x === v ? { ...x, done: !x.done } : x,
                        ),
                      })
                    }
                  />
                  {new Date(v.when).toLocaleString()}　{v.what}
                  <button
                    onClick={() =>
                      save({ events: db.events.filter((x) => x !== v) })
                    }
                  >
                    ×
                  </button>
                </label>
              ),
          )}
          <p>
            {tr(
              "Напоминания работают при открытом браузере.",
              "Reminders run while VANTA is open.",
            )}
          </p>
        </div>
      );
    case "gaming":
      return (
        <div className="hz">
          {meters}
          <div className="hud99">
            <div>
              <b>Gaming HUD 2.0</b>
              <p>
                {tr(
                  "CPU, GPU и память поверх окон. Перетаскивайте за свободную область.",
                  "CPU, GPU and RAM above windows. Drag the background to move.",
                )}
              </p>
            </div>
            <button
              className="primary"
              onClick={() => send("hud", { value: !p.hud })}
            >
              {p.hud
                ? tr("Скрыть HUD", "Hide HUD")
                : tr("Показать HUD", "Show HUD")}
            </button>
          </div>
          <label>
            {tr("HUD в игровом режиме", "Show HUD in Gaming mode")}
            <input
              type="checkbox"
              checked={db.gameHud}
              onChange={() => save({ gameHud: !db.gameHud })}
            />
          </label>
          <label>
            {tr("Игровой режим вручную", "Manual Gaming mode")}
            <input
              type="checkbox"
              checked={boost}
              onChange={() => turbo(!boost)}
            />
          </label>
          <div className="hline">
            {toggle("auto", tr("Авто при полном экране", "Auto on fullscreen"))}
            {toggle("quiet", tr("Без звука в фоне", "Mute background tabs"))}
            {toggle("streamer", tr("Стример", "Streamer"))}
            <button onClick={() => send("nexus")}>Nexus ↗</button>
            <button onClick={p.release}>
              {tr("Выгрузить фоновые", "Unload background")}
            </button>
          </div>
          <p>
            {tr(
              "Стример скрывает адрес, названия вкладок и частые сайты. Содержимое открытых страниц остаётся видимым.",
              "Streamer obscures the address, tab titles and shortcuts. Page content remains visible.",
            )}
          </p>
          <div className="gamePrefs">
            <label>
              {tr("Масштаб HUD", "HUD scale")} · {db.hudScale}%
              <input
                type="range"
                min={75}
                max={150}
                step={5}
                value={db.hudScale}
                onChange={(e) => save({ hudScale: +e.target.value })}
              />
            </label>
            <label>
              {tr("Непрозрачность HUD", "HUD opacity")} · {db.hudAlpha}%
              <input
                type="range"
                min={45}
                max={100}
                value={db.hudAlpha}
                onChange={(e) => save({ hudAlpha: +e.target.value })}
              />
            </label>
            <label>
              {tr(
                "Приостанавливать загрузки во время игры",
                "Pause downloads while gaming",
              )}
              <input
                type="checkbox"
                checked={db.gamePause}
                onChange={() => save({ gamePause: !db.gamePause })}
              />
            </label>
            <label>
              {tr("Скрывать уведомления VANTA", "Silence VANTA notices")}
              <input
                type="checkbox"
                checked={db.gameSilent}
                onChange={() => save({ gameSilent: !db.gameSilent })}
              />
            </label>
            {db.linkNexus && (
              <p>
                {p.nexus
                  ? "Nexus · " +
                    p.nexus.mode +
                    " · " +
                    p.nexus.count +
                    tr(" процессов", " processes") +
                    " · ↓ " +
                    (p.nexus.down / 1e6).toFixed(2) +
                    " MB/s · ↑ " +
                    (p.nexus.up / 1e6).toFixed(2) +
                    " MB/s"
                  : tr(
                      "Включите связь с VANTA в Game Boost совместимой сборки Nexus.",
                      "Enable VANTA link in Game Boost in a compatible Nexus build.",
                    )}
              </p>
            )}
            <p>
              {tr(
                "Локальная связь передаёт состояние игрового режима, профиль, число процессов и скорость сети. При выходе из режима возобновляются только автоматически остановленные загрузки.",
                "The local link shares game mode, profile, process count and network rates. Only automatically paused transfers resume on exit.",
              )}
            </p>
          </div>
          <h2>{tr("Профили полноэкранных игр", "Fullscreen profiles")}</h2>
          <p>{game || "—"}</p>
          <div className="nline">
            <label>
              {tr("Ограничение на фоновую вкладку", "Per background tab")}{" "}
              <select value={kb} onChange={(e) => setKb(+e.target.value)}>
                {[0, 64, 256, 512, 1024, 2048].map((n) => (
                  <option key={n} value={n}>
                    {n ? n + " KiB/s" : "∞"}
                  </option>
                ))}
              </select>
            </label>
            <input
              placeholder="discord.com, open.spotify.com"
              value={hosts}
              onChange={(e) => setHosts(e.target.value)}
            />
            <button onClick={() => save({ gameKeep: keepList(hosts) })}>
              {tr("Для всех игр", "Use list for all games")}
            </button>
          </div>
          <p>
            {tr(
              "Укажите домены через запятую. Они останутся активными, со звуком и без ограничения скорости. Кнопка ＋ сохраняет профиль игры.",
              "Enter comma-separated domains to keep active, audible and uncapped. Press ＋ to save a game profile.",
            )}
          </p>
          <div className="hline">
            <input
              placeholder="game.exe"
              value={a}
              onChange={(e) => A(e.target.value.toLowerCase())}
            />
            <select value={limit} onChange={(e) => L(+e.target.value)}>
              {[0, 2, 4, 6, 8].map((n) => (
                <option key={n} value={n}>
                  {n || "∞"} {tr("вкладок", "tabs")}
                </option>
              ))}
            </select>
            <button className={quiet ? "on" : ""} onClick={() => Q(!quiet)}>
              {tr("Без звука", "Mute")}
            </button>
            <button
              disabled={!/^[^\\/:]+\.exe$/i.test(a)}
              onClick={() => {
                save({
                  gameProfiles: {
                    ...db.gameProfiles,
                    [a]: {
                      limit,
                      quiet,
                      pause,
                      silent,
                      hud: hudGame,
                      cap: kb,
                      keep: keepList(hosts),
                      resume24,
                    },
                  },
                });
                A("");
              }}
            >
              ＋
            </button>
          </div>
          <p>
            {tr(
              "При лимите вкладки могут потерять несохранённые данные. Закреплённые, активные и воспроизводящие звук защищены.",
              "Limits can discard unsaved edits. Pinned, visible and audible tabs stay loaded.",
            )}
          </p>
          <div className="hline">
            <button aria-pressed={pause} onClick={() => pauseSet(!pause)}>
              {tr("Пауза загрузок", "Pause downloads")}
            </button>
            <button aria-pressed={silent} onClick={() => silentSet(!silent)}>
              {tr("Без уведомлений", "No notices")}
            </button>
            <button aria-pressed={resume24} className={resume24?"on":""} onClick={()=>setResume24(!resume24)}>{tr("Вернуть вкладки","Reload tabs")}</button>
            <button aria-pressed={hudGame} onClick={() => setHudGame(!hudGame)}>
              HUD
            </button>
          </div>
          {Object.entries(db.gameProfiles).map(([k, v]) => (
            <div className="hline" key={k}>
              <button
                onClick={() => {
                  A(k);
                  L(v.limit);
                  setKb(v.cap || 0);
                  setHosts((v.keep ?? db.gameKeep).join(", "));
                  Q(v.quiet);
                  pauseSet(v.pause ?? db.gamePause);
                  silentSet(v.silent ?? db.gameSilent);
                  setHudGame(v.hud ?? db.gameHud);
                  setResume24(v.resume24??db.gameReturn24);
                }}
              >
                {tr("Изменить", "Edit")} · {k}
              </button>
              <button
                key={k}
                onClick={() => {
                  let x = { ...db.gameProfiles };
                  delete x[k];
                  save({ gameProfiles: x });
                }}
              >
                {k} · {v.limit || "∞"} {v.quiet ? "◌" : "♫"} ×
              </button>
            </div>
          ))}
          <h2>Nexus · .nexusprofile</h2>
          <input
            type="file"
            accept=".nexusprofile"
            onChange={async (e) => {
              try {
                let f = e.target.files?.[0];
                if (!f || f.size > 16000000) throw Error();
                const v = JSON.parse(await f.text());
                if (v.format !== "nexus.profile.1") throw Error();
                let next = { ...db.gameProfiles },
                  n = 0;
                for (let [path, mode] of Object.entries(
                  v.settings["gaming-profiles"],
                )) {
                  let exe = path.split(/[\\/]/).pop()!.toLowerCase();
                  if (!/^[^:]+\.exe$/.test(exe)) continue;
                  next[exe] = {
                    limit: mode === "eco" ? 2 : mode === "boost" ? 4 : 0,
                    cap: mode === "eco" ? 256 : mode === "boost" ? 512 : 0,
                    pause: mode === "boost",
                    hud: mode === "boost",
                    quiet: mode === "boost" || mode === "eco",
                  };
                  n++;
                }
                if (n) save({ gameProfiles: next });
                message("Nexus · " + n + " EXE");
              } catch {
                message(tr("Ошибка импорта", "Import failed"));
              }
            }}
          />
        </div>
      );
    case "custom":
      return (
        <div className="hz">
          <div className="hline">
            <input
              type="color"
              value={db.accent}
              onChange={(e) =>
                save({ accent: e.target.value, adaptive: false })
              }
            />
            <select
              value={db.fontChoice}
              onChange={(e) => save({ fontChoice: +e.target.value })}
            >
              {fonts.map((s, i) => (
                <option key={i} value={i}>
                  {s}
                </option>
              ))}
            </select>
            <button onClick={() => openPanel("motion")}>Motion</button>
            <button
              onClick={() =>
                save({
                  density: db.density === "compact" ? "regular" : "compact",
                })
              }
            >
              {db.density}
            </button>
          </div>
          {range("radius", tr("Скругление", "Radius"), 0, 30)}
          <label>
            {tr(
              "Значки панели · PNG с именами кнопок",
              "Toolbar icons · named PNG files",
            )}
            <input
              type="file"
              accept=".png"
              multiple
              onChange={async (e) => {
                const icons = { ...db.customIcons };
                let count = 0;
                for (const file of Array.from(e.target.files || [])) {
                  const key = file.name.replace(/\.png$/i, "").toLowerCase();
                  if (
                    !db.toolbar.includes(key) ||
                    file.size > 150000 ||
                    file.type !== "image/png"
                  )
                    continue;
                  try {
                    const img = await createImageBitmap(file, {
                      resizeWidth: 48,
                      resizeHeight: 48,
                    });
                    let c = document.createElement("canvas");
                    c.width = c.height = 48;
                    c.getContext("2d")!.drawImage(img, 0, 0);
                    img.close();
                    icons[key] = c.toDataURL();
                    count++;
                  } catch {}
                }
                save({ customIcons: icons });
                message("PNG · " + count);
              }}
            />
            <button onClick={() => save({ customIcons: {} })}>
              {tr("Сброс", "Reset")}
            </button>
          </label>
          <small>{db.toolbar.map((x) => x + ".png").join(" · ")}</small>
          {range("iconWeight", tr("Толщина значков", "Icon stroke"), 1, 3, 0.1)}
          <div className="hline">
            <input
              placeholder={tr("Имя оформления", "Preset name")}
              value={a}
              onChange={(e) => A(e.target.value)}
            />
            <button
              disabled={!a.trim()}
              onClick={() => {
                const {
                  accent,
                  opacity,
                  skin,
                  radius,
                  fontChoice,
                  scene,
                  density,
                  theme,
                  iconWeight,
                  tempo,
                  ink,
                } = db;
                save({
                  profiles: [
                    {
                      name: a,
                      style: {
                        accent,
                        opacity,
                        skin,
                        radius,
                        fontChoice,
                        scene,
                        density,
                        theme,
                        iconWeight,
                        tempo,
                        ink,
                      },
                    },
                    ...db.profiles.filter((x) => x.name !== a),
                  ].slice(0, 16),
                });
                A("");
              }}
            >
              ＋
            </button>
            {db.profiles.map((x, i) => (
              <button
                key={i}
                onClick={() => save({ ...x.style, adaptive: false })}
              >
                {x.name}
              </button>
            ))}
          </div>
          <h2>{tr("Порядок кнопок", "Toolbar order")}</h2>
          <p>
            {tr(
              "Закрепляйте команды значком булавки в меню. Стрелка перемещает кнопку влево.",
              "Use pins in the main menu to add actions. The arrow moves a button left.",
            )}
          </p>
          <div className="order13">
            {db.pinned.map((k, i) => (
              <div key={k}>
                <button
                  disabled={!i}
                  aria-label={tr("Влево", "Move left") + " · " + names[k]}
                  onClick={() => {
                    const pinned = db.pinned.slice();
                    pinned.splice(i, 1);
                    pinned.splice(i - 1, 0, k);
                    save({ pinned });
                  }}
                >
                  ←
                </button>
                <span>{names[k]}</span>
                <button
                  onClick={() =>
                    save({
                      pinned: db.pinned.filter((v) => v !== k),
                      mutedActions: [...db.mutedActions, k],
                    })
                  }
                >
                  {tr("Открепить", "Unpin")}
                </button>
              </div>
            ))}
          </div>
          {!db.pinned.includes("boost") && (
            <button
              disabled={db.pinned.length >= 7}
              onClick={() =>
                save({
                  pinned: [...db.pinned, "boost"],
                  hidden: db.hidden.filter((k) => k !== "boost"),
                })
              }
            >
              {tr("Закрепить Boost", "Pin Boost")}
            </button>
          )}
          {["translate", "media"]
            .filter((k) => !db.pinned.includes(k))
            .map((k) => (
              <label key={k}>
                {names[k]} ·{" "}
                {tr("Показывать автоматически", "Show automatically")}
                <input
                  type="checkbox"
                  checked={
                    !db.mutedActions.includes(k) && !db.hidden.includes(k)
                  }
                  onChange={(e) =>
                    save({
                      hidden: db.hidden.filter((v) => v !== k),
                      mutedActions: e.target.checked
                        ? db.mutedActions.filter((v) => v !== k)
                        : [...db.mutedActions, k],
                    })
                  }
                />
              </label>
            ))}
          <button
            onClick={() =>
              save({
                pinned: ["tabs", "privacy", "downloads", "boost"],
                hidden: [],
                mutedActions: [],
              })
            }
          >
            {tr("Вернуть стандартную панель", "Restore default toolbar")}
          </button>
          <h2>{tr("Горячие клавиши", "Shortcuts")}</h2>
          {db.shortcuts.map((k, i) => (
            <label key={i}>
              Ctrl + Shift + {i + 1}
              <select
                value={k}
                onChange={(e) =>
                  save({
                    shortcuts: db.shortcuts.map((v, j) =>
                      j === i ? e.target.value : v,
                    ),
                  })
                }
              >
                {["control", ...quick].map((n) => (
                  <option key={n} value={n}>
                    {names[n]}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      );
  }
  return null;
}
