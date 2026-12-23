import React, { useState, useRef, useEffect } from "react";
import {
  Activity,
  ShieldCheck,
  RefreshCw,
  Search,
  ArrowRight,
  LifeBuoy,
  FileDown,
  MessageSquare,
  WifiOff,
  RotateCcw,
} from "lucide-react";
import type { Tab, Data } from "./ui";
import type { Tr } from "./eclipse";
import { build, repository } from "./release";
import { report, importStars } from "./polish";
import { download } from "./capture";
export function SelectRecovery({
  tabs,
  active,
  finish,
  tr,
  logo,
  streamer,
}: {
  tabs: Tab[];
  active: number;
  finish: (a: Tab[]) => void;
  tr: Tr;
  logo: string;
  streamer: boolean;
}) {
  const [picks, set] = useState(() => new Set(tabs.map((t) => t.id))),
    [q, find] = useState("");
  const host = (t: Tab) => new URL(t.url).hostname;
  const visible = tabs.filter(
    (t) =>
      streamer ||
      (t.title + " " + host(t)).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="app instant rescue2">
      <section>
        <img src={logo} alt="" />
        <small>VANTA　 /　 SMART RECOVERY</small>
        <h1>{tr("Какие вкладки вернуть?", "Which tabs should reopen?")}</h1>
        <p>
          {tr(
            "Прошлый сеанс завершился неожиданно. До вашего выбора сайты не загружаются.",
            "Your last session ended unexpectedly. Sites stay unloaded until you choose.",
          )}
        </p>
        <div className="line2">
          {!streamer && (
            <input
              autoFocus
              type="search"
              placeholder={tr("Поиск по вкладкам", "Search tabs")}
              value={q}
              onChange={(e) => find(e.target.value)}
            />
          )}
          <button onClick={() => set(new Set(tabs.map((t) => t.id)))}>
            {tr("Все", "All")}
          </button>
          <button onClick={() => set(new Set())}>
            {tr("Снять выбор", "None")}
          </button>
        </div>
        <div className="restoreList">
          {visible.map((t) => (
            <label key={t.id}>
              <input
                type="checkbox"
                checked={picks.has(t.id)}
                onChange={() => {
                  let next = new Set(picks);
                  if (next.has(t.id)) next.delete(t.id);
                  else next.add(t.id);
                  set(next);
                }}
              />
              <span>
                {streamer
                  ? tr("Вкладка", "Tab") + " " + t.id
                  : t.title || host(t)}
                <small>
                  {streamer ? "" : host(t) + " · "}
                  {
                    [
                      tr("Личное", "Personal"),
                      tr("Работа", "Work"),
                      tr("Игры", "Gaming"),
                    ][t.space]
                  }
                </small>
              </span>
              {active === t.id && <b>●</b>}
            </label>
          ))}
        </div>
        <div className="line2">
          <button onClick={() => finish([])}>
            {tr("Начать заново", "Start fresh")}
          </button>
          <button
            className="primary"
            disabled={!picks.size}
            onClick={() => finish(tabs.filter((t) => picks.has(t.id)))}
          >
            {tr("Восстановить", "Restore")} · {picks.size}
            <ArrowRight />
          </button>
        </div>
      </section>
    </div>
  );
}
export function SettingsSearch({
  tr,
  choose,
}: {
  tr: Tr;
  choose: (i: number) => void;
}) {
  const [q, query] = useState(""),
    [focus, set] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menu = root.current?.closest("article");
  const matches = q.trim()
    ? Array.from(
        menu?.querySelectorAll<HTMLElement>(
          "[data-category] label,[data-category] button,.settingsNav button",
        ) || [],
      )
        .map((el) => {
          const target = el.cloneNode(true) as HTMLElement;
          target
            .querySelectorAll("select,small,svg")
            .forEach((n) => n.remove());
          return { el, name: target.textContent?.trim() || "" };
        })
        .filter((x) => x.name.toLowerCase().includes(q.trim().toLowerCase()))
        .slice(0, 12)
    : [];
  function show(el: HTMLElement) {
    query("");
    set(false);
    const area = el.closest<HTMLElement>("[data-category]");
    if (!area) {
      el.click();
      return;
    }
    choose(Number(area.dataset.category));
    requestAnimationFrame(() => {
      el.scrollIntoView({
        block: "center",
        behavior: menu?.closest(".instant") ? "instant" : "smooth",
      });
      (el.querySelector<HTMLElement>("input,select,button") || el).focus({
        preventScroll: true,
      });
      el.classList.add("found2");
      setTimeout(() => el.classList.remove("found2"), 1500);
    });
  }
  return (
    <div
      ref={root}
      className="search2"
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget)) set(false);
      }}
    >
      <Search />
      <input
        placeholder={tr("Найти настройку", "Search settings")}
        type="search"
        value={q}
        onChange={(e) => {
          query(e.target.value);
          set(true);
        }}
        onFocus={() => set(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && matches.length) show(matches[0].el);
          if (e.key === "Escape" && q) {
            e.stopPropagation();
            query("");
          }
        }}
      />
      {focus && q.trim() && (
        <div>
          {matches.length === 0 && <p>{tr("Совпадений нет", "No matches")}</p>}
          {matches.map(({ el, name }, i) => (
            <button
              key={i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => show(el)}
            >
              {name}
              <ArrowRight />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function Support({
  tr,
  logo,
  open,
}: {
  tr: Tr;
  logo: string;
  open: (s: string) => void;
}) {
  return (
    <>
      <div className="hero2">
        <img src={logo} alt="" />
        <small>VANTA　 /　 NEBULA</small>
        <h2>{tr("Что нового", "What’s new")}</h2>
        <p>{build}　·　Windows x64</p>
      </div>
      {[
        [
          <Activity />,
          tr("Планеты на стартовой странице", "A new view from home"),
          tr(
            "Исследуйте Солнечную систему и выберите одни из 45 обоев в Wallpaper Engine 5.0.",
            "Explore the Solar System and choose from 45 wallpapers in Wallpaper Engine 5.0.",
          ),
        ],
        [
          <ShieldCheck />,
          "Dynamic Island 4.0",
          tr(
            "Управляйте музыкой, загрузками и уведомлениями в верхней панели.",
            "Use the top bar to control music, transfers and recent notices.",
          ),
        ],
        [
          <RotateCcw />,
          tr("Восстановление", "Smart recovery"),
          tr(
            "Выберите нужные вкладки после сбоя, прежде чем сайты загрузятся.",
            "Review tabs after an unexpected shutdown before loading any sites.",
          ),
        ],
        [
          <Activity />,
          tr("Диагностика", "Diagnostics"),
          tr(
            "Проверьте отклик вкладок и экспортируйте отчёт без адресов сайтов.",
            "Measure tab response and export a report without browsing addresses.",
          ),
        ],
        [
          <ShieldCheck />,
          tr("Безопасный режим", "Safe Mode"),
          tr(
            "Откройте отдельное окно с собственным профилем и упрощённым оформлением.",
            "Open a separate profile with simplified visuals for troubleshooting.",
          ),
        ],
      ].map(([icon, label, body], i) => (
        <div className="rcIntro" key={i}>
          {icon}
          <div>
            <b>{label}</b>
            <p>{body}</p>
          </div>
        </div>
      ))}
      <div className="line2">
        <button onClick={() => open("hub")}>VANTA Hub</button>
        <button className="primary" onClick={() => open("diagnostics")}>
          {tr("Диагностика", "Diagnostics")}
          <ArrowRight />
        </button>
      </div>
    </>
  );
}
export function Diagnostics({
  db,
  tabs,
  tr,
  safe,
  send,
  save,
  reset,
  cpu,
  sample,
  go,
}: {
  db: Data;
  tabs: Tab[];
  tr: Tr;
  safe: boolean;
  send: (op: string) => void;
  save: (v: Partial<Data>) => void;
  reset: (drop: boolean) => void;
  cpu: number;
  sample: { median: number; tail: number } | null;
  go: (u: string) => void;
}) {
  const [keep, retain] = useState(true),
    [info, tell] = useState("");
  const regular = tabs.filter((t) => t.space !== 3 && t.url);
  const data = report(
    regular.length,
    regular.filter((t) => !t.pending).length,
    db.lang,
    safe,
    cpu,
    sample,
    navigator.userAgent,
    build,
  );
  return (
    <div className="support2">
      <small>NEBULA　/　{build}</small>
      <div className="metrics2">
        {[
          [tr("Вкладки", "Tabs"), data.regularTabs],
          [tr("Загружено", "Loaded"), data.loadedTabs],
          ["CPU", data.cpuPercent == null ? "—" : data.cpuPercent + "%"],
          ["P95 · " + tr("мс", "ms"), data.uiResponseMs?.p95 ?? "—"],
        ].map(([label, v]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <p>
        {tr(
          "Отклик интерфейса при смене вкладок в текущем пространстве. Приватные вкладки исключены. Отчёт не содержит ссылок, имён файлов и заголовков.",
          "UI response for tab switches in this space. Private tabs are excluded. The report omits URLs, file names and titles.",
        )}
      </p>
      <div className="line2">
        <button
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(data, null, 2)], {
                type: "application/json",
              }),
            );
            download(url, "VANTA-diagnostics.json");
            setTimeout(() => URL.revokeObjectURL(url), 20000);
          }}
        >
          <FileDown />
          {tr("Сохранить отчёт", "Save report")}
        </button>
        <button onClick={() => go(repository + "/issues/new")}>
          <MessageSquare />
          {tr("Оставить отзыв", "Send feedback")} ↗
        </button>
      </div>
      <h2>{tr("Безопасный режим", "Safe Mode")}</h2>
      <p>
        {tr(
          "Отдельный профиль на диске с отключёнными анимациями, обоями и автозагрузкой вкладок. Можно запустить вручную через vanta.exe --safe-mode.",
          "Separate on-disk profile with animations, wallpapers and session restore disabled. You can also launch vanta.exe --safe-mode.",
        )}
      </p>
      <button disabled={safe} onClick={() => send("safeModeRC")}>
        <LifeBuoy />
        {safe
          ? tr("Уже включён", "Already active")
          : tr("Открыть безопасный режим", "Open Safe Mode")}
      </button>
      <h2>{tr("Перенос закладок", "Move bookmarks")}</h2>
      <p>
        {tr(
          "Выберите library.json в %LOCALAPPDATA%\\VantaBrowserRC. Импортируются только закладки, без замены текущих данных.",
          "Select library.json from %LOCALAPPDATA%\\VantaBrowserRC. Only bookmarks are added. Existing data stays in place.",
        )}
      </p>
      <label className="rcFile">
        RC 1 / RC 2　→　Velocity Beta
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              if (f.size > 32 * 1024 * 1024) throw Error();
              const stars = importStars(
                JSON.parse(await f.text()).stars,
                db.stars,
              );
              save({ stars: [...db.stars, ...stars] });
              tell(tr("Добавлено · ", "Added · ") + stars.length);
            } catch {
              tell(tr("Не удалось прочитать файл", "Cannot read this file"));
            }
          }}
        />
      </label>
      <h2>{tr("Сброс настроек", "Reset settings")}</h2>
      <p>
        {tr(
          "Сбросит оформление, стартовую страницу, настройки вкладок и загрузок. История, пароли, блокировка и настройки приватности сохранятся.",
          "Reset appearance, start page layout, tabs and download preferences. History, passwords, lock and privacy preferences stay in place.",
        )}
      </p>
      <label>
        {tr("Сохранить закладки", "Keep bookmarks")}
        <input
          type="checkbox"
          checked={keep}
          onChange={(e) => retain(e.target.checked)}
        />
      </label>
      <button
        onClick={() => {
          if (
            confirm(
              keep
                ? tr("Сбросить настройки?", "Reset preferences?")
                : tr(
                    "Сбросить настройки и удалить все закладки?",
                    "Reset preferences and delete all bookmarks?",
                  ),
            )
          ) {
            reset(!keep);
            retain(true);
            tell(tr("Настройки сброшены", "Preferences reset"));
          }
        }}
      >
        <RefreshCw />
        {tr("Сбросить настройки", "Reset preferences")}
      </button>
      <p role="status">{info}</p>
    </div>
  );
}
export function OfflineNotice({
  tr,
  kind,
  host,
  retry,
  home,
}: {
  tr: Tr;
  kind: string;
  host: string;
  retry: () => void;
  home: () => void;
}) {
  return (
    <div className="offline2">
      <WifiOff />
      <small>VANTA　 /　 {kind.toUpperCase()}</small>
      <h1>{tr("Не удалось открыть сайт", "Can’t reach this site")}</h1>
      <p>{host}</p>
      <p>
        {kind === "dns"
          ? tr(
              "Проверьте написание адреса и DNS.",
              "Check the spelling of the address and your DNS settings.",
            )
          : tr(
              "Проверьте подключение и повторите попытку.",
              "Check your connection and try again.",
            )}
      </p>
      <div className="line2">
        <button className="primary" onClick={retry}>
          <RefreshCw />
          {tr("Повторить", "Try again")}
        </button>
        <button onClick={home}>{tr("Новая вкладка", "New tab")}</button>
      </div>
    </div>
  );
}
