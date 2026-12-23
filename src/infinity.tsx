import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Search,
  ChevronUp,
  ChevronDown,
  X,
  Library,
  Globe,
  Check,
  Trash2,
  ArrowUpRight,
  Download,
  Pin,
  Layers,
  ArrowLeft,
  Minus,
  Plus,
} from "lucide-react";
import type { Tr } from "./eclipse";
import type { Tab, Data } from "./ui";
import { download } from "./capture";
type Send = (op: string, data?: any) => void;
import { article, itemKey, type Item } from "./reading";
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection)
    connection = new Promise<IDBDatabase>((ok, no) => {
      const req = indexedDB.open("vanta-offline", 1);
      req.onupgradeneeded = () =>
        req.result
          .createObjectStore("articles", { keyPath: "key" })
          .createIndex("space", "space");
      req.onerror = () => {
        connection = undefined;
        no(req.error);
      };
      req.onsuccess = () => ok(req.result);
    });
  return connection;
}
async function store<T>(
  write: boolean,
  action: (s: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await database();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction("articles", write ? "readwrite" : "readonly"),
      request = action(tx.objectStore("articles"));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
export async function keep(tab: Tab, body: string) {
  const entry = article(tab, body);
  await store(true, (s) => s.put(entry));
}
export function FindBar({
  tr,
  send,
  id,
  end,
  result,
}: {
  tr: Tr;
  send: Send;
  id: number;
  end: () => void;
  result: { index: number; total: number; error?: boolean };
}) {
  const [term, input] = useState(""),
    [exact, match] = useState(false),
    [word, whole] = useState(false);
  useEffect(() => {
    let t = setTimeout(
      () =>
        send("find", {
          id,
          action: term ? "start" : "stop",
          term,
          exact,
          word,
        }),
      130,
    );
    return () => clearTimeout(t);
  }, [term, exact, word, id]);
  useEffect(() => () => send("find", { id, action: "stop" }), [id]);
  const next = (prev = false) =>
    send("find", { id, action: prev ? "prev" : "next" });
  return (
    <div
      className="find8"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          end();
        }
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
          e.preventDefault();
          next(e.shiftKey);
        }
      }}
    >
      <Search />
      <input
        autoFocus
        placeholder={tr("Найти на странице", "Find in page")}
        value={term}
        maxLength={256}
        onChange={(e) => input(e.target.value)}
      />
      <small aria-live="polite">
        {result.error
          ? tr("Обновите WebView2", "Update WebView2")
          : term
            ? result.index + " / " + result.total
            : "Ctrl + F"}
      </small>
      <button
        aria-pressed={exact}
        title={tr("Учитывать регистр", "Match case")}
        onClick={() => match(!exact)}
      >
        Aa
      </button>
      <button
        aria-pressed={word}
        title={tr("Слово целиком", "Whole word")}
        onClick={() => whole(!word)}
      >
        <u>ab</u>
      </button>
      <button title={tr("Назад", "Previous match")} onClick={() => next(true)}>
        <ChevronUp />
      </button>
      <button title={tr("Далее", "Next match")} onClick={() => next()}>
        <ChevronDown />
      </button>
      <button title="Esc" onClick={end}>
        <X />
      </button>
    </div>
  );
}
type Props = {
  tr: Tr;
  tab: Tab;
  rows: Tab[];
  previews: Record<number, string>;
  select: (id: number) => void;

  go: (s: string) => void;
  save: (v: Partial<Data>) => void;
  db: Data;
  message: (s: string) => void;
  zoom: number;
  change: (dir: number) => void;
  find: () => void;
  request: () => void;
  revision: number;
  start: string;
};
export function InfinityPanel(p: Props) {
  const { tab, tr, db, select, zoom, change, rows, start, message } = p;
  const [mode, pick] = useState(start),
    [keys, setKeys] = useState<IDBValidKey[]>([]),
    [q, input] = useState(""),
    [i, index] = useState(0),
    [shelf, set] = useState<Item[]>([]),
    [book, read] = useState<Item | null>(null);
  const field = useRef<HTMLInputElement>(null),
    current = useRef<HTMLButtonElement>(null);
  const key = itemKey(tab),
    ghost = tab.space === 3;
  useEffect(() => {
    if (!ghost) {
      let cancel = false;
      const lookup =
        mode === "tabs"
          ? store(false, (s) => s.index("space").getAllKeys(tab.space)).then(
              (items) => {
                if (!cancel) setKeys(items);
              },
            )
          : store<Item[]>(false, (s) =>
              s.index("space").getAll(tab.space),
            ).then((items) => {
              if (!cancel) {
                setKeys(items.map((x) => x.key));
                set(items.sort((a, b) => b.at - a.at));
              }
            });
      lookup.catch(() =>
        message(tr("Хранилище недоступно", "Storage unavailable")),
      );
      return () => {
        cancel = true;
      };
    }
  }, [tab.space, p.revision, mode]);
  const query = q.trim().toLowerCase(),
    tabs = rows.filter((x) =>
      [x.title, x.url, x.folder || ""].some((s) =>
        s.toLowerCase().includes(query),
      ),
    );
  const list = useMemo(
    () =>
      !query || mode === "tabs"
        ? shelf
        : shelf.filter((x) =>
            (x.title + " " + x.url + " " + x.text)
              .toLowerCase()
              .includes(query),
          ),
    [shelf, query, mode],
  );
  useEffect(() => {
    index(0);
    field.current?.focus();
  }, [q, mode, book === null]);
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest" });
  }, [i, mode]);
  const switchTo = (s: string) => {
    pick(s);
    input("");
    index(0);
  };
  function fail() {
    message(tr("Не удалось изменить копию", "Could not update the copy"));
  }
  if (book)
    return (
      <Offline
        {...p}
        item={book}
        back={(progress) => {
          set((s) =>
            s.map((x) => (x.key === book.key ? { ...x, progress } : x)),
          );
          read(null);
        }}
      />
    );
  return (
    <div className="infinity8">
      <div className="strip8">
        <button
          className={mode === "tabs" ? "on" : ""}
          onClick={() => switchTo("tabs")}
        >
          <Layers />
          {tr("Вкладки", "Tabs")} <span>{rows.length}</span>
        </button>
        <button
          disabled={ghost}
          className={mode === "books" ? "on" : ""}
          onClick={() => switchTo("books")}
        >
          <Library />
          {tr("Офлайн", "Offline")} <span>{keys.length}</span>
        </button>
        <small>Ctrl + Shift + A</small>
      </div>
      <div className="search8">
        <Search />
        <input
          ref={field}
          placeholder={
            mode === "tabs"
              ? tr("Название, адрес или группа", "Title, address or group")
              : tr("Поиск по тексту статей", "Search article text")
          }
          value={q}
          onChange={(e) => input(e.target.value)}
          onKeyDown={(e) => {
            const count = mode === "tabs" ? tabs.length : list.length;
            if (!count) return;
            if (["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              index((i + (e.key === "ArrowUp" ? -1 : 1) + count) % count);
            }
            if (e.key === "Enter") {
              if (mode === "tabs" && tabs[i]) select(tabs[i].id);
              else if (list[i]) read(list[i]);
            }
          }}
        />
        <small>↑ ↓　↵</small>
      </div>
      {tab.url && (
        <div className="actions8">
          <button onClick={p.find}>
            <Search />
            {tr("На странице", "Find in page")}
          </button>
          {!ghost && (
            <button
              disabled={!!tab.busy}
              onClick={() => {
                switchTo("books");
                p.request();
              }}
            >
              <BookOpen />
              {keys.includes(key)
                ? tr("Обновить копию", "Update copy")
                : tr("Сохранить текст", "Save offline")}
            </button>
          )}
          <div>
            <button
              title="Ctrl −"
              disabled={zoom <= 30}
              onClick={() => change(-1)}
            >
              <Minus />
            </button>
            <button title="Ctrl 0" onClick={() => change(0)}>
              {zoom}%
            </button>
            <button
              title="Ctrl +"
              disabled={zoom >= 300}
              onClick={() => change(1)}
            >
              <Plus />
            </button>
          </div>
        </div>
      )}
      {mode === "tabs" ? (
        <div className="list8">
          {tabs.map((x, j) => (
            <button
              key={x.id}
              ref={i === j ? current : null}
              className={i === j ? "chosen" : ""}
              onClick={() => select(x.id)}
            >
              <div className="thumb8">
                {p.previews[x.id] && !db.streamer ? (
                  <img src={p.previews[x.id]} />
                ) : (
                  <Globe />
                )}
              </div>
              <div>
                <b>
                  {db.streamer
                    ? tr("Вкладка ", "Tab ") + x.id
                    : x.title || tr("Новая вкладка", "New tab")}
                </b>
                <small>
                  {(!db.streamer && x.folder) || ""}　
                  {!db.streamer && x.url ? new URL(x.url).hostname : ""}
                </small>
              </div>
              {x.pin && <Pin />}
              {x.pending && <small>zZ</small>}
              {x.id === tab.id ? <Check /> : <ArrowUpRight />}
            </button>
          ))}
          {!tabs.length && <p>{tr("Ничего не найдено", "No tabs found")}</p>}
        </div>
      ) : (
        <div className="list8">
          {list.map((x, j) => (
            <div key={x.key} className="saved8">
              <button
                className={i === j ? "chosen" : ""}
                ref={i === j ? current : null}
                onClick={() => read(x)}
              >
                <div className="coverBook">
                  <BookOpen />
                </div>
                <div>
                  <b>{x.title}</b>
                  <small>
                    {new URL(x.url).hostname}　·　
                    {new Date(x.at).toLocaleDateString()}　·　
                    {x.minutes} {tr("мин", "min")}
                  </small>
                  <progress max={1} value={x.progress} />
                </div>
                <small>{Math.round(x.progress * 100)}%</small>
              </button>
              <button
                title={tr("Удалить копию", "Delete copy")}
                onClick={() => {
                  if (
                    confirm(
                      tr("Удалить локальную копию?", "Delete this local copy?"),
                    )
                  )
                    store(true, (s) => s.delete(x.key))
                      .then(() => {
                        index(0);
                        setKeys((keys) => keys.filter((k) => k !== x.key));
                        set((z) => z.filter((t) => t !== x));
                      })
                      .catch(fail);
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          {!list.length && (
            <div className="empty8">
              <BookOpen />
              <h2>{tr("Читайте без сети", "Read offline")}</h2>
              <p>
                {q
                  ? tr("Ничего не найдено", "No matches")
                  : tr(
                      "Откройте статью и сохраните её текст. Копии остаются в этом пространстве до удаления.",
                      "Open an article and save its text. Copies stay in this space until you delete them.",
                    )}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
function Offline({
  item,
  back,
  db,
  save,
  tr,
  go,
}: Props & { item: Item; back: (v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null),
    pos = useRef(item.progress);
  useEffect(() => {
    const el = ref.current!;
    el.scrollTop = pos.current * (el.scrollHeight - el.clientHeight);
    const write = () =>
      store(true, (s) => {
        const cursor = s.openCursor(item.key);
        cursor.onsuccess = () => {
          const row = cursor.result;
          if (row && row.value.at === item.at)
            row.update({ ...row.value, progress: pos.current });
        };
        return cursor;
      }).catch(() => {});
    let timer = 0;
    function scroll() {
      if (el.scrollHeight > el.clientHeight)
        pos.current = Math.max(
          0,
          Math.min(1, el.scrollTop / (el.scrollHeight - el.clientHeight)),
        );
      clearTimeout(timer);
      timer = window.setTimeout(write, 500);
    }
    el.addEventListener("scroll", scroll);
    return () => {
      el.removeEventListener("scroll", scroll);
      clearTimeout(timer);
      void write();
    };
  }, [item.key]);
  return (
    <div className="infinity8">
      <div className="actions8">
        <button onClick={() => back(pos.current)}>
          <ArrowLeft />
          {tr("Офлайн", "Offline")}
        </button>
        <button onClick={() => go(item.url)}>
          <ArrowUpRight />
          {tr("Оригинал", "Original")}
        </button>
        <button
          onClick={() => {
            const u = URL.createObjectURL(
              new Blob([item.title + "\n" + item.url + "\n\n" + item.text], {
                type: "text/plain;charset=utf-8",
              }),
            );
            download(u, "VANTA-article.txt");
            setTimeout(() => URL.revokeObjectURL(u), 15000);
          }}
        >
          <Download />
          TXT
        </button>
        <input
          aria-label="Aa"
          type="range"
          min="14"
          max="36"
          value={db.readSize}
          onChange={(e) => save({ readSize: +e.target.value })}
        />
        <button onClick={() => save({ readPaper: (db.readPaper + 1) % 4 })}>
          Aa
        </button>
      </div>
      <div
        className={"paper8 paper" + db.readPaper}
        ref={ref}
        tabIndex={0}
        style={{ fontSize: db.readSize }}
      >
        <small>{new URL(item.url).hostname}</small>
        <h2>{item.title}</h2>
        {item.text}
      </div>
    </div>
  );
}
