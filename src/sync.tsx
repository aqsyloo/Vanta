import React, { useEffect, useRef, useState } from "react";
import type { Data, Entry } from "./ui";
import { bookmarks } from "./studio";
import { download } from "./capture";
import { seal, unlock, historyFile, addresses } from "./backup";
import { empty } from "./obsidian";
import type { Tr } from "./eclipse";
type Params = {
  db: Data;
  tr: Tr;
  save: (v: Partial<Data>) => void;
  message: (v: string) => void;
};
function prefs(d: Partial<Data>) {
  const out: Partial<Data> = {};
  if (["ru", "en"].includes(d.lang!)) out.lang = d.lang;
  if (["DuckDuckGo", "Google", "Яндекс"].includes(d.engine!))
    out.engine = d.engine;
  if (
    [
      "light",
      "dark",
      "oled",
      "eclipse",
      "obsidian",
      "frost",
      "midnight",
      "custom",
      "titanium",
      "carbon",
    ].includes(d.theme!)
  )
    out.theme = d.theme;
  if (["compact", "regular", "roomy"].includes(d.density!))
    out.density = d.density;
  if (typeof d.accent === "string" && /^#[a-f0-9]{6}$/i.test(d.accent))
    out.accent = d.accent;
  for (let [k, min, max] of [
    ["tone", 0, 15],
    ["skin", 0, 4],
    ["particles", 0, 4],
    ["brightness", 45, 120],
    ["glassBlur", 0, 55],
    ["radius", 0, 30],
    ["opacity", 35, 100],
    ["scene", 0, 45],
    ["tempo", 0, 800],
    ["fontChoice", 0, 4],
  ] as const) {
    const v = d[k];
    if (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max)
      out[k] = v;
  }
  if (
    Array.isArray(d.spaceWall) &&
    d.spaceWall.length === 4 &&
    d.spaceWall.every((v) => Number.isInteger(v) && v >= -1 && v <= 15)
  )
    out.spaceWall = d.spaceWall;
  if (
    typeof d.iconWeight === "number" &&
    d.iconWeight >= 1 &&
    d.iconWeight <= 3
  )
    out.iconWeight = d.iconWeight;
  if (typeof d.ink === "string" && /^#[a-f0-9]{6}$/i.test(d.ink))
    out.ink = d.ink;
  return out;
}
function snapshot(d: Data) {
  return {
    version: 1,
    prefs: prefs(d),
    stars: d.stars,
    events: d.events,
    notes: d.notes,
    desks: [0, 1, 2].map((i) => d.desks[i] || empty),
    flows: d.flows.filter((f) => f.space < 3),
    styles: d.profiles.map((p) => ({ name: p.name, style: prefs(p.style) })),
  };
}
function restore(s: any): Partial<Data> {
  if (s.version !== 1 || s.desks?.length !== 3) throw Error();
  const desks = s.desks.map((v: any) => ({
    ...empty,
    note: String(v.note || "").slice(0, 30000),
    columns: [4, 5, 6, 7, 8].includes(v.columns) ? v.columns : 6,
    links: addresses(v.links, 36),
    tasks: v.tasks.slice(0, 200).map((t: any) => ({
      text: String(t.text).slice(0, 500),
      done: !!t.done,
    })),
  }));
  const flows = s.flows
    .filter((f: any) => [0, 1, 2].includes(f.space))
    .map((f: any) => ({
      space: f.space,
      urls: addresses(
        f.urls.map((url: string) => ({ url })),
        4,
      ).map((x) => x.url),
      x: Number(f.x) || 0.5,
      y: Number(f.y) || 0.5,
    }))
    .filter((x: any) => x.urls.length > 1);
  return {
    ...prefs(s.prefs),
    events: (s.events ?? []).filter(
      (x: any) =>
        [0, 1, 2].includes(x.space) &&
        Number.isFinite(x.when) &&
        typeof x.what === "string",
    ),
    notes: Object.fromEntries(
      Object.entries(s.notes || {}).filter(
        (pair): pair is [string, string] =>
          /^[012]-https?:/.test(pair[0]) && typeof pair[1] === "string",
      ),
    ),
    desks: { ...desks },
    flows,
    stars: addresses(s.stars, 10000),
    profiles: s.styles.slice(0, 16).map((p: any) => ({
      name: String(p.name).slice(0, 40),
      style: prefs(p.style),
    })),
  };
}
export function useSync({
  db,
  tr,
  save,
  message,
  locked,
  send,
}: Params & { locked: boolean; send: (op: string, data: any) => void }) {
  const [folder, path] = useState(""),
    [pass, secret] = useState(""),
    [auto, toggle] = useState(false),
    [names, list] = useState<string[]>([]),
    [busy, set] = useState(false),
    [status, info] = useState("");
  const state = useRef({ db, folder, pass, locked }),
    latest = useRef(""),
    active = useRef(false);
  state.current = { db, folder, pass, locked };
  const pending = useRef(new Map<string, (m: any) => void>());
  function receive(m: any) {
    pending.current.get(m.request)?.(m);
  }
  function io(action: string, name = "", data = "") {
    return new Promise<any>((ok, no) => {
      let request = crypto.randomUUID(),
        timer = setTimeout(() => {
          pending.current.delete(request);
          no();
        }, 20000);
      pending.current.set(request, (m) => {
        clearTimeout(timer);
        pending.current.delete(request);
        if (m.failed || state.current.locked || folder !== state.current.folder)
          no();
        else {
          list(m.names);
          ok(m);
        }
      });
      send("archive", { request, action, name, data, folder });
    });
  }
  async function run(action: string, name = "") {
    if (active.current || locked) return;
    active.current = true;
    set(true);
    info("");
    try {
      if (action === "list") {
        const m = await io("list");
        info(String(m.names.length));
        return;
      }
      if (action === "put" || action === "tick") {
        let payload = snapshot(state.current.db);
        if (action === "tick") {
          let all = await io("list");
          if (all.names.length && latest.current !== all.names[0]) {
            const v = restore(
              await unlock((await io("get", all.names[0])).data, pass),
            );
            if (state.current.locked || state.current.pass !== pass) return;
            const d = state.current.db,
              stars = addresses([...d.stars, ...v.stars!], 10000);
            if (stars.length > d.stars.length) {
              save({ stars });
              payload.stars = stars;
              message(tr("Синхронизация закладок", "Bookmarks synced"));
            }
            latest.current = all.names[0];
          }
          if (JSON.stringify(payload) === last.current) return;
        }
        let data = await seal(payload, pass);
        if (state.current.locked || state.current.pass !== pass) return;
        let m = await io("put", "", data);
        latest.current = m.written;
        last.current = JSON.stringify(payload);
      } else {
        const data = await unlock((await io("get", name)).data, pass);
        if (state.current.locked || state.current.pass !== pass) return;
        const change = restore(data);
        if (action === "merge")
          save({
            stars: addresses(
              [...state.current.db.stars, ...change.stars!],
              10000,
            ),
          });
        else if (
          confirm(
            tr(
              "Заменить закладки, оформление и пространства выбранной копией?",
              "Replace bookmarks, appearance and spaces with this version?",
            ),
          )
        )
          save(change);
        else return;
        latest.current = name;
      }
      info("✓ " + new Date().toLocaleTimeString());
    } catch {
      const s = tr(
        "Проверьте папку, пароль и формат копии",
        "Check folder, passphrase and backup format",
      );
      info(s);
      message(s);
      toggle(false);
    } finally {
      active.current = false;
      set(false);
    }
  }
  const last = useRef("");
  useEffect(() => {
    if (locked) {
      secret("");
      toggle(false);
      list([]);
    }
  }, [locked]);
  useEffect(() => {
    if (!auto || locked) return;
    run("tick");
    let id = setInterval(() => run("tick"), 60000);
    return () => clearInterval(id);
  }, [auto, locked, folder, pass]);
  return {
    receive,
    view: (
      <div className="hz">
        <h2>{tr("Резервная копия в папке","Back up to a folder")}</h2>
        <p>
          {tr(
            "Укажите существующую папку на компьютере или в OneDrive. Пароль нужен для восстановления. VANTA не сохраняет его на диске.",
            "Choose an existing local or OneDrive folder. Keep the passphrase for recovery. VANTA does not store it on disk.",
          )}
        </p>
        <input
          disabled={busy || auto}
          placeholder="C:\\Users\\…\\OneDrive\\Vanta"
          value={folder}
          onChange={(e) => {
            path(e.target.value);
            list([]);
            latest.current = "";
            last.current = "";
          }}
        />
        <input
          type="password"
          autoComplete="new-password"
          disabled={busy || auto}
          placeholder={tr(
            "Пароль от 12 символов",
            "Passphrase · 12+ characters",
          )}
          value={pass}
          onChange={(e) => secret(e.target.value)}
        />
        <div className="hline">
          <button
            disabled={busy || !folder || pass.length < 12}
            onClick={() => run("put")}
          >
            {tr("Создать копию", "Back up")}
          </button>
          <button disabled={busy || !folder} onClick={() => run("list")}>
            {tr("Найти версии", "List versions")}
          </button>
          <small>{status}</small>
        </div>
        <label>
          <input
            disabled={busy || !folder || pass.length < 12}
            type="checkbox"
            checked={auto}
            onChange={() => toggle(!auto)}
          />
          {tr(
            "Синхронизировать закладки и сохранять изменения каждую минуту до блокировки или выхода",
            "Merge bookmarks and back up changes every minute until locked or closed",
          )}
        </label>
        <p>
          {tr(
            "Копия содержит закладки, основные настройки, темы, заметки и задачи пространств, группы Flow. Автосинхронизация только добавляет закладки. Старые файлы не удаляются.",
            "Includes bookmarks, core preferences, themes, workspace notes and tasks, and Flow groups. Auto sync only adds bookmarks. Old files are retained.",
          )}
        </p>
        {names.map((n) => (
          <div key={n} className="hline">
            <span>
              {new Date(parseInt(n.slice(6, -6), 16) / 1e6).toLocaleString()}
            </span>
            <button
              disabled={busy || pass.length < 12}
              onClick={() => run("merge", n)}
            >
              {tr("Объединить", "Merge")}
            </button>
            <button
              disabled={busy || auto || pass.length < 12}
              onClick={() => run("restore", n)}
            >
              {tr("Восстановить", "Restore")}
            </button>
          </div>
        ))}
      </div>
    ),
  };
}
export function Importer({ db, tr, save, message }: Params) {
  const [data, put] = useState<Partial<Data>>({});
  const names = [
    tr("Закладки", "Bookmarks"),
    tr("История", "History"),
    tr("Настройки и поиск", "Settings & search"),
  ];
  const [selected, choose] = useState([true, true, true]);
  const merge = (a: Entry[], b: Entry[]) => {
    const seen = new Set(a.map((x) => x.url));
    return b.filter((x) => {
      if (seen.has(x.url)) return false;
      seen.add(x.url);
      return true;
    });
  };
  const stars = merge(db.stars, data.stars || []),
    log = merge(db.log, data.log || []);
  return (
    <div className="hz">
      <p>Chrome · Edge · Firefox · Opera · Brave</p>
      <details className="hosts99">
        <summary>
          {tr("Как перенести закладки", "How to move bookmarks")}
        </summary>
        <p>
          {tr(
            "Выберите экспорт в HTML в менеджере закладок Chrome, Edge или Firefox. Откройте файл ниже. VANTA проверит адреса и покажет новые закладки до импорта.",
            "Export an HTML file from the bookmarks manager in Chrome, Edge or Firefox. Choose it below to preview new bookmarks before importing.",
          )}
        </p>
      </details>
      {names.map((n, i) => (
        <div className="hline" key={n}>
          <input
            type="checkbox"
            checked={selected[i]}
            onChange={() => choose(selected.map((v, j) => (j === i ? !v : v)))}
          />
          <b>{n}</b>
          <small>{["HTML / JSON", "JSON / CSV", "VANTA JSON"][i]}</small>
          <input
            type="file"
            accept={[".html,.htm,.json", ".json,.csv", ".json"][i]}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                if (f.size > 16000000) throw Error();
                const result =
                  i === 0
                    ? { stars: await bookmarks(f) }
                    : i === 1
                      ? { log: historyFile(await f.text()) }
                      : prefs(JSON.parse(await f.text()));
                if (
                  !Object.keys(result).length ||
                  !Object.values(result).some(
                    (v) => !Array.isArray(v) || v.length,
                  )
                )
                  throw Error();
                put((prev) => ({ ...prev, ...result }));
              } catch {
                message(tr("Нет совместимых данных", "No compatible data"));
              }
            }}
          />
        </div>
      ))}
      <p>
        ★ +{stars.length}　◷ +{log.length}　
        {Object.keys(data)
          .filter((x) => !["stars", "log"].includes(x))
          .join(" · ")}
      </p>
      {!!stars.length && (
        <details className="hosts99">
          <summary>
            {tr("Новые закладки", "New bookmarks")} · {stars.length}
          </summary>
          {stars.slice(0, 40).map((x) => (
            <p key={x.url}>
              {x.title} · {new URL(x.url).hostname}
            </p>
          ))}
          {stars.length > 40 && <small>+{stars.length - 40}</small>}
        </details>
      )}
      <div className="hline">
        <button
          disabled={!Object.keys(data).length}
          onClick={() => {
            save({
              ...(selected[2] ? prefs(data) : {}),
              ...(selected[0] ? { stars: [...db.stars, ...stars] } : {}),
              ...(selected[1]
                ? { log: [...db.log, ...log].slice(0, 200) }
                : {}),
            });
            put({});
            message("✓");
          }}
        >
          {tr("Импорт без повторов", "Import unique items")}
        </button>
        <button
          onClick={() =>
            download(
              "data:application/json," +
                encodeURIComponent(JSON.stringify(prefs(db))),
              "VANTA-settings.json",
            )
          }
        >
          {tr("Экспорт настроек", "Export settings")}
        </button>
      </div>
    </div>
  );
}
