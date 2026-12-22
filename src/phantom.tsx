import React, { useState, useEffect } from "react";
import { bookmarks } from "./studio";
import { clean, risk, exchange, convert, Bench, chime } from "./instruments";
import { download } from "./capture";
import type { Data, Tab } from "./ui";
import type { Tr, Visit } from "./eclipse";
export const phantom = {
  onboard: false,
  skin: 0,
  tempo: 210,
  curve: 0,
  reflections: true,
  depth: false,
  glassBlur: 26,
  autoEffects: true,
  loading: true,
  miniHide: false,
  portal: false,
  github: "",
  rates: {} as Record<string, number>,
  ratesDate: 0,
  alerts: [0, 0, 0, 0],
  pack: 0,
  noiseVolume: 30,
  sortDownloads: false,
  gameUnload: false,
  queue: false,
  checkpoints: false,
  retention: 0,
  preload: false,
  spaceWall: [-1, -1, -1, -1],
  routes: {} as Record<string, number>,
  safeLinks: true,
};
export const skins = ["Graphite", "Midnight", "OLED Black", "Frost", "Carbon"];
export function appearance(skin: number) {
  return {
    skin,
    theme: skin === 3 ? "light" : "dark",
    accent: ["#e3e3e6", "#afc3ff", "#ffffff", "#364754", "#c3c4c6"][skin],
    glass: skin === 2 ? 1 : 2,
  };
}
export function sections(tr: Tr) {
  return {
    phantom: "Phantom · Spectre",
    motion: "Liquid Glass · Motion",
    portal: "Portal",
    searchPlus: "VANTA Search",
    cinema: "Cinema",
    capture: "Capture",
    spaces: "Spaces 2.0",
    ghostMode: "Ghost",
    replay: "Replay",
    mini: "Mini",
    ambience: "Sound",
    link: "Link",
    bench: "Workbench",
    welcome: tr("Знакомство", "Welcome"),
  };
}
type Props = {
  db: Data;
  tr: Tr;
  save: (v: Partial<Data>) => void;
  tab: Tab;
  send: (op: string, data?: any) => void;
  openPanel: (s?: string) => void;
  panel: string;
  create: (s?: string, i?: number) => void;
  message: (s: string) => void;
  logo: string;
  spaces: string[];
  source: string;
  noise: number;
  setNoise: (v: number) => void;
  restoreSnap: (s: Data["captures"][number]) => void;
  captureAll: () => void;
  visits: Visit[];
  editor: React.ReactNode;
  bulk: (urls: string[], save: boolean) => void;
  weather: string;
};
export function Phantom({
  db,
  tr,
  save,
  tab,
  send,
  openPanel,
  panel,
  create,
  message,
  logo,
  spaces,
  source,
  noise,
  setNoise,
  restoreSnap,
  captureAll,
  visits,
  editor,
  bulk,
  weather,
}: Props) {
  const [a, A] = useState(""),
    [index, I] = useState(0),
    [step, S] = useState(0),
    [rate, R] = useState(1),
    [gain, G] = useState(100),
    [news, N] = useState<string[]>([]),
    [feedback, F] = useState("");
  const titles = sections(tr),
    id = tab.id,
    site = tab.url ? new URL(tab.url).hostname : "";
  const check = (key: keyof typeof phantom, label: string) => (
    <label className="pitem">
      <input
        type="checkbox"
        checked={!!db[key]}
        onChange={() => save({ [key]: !db[key] })}
      />
      {label}
    </label>
  );
  const slider = (
    title: string,
    n: number,
    max: number,
    set: (n: number) => void,
    min = 0,
  ) => (
    <label className="pitem">
      {title}
      <input
        type="range"
        min={min}
        max={max}
        value={n}
        onChange={(e) => set(+e.target.value)}
      />
      <b>{n}</b>
    </label>
  );
  const look = (
    <div className="pgrid">
      {skins.map((s, i) => (
        <button
          className={"skin skin" + i + (db.skin === i ? " on" : "")}
          key={s}
          onClick={() => save(appearance(i))}
        >
          {s}
        </button>
      ))}
    </div>
  );
  const err = () =>
    F(tr("Не удалось выполнить действие", "Action unavailable"));
  const rates = (
    <>
      <button
        onClick={async () => {
          try {
            save({ rates: await exchange(), ratesDate: Date.now() });
            F("✓");
          } catch {
            err();
          }
        }}
      >
        {tr("Обновить курсы", "Refresh exchange rates")}
      </button>
      <p>
        ExchangeRate-API　
        {db.ratesDate ? new Date(db.ratesDate).toLocaleString() : "USD → EUR"}
      </p>
    </>
  );
  const ok = (s: string) => {
    navigator.clipboard
      .writeText(s)
      .then(() => F("✓"))
      .catch(err);
  };
  const links = Object.entries(titles).slice(1);
  const buttons = (
    <div className="pgrid">
      {links.map(([k, n], i) => (
        <button key={k} onClick={() => openPanel(k)}>
          <small aria-hidden="true">{String(i + 1).padStart(2, "0")}</small>
          {n}
        </button>
      ))}
    </div>
  );
  const capture = db.captures[index],
    second = db.captures[step],
    urls = (a || tab.url).split(/\s+/).map(clean).filter(Boolean).slice(0, 30);
  const cinema = (mode: string, speed = rate, amp = gain) =>
    send("cinema", { id, mode, speed, gain: amp / 100 });
  const music = [
    tr("Тишина", "Off"),
    tr("Дождь", "Rain"),
    tr("Костёр", "Fire"),
    tr("Лес", "Forest"),
    tr("Океан", "Ocean"),
  ];
  const screen = () => {
    switch (panel) {
      case "phantom":
        return (
          <>
            <div className="phero">
              <img src={logo} />
              <small>VANTA　/　06</small>
              <h1>{tr("Ваш браузер", "Your browser")}</h1>
            </div>
            {buttons}
          </>
        );
      case "welcome":
        return (
          <>
            <div className="phero">
              <img src={logo} />
              <small>VANTA　/　0{step + 1}　—　04</small>
              <h1>
                {
                  [
                    tr("Добро пожаловать", "Welcome to VANTA"),
                    tr("Оформление", "Appearance"),
                    tr("Ваше пространство", "Your space"),
                    "Ctrl + Space",
                  ][step]
                }
              </h1>
            </div>
            {step === 0 ? (
              <div className="pgrid">
                {["Русский", "English"].map((x, i) => (
                  <button
                    key={x}
                    className={db.lang === (i ? "en" : "ru") ? "on" : ""}
                    onClick={() => save({ lang: i ? "en" : "ru" })}
                  >
                    {x}
                  </button>
                ))}
              </div>
            ) : step === 1 ? (
              look
            ) : step === 2 ? (
              <>
                <div className="pgrid">
                  {(["DuckDuckGo", "Google", "Яндекс"] as const).map(
                    (engine) => (
                      <button
                        key={engine}
                        className={engine === db.engine ? "on" : ""}
                        onClick={() => save({ engine })}
                      >
                        {engine}
                      </button>
                    ),
                  )}
                </div>
                <select value={index} onChange={(e) => I(+e.target.value)}>
                  {spaces.slice(0, 3).map((s, i) => (
                    <option key={i} value={i}>
                      {s}
                    </option>
                  ))}
                </select>
                <h2>
                  {tr("Импорт закладок из HTML", "Import HTML bookmarks")}
                </h2>
                <input
                  type="file"
                  accept=".htm,.html"
                  onChange={async (e) => {
                    try {
                      const next = await bookmarks(e.target.files![0]);
                      save({
                        stars: [
                          ...db.stars,
                          ...next.filter(
                            (x) => !db.stars.some((y) => y.url === x.url),
                          ),
                        ],
                      });
                      F("★ " + next.length);
                    } catch {
                      err();
                    }
                  }}
                />
              </>
            ) : (
              <p>
                {tr(
                  "Откройте палитру команд, чтобы найти любую функцию. Ctrl + Alt + V вызывает Mini.",
                  "Open the command palette to find a feature. Ctrl + Alt + V toggles Mini.",
                )}
              </p>
            )}
            <div className="pgrid">
              <button disabled={!step} onClick={() => S(step - 1)}>
                ←
              </button>
              <button
                className="primary"
                onClick={() => {
                  F("");
                  if (step < 3) S(step + 1);
                  else {
                    save({ onboard: true });
                    if (index !== tab.space) create("", index);
                    else openPanel("phantom");
                  }
                }}
              >
                {step === 3 ? tr("Начать", "Explore") : tr("Далее", "Next")} →
              </button>
            </div>
          </>
        );
      case "motion":
        return (
          <>
            {look}
            <div className="pgrid">
              {["Smooth", "Instant", "Cinematic"].map((x, i) => (
                <button
                  key={x}
                  onClick={() => save({ tempo: [210, 0, 490][i], curve: i })}
                >
                  {x}
                </button>
              ))}
            </div>
            {slider(
              tr("Переход, мс", "Transition, ms"),
              db.tempo,
              800,
              (tempo) => save({ tempo }),
            )}
            {slider(tr("Размытие", "Blur"), db.glassBlur, 55, (glassBlur) =>
              save({ glassBlur }),
            )}
            {slider(
              tr("Непрозрачность", "Opacity"),
              db.opacity,
              100,
              (opacity) => save({ opacity }),
              35,
            )}
            {check("reflections", tr("Отражения", "Reflections"))}
            {check(
              "autoEffects",
              tr("Меньше эффектов при нагрузке", "Reduce effects under load"),
            )}
            {check("loading", tr("Индикатор загрузки", "Loading animation"))}
            <div className="tester" key={db.tempo + ":" + db.curve}>
              VANTA
            </div>
            <button onClick={() => openPanel("settings")}>
              Mica · {tr("Панель инструментов", "Toolbar")}
            </button>
          </>
        );
      case "mini":
        return (
          <>
            <div className="phero">
              <small>VANTA MINI</small>
              <h1>Ctrl + Alt + V</h1>
            </div>
            {check(
              "miniHide",
              tr("Скрывать при потере фокуса", "Hide on focus loss"),
            )}
            <p>
              {tr(
                "Окно поверх приложений. Закройте его крестиком для завершения приватного сеанса Mini.",
                "Always on top. Close the window to end the Mini private session.",
              )}
            </p>
            <button onClick={() => send("miniToggle")}>
              {tr("Показать / скрыть", "Toggle Mini")}
            </button>
          </>
        );
      case "bench":
        return (
          <Bench
            tr={tr}
            source={source}
            request={() => (tab.url ? send("source", { id }) : err())}
          />
        );
      case "capture":
        return editor;
      case "cinema":
        return (
          <>
            <div className="phero">
              <small>VANTA CINEMA</small>
              <h1>{site || tr("Откройте видео", "Open a video")}</h1>
            </div>
            <div className="pgrid">
              {["halo", "pip", "seek"].map((mode, i) => (
                <button
                  disabled={!site}
                  key={mode}
                  onClick={() => {
                    openPanel();
                    setTimeout(() => cinema(mode), 220);
                  }}
                >
                  {["Ambilight", "Picture-in-Picture", "+10s"][i]}
                </button>
              ))}
            </div>
            <p>Ctrl + Shift + .　·　Ambilight</p>
            {slider(
              tr("Скорость, %", "Speed, %"),
              rate * 100,
              400,
              (v) => {
                R(v / 100);
                cinema("speed", v / 100);
              },
              25,
            )}
            {slider(tr("Громкость, %", "Volume, %"), gain, 200, (v) => {
              G(v);
              cinema("gain", rate, v);
            })}
            <p>
              {tr(
                "Усиление доступно для совместимых видео. При громкости выше 100% возможны искажения.",
                "Boost depends on video compatibility. Volume above 100% may distort audio.",
              )}
            </p>
          </>
        );
      case "ambience":
        return (
          <>
            <div className="pgrid">
              {["Glass", "Arcade"].map((x, i) => (
                <button
                  className={db.pack === i ? "on" : ""}
                  key={x}
                  onClick={() => {
                    save({ pack: i });
                    chime(i, 35, 0);
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
            {[
              tr("Открытие", "Open"),
              tr("Закрытие", "Close"),
              tr("Вкладка", "Switch"),
              tr("Пространство", "Space"),
            ].map((s, i) => (
              <div key={i}>
                {slider(s, db.alerts[i], 100, (n) => {
                  let alerts = db.alerts.slice();
                  alerts[i] = n;
                  save({ alerts });
                  chime(db.pack, n, i);
                })}
              </div>
            ))}
            <div className="pgrid">
              {music.map((x, i) => (
                <button
                  key={x}
                  className={noise === i ? "on" : ""}
                  onClick={() => setNoise(i)}
                >
                  {x}
                </button>
              ))}
            </div>
            {slider(tr("Фон", "Ambience"), db.noiseVolume, 100, (noiseVolume) =>
              save({ noiseVolume }),
            )}
            <button onClick={() => openPanel("media")}>
              {tr("Визуализатор", "Visualizer")}
            </button>
          </>
        );
      case "ghostMode":
        return (
          <>
            <div className="phero">
              <small>GHOST</small>
              <h1>{tr("Временная вкладка", "Temporary tab")}</h1>
            </div>
            <p>
              {tr(
                "Приватные вкладки не попадают в историю и восстановление. Разрешения запрещены. Загруженные файлы останутся на диске.",
                "Private tabs skip history and recovery. Permissions are denied. Downloaded files remain on disk.",
              )}
            </p>
            <div className="pgrid">
              <button onClick={() => create("", 3)}>+ Ghost</button>
              <button disabled={!site} onClick={() => create(tab.url, 3)}>
                {site || "—"}
              </button>
              <button onClick={() => send("auth", { kind: "manualLock" })}>
                Windows Hello
              </button>
            </div>
            {check(
              "safeLinks",
              tr(
                "Предупреждать о подозрительных адресах",
                "Warn about unusual addresses",
              ),
            )}
            <label className="pitem">
              {tr("Удалять историю старше", "Delete history older than")}
              <select
                value={db.retention}
                onChange={(e) => save({ retention: +e.target.value })}
              >
                {[0, 1, 7, 30].map((x) => (
                  <option key={x} value={x}>
                    {x ? x + tr(" дн.", " days") : tr("Никогда", "Never")}
                  </option>
                ))}
              </select>
            </label>
            <button onClick={() => openPanel("privacy")}>Shield</button>
          </>
        );
      case "spaces":
        return (
          <>
            {spaces.map((s, i) => (
              <div className="pitem" key={s}>
                <b
                  style={{
                    color: ["#8bc2fc", "#ce9eff", "#65dcb0", "#bbb"][i],
                  }}
                >
                  ●
                </b>
                <button onClick={() => create("", i)}>{s}</button>
                <select
                  value={db.spaceWall[i]}
                  onChange={(e) => {
                    let x = db.spaceWall.slice();
                    x[i] = +e.target.value;
                    save({ spaceWall: x });
                  }}
                >
                  {Array.from({ length: 17 }, (_, k) => (
                    <option key={k} value={k - 1}>
                      {!k
                        ? tr("Общий фон", "Default")
                        : k === 1
                          ? "Eclipse"
                          : "Live " + (k - 1)}
                    </option>
                  ))}
                </select>
                {i < 3 && (
                  <button
                    disabled={!site || tab.space === 3}
                    onClick={() =>
                      save({ routes: { ...db.routes, [site]: i } })
                    }
                  >
                    + {site || "site"}
                  </button>
                )}
              </div>
            ))}
            <p>
              {tr(
                "Правила для адресов, открытых из интерфейса VANTA",
                "Routes for addresses opened from VANTA controls",
              )}
            </p>
            {Object.entries(db.routes).map(([domain, i]) => (
              <button
                key={domain}
                onClick={() => {
                  let v = { ...db.routes };
                  delete v[domain];
                  save({ routes: v });
                }}
              >
                {domain} → {spaces[i]} ×
              </button>
            ))}
          </>
        );
      case "link":
        return (
          <>
            <textarea
              placeholder={tab.url || "https://…"}
              value={a}
              onChange={(e) => A(e.target.value)}
            />
            <div className="pgrid">
              <button
                disabled={!urls.length}
                onClick={() => A(urls.join("\n"))}
              >
                {tr("Убрать метки", "Clean URLs")}
              </button>
              <button
                disabled={!urls.length}
                onClick={() =>
                  ok(
                    urls
                      .map(
                        (url) => "[" + new URL(url).hostname + "](" + url + ")",
                      )
                      .join("\n"),
                  )
                }
              >
                Markdown
              </button>
              <button
                onClick={() =>
                  navigator.clipboard.readText().then(A).catch(err)
                }
              >
                {tr("Вставить", "Paste")}
              </button>
              <button disabled={!urls.length} onClick={() => bulk(urls, false)}>
                {tr("Открыть", "Open")} · {urls.length}
              </button>
              <button
                disabled={!urls.length || tab.space === 3}
                onClick={() => bulk(urls, true)}
              >
                {tr("Сохранить группу", "Save set")}
              </button>
              <button onClick={() => openPanel("tools")}>QR</button>
            </div>
            {urls.map((s, i) => (
              <p key={i}>
                {risk(s) ? "⚠ " : ""}
                {s}
              </p>
            ))}
          </>
        );
      case "searchPlus":
        return (
          <>
            <input
              placeholder="10 km to mi · 15 USD to EUR"
              value={a}
              onChange={(e) => A(e.target.value)}
            />
            <h1>{convert(a, db.rates) || "—"}</h1>
            {rates}
            <p>
              {tr(
                "В адресной строке введите > и название команды или 10 km to mi. Для поиска по картинке вставьте публичный URL изображения ниже.",
                "Type > and a command or 10 km to mi into the address bar. For image search paste a public image URL above.",
              )}
            </p>
            <button
              disabled={!clean(a)}
              onClick={() =>
                create(
                  "https://lens.google.com/uploadbyurl?url=" +
                    encodeURIComponent(clean(a)),
                )
              }
            >
              Google Lens ↗
            </button>
            {check(
              "preload",
              tr(
                "Заранее загружать следующую вкладку сеанса",
                "Preload next restored tab",
              ),
            )}
          </>
        );
      case "portal":
        return (
          <>
            {check(
              "portal",
              tr("Показывать виджеты Portal", "Show Portal widgets"),
            )}
            {check("depth", tr("Объёмный ландшафт", "3D terrain"))}
            <label className="pitem">
              GitHub
              <input
                placeholder="@user"
                value={db.github}
                onChange={(e) =>
                  save({
                    github: e.target.value.replace(/[^\w-]/g, "").slice(0, 39),
                  })
                }
              />
              <button
                disabled={!db.github}
                onClick={async () => {
                  try {
                    let r = await fetch(
                      "https://api.github.com/users/" +
                        db.github +
                        "/events/public",
                      { credentials: "omit", referrerPolicy: "no-referrer" },
                    );
                    if (!r.ok) throw Error();
                    N(
                      (await r.json())
                        .slice(0, 5)
                        .map((x: any) => x.type + " · " + x.repo.name),
                    );
                    F("✓");
                  } catch {
                    err();
                  }
                }}
              >
                ↻
              </button>
            </label>
            {news.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
            {rates}
            <div className="pgrid">
              <button onClick={() => openPanel("gallery")}>
                {tr("Таймер / Обои", "Countdown / Wallpaper")}
              </button>
              <button onClick={() => openPanel("downloads")}>
                {tr("Недавние файлы", "Recent files")}
              </button>
              <button
                onClick={() =>
                  download(
                    "data:application/json;charset=utf-8," +
                      encodeURIComponent(
                        JSON.stringify({
                          version: 1,
                          skin: db.skin,
                          tempo: db.tempo,
                          glassBlur: db.glassBlur,
                          depth: db.depth,
                          tone: db.tone,
                          look: [
                            db.look.a,
                            db.look.b,
                            db.look.angle,
                            db.look.gradient,
                          ],
                        }),
                      ),
                    "Vanta-theme.json",
                  )
                }
              >
                {tr("Экспорт темы", "Export theme")}
              </button>
            </div>
            <label className="pitem">
              {tr("Импорт темы", "Import theme")}
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  try {
                    const file = e.target.files![0];
                    if (file.size > 8192) throw Error();
                    const v = JSON.parse(await file.text());
                    if (
                      v.version !== 1 ||
                      ![v.skin, v.tempo, v.glassBlur, v.tone].every(
                        (x, i) =>
                          Number.isInteger(x) &&
                          x >= 0 &&
                          x <= [4, 800, 55, 15][i],
                      ) ||
                      !v.look
                        .slice(0, 2)
                        .every((x: string) => /^#[0-9a-f]{6}$/i.test(x)) ||
                      !Number.isFinite(v.look[2])
                    )
                      throw Error();
                    save({
                      ...appearance(v.skin),
                      tempo: v.tempo,
                      depth: !!v.depth,
                      glassBlur: v.glassBlur,
                      tone: v.tone,
                      look: {
                        ...db.look,
                        a: v.look[0],
                        b: v.look[1],
                        angle: v.look[2],
                        gradient: !!v.look[3],
                      },
                    });
                    F("✓");
                  } catch {
                    err();
                  }
                }}
              />
            </label>
          </>
        );
      case "replay":
        return (
          <>
            {check(
              "checkpoints",
              tr(
                "Контрольные точки каждые 5 минут",
                "Checkpoints every 5 minutes",
              ),
            )}
            <div className="pgrid">
              <button onClick={captureAll}>+ Snapshot</button>
              <button onClick={() => openPanel("snapshot")}>
                {tr("Управление", "Manage")}
              </button>
              <button onClick={() => openPanel("rewind")}>Rewind</button>
            </div>
            {db.captures.length > 0 && (
              <>
                <h2>{tr("Сравнить сеансы", "Compare sessions")}</h2>
                {[index, step].map((x, i) => (
                  <select
                    key={i}
                    value={x}
                    onChange={(e) => (i ? S : I)(+e.target.value)}
                  >
                    {db.captures.map((s, j) => (
                      <option key={j} value={j}>
                        {new Date(s.when).toLocaleString()} · {s.name}
                      </option>
                    ))}
                  </select>
                ))}
                <button
                  disabled={!capture}
                  onClick={() => restoreSnap(capture)}
                >
                  {tr("Восстановить первый", "Restore first")}
                </button>
                {capture &&
                  second &&
                  [capture, second].map((s, i) =>
                    s.tabs
                      .filter(
                        (x) =>
                          ![second, capture][i].tabs.some(
                            (t) => t.url === x.url,
                          ),
                      )
                      .map((x) => (
                        <p key={i + ":" + x.id}>
                          {i ? "+" : "−"} {x.url}
                        </p>
                      )),
                  )}
              </>
            )}
            <input
              placeholder={tr("Поиск по истории", "Search history")}
              value={a}
              onChange={(e) => A(e.target.value)}
            />
            {db.log
              .filter((x) =>
                (x.url + x.title).toLowerCase().includes(a.toLowerCase()),
              )
              .map((x) => (
                <button
                  className="timeline"
                  key={x.url}
                  onClick={() => create(x.url)}
                >
                  {visits.find((v) => v.url === x.url)?.image && (
                    <img src={visits.find((v) => v.url === x.url)?.image} />
                  )}
                  <small>{new Date(x.time || 0).toLocaleString()}</small>
                  {x.title}
                </button>
              ))}
          </>
        );
    }
  };
  return (
    <div className="phantom">
      {screen()}
      <p>{feedback}</p>
    </div>
  );
}
