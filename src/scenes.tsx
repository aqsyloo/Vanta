import {galleryScene} from "./lumen";
import {dailyGlide} from "./glide26";
import { mountPulse } from "./pulseWall";
import {
  Star,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import {
  sceneView,
  knobs,
  colors,
  scenes,
  scheduled,
  sceneId,
} from "./continuum";
import { readPreset } from "./candidate";
import { download } from "./capture";
import React, { useEffect, useRef, useState } from "react";
import { landscapes } from "./motion";
import type { Data } from "./ui";
import type { Tr } from "./eclipse";
export { scenes } from "./continuum";
const fract = (x: number) => x - Math.floor(x);
const rand = (i: number) => fract(Math.sin(i * 42.54 + 2) * 2364.43);
export const effects = ["Off", "Rain", "Snow", "Fog", "Stars"];
function paint(
  c: HTMLCanvasElement,
  d: Data,
  t: number,
  pulse: number,
  preview = false,
) {
  const w = c.width,
    h = c.height,
    g = c.getContext("2d")!,
    i = d.scene - 1;
  const a = d.cycle
    ? colors[[0, 5, 11, 17][Math.floor(new Date().getHours() / 6)]]
    : d.ink || colors[i] || "#bdd1ff";
  if (i < 0) g.clearRect(0, 0, w, h);
  function glow(x: number, y: number, r: number, alpha: string) {
    let b = g.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, a + alpha);
    b.addColorStop(1, a + "00");
    g.fillStyle = b;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  if (i >= 0) {
    // Pulse already drew the base scene. Compose the same optional overlays
    // without creating a second full-size canvas or animation loop.
    if (d.cycle || d.ink || pulse > 0) {
      g.save();
      g.globalCompositeOperation = "screen";
      g.globalAlpha = Math.min(
        0.24,
        (d.cycle || d.ink ? 0.065 : 0) + pulse * 0.18,
      );
      g.fillStyle = a;
      g.fillRect(0, 0, w, h);
      g.restore();
    }
  }
  if (preview || !d.particles) return;
  if (d.particles === 3) {
    for (let k = 0; k < 7; k++)
      glow(
        w * (0.5 + 0.6 * Math.sin(k * 8 + t * 0.1)),
        h * (0.5 + 0.45 * Math.cos(k * 11 + t * 0.1)),
        w * 0.36,
        "20",
      );
    return;
  }
  for (let k = 0; k < 180; k++) {
    let rain = d.particles === 1,
      star = d.particles === 4,
      z = rand(k + 3),
      x = w * rand(k) + 8 * Math.sin(t + k),
      y =
        h *
        fract(rand(k + 244) + (star ? 0 : t * (z + 1) * (rain ? 0.33 : 0.035)));
    g.fillStyle = a;
    g.globalAlpha = star ? 0.42 + 0.35 * Math.sin(t + k) : 0.15 + z * 0.5;
    g.fillRect(x, y, 1 + z * 2, rain ? 22 * z : 1 + z * 2);
  }
  g.globalAlpha = 1;
}
export function Scenery({
  db,
  paused,
  level,
  preview = false,
}: {
  db: Data;
  paused: boolean;
  level?: React.MutableRefObject<number>;
  preview?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const spaceScene = useRef<{
    setPaused: (v: boolean) => void;
    dispose: () => void;
  } | null>(null);
  // Keep the scene alive behind panels without drawing or restarting its clock.
  const rebuildOnPause = !db.scene && paused;
  useEffect(() => {
    const c = ref.current!;
    if (db.scene > 0) {
      let power = 0;
      const app = mountPulse(
        c,
        db.scene,
        paused || preview,
        preview,
        db.fps,
        db.pace,
        db.cursorFx,
        db.particles || db.cycle || db.ink || db.reactive
          ? (time) => {
              power =
                power * 0.78 + (db.reactive ? level?.current || 0 : 0) * 0.22;
              paint(c, db, time, power, preview);
            }
          : undefined,
      );
      spaceScene.current = app;
      return () => {
        app.dispose();
        spaceScene.current = null;
      };
    }
    if (!db.particles) return;
    let raf = 0;
    const draw = (now: number) => {
      if (c.clientWidth !== c.width || c.clientHeight !== c.height) {
        c.width = c.clientWidth;
        c.height = c.clientHeight;
      }
      paint(c, db, now * 0.001 * db.pace, 0, preview);
      if (!paused && !preview) raf = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [
    db.scene,
    db.particles,
    db.reactive,
    db.cycle,
    db.pace,
    db.ink,
    db.fps,
    db.cursorFx,
    rebuildOnPause,
    preview,
  ]);
  useEffect(() => {
    spaceScene.current?.setPaused(paused || preview);
  }, [paused, preview]);
  return (
    <canvas
      className={preview ? "sample7" : "scene7"}
      ref={ref}
      style={{
        opacity: 0.25 + (0.75 * db.intensity) / 100,
        filter:
          preview || (!db.dim && !db.blur)
            ? undefined
            : "brightness(" + (1 - db.dim / 100) + ") blur(" + db.blur + "px)",
      }}
    />
  );
}
function convertPreset(raw: unknown) {
  const preset = readPreset(raw);
  return { ...preset, scene: sceneId(preset.scene) };
}
export function SceneLab({
  tab,
  db: base,
  save: commit,
  tr,
  load,
  msg,
  openPanel,
  fast,
}: {
  openPanel: (s: string) => void;
  fast: boolean;
  db: Data;
  save: (d: Partial<Data>) => void;
  tr: Tr;
  load: (file?: File) => void;
  msg: (v: string) => void;
  tab: { space: number };
}) {
  const [group26,group]=useState(-1);
  const [favorites, filter] = useState(false);
  const [full, expand] = useState(0);
  const theater = useRef<HTMLDialogElement>(null);
  const spaceWall = base.spaceWall.map((x, i) => (i === tab.space ? -1 : x));
  const [hover, show] = useState(0);
  const now = new Date();
  const active =
    sceneId(base.spaceWall[tab.space]) ||
    (base.galleryClock?galleryScene(now.getHours(),now.getDate()):base.schedule26?dailyGlide(now.getHours(),now.getDate()):base.dayOrbit
      ? scheduled(now.getHours(), base.pulseDay)
      : base.daily
        ? sceneId(now.getDate())
        : base.scene);
  const scene = full || hover || active || 1;
  const db = sceneView(base, active);
  const starred = base.starredScenes.includes(scene);
  const ids = scenes
    .map((_, i) => i + 1)
    .filter((id) => (group26<0 || (id>=51 && (id<63?Math.floor((id-51)/3):4+Math.floor((id-63)/6))===group26)) && (!favorites || db.starredScenes.includes(id)));
  function step(dir: number) {
    const choices = ids.length ? ids : scenes.map((_, i) => i + 1);
    const at = choices.indexOf(scene);
    expand(choices[(at + dir + choices.length) % choices.length]);
  }
  function star(id: number) {
    const list = base.starredScenes;
    commit({
      starredScenes: list.includes(id)
        ? list.filter((x) => x !== id)
        : [...list, id],
    });
  }
  function save(change: Partial<Data>) {
    const id = change.scene ?? active;
    if (id > 0) {
      const diff = Object.fromEntries(
        knobs.filter((k) => change[k] !== undefined).map((k) => [k, change[k]]),
      );
      if (Object.keys(diff).length) {
        const copy = { ...change };
        for (const k of knobs) delete copy[k];
        commit({
          ...copy,
          sceneProfiles: {
            ...base.sceneProfiles,
            [id]: { ...base.sceneProfiles[id], ...diff },
          },
        });
        return;
      }
    }
    commit(change);
  }
  function openPreview() {
    expand(scene);
    theater.current?.showModal();
    theater.current?.requestFullscreen?.().catch(() => {});
  }
  function dismiss() {
    if (document.fullscreenElement === theater.current)
      document.exitFullscreen().catch(() => {});
    theater.current?.close();
    expand(0);
  }
  useEffect(() => {
    const exit = () => {
      if (!document.fullscreenElement && theater.current?.open) {
        theater.current.close();
        expand(0);
      }
    };
    document.addEventListener("fullscreenchange", exit);
    return () => document.removeEventListener("fullscreenchange", exit);
  }, []);
  const reduced =
    fast || matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <div className="hz studio17">
      <dialog
        className="cinema17"
        ref={theater}
        aria-label={tr("Просмотр обоев", "Wallpaper preview")}
        onClose={() => expand(0)}
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "ArrowLeft") step(-1);
          if (e.key === "ArrowRight") step(1);
          if (e.key === "Escape") {
            e.preventDefault();
            dismiss();
          }
        }}
      >
        {full > 0 && (
          <>
            <Scenery db={sceneView(base, full)} paused={reduced} />
            <div className="dock17">
              <button
                aria-label={tr("Назад", "Previous")}
                onClick={() => step(-1)}
              >
                <ChevronLeft />
              </button>
              <strong>{scenes[full - 1]}</strong>
              <button aria-label={tr("Далее", "Next")} onClick={() => step(1)}>
                <ChevronRight />
              </button>
              <button
                aria-label={tr("Избранное", "Favorite")}
                aria-pressed={starred}
                onClick={() => star(full)}
              >
                <Star fill={starred ? "currentColor" : "none"} />
              </button>
              <button
                onClick={() => {
                  save({ scene: full, depth: false });
                  dismiss();
                }}
              >
                {tr("Применить", "Apply")}
              </button>
              <button aria-label={tr("Закрыть", "Close")} onClick={dismiss}>
                <X />
              </button>
            </div>
          </>
        )}
      </dialog>
      <div className="line17">
        <button aria-pressed={!favorites&&group26<0} onClick={() => {group(-1);filter(false);show(0)}}>
          {tr("Все обои", "All wallpapers")} · {scenes.length}
        </button>
        <button aria-pressed={favorites} onClick={() => {group(-1);filter(true);show(0)}}>
          <Star size={15} />
          {tr("Избранное", "Favorites")} · {db.starredScenes.length}
        </button>
        <button onClick={openPreview} className="preview17">
          <Maximize2 size={15} />
          {tr("На весь экран", "Full screen")}
        </button>
      </div>
      <div className="pins26">{["Liquid","Void","Silk","Aurora","Lumen","Cosmos","Horizon","Mineral","Wave"].map((name,i)=><button key={i} aria-pressed={group26===i} onClick={()=>{group(i);filter(false);show(i<4?51+i*3:63+(i-4)*6)}}>{name}</button>)}</div>
      <label>{tr("Менять коллекции в течение дня","Rotate collections throughout the day")}<input type="checkbox" checked={base.schedule26} onChange={()=>commit({schedule26:!base.schedule26,spaceWall,dayOrbit:false,daily:false})}/></label>
      <label>{tr("Затемнять фон под поиском","Shade wallpaper behind search")}<input type="checkbox" checked={base.dim26} onChange={()=>commit({dim26:!base.dim26})}/></label>
      <div className="rcStage">
        <Scenery db={sceneView(base, scene)} paused={reduced || !!full} />
        <div>
          <small>LUMEN　/　STUDIO · {scenes.length}</small>
          <strong>{scenes[scene - 1]}</strong>
        </div>
        <button
          className="primary"
          onClick={() => save({ scene, depth: false })}
        >
          {scene === active
            ? "✓ " + tr("Активно", "Active")
            : tr("Применить", "Apply")}
        </button>
      </div>
      <div className="sceneGrid">
        {ids.map((id) => (
          <div key={id} className="tile17">
            <button
              onMouseEnter={() => show(id)}
              onMouseLeave={() => show(0)}
              onFocus={() => show(id)}
              onBlur={() => show(0)}
              aria-pressed={id === active}
              className={id === active ? "on" : ""}
              onClick={() => save({ scene: id, depth: false })}
            >
              <Scenery db={sceneView(base, id)} paused preview />
              <span>{scenes[id - 1]}</span>
            </button>
            <button
              className="star17"
              aria-pressed={base.starredScenes.includes(id)}
              aria-label={tr("Избранное", "Favorite") + " · " + scenes[id - 1]}
              onClick={() => star(id)}
            >
              <Star
                size={14}
                fill={base.starredScenes.includes(id) ? "currentColor" : "none"}
              />
            </button>
          </div>
        ))}
      </div>
      {!ids.length && (
        <p>
          {tr(
            "Нажмите звезду на обоях, чтобы добавить их сюда.",
            "Select the star on a wallpaper to save it here.",
          )}
        </p>
      )}
      <div className="line17">
        <strong>
          {scenes[active - 1] || tr("Свой фон", "Custom wallpaper")}
        </strong>
        <button
          disabled={!base.sceneProfiles[active]}
          onClick={() => {
            const profiles = { ...base.sceneProfiles };
            delete profiles[active];
            commit({ sceneProfiles: profiles });
          }}
        >
          <RotateCcw size={14} />
          {tr("Сбросить настройки сцены", "Reset scene settings")}
        </button>
      </div>
      <div className="nline">
        <button onClick={() => openPanel("solar")}>
          ◎ {tr("Карта планет", "Planet map")}
        </button>
        <button
          aria-pressed={db.dayOrbit}
          onClick={() =>
            save({
              dayOrbit: !db.dayOrbit,
              daily: false,
              spaceWall,
              rotateEvery: 0,
              depth: false,
            })
          }
        >
          {tr("По времени суток", "Match time of day")}
        </button>
        <select
          aria-label={tr("Набор сцен по времени", "Daily scene set")}
          value={db.pulseDay ? "pulse" : "solar"}
          onChange={(e) =>
            save({
              pulseDay: e.target.value === "pulse",
              dayOrbit: true,
              daily: false,
              spaceWall,
              rotateEvery: 0,
              depth: false,
            })
          }
        >
          <option value="solar">{tr("Пейзажи", "Landscapes")}</option>
          <option value="pulse">Studio</option>
        </select>
      </div>
      <div className="hline">
        <button
          disabled={!db.scene}
          onClick={() => {
            const payload = readPreset({ ...db, type: "vanta.wallpaper.1" });
            const url = URL.createObjectURL(
              new Blob(
                [JSON.stringify({ type: "vanta.wallpaper.1", ...payload })],
                { type: "application/json" },
              ),
            );
            download(url, "VANTA.vantawall");
            setTimeout(() => URL.revokeObjectURL(url), 5000);
          }}
        >
          {tr("Экспорт пресета", "Export preset")}
        </button>
        <label className="rcFile">
          {tr("Импорт пресета", "Import preset")}
          <input
            type="file"
            accept=".vantawall,application/json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                if (f.size > 10000) throw Error();
                save({
                  ...convertPreset(JSON.parse(await f.text())),
                  depth: false,
                  rotateEvery: 0,
                });
                show(0);
              } catch {
                msg(tr("Неверный пресет", "Invalid preset"));
              }
            }}
          />
        </label>
        <label className="rcFile">
          {tr("Фото, MP4 или WebM", "Image, MP4 or WebM")}
          <input
            type="file"
            accept="image/*,video/mp4,video/webm"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f || !/^image\/|^video\//.test(f.type)) return;
              load(f);
              save({ scene: 0, depth: false, rotateEvery: 0, spaceWall });
              show(0);
            }}
          />
        </label>
      </div>
      <div className="hline presets18" role="group" aria-label={tr("Стиль обоев","Wallpaper presets")}>
        {[
          {caption:tr("Спокойный","Calm"), intensity:52, dim:34, blur:1, pace:.5, fps:30},
          {caption:tr("Кино","Cinema"), intensity:76, dim:20, blur:0, pace:.75, fps:60},
          {caption:tr("Яркий","Vivid"), intensity:95, dim:8, blur:0, pace:1.25, fps:60},
        ].map(({caption,...settings})=>(
          <button key={caption} aria-pressed={Object.entries(settings).every(([k,v])=>db[k as keyof typeof settings]===v)}
            onClick={()=>save(settings)}>{caption}</button>
        ))}
      </div>
      <div className="rcSliders">
        {(["intensity", "dim", "blur"] as const).map((k, i) => (
          <label key={k}>
            {
              [
                tr("Интенсивность", "Intensity"),
                tr("Затемнение", "Dimming"),
                tr("Размытие", "Blur"),
              ][i]
            }{" "}
            · {db[k]}
            <input
              type="range"
              min={0}
              max={i === 2 ? 30 : 100}
              value={db[k]}
              onChange={(e) => save({ [k]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <label>
        {tr("Автосмена сцен", "Rotate scenes")}
        <select
          value={db.rotateEvery}
          onChange={(e) =>
            save({
              dayOrbit: false,
              rotateEvery: +e.target.value,
              daily: false,
              spaceWall,
              ...(!db.scene && +e.target.value ? { scene: 1 } : {}),
            })
          }
        >
          {[0, 1, 5, 15, 30, 60].map((n) => (
            <option key={n} value={n}>
              {n ? n + " min" : tr("Выкл.", "Off")}
            </option>
          ))}
        </select>
      </label>
      <label>
        {tr("Реакция на курсор", "Follow cursor")}
        <input
          type="checkbox"
          checked={db.cursorFx}
          onChange={() => save({ cursorFx: !db.cursorFx })}
        />
      </label>
      <div className="hline">
        <select
          value={db.particles}
          onChange={(e) => save({ particles: +e.target.value })}
        >
          {effects.map((s, i) => (
            <option key={i} value={i}>
              {tr(["Без эффекта", "Дождь", "Снег", "Туман", "Звёзды"][i], s)}
            </option>
          ))}
        </select>
        <select value={db.fps} onChange={(e) => save({ fps: +e.target.value })}>
          {[15, 24, 30, 60, 90, 120, 144, 165, 240].map((n) => (
            <option key={n} value={n}>
              {n} FPS
            </option>
          ))}
        </select>
        <input
          type="color"
          value={db.ink || colors[db.scene - 1] || "#bdd1ff"}
          onChange={(e) => save({ ink: e.target.value, cycle: false })}
        />
        <button
          onClick={() =>
            save({
              scene: 0,
              rotateEvery: 0,
              ink: "",
              particles: 0,
              cycle: false,
              reactive: false,
            })
          }
        >
          Eclipse
        </button>
      </div>
      <label>
        {tr("Скорость", "Speed")} ×{db.pace}
        <input
          type="range"
          min=".25"
          max="3"
          step=".25"
          value={db.pace}
          onChange={(e) => save({ pace: +e.target.value })}
        />
      </label>
      <div className="hline">
        <button
          className={db.cycle ? "on" : ""}
          onClick={() => save({ cycle: !db.cycle })}
        >
          {tr("Цвета по времени суток", "Daylight colors")}
        </button>
        <button
          className={db.reactive ? "on" : ""}
          onClick={() => save({ reactive: !db.reactive })}
        >
          {tr("Реакция на звук", "Audio reactive")}
        </button>
      </div>
      <h2>Nexus · .nexuswall</h2>
      <input
        type="file"
        accept=".nexuswall"
        onChange={async (e) => {
          try {
            let f = e.target.files?.[0];
            if (!f || f.size > 13000000) throw Error();
            let { version, scene, fx, image } = JSON.parse(await f.text()),
              n = landscapes.indexOf(scene);
            if (version !== 1 || !fx || (n < 0 && scene !== "Local"))
              throw Error();
            if (scene === "Local") {
              if (!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(image))
                throw Error();
              const raw = atob(image.split(",")[1]);
              load(
                new File(
                  [Uint8Array.from(raw, (x) => x.charCodeAt(0))],
                  "Nexus",
                  { type: image.slice(5, image.indexOf(";")) },
                ),
              );
            } else load();
            save({
              scene: scene === "Local" ? 0 : sceneId(n + 1),
              depth: false,
              cycle: false,
              tone: 0,
              spaceWall,
              daily: false,
              look: { ...db.look, gradient: false },
              particles:
                fx.effect === "Particles"
                  ? 4
                  : Math.max(0, effects.indexOf(fx.effect)),
              pace: Math.min(3, Math.max(0.25, +fx.speed || 1)),
              ink: /^#[0-9a-f]{6}$/i.test(fx.color) ? fx.color : "",
            });
            msg("Nexus ✓");
          } catch {
            msg(tr("Несовместимая сцена", "Incompatible scene"));
          }
        }}
      />
    </div>
  );
}
