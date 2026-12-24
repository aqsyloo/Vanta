import React, { useLayoutEffect, useRef, useState } from "react";
import type { Tab } from "./ui";
import { AudioLines, Globe, Moon, Pin, LayoutGrid, List } from "lucide-react";
import { shelfRange } from "./shelf";

export function TabShelf({
  items,
  selected,
  mark,
  active,
  select,
  tr,
  start,
}: {
  items: Tab[];
  selected: number[];
  mark: (ids: number[]) => void;
  active: number;
  select: (id: number) => void;
  start: string;
  tr: (ru: string, en: string) => string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [grid, setGrid] = useState(false);
  const [view, setView] = useState({ top: 0, height: 420, width: 640 });
  const [focus, setFocus] = useState(-1);
  const columns = grid ? Math.max(1, Math.floor(view.width / 212)) : 1;
  const height = grid ? 112 : 64;
  const { first, last, total } = shelfRange(
    items.length,
    view.top,
    view.height,
    columns,
    height,
  );
  useLayoutEffect(() => {
    const el = box.current!;
    const sync = () =>
      setView({
        top: el.scrollTop,
        height: el.clientHeight,
        width: el.clientWidth,
      });
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    sync();
    return () => observer.disconnect();
  }, []);
  const checked = new Set(selected);
  const move = (index: number) => {
    const el = box.current!,
      y = Math.floor(index / columns) * height;
    if (y < el.scrollTop) el.scrollTop = y;
    if (y + height > el.scrollTop + el.clientHeight)
      el.scrollTop = y + height - el.clientHeight;
    setView((v) => ({ ...v, top: el.scrollTop }));
    setFocus(index);
    requestAnimationFrame(() =>
      el
        .querySelector<HTMLButtonElement>('[data-pos="' + index + '"]')
        ?.focus({ preventScroll: true }),
    );
  };
  const visible = Array.from({ length: last - first }, (_, i) => i + first);
  if (focus >= 0 && focus < items.length && (focus < first || focus >= last))
    visible.push(focus);
  return (
    <>
      <div className="shelfHeading">
        <small role="status">
          {tr("Найдено", "Results")} · {items.length}
        </small>
        <button aria-pressed={grid} onClick={() => setGrid(!grid)}>
          {grid ? <List /> : <LayoutGrid />}
          {grid ? tr("Список", "List") : tr("Сетка", "Grid")}
        </button>
      </div>
      <div
        className="shelfViewport"
        role="list"
        aria-label={tr("Вкладки", "Tabs")}
        ref={box}
        style={{
          height: Math.min(
            total || 64,
            Math.max(240, window.innerHeight * 0.46),
          ),
        }}
        onScroll={(e) => {
          const top = e.currentTarget.scrollTop;
          setView((v) => ({ ...v, top }));
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setFocus(-1);
        }}
      >
        {!items.length && <p>{tr("Ничего не найдено", "No matches")}</p>}
        <div style={{ height: total, position: "relative" }}>
          {visible.map((index) => {
            const x = items[index],
              label = x.title || x.url || start;
            return (
              <div
                key={x.id}
                className={
                  "shelfItem" +
                  (grid ? " card17" : "") +
                  (active === x.id ? " current17" : "")
                }
                role="listitem"
                aria-posinset={index + 1}
                aria-setsize={items.length}
                style={{
                  top: Math.floor(index / columns) * height,
                  left: ((index % columns) * 100) / columns + "%",
                  width: 100 / columns + "%",
                  height,
                }}
                onFocus={() => setFocus(index)}
                onKeyDown={(e) => {
                  const target = (
                    {
                      ArrowDown: index + columns,
                      ArrowUp: index - columns,
                      ArrowLeft: index - 1,
                      ArrowRight: index + 1,
                      Home: 0,
                      End: items.length - 1,
                    } as Record<string, number>
                  )[e.key];
                  if (target === undefined) return;
                  e.preventDefault();
                  e.stopPropagation();
                  move(Math.min(items.length - 1, Math.max(0, target)));
                }}
              >
                <input
                  type="checkbox"
                  aria-label={tr("Выбрать ", "Select ") + label}
                  checked={checked.has(x.id)}
                  onChange={() =>
                    mark(
                      checked.has(x.id)
                        ? selected.filter((v) => v !== x.id)
                        : [...selected, x.id],
                    )
                  }
                />
                <button
                  data-pos={index}
                  onClick={() => select(x.id)}
                  title={x.url || label}
                >
                  {x.icon ? (
                    <img width="20" height="20" alt="" src={x.icon} />
                  ) : (
                    <Globe />
                  )}
                  <span>
                    {label}
                    <small>
                      {[x.folder, x.url].filter(Boolean).join("  ·  ")}
                    </small>
                  </span>
                  {x.pin && <Pin />}
                  {x.pending && (
                    <Moon aria-label={tr("Выгружена", "Sleeping")} />
                  )}
                  {x.playing && <AudioLines />}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
