import { eta } from "./ultimate";
import React, { useEffect, useRef, useState } from "react";
import {
  FileImage,
  FileText,
  FileMusic,
  FileArchive,
  CalendarDays,
  Timer,
  NotebookPen,
  Check,
  Plus,
  X,
  Trash2,
  Eye,
  EyeOff,
  KeyRound,
  Globe,
  ArrowUpRight,
  Pause,
  Play,
  SquareArrowOutUpRight,
  ShieldCheck,
  LockKeyhole,
  RotateCcw,
  ListChecks,
} from "lucide-react";

type Tr = (a: string, b: string) => string;
export type Desk = {
  note: string;
  tasks: { text: string; done: boolean }[];
  links: { title: string; url: string }[];
  columns: number;
  widget: number;
};
export const empty: Desk = {
  note: "",
  tasks: [],
  links: [],
  columns: 6,
  widget: 0,
};
export const settings = {
  autoHide: false,
  opacity: 92,
  lockStart: false,
  lockIdle: 0,
  peek: true,
  autoInstall: false,
  quiet: true,
  pressure: 0,
  memory: 0,
  effects: true,
  desks: {} as Record<number, Desk>,
  flows: [] as { space: number; urls: string[]; x: number; y: number }[],
  pulse: false,
  usage: {} as Record<string, number>,
};
export type Secret = {
  url: string;
  login: string;
  password: string;
  notes?: string;
};
function sameOrigin16(a: string, b: string) {
  try {
    return (
      new URL(a).protocol === "https:" &&
      new URL(a).origin === new URL(b).origin
    );
  } catch {
    return false;
  }
}
export function Vault({
  items,
  send,
  tr,
  url,
  go,
}: {
  items: Secret[] | null;
  send: (op: string, data?: any) => void;
  tr: Tr;
  url: string;
  go: (s: string) => void;
}) {
  const [edit, set] = useState<Secret>({ url, login: "", password: "" }),
    [reveal, show] = useState(-1),
    [index, pick] = useState(-1);
  function valid() {
    try {
      const u = new URL(edit.url);
      return /^https?:$/.test(u.protocol) && !u.username && !u.password;
    } catch {
      return false;
    }
  }
  if (!items)
    return (
      <div className="safe">
        <ShieldCheck />
        <h2>Windows Hello</h2>
        <p>
          {tr(
            "Используйте PIN Windows или биометрию. Пароли и защищённые закладки сохраняются локально с помощью DPAPI.",
            "Use your Windows PIN or biometrics. DPAPI encrypts passwords and protected bookmarks on this PC.",
          )}
        </p>
        <button
          className="primary"
          onClick={() => send("auth", { kind: "vault" })}
        >
          <KeyRound />
          {tr("Открыть хранилище", "Unlock vault")}
        </button>
      </div>
    );
  function write(next: Secret[]) {
    show(-1);
    pick(-1);
    set({ url: "", login: "", password: "" });
    send("vaultSave", { items: next });
  }
  return (
    <>
      <div className="tools">
        <small>DPAPI · Windows Hello</small>
        <button onClick={() => send("seal")}>
          <LockKeyhole />
          {tr("Закрыть", "Lock")}
        </button>
      </div>
      <div className="secret">
        <input
          placeholder="https://"
          value={edit.url}
          onChange={(e) => set({ ...edit, url: e.target.value })}
        />
        <input
          autoComplete="off"
          placeholder={tr("Логин", "Username")}
          value={edit.login}
          onChange={(e) => set({ ...edit, login: e.target.value })}
        />
        <input
          autoComplete="new-password"
          type="password"
          placeholder={tr("Пароль", "Password")}
          value={edit.password}
          onChange={(e) => set({ ...edit, password: e.target.value })}
        />
        <button
          disabled={!valid()}
          onClick={() =>
            write(
              index < 0
                ? [...items, edit]
                : items.map((x, i) => (i === index ? edit : x)),
            )
          }
        >
          <Check />
          {edit.password
            ? tr("Сохранить пароль", "Save password")
            : tr("Защитить закладку", "Save bookmark")}
        </button>
      </div>
      <div className="tools">
        <input
          style={{ flex: 1 }}
          placeholder={tr("Защищённая заметка", "Protected note")}
          autoComplete="off"
          maxLength={4096}
          value={edit.notes || ""}
          onChange={(e) => set({ ...edit, notes: e.target.value })}
        />
        <button
          onClick={() =>
            set({
              ...edit,
              password: btoa(
                String.fromCharCode(
                  ...crypto.getRandomValues(new Uint8Array(18)),
                ),
              ),
            })
          }
        >
          {tr("Создать пароль", "Generate password")}
        </button>
      </div>
      {items.map((x, i) => (
        <div className="entry" key={i}>
          <button onClick={() => go(x.url)}>
            <Globe />
            <span>
              {x.url}
              <small>{x.login}</small>
            </span>
          </button>
          {x.password && (
            <>
              {sameOrigin16(url, x.url) && (
                <button onClick={() => send("fill16", { index: i })}>
                  {tr("Заполнить", "Fill")}
                </button>
              )}
              <code>{reveal === i ? x.password : "••••••"}</code>
              <button onClick={() => show(reveal === i ? -1 : i)}>
                {reveal === i ? <EyeOff /> : <Eye />}
              </button>
            </>
          )}
          <button
            onClick={() => {
              pick(i);
              set(x);
            }}
          >
            {tr("Изменить", "Edit")}
          </button>
          <button
            onClick={() => {
              if (confirm(tr("Удалить запись?", "Delete entry?")))
                write(items.filter((_, j) => i !== j));
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </>
  );
}
export function Links({
  desk,
  save,
  tr,
}: {
  desk: Desk;
  save: (d: Partial<Desk>) => void;
  tr: Tr;
}) {
  const [url, set] = useState(""),
    [name, title] = useState("");
  function add() {
    try {
      let u = new URL(url.includes("://") ? url : "https://" + url);
      if (
        !/^https?:$/.test(u.protocol) ||
        u.username ||
        u.password ||
        desk.links.some((x) => x.url === u.href)
      )
        throw Error();
      save({
        links: [...desk.links, { title: name || u.hostname, url: u.href }],
      });
      set("");
      title("");
    } catch {
      alert(tr("Проверьте адрес или дубликаты", "Check URL or duplicates"));
    }
  }
  return (
    <>
      <h2>{tr("Быстрые ссылки пространства", "Space shortcuts")}</h2>
      <label>
        {tr("Столбцы", "Columns")}
        <input
          type="range"
          min="3"
          max="6"
          value={desk.columns}
          onChange={(e) => save({ columns: +e.target.value })}
        />
        {desk.columns}
      </label>
      <div className="tools">
        <input
          placeholder={tr("Название", "Title")}
          maxLength={24}
          value={name}
          onChange={(e) => title(e.target.value)}
        />
        <input
          placeholder="https://"
          value={url}
          onChange={(e) => set(e.target.value)}
        />
        <button disabled={!url || desk.links.length >= 12} onClick={add}>
          <Plus />
        </button>
      </div>
      {desk.links.map((x) => (
        <div className="entry" key={x.url}>
          <span>{x.title}</span>
          <button
            onClick={() => save({ links: desk.links.filter((y) => y !== x) })}
          >
            <X />
          </button>
        </div>
      ))}
    </>
  );
}
export function DeskPanel({
  desk,
  save,
  tr,
  ru,
  remain,
  running,
  toggle,
  reset,
}: {
  desk: Desk;
  save: (d: Partial<Desk>) => void;
  tr: Tr;
  ru: boolean;
  remain: number;
  running: boolean;
  toggle: () => void;
  reset: (n: number) => void;
}) {
  const [task, set] = useState(""),
    [month, move] = useState(0),
    [note, write] = useState(desk.note);
  React.useEffect(() => write(desk.note), [desk.note]);
  const today = new Date(),
    date = new Date(today.getFullYear(), today.getMonth() + month, 1),
    n = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate(),
    skip = (date.getDay() + 6) % 7;
  const icons = [<CalendarDays />, <NotebookPen />, <ListChecks />, <Timer />];
  function add() {
    if (task.trim()) {
      save({ tasks: [...desk.tasks, { text: task.trim(), done: false }] });
      set("");
    }
  }
  return (
    <div className={"desk " + (desk.widget ? "expanded" : "")}>
      {desk.widget > 0 && (
        <div className="deskBody" key={desk.widget}>
          {desk.widget === 1 && (
            <>
              <div className="tools">
                <button onClick={() => move(month - 1)}>‹</button>
                <b>
                  {date.toLocaleDateString(ru ? "ru" : "en", {
                    month: "long",
                    year: "numeric",
                  })}
                </b>
                <button onClick={() => move(month + 1)}>›</button>
              </div>
              <div className="calendar">
                {(ru ? "Пн Вт Ср Чт Пт Сб Вс" : "Mo Tu We Th Fr Sa Su")
                  .split(" ")
                  .map((d) => (
                    <small key={d}>{d}</small>
                  ))}
                {Array.from({ length: skip + n }, (_, i) => (
                  <span
                    key={i}
                    className={
                      !month && i - skip + 1 === today.getDate() ? "today" : ""
                    }
                  >
                    {i < skip ? "" : i - skip + 1}
                  </span>
                ))}
              </div>
            </>
          )}
          {desk.widget === 2 && (
            <textarea
              value={note}
              maxLength={8000}
              placeholder={tr("Запишите мысль…", "Write a note…")}
              onChange={(e) => {
                write(e.target.value);
                save({ note: e.target.value });
              }}
            />
          )}
          {desk.widget === 3 && (
            <>
              <div className="tools">
                <input
                  placeholder={tr("Новая задача", "New task")}
                  maxLength={120}
                  value={task}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") add();
                  }}
                  onChange={(e) => set(e.target.value)}
                />
                <button onClick={add}>
                  <Plus />
                </button>
              </div>
              {desk.tasks.map((x, i) => (
                <div className="task" key={i}>
                  <input
                    type="checkbox"
                    checked={x.done}
                    onChange={() =>
                      save({
                        tasks: desk.tasks.map((y, j) =>
                          j === i ? { ...y, done: !y.done } : y,
                        ),
                      })
                    }
                  />
                  <span
                    style={{ textDecoration: x.done ? "line-through" : "" }}
                  >
                    {x.text}
                  </span>
                  <button
                    onClick={() =>
                      save({ tasks: desk.tasks.filter((y) => y !== x) })
                    }
                  >
                    <X />
                  </button>
                </div>
              ))}
            </>
          )}
          {desk.widget === 4 && (
            <>
              <small>POMODORO</small>
              <strong>
                {String(Math.floor(remain / 60)).padStart(2, "0")}:
                {String(remain % 60).padStart(2, "0")}
              </strong>
              <div className="tools">
                <button onClick={() => reset(25)}>25 min</button>
                <button onClick={toggle}>
                  {running ? <Pause /> : <Play />}
                </button>
                <button onClick={() => reset(5)}>5 min</button>
              </div>
            </>
          )}
        </div>
      )}
      <nav>
        {icons.map((icon, i) => (
          <button
            key={i}
            className={desk.widget === i + 1 ? "on" : ""}
            title={
              [
                tr("Календарь", "Calendar"),
                tr("Заметки", "Notes"),
                tr("Задачи", "Tasks"),
                "Pomodoro",
              ][i]
            }
            onClick={() => save({ widget: desk.widget === i + 1 ? 0 : i + 1 })}
          >
            {icon}
          </button>
        ))}
      </nav>
    </div>
  );
}
export type Transfer = {
  id: number;
  key: number;
  name: string;
  total: number;
  done: number;
  speed: number;
  paused: boolean;
  graph: number[];
};
import {group32,label32,traffic32} from "./downloads32.ts";
import {size} from "./workbench.ts";
export function category(s: string, tr: Tr) {
  return label32(group32(s),tr);
}
export function Transfers({
  priority,
  items,
  files,
  send,
  tr,
}: {
  priority: number;
  items: Transfer[];
  files: string[];
  send: (op: string, data?: any) => void;
  tr: Tr;
}) {
  const [kind,pick]=useState(-1),[query,filter]=useState("");
  const traffic=traffic32(items);
  const groups=Array.from(new Set([...items.map(t=>t.name),...files].map(group32))).sort();
  const selected=groups.includes(kind)?kind:-1;
  const matches = (name: string) =>
    (selected<0||group32(name)===selected)&&name.toLowerCase().includes(query.trim().toLowerCase());
  return (
    <>
      <div className="bench30 activity32">
        <div className="meters30">
          {[[tr("Загружается","Active"),traffic.active],[tr("На паузе","Paused"),traffic.paused],
            [tr("Скорость","Speed"),size(traffic.rate)+tr("/с","/s")],[tr("Получено","Received"),size(traffic.done)]].map(([label,value])=>
            <div key={label}><small>{label}</small><b>{value}</b></div>)}
        </div>
        {!!items.length&&<div className="bar30">
          <progress aria-label={tr("Общий прогресс","Overall progress")} value={traffic.total?traffic.done:undefined} max={traffic.total||1}/>
          <small>{traffic.total?Math.min(100,Math.floor(100*traffic.done/traffic.total))+"% · "+size(traffic.total):
            tr("Неизвестный размер у файлов","Unknown sizes")+" · "+traffic.unknown}</small>
        </div>}
      </div>
      <div className="tools controls32">
      <button className="primary" onClick={() => send("pop")}>
        <SquareArrowOutUpRight />
        {tr("Отдельное окно", "Open window")}
      </button>
        <input
          type="search"
          placeholder={tr("Поиск по загрузкам", "Search downloads")}
          value={query}
          onChange={(e) => filter(e.target.value)}
        />
        {[false, true].map((resume) => (
          <button
            key={String(resume)}
            disabled={!items.some((t) => t.paused === resume)}
            onClick={() =>
              items
                .filter((t) => t.paused === resume)
                .forEach((t) => send("downloadAction", { key: t.key, resume }))
            }
          >
            {resume
              ? tr("Продолжить все", "Resume all")
              : tr("Пауза для всех", "Pause all")}
          </button>
        ))}
      </div>
      {!!groups.length&&<div className="bench30 filter32"><div className="bar30">
        {[-1,...groups].map(n=><button key={n} aria-pressed={n===selected} onClick={()=>pick(n)}>
          {n===-1?tr("Все","All"):label32(n,tr)}
        </button>)}
      </div></div>}
      {(query||selected>=0)&&!items.some(t=>matches(t.name))&&!files.some(matches)&&<p>{tr("Совпадений нет","No matches")}</p>}
      {items
        .slice()
        .sort(
          (a, b) =>
            Number(b.key === priority) - Number(a.key === priority) ||
            a.key - b.key,
        )
        .filter((x) => matches(x.name))
        .map((x) => (
          <div className="transfer" key={x.key}>
            <div className="tools">
              <span>
                {x.name}
                <small>
                  {category(x.name,tr)} · {x.paused?tr("Пауза","Paused"):size(x.speed)+tr("/с","/s")} · {size(x.done)}
                  {x.total>0?" / "+size(x.total)+"  ":"  "}
                  {!x.paused && eta(x.total, x.done, x.speed)}
                </small>
              </span>
              <button
                aria-pressed={x.key === priority}
                title={tr("Первой в очереди", "Move to front")}
                onClick={() => send("priorityRC", { key: x.key })}
              >
                ↑
              </button>
              <button
                title={
                  x.paused
                    ? tr("Продолжить", "Resume")
                    : tr("Приостановить", "Pause")
                }
                onClick={() =>
                  send("downloadAction", { key: x.key, resume: x.paused })
                }
              >
                {x.paused ? <Play /> : <Pause />}
              </button>
              <button
                title={tr("Отменить загрузку", "Cancel download")}
                onClick={() => {
                  if (
                    confirm(tr("Отменить загрузку?", "Cancel this download?"))
                  )
                    send("cancelDownload", { key: x.key });
                }}
              >
                <X />
              </button>
            </div>
            <svg viewBox="0 0 300 44">
              <polyline
                points={x.graph
                  .map((v, i) =>
                    [i * 5, 42 - (v * 40) / Math.max(1, ...x.graph)].join(","),
                  )
                  .join(" ")}
                fill="none"
                stroke="#9cdaca"
              />
            </svg>
            <progress
              value={x.total > 0 ? x.done : undefined}
              max={Math.max(1, x.total)}
            />
          </div>
        ))}
      {files.filter(matches)
        .map((x, i) => (
          <label key={i}>
            <span>
              {/\.(jpg|jpeg|png|gif|webp)$/i.test(x) ? (
                <FileImage />
              ) : /\.(mp3|wav|mp4|webm)$/i.test(x) ? (
                <FileMusic />
              ) : /\.(zip|7z|rar)$/i.test(x) ? (
                <FileArchive />
              ) : (
                <FileText />
              )}{" "}
              {x}
            </span>
            <small>{category(x, tr)}</small>
          </label>
        ))}
    </>
  );
}
