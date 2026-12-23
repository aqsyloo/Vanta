import React, { useEffect, useRef, useState } from "react";
import { universe, planets } from "../docs/space.js";
import type { Data, Tab } from "./ui";
import { laterTime, safeLater, type Rule } from "./nebula";
import type { Tr } from "./eclipse";

export const loadBody = (n: number) => "/orbit/" + (10 + n);
export function Atlas({
  db,
  tr,
  apply,
  paused,
}: {
  db: Data;
  tr: Tr;
  apply: (n: number) => void;
  paused: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const api = useRef<ReturnType<typeof universe> | null>(null);
  const [index, focus] = useState(-1);
  useEffect(() => {
    const a = universe(ref.current!, {
      scene: 40,
      interactive: true,
      load: loadBody,
      paused,
      ru: db.lang === "ru",
      pace: db.pace,
      fps: db.fps,
      pick: focus,
      focus: index,
    });
    api.current = a;
    return () => a.dispose();
  }, [db.fps, db.pace, paused, db.lang]);
  function pick(i: number) {
    api.current?.choose(i);
    focus(i);
  }
  return (
    <div className="atlas12">
      <canvas ref={ref} aria-label={tr("Карта планет", "Planet map")} />
      <div className="zoom12">
        <button aria-label="Zoom out" onClick={() => api.current?.magnify(0.8)}>
          −
        </button>
        <button onClick={() => pick(-1)}>◎</button>
        <button aria-label="Zoom in" onClick={() => api.current?.magnify(1.25)}>
          +
        </button>
      </div>
      <div className="choose12">
        {planets.map((p, i) => (
          <button key={i} aria-pressed={i === index} onClick={() => pick(i)}>
            <i style={{ background: p[4] }} />
            {p[db.lang === "ru" ? 1 : 0]}
          </button>
        ))}
      </div>
      <div className="nline">
        <span>
          {tr(
            "Вращайте мышью, приближайте колесом. Масштаб условный.",
            "Drag to orbit, scroll to zoom. Distances are illustrative.",
          )}
        </span>
        <button
          className="primary"
          onClick={() => apply(index < 0 ? 40 : planets[index][2])}
        >
          {tr("На фон", "Set wallpaper")} ·{" "}
          {index < 0
            ? tr("Система", "System")
            : planets[index][db.lang === "ru" ? 1 : 0]}
        </button>
      </div>
    </div>
  );
}
type Props = {
  tr: Tr;
  db: Data;
  save: (v: Partial<Data>) => void;
  rows: Tab[];
  tab: Tab;
  previews: Record<number, string>;
  select: (id: number) => void;
  close: (id: number) => void;
  batch: (ts: Tab[]) => void;
  open: (q: string) => void;
  restore: (s: Data["captures"][number]) => void;
  capture: () => void;
  can: (t: Tab) => boolean;
  idle: Map<number, number>;
  wake: (i: number) => void;
  scroll: (v: number) => void;
};
export function Overview({
  tr,
  db,
  save,
  rows,
  tab,
  previews,
  select,
  close,
  batch,
  open,
  restore,
  capture,
  can,
  idle,
  wake,
  scroll,
}: Props) {
  const [mode, setMode] = useState(0),
    [q, setQ] = useState(""),
    [delay, setDelay] = useState(60),
    [age, setAge] = useState(60),
    [page, setPage] = useState(0);
  const hide = tab.space === 3 || db.streamer;
  const available = !hide && !db.clear;
  const now = Date.now(),
    seen = new Set<string>(),
    dupes = new Set<number>();
  for (const t of [
    tab,
    ...rows
      .filter((t) => t !== tab)
      .sort((a, b) => Number(can(a)) - Number(can(b))),
  ]) {
    if (!t.url) continue;
    if (seen.has(t.url) && can(t)) dupes.add(t.id);
    seen.add(t.url);
  }
  const shown = rows
    .filter(
      (t) =>
        !q || (t.title + " " + t.url).toLowerCase().includes(q.toLowerCase()),
    )
    .filter(
      (t) =>
        mode !== 1 ||
        dupes.has(t.id) ||
        (can(t) && now - (idle.get(t.id) ?? now) >= age * 60000),
    );
  const origin = tab.url ? new URL(tab.url).origin : "",
    rule = db.rules12[origin] || {};
  const edit = (change: Rule) =>
    save({ rules12: { ...db.rules12, [origin]: { ...rule, ...change } } });
  const place = tab.space + "|" + tab.url;
  const saved = db.places[place];
  const pageNow = Math.max(0, Math.min(page, Math.ceil(shown.length / 36) - 1));
  return (
    <div className="neb12">
      <div className="nline">
        {[
          tr("Все вкладки", "All tabs"),
          tr("Очистка", "Smart Cleanup"),
          tr("Отложенные", "Snoozed"),
          "Time Machine",
          tr("Правила сайта", "Site rules"),
        ].map((s, i) => (
          <button
            key={s}
            disabled={i > 1 && !available}
            aria-pressed={mode === i}
            onClick={() => {
              setMode(i);
              setPage(0);
              setQ("");
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {mode < 2 && (
        <>
          <div className="nline">
            <input
              type="search"
              placeholder={tr("Найти вкладку", "Find a tab")}
              value={q}
              onChange={(e) => {
                setPage(0);
                setQ(e.target.value);
              }}
            />
            <span>
              {shown.length} / {rows.length}
            </span>
            {mode === 0 && available && (
              <select value={delay} onChange={(e) => setDelay(+e.target.value)}>
                {[5, 60, 0, -1].map((n, i) => (
                  <option key={i} value={n}>
                    {tr(
                      ["Через 5 мин", "Через час", "В 19:00", "Завтра в 9:00"][
                        i
                      ],
                      [
                        "In 5 min",
                        "In an hour",
                        "At 19:00",
                        "Tomorrow at 09:00",
                      ][i],
                    )}
                  </option>
                ))}
              </select>
            )}
            {mode === 1 && (
              <>
                <select value={age} onChange={(e) => setAge(+e.target.value)}>
                  {[15, 60, 180, 720].map((n) => (
                    <option key={n} value={n}>
                      {n} {tr("мин простоя", "min idle")}
                    </option>
                  ))}
                </select>
                <button
                  disabled={!shown.length}
                  onClick={() => {
                    if (
                      confirm(
                        tr(
                          "Закрыть выбранные вкладки? Несохранённые данные могут быть потеряны.",
                          "Close the matching tabs? Unsaved edits may be lost.",
                        ),
                      )
                    )
                      batch(shown);
                  }}
                >
                  {tr("Закрыть найденные", "Close matches")}
                </button>
              </>
            )}
            <button onClick={() => open("solar")}>
              ◎ {tr("Планеты", "Planets")}
            </button>
          </div>
          {shown.length > 36 && (
            <div className="nline">
              <button disabled={!pageNow} onClick={() => setPage(pageNow - 1)}>
                ←
              </button>
              {pageNow + 1} / {Math.ceil(shown.length / 36)}
              <button
                disabled={(pageNow + 1) * 36 >= shown.length}
                onClick={() => setPage(pageNow + 1)}
              >
                →
              </button>
            </div>
          )}
          <div className="grid12">
            {shown.slice(pageNow * 36, pageNow * 36 + 36).map((t) => (
              <div key={t.id} className={t.id === tab.id ? "active12" : ""}>
                <button onClick={() => select(t.id)}>
                  {!hide && previews[t.id] ? (
                    <img src={previews[t.id]} />
                  ) : (
                    <b>
                      {hide ? "◇" : (t.title || "V").slice(0, 1).toUpperCase()}
                    </b>
                  )}
                  <span>
                    {db.streamer
                      ? "•••"
                      : t.title || tr("Новая вкладка", "New tab")}
                  </span>
                </button>
                <div className="nline">
                  {mode === 1 && (
                    <small>
                      {dupes.has(t.id)
                        ? tr("Дубликат", "Duplicate")
                        : tr("Простой", "Idle")}
                    </small>
                  )}
                  {mode === 0 &&
                    available &&
                    t.url &&
                    !t.protected &&
                    !t.pin &&
                    !t.detached &&
                    !t.playing &&
                    !t.busy &&
                    db.later.length < 100 && (
                      <button
                        disabled={t.id !== tab.id && !can(t)}
                        onClick={() => {
                          const item = safeLater([
                            {
                              url: t.url,
                              title: t.title,
                              space: t.space,
                              wake: laterTime(delay, Date.now()),
                            },
                          ]);
                          if (
                            item.length &&
                            confirm(
                              tr(
                                "Отложить адрес? Несохранённые изменения страницы не сохранятся.",
                                "Snooze this URL? Unsaved page edits will be lost.",
                              ),
                            )
                          ) {
                            save({ later: [...db.later, ...item] });
                            close(t.id);
                          }
                        }}
                      >
                        ◷ {tr("Отложить", "Snooze")}
                      </button>
                    )}
                  <button disabled={!!t.protected} onClick={() => close(t.id)}>
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
          {!shown.length && (
            <p>{tr("Подходящих вкладок нет", "No matching tabs")}</p>
          )}
        </>
      )}
      {available && mode === 2 && (
        <>
          <p>
            {tr(
              "Вкладки вернутся в исходное пространство в назначенное время или при следующем запуске.",
              "Tabs return to their original space at the scheduled time or on next launch.",
            )}
          </p>
          {db.later.map((t, i) => (
            <div className="nline" key={i}>
              <span>
                {t.title} · {new Date(t.wake).toLocaleString(db.lang)}
              </span>
              <button onClick={() => wake(i)}>
                {tr("Вернуть", "Restore")}
              </button>
              <button
                onClick={() => save({ later: db.later.filter((v) => v !== t) })}
              >
                ×
              </button>
            </div>
          ))}
        </>
      )}
      {available && mode === 3 && (
        <>
          <div className="nline">
            <button onClick={capture}>
              {tr("Сохранить сейчас", "Save now")}
            </button>
            <button
              aria-pressed={db.checkpoints}
              onClick={() => save({ checkpoints: !db.checkpoints })}
            >
              {tr("Автоснимки · 5 мин", "Auto snapshots · 5 min")}
            </button>
          </div>
          <p>
            {tr(
              "Восстановление добавит вкладки. Приватные страницы пропускаются.",
              "Restore adds tabs to this session. Private pages are skipped.",
            )}
          </p>
          {db.captures.map((s, i) => (
            <details key={s.when}>
              <summary>
                {new Date(s.when).toLocaleString(db.lang)} · {s.tabs.length} ·{" "}
                {s.name}
              </summary>
              <div className="nline">
                <button className="primary" onClick={() => restore(s)}>
                  {tr("Вернуть все", "Restore all")}
                </button>
                <button
                  onClick={() =>
                    save({ captures: db.captures.filter((v) => v !== s) })
                  }
                >
                  {tr("Удалить", "Delete")}
                </button>
              </div>
              {s.tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() =>
                    restore({ ...s, tabs: [t], tiles: [t.id], active: t.id })
                  }
                >
                  ↗ {t.title || t.url}
                </button>
              ))}
            </details>
          ))}
        </>
      )}
      {available &&
        mode === 4 &&
        (origin ? (
          <>
            <h2>{origin}</h2>
            <div className="nline">
              <input
                type="color"
                value={rule.accent || "#9abaff"}
                onChange={(e) => edit({ accent: e.target.value })}
              />
              <button onClick={() => edit({ accent: "" })}>
                {tr("Автоцвет", "Auto accent")}
              </button>
              {(["dark", "remember", "keep"] as const).map((k, i) => (
                <button
                  key={k}
                  aria-pressed={!!rule[k]}
                  onClick={() => edit({ [k]: !rule[k] })}
                >
                  {tr(
                    ["Тёмная страница", "Запоминать позицию", "Не усыплять"][i],
                    ["Dark page", "Remember position", "Keep awake"][i],
                  )}
                </button>
              ))}
            </div>
            <p>
              {tr(
                "Позиция чтения хранится на этом устройстве для каждого адреса. Откройте страницу и нажмите «Продолжить».",
                "Reading position is saved locally per URL. Reopen this page and press Continue.",
              )}
            </p>
            {saved > 0 && (
              <button className="primary" onClick={() => scroll(saved)}>
                {tr("Продолжить", "Continue")} · {Math.round(saved * 100)}%
              </button>
            )}
            <button
              onClick={() => {
                const rules12 = { ...db.rules12 };
                delete rules12[origin];
                save({
                  rules12,
                  places: Object.fromEntries(
                    Object.entries(db.places).filter(
                      ([k]) => !k.slice(2).startsWith(origin + "/"),
                    ),
                  ),
                });
              }}
            >
              {tr("Сбросить правила и позиции", "Reset rules and positions")}
            </button>
          </>
        ) : (
          <p>
            {tr(
              "Откройте сайт для настройки",
              "Open a website to configure it",
            )}
          </p>
        ))}
    </div>
  );
}
