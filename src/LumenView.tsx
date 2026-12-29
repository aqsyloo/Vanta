import React, { useEffect, useRef, useState } from "react";
import {
  Aperture,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Folder,
  Globe,
  GripVertical,
  History,
  Layers,
  Lock,
  Monitor,
  Music2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { scenes } from "./continuum";
import { hostRule, palettes, series, weekly, type Moment } from "./lumen";
import type { Data, Tab } from "./ui";
type Base = { db: Data; save: (v: Partial<Data>) => void; tr: (ru: string, en: string) => string };
const picture = (id: number) => "continuum/scene" + id + ".webp";
type Action = (key: string) => void;

// A single composited glint follows the pointer. No React updates, inherited
// style changes or pointer work over web content.
export function Light({ enabled }: { enabled: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const lens = ref.current,
      root = lens?.parentElement;
    if (!enabled || !lens || !root) return;
    let frame = 0,
      x = 0,
      y = 0;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch" || (e.clientY > 110 && y > 110)) return;
      x = e.clientX;
      y = e.clientY;
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          lens.style.transform = "translate3d(" + (x - 116) + "px," + (y - 38) + "px,0)";
          lens.style.opacity = y < 110 ? "1" : "0";
        });
    };
    const end = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      lens.style.opacity = "0";
    };
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", end);
    return () => {
      end();
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", end);
    };
  }, [enabled]);
  return enabled ? <span aria-hidden="true" ref={ref} className="glint27" /> : null;
}
function Toggle({
  value,
  change,
  children,
}: {
  value: boolean;
  change: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" className="option27" role="switch" aria-checked={value} onClick={change}>
      <span>{children}</span>
      <i />
    </button>
  );
}
export function LumenPreferences({ db, save, tr }: Base) {
  return (
    <div className="options27">
      <Toggle value={db.traceLight} change={() => save({ traceLight: !db.traceLight })}>
        {tr("Свет следует за курсором", "Pointer highlights")}
      </Toggle>
      <Toggle value={db.spareGlass} change={() => save({ spareGlass: !db.spareGlass })}>
        {tr("Упрощать эффекты при нагрузке и в игре", "Reduce effects under load and while gaming")}
      </Toggle>
    </div>
  );
}
export function Studio({
  db,
  save,
  tr,
  scene,
  open,
  space,
  spaces,
  choose,
  native,
}: Base & { native:boolean; scene: number; open: Action; space: number; spaces: string[]; choose: (n: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [group, pick] = useState(scene >= 63 ? Math.floor((scene - 63) / 6) : 0);
  const [page, show] = useState(0);
  const [draft, sample] = useState(0);
  function resetSample(){sample(0)}

  const shortcutLimit = Math.max(
    1,
    Math.min(8, db.desks[space]?.links?.length || db.stars.length || db.order.length),
  );
  function present(n: number) {
    if (scene >= 63) pick(Math.floor((scene - 63) / 6));
    resetSample();show(n);
    dialog.current?.showModal();
  }
  function hide() {
    resetSample();dialog.current?.close();
  }
  function apply(n: number) {
    save({ scene: n, ink: "", galleryClock: false });resetSample();
  }
  return (
    <>
      <div className="rail27">
        <button onClick={() => present(1)} aria-label={tr("Пространства", "Spaces")}>
          <Layers />
          {spaces[space]}
        </button>
        <i />
        <button className="open27" onClick={() => present(0)}>
          <Aperture />
          {db.desktopGlass && native && !db.aurora36
            ? db.glass === 3
              ? db.clearGlass37&&db.hyperGlass?"HyperGlass":"Acrylic"
              : "Mica"
            : scenes[scene - 1] || tr("Обои", "Wallpaper")}
        </button>
      </div>
      <dialog
        className="editor27"
        ref={dialog} onClose={resetSample}
        onClick={(e) => {
          if (e.target === dialog.current) hide();
        }}
        aria-label="Lumen Studio"
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div className="inset27" onClick={(e) => e.stopPropagation()}>
          <div className="eyebrow27">
            <Sparkles /> VANTA　/　3.0{" "}
            <button onClick={hide} aria-label={tr("Закрыть", "Close")}>
              <X />
            </button>
          </div>
          <div className="segment27">
            {[tr("Оформление", "Design"), tr("Пространства", "Spaces")].map((s, i) => (
              <button key={i} aria-pressed={i === page} onClick={() => {resetSample();show(i)}}>
                {s}
              </button>
            ))}
          </div>
          {page === 0 ? (
            <>
              {draft>0&&<div className="proof29" style={{backgroundImage:"url("+picture(draft)+")"}}>
                <div><Aperture size={15}/><b>{scenes[draft-1]}</b></div>
                <span><button aria-label={tr("Отмена","Cancel")} onClick={resetSample}><X size={15}/></button>
                  <button className="commit29" onClick={()=>apply(draft)}>{tr("Применить","Apply")}</button></span>
              </div>}
              <div className="pick27">
                <button aria-label={tr("Назад", "Previous")} onClick={() => pick((group + series.length - 1) % series.length)}>
                  <ChevronLeft />
                </button>
                <b>{series[group]}</b>
                <span>0{group + 1} / 0{series.length}</span>
                <button aria-label={tr("Далее", "Next")} onClick={() => pick((group + 1) % series.length)}>
                  <ChevronRight />
                </button>
              </div>
              <div className="art27">
                {Array.from({ length: 6 }, (_, k) => {
                  const n = 63 + group * 6 + k;
                  return (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={scene === n && !db.desktopGlass}
                      title={scenes[n-1]} className={draft===n?"proofing29":""} onClick={() => draft===n?apply(n):sample(n)}
                    >
                      <img src={picture(n)} alt="" />
                      <span>{scenes[n - 1]}</span>
                      {scene === n && !db.desktopGlass && <Check />}
                    </button>
                  );
                })}
              </div>
              <Toggle
                value={db.galleryClock}
                change={() =>
                  save({
                    galleryClock: !db.galleryClock,
                    spaceWall: db.spaceWall.map((s, k) => (k === space ? -1 : s)),
                    schedule26: false,
                    dayOrbit: false,
                    daily: false,
                    desktopGlass: false,
                  })
                }
              >
                {tr("Коллекция по времени суток", "Match the time of day")}
              </Toggle>
              <Toggle value={db.zen29} change={()=>save({zen29:!db.zen29,lumenClean:false})}>
                {tr("Zen · логотип и поиск","Zen · logo and search")}
              </Toggle>
              <Toggle value={db.lumenClean} change={() => save({ lumenClean: !db.lumenClean,zen29:false })}>
                {tr("Только поиск", "Search only")}
              </Toggle>
              <label className="r27">
                {tr("Избранное", "Shortcuts")}
                <input
                  type="range"
                  min={Math.min(4, shortcutLimit)}
                  max={shortcutLimit}
                  disabled={shortcutLimit <= 4}
                  value={Math.min(db.homeSize, shortcutLimit)}
                  onChange={(e) => save({ homeSize: +e.target.value })}
                />
                <output>{Math.min(db.homeSize, shortcutLimit)}</output>
              </label>
              <Toggle value={!!(db.desktopGlass&&db.glass===3&&db.clearGlass37&&db.hyperGlass&&!db.aurora36)}
                change={()=>save(db.desktopGlass&&db.glass===3&&db.clearGlass37&&db.hyperGlass&&!db.aurora36?
                  {desktopGlass:false}:{desktopGlass:true,glass:3,hyperGlass:true,liquidGlass:true,clearGlass37:true,aurora36:0})}>
                {tr("Стекло рабочего стола","Desktop glass")}
              </Toggle>
              <label className="r27">
                {tr("Прозрачность", "Transparency")}
                <input
                  type="range"
                  min="0"
                  max="80"
                  disabled={!db.liquidGlass || db.material26 === "Obsidian" || db.lite26 || db.oled16}
                  value={100 - db.glassAlpha}
                  onChange={(e) => save({ glassAlpha: 100 - Number(e.target.value) })}
                />
                <output>{100 - db.glassAlpha}%</output>
              </label>
              <button
                className="route27"
                onClick={() => {
                  hide();
                  open("configure");
                }}
              >
                <SlidersHorizontal />
                {tr("Настроить главную", "Customize home")}
                <ArrowUpRight />
              </button>
            </>
          ) : (
            <>
              <h3>{tr("Переключиться", "Switch to")}</h3>
              {spaces.slice(0, 3).map((s, i) => (
                <button
                  className="choice27"
                  key={s}
                  onClick={() => {
                    hide();
                    choose(i);
                  }}
                >
                  <img alt="" src={picture(db.spaceWall[i] > 0 ? db.spaceWall[i] : db.scene || 63)} />
                  <b>{s}</b>
                  {i === space ? <Check /> : <ArrowUpRight />}
                </button>
              ))}
              <button
                className="route27"
                onClick={() => {
                  hide();
                  open("spaces");
                }}
              >
                <History />
                {tr("Раскладки и группы", "Layouts and groups")}
                <ArrowUpRight />
              </button>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
export function SpaceHistory({
  db,
  save,
  tr,
  space,
  spaces,
  rows,
  picked,
  mark,
  capture,
  restore,
  transfer,
}: Base & {
  space: number;
  spaces: string[];
  rows: Tab[];
  picked: number[];
  mark: (keys: number[]) => void;
  capture: (label: string) => boolean;
  restore: (m: Moment) => void;
  transfer: (ids: number[], n: number) => void;
}) {
  const [name, label] = useState(""),
    [site, change] = useState(""),
    [bad, error] = useState(false);
  const drag = useRef<number[]>([]);
  const groups = new Map<string, number[]>();
  for (const t of rows)
    if (t.folder) {
      if (!groups.has(t.folder)) groups.set(t.folder, []);
      groups.get(t.folder)!.push(t.id);
    }
  const route = () => {
    const h = hostRule(site);
    error(!h);
    if (h) {
      save({ routes: { ...db.routes, [h]: space } });
      change("");
    }
  };
  const list = db.moments.filter((m) => m.space === space);
  return (
    <div className="history27">
      <div className="cap27">
        <Layers />
        <b>{spaces[space]}</b>
        <span>
          {tr("Вкладок", "Tabs")} · {rows.length}
        </span>
        <div className="colors27">
          {["", ...palettes].map((c, k) => (
            <button
              key={k}
              aria-label={c || tr("Авто", "Auto")}
              aria-pressed={db.spaceAccent[space] === c}
              style={{ background: c || "conic-gradient(#93bbff,#cf95ff,#87ebda,#93bbff)" }}
              onClick={() => save({ spaceAccent: db.spaceAccent.map((s, i) => (i === space ? c : s)) })}
            />
          ))}
        </div>
      </div>
      <div className="spaceGrid27">
        {spaces.slice(0, 3).map((s, i) => (
          <button
            key={i}
            disabled={i === space}
            className="spaceTarget27"
            title={tr("Выделите вкладки или перетащите группу", "Select tabs or drop a group")}
            onClick={() => transfer(picked, i)}
            onDragOver={(e) => {
              if (drag.current.length) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              transfer(drag.current, i);
              drag.current = [];
            }}
          >
            <img alt="" src={picture(db.spaceWall[i] > 0 ? db.spaceWall[i] : db.scene || 63)} />
            <b>{s}</b>
            {i === space ? <Check /> : <ArrowUpRight />}
          </button>
        ))}
      </div>
      <small>
        {tr(
          "Перетащите группу на обложку или выделите вкладки и нажмите на пространство.",
          "Drop a group on a cover, or select tabs and click a space.",
        )}
      </small>
      <div className="groups27">
        {[...groups].map(([name, ids]) => (
          <button
            draggable
            key={name}
            onDragStart={(e) => {
              drag.current = ids;
              e.dataTransfer.setData("text/plain", "VANTA tabs");
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragEnd={() => (drag.current = [])}
            onClick={() => mark(ids)}
          >
            <GripVertical />
            <Folder />
            {name} · {ids.length}
          </button>
        ))}
      </div>
      {!db.clear && (
        <>
          <h4>
            <History />
            {tr("История раскладок", "Layout history")}
          </h4>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (capture(name)) label("");
            }}
          >
            <input
              value={name}
              onChange={(e) => label(e.target.value)}
              maxLength={44}
              placeholder={tr("Название раскладки", "Layout name")}
            />
            <button>
              <Plus />
              {tr("Сохранить", "Save")}
            </button>
          </form>
          <small>
            {tr(
              "До 64 HTTPS-вкладок, группы, разделение и обои. При открытии текущие вкладки сохранятся.",
              "Up to 64 HTTPS tabs, groups, splits and wallpaper. Current tabs stay open.",
            )}
          </small>
          {list.map((m, i) => (
            <div className="memory27" key={m.when + "-" + i}>
              <button onClick={() => restore(m)}>
                <img alt="" src={picture(m.wall > 0 ? m.wall : 63)} />
                <span>
                  <b>{m.label}</b>
                  <small>
                    {new Date(m.when).toLocaleString(db.lang === "ru" ? "ru-RU" : "en-GB", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}{" "}
                    · {tr("Вкладок", "Tabs")} · {m.pages.length}
                  </small>
                </span>
                <RotateCcw />
              </button>
              <button
                aria-label={tr("Удалить раскладку", "Remove layout")}
                onClick={() => save({ moments: db.moments.filter((x) => x !== m) })}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <Toggle value={db.rememberMove} change={() => save({ rememberMove: !db.rememberMove })}>
            {tr("Сохранять перед переносом", "Save before moving tabs")}
          </Toggle>
        </>
      )}
      <h4>
        <Globe />
        {tr("Открывать здесь", "Always open here")}
      </h4>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          route();
        }}
      >
        <input
          value={site}
          placeholder="example.com"
          aria-label={tr("Домен", "Domain")}
          onChange={(e) => {
            change(e.target.value);
            error(false);
          }}
        />
        <button>
          <Plus />
          {tr("Добавить", "Add")}
        </button>
      </form>
      {bad && <small role="alert">{tr("Введите домен без пути", "Enter a domain without a path")}</small>}
      <div className="groups27">
        {Object.entries(db.routes)
          .filter(([, n]) => n === space)
          .map(([domain]) => (
            <button
              key={domain}
              onClick={() => {
                const routes = { ...db.routes };
                delete routes[domain];
                save({ routes });
              }}
            >
              {domain}
              <X />
            </button>
          ))}
      </div>
    </div>
  );
}

export function Privacy({
  db,
  save,
  tr,
  origin,
  open,
  redacted,
}: { origin: string; open: Action; redacted: boolean } & Base) {
  const week = weekly(db.days);
  const max = Math.max(1, ...week.map((d) => d.total));
  const total = week.reduce((s, d) => s + d.total, 0);
  const tracking = week.reduce((s, d) => s + d.tracking, 0);
  const has = db.wipe.includes(origin);
  return (
    <div className="shield27">
      <div className="cap27">
        <ShieldCheck />
        <b>{tr("Центр защиты", "Protection center")}</b>
        <span>{tr("7 дней", "7 days")}</span>
      </div>
      {!redacted && !db.clearShield && (
        <div className="stat27">
          <div>
            <strong>{total.toLocaleString()}</strong>
            <small>{tr("заблокировано", "blocked requests")}</small>
            <p>
              {tr("Трекеры", "Trackers")} · {tracking}
            </p>
          </div>
          <div className="bars27">
            {week.map((d) => (
              <div key={d.key} title={d.key + " · " + d.total}>
                <i style={{ height: Math.max(3, (62 * d.total) / max) + "px" }} />
                <small>{d.day}</small>
              </div>
            ))}
          </div>
        </div>
      )}
      <Toggle value={db.shortCamera} change={() => save({ shortCamera: !db.shortCamera })}>
        {tr("Не запоминать новые решения о камере и микрофоне", "Forget new camera and microphone decisions")}
      </Toggle>
      <small>
        {tr(
          "Windows запрашивает доступ. Сбросьте прежние разрешения в настройках сайта.",
          "Windows prompts for access. Reset existing decisions in site settings.",
        )}
      </small>
      {db.lockStart ? (
        <Toggle value={db.privateIdle} change={() => save({ privateIdle: !db.privateIdle })}>
          {tr(
            "Инкогнито · блокировка VANTA через минуту бездействия",
            "Private · lock VANTA after one idle minute",
          )}
        </Toggle>
      ) : (
        <button className="route27" onClick={() => open("settings")}>
          <Lock />
          {tr("Настроить Windows Hello", "Set up Windows Hello")}
          <ArrowUpRight />
        </button>
      )}
      {origin && !redacted && (
        <Toggle
          value={has}
          change={() => save({ wipe: has ? db.wipe.filter((v) => v !== origin) : [...db.wipe, origin] })}
        >
          {tr("Удалять cookies при закрытии", "Clear cookies on close")} · {origin}
        </Toggle>
      )}
      {db.wipe.length > 0 && !redacted && (
        <div className="groups27">
          {db.wipe.map((h) => (
            <button
              key={h}
              title={tr("Убрать правило", "Remove rule")}
              onClick={() => save({ wipe: db.wipe.filter((v) => v !== h) })}
            >
              {h}
              <X />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function GameStatus({
  db,
  save,
  tr,
  fast,
  hud,
  toggle,
  live,
  active,
  resting,
  link,
}: Base & {
  fast: boolean;
  hud: boolean;
  toggle: () => void;
  live: boolean;
  active: number;
  resting: number;
  link: string;
}) {
  return (
    <div className="game27">
      <div className="meters27">
        {[
          [tr("Активны", "Active"), active],
          [tr("В ожидании", "Resting"), resting],
          ["Nexus", db.linkNexus ? (live ? link : "—") : tr("Выкл.", "Off")],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <div className="segment27">
        {[tr("Обычный HUD", "Full HUD"), tr("Компактный HUD", "Compact HUD")].map((s, i) => (
          <button key={s} aria-pressed={db.compactHud === !!i} onClick={() => save({ compactHud: !!i })}>
            {s}
          </button>
        ))}
      </div>
      <button className="route27" onClick={toggle}>
        <Monitor />
        {hud ? tr("Скрыть оверлей", "Hide overlay") : tr("Показать поверх окон", "Show floating overlay")}
        <ArrowUpRight />
      </button>
      <Toggle value={db.linkNexus} change={() => save({ linkNexus: !db.linkNexus })}>
        {tr("Связь с Nexus", "Connect to Nexus")}
      </Toggle>
      <Toggle value={db.spareGlass} change={() => save({ spareGlass: !db.spareGlass })}>
        {tr("Экономить ресурсы при нагрузке", "Reduce effects under load")}
        {fast && db.spareGlass ? " · " + tr("Активно", "Active") : ""}
      </Toggle>
    </div>
  );
}
export function Island({
  current,
  volume,
  change,
  open,
  tr,
  inbox,
  devices,
  playing,
  transfer,
}: {
  current?: Tab;
  volume: number;
  change: (v: number) => void;
  open: Action;
  tr: Base["tr"];
  inbox: number;
  devices: number;
  transfer: string;
  playing: () => void;
}) {
  return (
    <div className="pulse27">
      {current && (
        <>
          <div className="song27">
            {current.track?.png || current.icon ? (
              <img alt="" src={current.track?.png || current.icon} />
            ) : (
              <Music2 />
            )}
            <div>
              <b>{current.track?.title || current.title}</b>
              <small>{current.track?.artist || current.url.split("/")[2]}</small>
            </div>
            <button onClick={playing} aria-label={tr("Воспроизведение", "Playback")}>
              {current.playing ? <Pause /> : <Play />}
            </button>
          </div>
          <label className="r27">
            <Volume2 />
            <input
              aria-label={tr("Громкость сайта", "Site volume")}
              type="range"
              min="0"
              max="100"
              value={volume}
              onChange={(e) => change(+e.target.value)}
            />
            <output>{volume}%</output>
          </label>
        </>
      )}
      <button className="route27" onClick={() => open("connect")}>
        <Layers /> VANTA Link{" "}
        <span>
          {transfer
            ? transfer
            : inbox
              ? tr("Входящие", "Inbox") + " · " + inbox
              : devices
                ? tr("Устройств", "Devices") + " · " + devices
                : tr("Подключить", "Pair")}
        </span>
        <ArrowUpRight />
      </button>
    </div>
  );
}
