import React, { useState } from "react";
import {
  Activity,
  Gauge,
  Timer,
  Cpu,
  MemoryStick,
  Gamepad2,
  ChevronRight,
  Moon,
  ShieldCheck,
  Zap,
} from "lucide-react";
import type { Data, Tab } from "./ui";
import type { Tr } from "./eclipse";
import {
  graph,
  sleepMinutes,
  type Sample,
  type Pressure,
  type GameSession,
} from "./velocity";
type Props = { tr: Tr; db: Data; save: (value: Partial<Data>) => void };
const number = (n?: number | null) =>
  n == null || n < 0 ? "—" : Math.round(n).toLocaleString();
const metrics = ["mb", "cpu", "gpu", "ram"] as const;
const hues = ["#79e5d3", "#adadff", "#f8b784", "#8dbfff"];
function Trace({ data, max }: { data: (number | null)[]; max: number }) {
  const points = data.map((n, i) =>
    n === null
      ? null
      : [(i * 534) / (data.length - 1) + 2, 91 - (86 * n) / max],
  );
  let line = "",
    fill = "";
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (!pt) continue;
    const [x, y] = pt;
    line += (points[i - 1] ? "L" : "M") + x + "," + y;
    fill += (points[i - 1] ? "L" : "M" + x + ",94 L") + x + "," + y;
    if (!points[i + 1]) fill += "L" + x + ",94 Z";
  }
  const last = points.filter(Boolean).at(-1);
  const id = React.useId().replace(/:/g, "");
  return (
    <svg
      className="trace13"
      viewBox="0 0 540 98"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".32" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
        </linearGradient>
      </defs>
      <path
        d="M0 5H540 M0 34H540 M0 63H540 M0 92H540"
        stroke="#8595b82b"
        strokeDasharray="4 5"
      />
      <path d={fill} fill={"url(#" + id + ")"} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
      {points.map(
        (a, i) =>
          a &&
          !points[i + 1] &&
          !points[i - 1] && (
            <circle key={i} cx={a[0]} cy={a[1]} r="2" fill="currentColor" />
          ),
      )}
      {last && <circle cx={last[0]} cy={last[1]} r="3" fill="currentColor" />}
    </svg>
  );
}
export function PerformanceLab({
  db,
  save,
  tr,
  history,
  pressure,
  startup,
  frames,
  rows,
  battery,
  reset,
}: Props & {
  history: Sample[];
  pressure: Pressure;
  startup: number;
  frames: number[];
  rows: Tab[];
  battery: boolean;
  reset: () => void;
}) {
  const [range, zoom] = useState(1),
    [selected, select] = useState(0);
  const key = metrics[selected],
    now = history.at(-1)?.at ?? Date.now();
  const data = graph(history, key, range, now);
  const active = history
    .filter((x) => x.at >= now - range * 60000)
    .map((x) => x[key])
    .filter((n): n is number => n != null && n >= 0);
  const peak = active.length ? Math.max(...active) : undefined;
  const mean = active.length
    ? active.reduce((a, b) => a + b, 0) / active.length
    : undefined;
  const unit = key === "mb" ? " MiB" : "%";
  const age = sleepMinutes(db.sleepAfter, pressure, battery && db.batterySaver);
  const sorted = frames.slice().sort((a, b) => a - b);
  const labels = [
    "VANTA",
    tr("ЦП · ПК", "CPU · PC"),
    tr("ГП · ПК", "GPU · PC"),
    tr("ОЗУ · ПК", "RAM · PC"),
  ];
  const ms = tr("мс", "ms"),
    min = tr("мин", "min");
  const rowCount = rows.filter((t) => t.url && !t.pending).length;
  return (
    <div
      className="velocity13"
      style={{ "--metric": hues[selected] } as React.CSSProperties}
    >
      <div className="mast13">
        <span>
          <Activity size={15} /> VELOCITY　/　BETA
        </span>
        <button onClick={reset}>
          {tr("Сбросить замеры", "Clear samples")}
        </button>
      </div>
      <div className="metrics13">
        {metrics.map((k, i) => {
          const Icon = [MemoryStick, Cpu, Zap, Gauge][i];
          return (
            <button
              key={k}
              aria-pressed={i === selected}
              onClick={() => select(i)}
            >
              <span>
                <Icon size={15} />
                {labels[i]}
              </span>
              <strong>
                {number(history.at(-1)?.[k])}
                <small>{k === "mb" ? " MiB" : "%"}</small>
              </strong>
            </button>
          );
        })}
      </div>
      <div className="plot13">
        <div className="axis13">
          <span>
            {tr("Среднее", "Average")}{" "}
            <b>
              {number(mean)}
              {unit}
            </b>
            {"　"}
            {tr("Пик", "Peak")}{" "}
            <b>
              {number(peak)}
              {unit}
            </b>
          </span>
          <div>
            {[1, 5, 15, 60].map((m) => (
              <button
                key={m}
                aria-pressed={m === range}
                onClick={() => zoom(m)}
              >
                {m} {min}
              </button>
            ))}
          </div>
        </div>
        <Trace
          data={data}
          max={key === "mb" ? Math.max(1, (peak || 0) * 1.12) : 100}
        />
        <div className="axis13">
          <small>
            −{range} {min}
          </small>
          <small>{tr("Сейчас", "Now")}</small>
        </div>
      </div>
      <div className="facts13">
        <div>
          <Timer />
          {tr("Запуск окна", "Window startup")}
          <b>
            {startup || "—"} {ms}
          </b>
        </div>
        <div>
          <Gauge />
          {tr("До кадра · p95", "Next frame · p95")}
          <b>
            {sorted.length
              ? sorted[Math.ceil(sorted.length * 0.95) - 1].toFixed(1)
              : "—"}{" "}
            {ms}
          </b>
        </div>
        <div>
          <Moon />
          {tr("Загружено", "Loaded")}
          <b>
            {rowCount} / {rows.length}
          </b>
        </div>
      </div>
      <p>
        {tr(
          "Запуск измеряется до первого кадра интерфейса. Задержка переключения — до следующего кадра, без ожидания сайта. Последние 60 минут хранятся в памяти.",
          "Startup measures the first interface frame. Switch timing ends at the next frame and excludes site loading. The last hour stays in memory.",
        )}
      </p>
      <div className="engine13">
        <div>
          <ShieldCheck />
          <b>Memory Engine 2.0</b>
          <em>
            {!db.adaptiveMemory
              ? tr("Выкл.", "Off")
              : [
                  tr("Обычный", "Normal"),
                  tr("Экономия", "Saving"),
                  tr("Высокая нагрузка", "High pressure"),
                ][pressure]}
          </em>
        </div>
        <label>
          {tr(
            "Подстраивать сон под нагрузку ОЗУ",
            "Adapt sleep to system memory pressure",
          )}
          <input
            type="checkbox"
            checked={db.adaptiveMemory}
            onChange={() => save({ adaptiveMemory: !db.adaptiveMemory })}
          />
        </label>
        <p>
          {tr("Сон после простоя", "Idle sleep")} ·{" "}
          {age ? age + " " + min : tr("Выкл.", "Off")}
          {"　·　"}
          {tr("Защита ввода и звонков", "Form and call protection")} ·{" "}
          {rows.filter((x) => x.activity).length}
        </p>
        <label>
          {tr(
            "Поэтапно открыть до 3 соседних вкладок при запуске",
            "Gradually load up to 3 nearby tabs on startup",
          )}
          <input
            type="checkbox"
            disabled={db.clear}
            checked={!db.clear && db.restore && db.stagedRestore}
            onChange={(e) =>
              save(
                e.target.checked
                  ? { stagedRestore: true, restore: true }
                  : { stagedRestore: false },
              )
            }
          />
        </label>
        <p>
          {tr(
            "Включает восстановление сеанса. Предзагрузка на паузе в игре, на батарее и при высокой нагрузке. Правки и звонки распознаются на основной странице. Для важных вкладок включите защиту вручную.",
            "Enables session restore. Warm-up pauses under pressure, in games and on battery. Edits and media capture are detected in the main page. Protect important tabs manually.",
          )}
        </p>
      </div>
    </div>
  );
}
export function GameReport({
  db,
  tr,
  save,
  sessions,
  active,
  nexus,
  open,
  clear,
}: Props & {
  sessions: GameSession[];
  active: boolean;
  nexus: boolean;
  open: () => void;
  clear: () => void;
}) {
  const last = sessions[0],
    cur = last?.during,
    before = last?.before;
  const delta =
    before?.mb != null && cur?.mb != null ? before.mb - cur.mb : null;
  const stamp = (n: number) =>
    new Date(n).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="velocity13 game13">
      <div className="mast13">
        <span>
          <Gamepad2 />{" "}
          {active
            ? tr("ИГРА ИДЁТ", "IN GAME")
            : tr("ПОСЛЕДНЯЯ СЕССИЯ", "LAST SESSION")}
        </span>
        <button onClick={open}>
          Performance Lab <ChevronRight />
        </button>
      </div>
      <h3>{last?.name || tr("Игровой режим", "Gaming mode")}</h3>
      {last ? (
        <>
          <div className="facts13">
            <div>
              {tr("Память до", "Before")}
              <b>{number(before?.mb)} MiB</b>
            </div>
            <div>
              {tr("В игре", "In game")}
              <b>{number(cur?.mb)} MiB</b>
            </div>
            <div>
              {tr("После выхода", "After exit")}
              <b>{number(last.after?.mb)} MiB</b>
            </div>
          </div>
          <p>
            {delta == null
              ? tr("Ожидание замеров", "Waiting for samples")
              : (delta >= 0
                  ? tr("Снижение", "Decrease")
                  : tr("Рост", "Increase")) +
                " · " +
                number(Math.abs(delta)) +
                " MiB"}
            {"　·　"}
            {tr("Выгружено", "Unloaded")} {last.unloaded}
          </p>
          <p>
            CPU / GPU · {tr("весь ПК", "whole PC")}
            {"　"}
            {[before, cur, last.after]
              .map((x) => number(x?.cpu) + "% / " + number(x?.gpu) + "%")
              .join("  →  ")}
          </p>
        </>
      ) : (
        <p>
          {tr(
            "Запустите игру или включите Boost. Здесь появится сравнение памяти до, во время и после сеанса.",
            "Launch a game or switch on Boost to compare memory before, during and after a session.",
          )}
        </p>
      )}
      <label>
        {tr(
          "Приостанавливать фоновые вкладки в игре",
          "Suspend background tabs during games",
        )}
        <input
          type="checkbox"
          checked={db.gameTrim}
          onChange={() => save({ gameTrim: !db.gameTrim })}
        />
      </label>
      <label>
        Nexus Link ·{" "}
        {nexus
          ? tr("Подключён", "Connected")
          : db.linkNexus
            ? tr("Ожидание", "Waiting")
            : tr("Отключён", "Off")}
        <input
          type="checkbox"
          checked={db.linkNexus}
          onChange={() => save({ linkNexus: !db.linkNexus })}
        />
      </label>
      {db.linkNexus && (
        <label>
          {tr("Реакция на режим Nexus", "Respond to Nexus")}
          <select
            value={db.nexusMode}
            onChange={(e) => save({ nexusMode: e.target.value })}
          >
            <option value="auto">Boost + Eco</option>
            <option value="boost">{tr("Только Boost", "Boost only")}</option>
            <option value="monitor">
              {tr("Только показатели", "Monitor only")}
            </option>
          </select>
        </label>
      )}
      {sessions.length > 0 && (
        <details>
          <summary>
            {tr("Игровые сессии", "Gaming sessions")} · {sessions.length}
          </summary>
          {sessions.map((s) => (
            <div className="history13" key={s.started}>
              <b>{s.name}</b> {stamp(s.started)} —{" "}
              {s.ended ? stamp(s.ended) : "●"} {s.nexus ? " · Nexus" : ""}
              <span>
                {number(s.before?.mb)} → {number(s.during?.mb)} →{" "}
                {number(s.after?.mb)} MiB
              </span>
            </div>
          ))}
          <button onClick={clear}>
            {tr("Очистить завершённые", "Clear finished")}
          </button>
        </details>
      )}
    </div>
  );
}
