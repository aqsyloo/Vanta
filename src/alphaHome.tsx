import {Inbound} from "./BetaView";
import {Dial} from "./LumenRC";
import {displayTime} from "./beta";
import React, { useState, useRef } from "react";
import {
  Folder, BookOpen, Link2, ArrowDownToLine,
  ArrowUpRight,
  ArrowRight,
  GripHorizontal,
  Check,
  Plus,
  X,
  Pause,
  Play,
  Expand,
  Shrink,
  Search,
  Gamepad2,
  SlidersHorizontal,
  Infinity as InfinityIcon,
  PanelsTopLeft,
  AudioLines,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  preset,
  presets,
  moveTile,
  themes,
  activityTime,
  type Board,
  type Tile,
} from "./alpha";
import { BrandIcon } from "./home";
import type { Data, Tab } from "./ui";
import type { Desk } from "./obsidian";
type Base = {
  db: Data;
  tr: (a: string, b: string) => string;
  save: (d: Partial<Data>) => void;
};
export function PaletteAlpha({ db, save, tr }: Base) {
  return (
    <>
      <div className="themeA">
        {Object.entries(themes).map(([id, title], i) => (
          <button
            key={id}
            aria-pressed={db.theme === id}
            onClick={() => save({ theme: id })}
          >
            <i
              style={{
                background: [
                  "#b5becf",
                  "#151517",
                  "#40424a",
                  "#8db8ce",
                  "#263669",
                  "#000",
                  db.customBase,
                  "#3d474e",
                  "#696777",
                  "#e9e9ee",
                  "#c9dbf2", "#68dbc8", "#ad8adf", "#000",
                ][i],
              }}
            />
            {title}
            {db.theme === id && <Check />}
          </button>
        ))}
      </div>
      {db.theme === "custom" &&
        (["customBase", "customPanel", "accent"] as const).map((k, i) => (
          <label key={k}>
            {
              [
                tr("Фон", "Background"),
                tr("Панели", "Panels"),
                tr("Акцент", "Accent"),
              ][i]
            }
            <input
              type="color"
              value={db[k]}
              onChange={(e) => save({ [k]: e.target.value })}
            />
          </label>
        ))}
    </>
  );
}
const labels: Record<Tile, [string, string]> = {
  inbox:["С устройств","From devices"],
  clock: ["Часы", "Clock"],
  weather: ["Погода", "Weather"],
  calendar: ["Календарь", "Calendar"],
  note: ["Заметка", "Note"],
  tasks: ["Задачи", "Tasks"],
  music: ["Музыка", "Music"],
  system: ["Система", "System"],
  files: ["Загрузки", "Downloads"],
  recent: ["Недавние", "Recent"],
  links: ["Закладки", "Bookmarks"],
  timer: ["Фокус", "Focus"],
  pulse: ["Статистика", "Activity"],
};
export function AlphaHome({
  shortcutsEnabled,
  incoming,
  db,
  tr,
  save,
  desk,
  saveDesk,
  space,
  stats,
  current,
  go,
  open,
  time,
  weather,
  toggle,
  remain,
  running,
  play,
  word,
  mark,
  links,
  progress,
  search,
  calc,
  editing,
  edit,
}: Base & {
  shortcutsEnabled:boolean;
  incoming:{url:string;at:number}[];
  desk: Desk;
  saveDesk: (d: Partial<Desk>) => void;
  space: number;
  stats: { cpu: number; ram: number; gpu?: number };
  current?: Tab;
  go: (s: string) => void;
  open: (s: string) => void;
  time: Date;
  weather: string;
  toggle: () => void;
  remain: number;
  running: boolean;
  play: () => void;
  word: string;
  mark: string;
  links: { title: string; url: string }[];
  progress?: { name: string };
  search: string;
  calc: (s: string) => string;
  editing: boolean;
  edit: (x: boolean) => void;
}) {
  const board = ((db.lumenClean||db.zen29)&&!editing?undefined:db.boards[space]) || preset("Minimal"),
    locale = db.lang === "ru" ? "ru" : "en-GB";
  const [picked,pick]=useState("");
  const [template, chooseTemplate]=useState(0);
  const slot = 20 + space*3 + template;
  const folders=React.useMemo(()=>Array.from(new Set(db.stars.map(x=>x.collection).filter((x):x is string=>!!x))),[db.stars]);
  const activeFolder=folders.includes(picked)?picked:"";
  const displayed=React.useMemo(()=>activeFolder ? db.stars.filter(x=>x.collection===activeFolder) : links.slice(0,db.homeSize),[activeFolder,db.stars,links,db.homeSize]);
  const shortcut = useRef(-1);
  const [task, change] = useState(""),
    drag = useRef<Tile | null>(null);
  function apply(next: Partial<Board>) {
    const value = { ...board, preset: "Custom", ...next };
    save({
      boards: {
        ...db.boards,
        [space]: value,
        ...(value.preset === "Custom" ? { [space + 10]: value } : {}),
      },
    });
  }
  const date = time.toLocaleDateString(locale, {
      weekday: "short",
      day: "numeric",
      month: "long",
    }),
    clock = displayTime(time,db.clock28,locale);
  const titles = (v: Tile) => tr(...labels[v]);
  function card(k: Tile) {
    switch (k) {
      case "inbox":return <Inbound items={incoming} tr={tr} open={url=>url?go(url):open("connect")}/>;
      case "clock":
        return (
          <>
            <strong className={"clock28-"+db.clock28}>{db.clock28===3&&<Dial date={time}/>}{clock}</strong>
            <small>{date}</small>
          </>
        );
      case "weather":
        return (
          <button onClick={() => open("settings")}>
            {weather || tr("Указать город", "Set city")}
            <ArrowUpRight />
          </button>
        );
      case "calendar": {
        const next = db.events
          .filter(
            (e) => e.space === space && !e.done && e.when >= time.getTime(),
          )
          .sort((a, b) => a.when - b.when)[0];
        return (
          <button className="calendarA" onClick={() => open("journal")}>
            <b>{date}</b>
            <span>
              {next
                ? new Date(next.when).toLocaleString(locale, {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  }) +
                  " · " +
                  next.what
                : tr("Добавить событие", "Add event")}
            </span>
          </button>
        );
      }
      case "note":
        return (
          <textarea
            maxLength={4000}
            value={desk.note}
            placeholder={tr("Быстрая заметка…", "Quick note…")}
            onChange={(e) => saveDesk({ note: e.target.value })}
          />
        );
      case "tasks":
        return (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (task.trim()) {
                  saveDesk({
                    tasks: [{ text: task.trim(), done: false }, ...desk.tasks],
                  });
                  change("");
                }
              }}
            >
              <input
                maxLength={140}
                placeholder={tr("Новая задача", "New task")}
                value={task}
                onChange={(e) => change(e.target.value)}
              />
              <button>
                <Plus />
              </button>
            </form>
            {desk.tasks.map((t, i) => (
              <div key={i}>
                <button
                  onClick={() =>
                    saveDesk({
                      tasks: desk.tasks.map((v, j) =>
                        i === j ? { ...v, done: !t.done } : v,
                      ),
                    })
                  }
                >
                  <Check style={{ opacity: t.done ? 1 : 0.25 }} />
                  <span
                    style={{ textDecoration: t.done ? "line-through" : "" }}
                  >
                    {t.text}
                  </span>
                </button>
                <button
                  onClick={() =>
                    saveDesk({ tasks: desk.tasks.filter((_, j) => i !== j) })
                  }
                >
                  <X />
                </button>
              </div>
            ))}
          </>
        );
      case "music":
        return (
          <button onClick={current ? play : () => open("media")}>
            {current?.track?.png ? (
              <img src={current.track.png} />
            ) : (
              <AudioLines />
            )}
            <span>
              {current?.track?.title ||
                current?.title ||
                tr("Медиаплеер", "Media player")}
            </span>
            {current && (current.playing ? <Pause /> : <Play />)}
          </button>
        );
      case "system":
        return (
          <button className="metersA" onClick={() => open("performance")}>
            {[stats.cpu, stats.gpu, stats.ram].map((n, i) => (
              <div key={i}>
                <small>{["CPU", "GPU", "RAM"][i]}</small>
                <b>{n == null || n < 0 ? "—" : Math.round(n) + "%"}</b>
                <progress value={Math.max(n || 0, 0)} max={100} />
              </div>
            ))}
          </button>
        );
      case "files":
        return (
          <button className="recentFiles29" onClick={() => open("downloads")}>
            <span>
              {progress?.name ||
                db.files[0] ||
                tr("Все загрузки", "All downloads")}
            </span>
            <ArrowUpRight />
            {board.wide.includes(k)&&db.files.slice(1,3).map((file,i)=><small key={i}>{file.split(/[\\/]/).pop()}</small>)}
          </button>
        );
      case "recent":
      case "links": {
        const a = k === "links" ? links : db.log;
        return a.length ? (
          a.slice(0, 8).map((x, i) => (
            <button key={i} onClick={() => go(x.url)}>
              <span>{x.title || x.url}</span>
              <ArrowUpRight />
            </button>
          ))
        ) : (
          <small>—</small>
        );
      }
      case "timer":
        return (
          <button onClick={toggle}>
            <strong>{activityTime(remain * 1000).slice(3)}</strong>
            {running ? <Pause /> : <Play />}
          </button>
        );
      case "pulse":
        return (
          <button onClick={() => open("pulse")}>
            {db.pulse
              ? activityTime(
                  Object.values(db.usage).reduce((a, b) => a + b, 0) * 1000,
                )
              : tr("Настроить Pulse", "Set up Pulse")}
            <ArrowUpRight />
          </button>
        );
    }
  }
  const minimal = board.preset === "Minimal" && !editing;
  const cinema = board.preset === "Cinema" && !editing;
  return (
    <div
      className={
        "alphaHome " +
        (editing ? "editingA " : "") +
        (minimal ? "minimalA place21-"+db.searchPlace : "")
      }
      style={{ "--tile": board.opacity + "%" } as React.CSSProperties}
    >
      {!cinema && (
        <>
          <div className="homeCore">
            {!editing && (
              <>
                <img src={mark} className="emblemA" />
                <img src={word} alt="VANTA" className="wordA" />
              </>
            )}
            <form
              className="searchA"
              onMouseDown={e => {
                if (e.button !== 0 || (e.target as Element).closest("button,input")) return;
                e.preventDefault();
                e.currentTarget.querySelector("input")?.focus({preventScroll:true});
              }}
              onSubmit={(e) => {
                e.preventDefault();
                const el = e.currentTarget.querySelector("input")!,
                  v = el.value.trim();
                if (v) {
                  const a = calc(v);
                  if (a) el.value = a;
                  else go(v);
                }
              }}
            >
              <Search />
              <input aria-label={search} placeholder={search} />
              <button aria-label={tr("Перейти", "Go")}>
                <ArrowRight />
              </button>
            </form>
            {db.homeShortcuts && !editing && (
              <div className="actionsA">
                <button onClick={() => open("infinity")}>
                  <InfinityIcon /> {tr("Поиск вкладок", "Find tabs")}
                </button>
                <button onClick={() => open("pdf")}>
                  <BookOpen /> PDF
                </button>
                <button onClick={() => open("gaming")}>
                  <Gamepad2 /> Gaming
                </button>
                <button onClick={() => open("settings")}>
                  <SlidersHorizontal /> {tr("Настройки", "Settings")}
                </button>
              </div>
            )}
          </div>
          {minimal && (
            <>
              {folders.length>0 && <div className="folders21">
                <Folder size={16}/>{activeFolder&&<span className="folderPreview27">{displayed.slice(0,3).map((b,i)=><i key={i}>{b.title.slice(0,1)}</i>)}</span>}
                <select aria-label={tr("Папка закладок","Bookmark folder")} value={activeFolder} onChange={e=>pick(e.target.value)}>
                  <option value="">{tr("Быстрый доступ","Shortcuts")}</option>
                  {folders.map(f=><option key={f} value={f}>{f}</option>)}
                </select>
                <button onClick={()=>open("stars")} aria-label={tr("Изменить папки","Edit folders")}><Plus size={16}/></button>
              </div>}
              {displayed.length>0 && !activeFolder && <div className="favorites23">
                <strong>{tr("Избранное","Favorites")}</strong>
                <button onClick={()=>open("configure")}>{tr("Изменить","Edit")}</button>
              </div>}
              <div className={"aLinks"+(activeFolder?" folder21":"")}>
                {displayed.map((x, i) => (
                  <button
                    key={i}
                    draggable={!activeFolder}
                    aria-label={x.title} title={x.url}
                    onDragStart={() => (shortcut.current = i)}
                    onDragEnd={() => (shortcut.current = -1)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const n = shortcut.current;
                      if (activeFolder || n < 0 || n === i) return;
                      const move = <T,>(input: T[]) => {
                        const out = input.slice();
                        out.splice(i, 0, ...out.splice(n, 1));
                        return out;
                      };
                      if (desk.links.length)
                        saveDesk({ links: move(desk.links) });
                      else if (db.stars.length) save({ stars: move(db.stars) });
                      else save({ order: move(db.order) });
                    }}
                    onClick={() => go(x.url)}
                  >
                    <i data-glyph={!desk.links.length && !db.stars.length ? db.order[i]:undefined}>
                      {desk.links.length || db.stars.length ? (
                        x.title.slice(0, 1).toUpperCase()
                      ) : (
                        <BrandIcon i={db.order[i]} />
                      )}
                    </i>
                    <span>{x.title}</span>
                  </button>
                ))}
              </div>
              {shortcutsEnabled&&!activeFolder&&<nav className="quickOrigin" aria-label={tr("Быстрые действия","Quick actions")}>
                <button onClick={()=>open("downloads")}><ArrowDownToLine/>Prisma</button>
                <button onClick={()=>open("connect")}><Link2/>Link</button>
                <button onClick={()=>open("files32")}><Folder/>{tr("Файлы","Files")}</button>
              </nav>}
              <div className={"timeA clock28-"+db.clock28}>
                {db.clock28===3&&<Dial date={time}/>}
                <button className="clockSwitch29" title={tr("Стиль часов","Clock style")} onClick={()=>save({clock28:(db.clock28+1)%4})}><b>{clock}</b></button>
                <button className="date27" onClick={()=>open("journal")}>{date}</button>
                {weather && <button onClick={()=>open("settings")}>{weather}</button>}
              </div>
            </>
          )}
          {editing && (
            <div className="boardEdit">
              <div>
                <PanelsTopLeft />
                <b>VANTA Home</b><button onClick={()=>save({clock28:(db.clock28+1)%4})} title={tr("Стиль часов","Clock style")}>{[tr("Часы","Clock"),tr("Цифры","Digital"),"AM / PM",tr("Циферблат","Dial")][db.clock28]}</button>
                {Object.keys(presets).map((n) => (
                  <button
                    key={n}
                    aria-pressed={board.preset === n}
                    onClick={() =>
                      apply(
                        n === "Custom"
                          ? db.boards[space + 10] || preset(n)
                          : preset(n),
                      )
                    }
                  >
                    {tr(
                      (
                        {
                          Minimal: "Минимализм",
                          Gaming: "Игры",
                          Productivity: "Работа",
                          Cinema: "Кино",
                          Custom: "Свой",
                        } as Record<string, string>
                      )[n],
                      n,
                    )}
                  </button>
                ))}
                <button className="confirmA" onClick={() => edit(false)}>
                  <Check />
                  {tr("Готово", "Done")}
                </button>
              </div>
              <div>
                <label>{tr("Шаблон","Template")} <select value={template} onChange={e=>chooseTemplate(+e.target.value)}>
                  {[0,1,2].map(n=><option key={n} value={n}>{n+1}{db.boards[20+space*3+n]?" · ✓":""}</option>)}
                </select></label>
                <button onClick={()=>save({boards:{...db.boards,[slot]:board}})}>
                  {db.boards[slot]?tr("Заменить","Replace"):tr("Сохранить","Save")}
                </button>
                <button disabled={!db.boards[slot]} onClick={()=>apply(db.boards[slot])}>{tr("Применить","Apply")}</button>
              </div>
              <div>
                {(Object.keys(labels) as Tile[]).map((k) => (
                  <button
                    key={k}
                    aria-pressed={board.items.includes(k)}
                    onClick={() =>
                      apply({
                        items: board.items.includes(k)
                          ? board.items.filter((x) => x !== k)
                          : [...board.items, k],
                      })
                    }
                  >
                    {titles(k)}
                  </button>
                ))}
                <label>
                  {tr("Непрозрачность", "Opacity")}{" "}
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={board.opacity}
                    onChange={(e) =>
                      apply({ opacity: +e.target.value, preset: board.preset })
                    }
                  />
                </label>
              </div>
            </div>
          )}
          {!minimal && (
            <div className="boardA">
              {board.items.map((k, i) => (
                <div
                  key={k}
                  className={"tileA " + (board.wide.includes(k) ? "wideA" : "")}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (editing && drag.current)
                      apply({ items: moveTile(board.items, drag.current, k) });
                  }}
                >
                  <div
                    className="tileTop"
                    draggable={editing}
                    onDragStart={() => (drag.current = k)}
                    onDragEnd={() => (drag.current = null)}
                  >
                    {editing && <GripHorizontal />}
                    <span>{titles(k)}</span>
                    {editing && (
                      <>
                        <button
                          disabled={!i}
                          onClick={() =>
                            apply({
                              items: moveTile(
                                board.items,
                                k,
                                board.items[i - 1],
                              ),
                            })
                          }
                        >
                          <ChevronLeft />
                        </button>
                        <button
                          disabled={i === board.items.length - 1}
                          onClick={() =>
                            apply({
                              items: moveTile(
                                board.items,
                                k,
                                board.items[i + 1],
                              ),
                            })
                          }
                        >
                          <ChevronRight />
                        </button>
                        <button
                          title={tr("Размер", "Size")}
                          onClick={() =>
                            apply({
                              wide: board.wide.includes(k)
                                ? board.wide.filter((x) => x !== k)
                                : [...board.wide, k],
                            })
                          }
                        >
                          {board.wide.includes(k) ? <Shrink /> : <Expand />}
                        </button>
                      </>
                    )}
                  </div>
                  <div className="tileIn">{card(k)}</div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
