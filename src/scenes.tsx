import { mountPulse } from "./pulseWall";
import { universe } from "../docs/space.js";
import { loadBody } from "./nebulaView";
import { localScene } from "./nebula";
import { orbitNames } from "./aurora";
import { mountPlanet } from "./orbit";
import { palette, rcScenes, readPreset } from "./candidate";
import { renderRC } from "./artwork";
import { download } from "./capture";
import React, { useEffect, useRef, useState } from "react";
import { landscapes, nextFrame } from "./motion";
import type { Data } from "./ui";
import type { Tr } from "./eclipse";
export const scenes = [
  "Umbra",
  "Alpine",
  "Halcyon",
  "Mars",
  "Current",
  "Waveform",
  "Borealis",
  "Spectrum",
  "Halo",
  "Transit",
  "Binary",
  "Eventide",
  "Grid",
  "Vector",
  "Summit",
  "Signal",
  "Drift",
  "Comets",
  "Nebula",
  "Meteor",
  ...rcScenes,
  ...orbitNames,
  "Solar System",
  "Accretion",
  "Solar Eclipse",
  "Polar Lights",
  "Galaxy Flight",
  "Jupiter",
  "Singularity",
  "Asteroid Belt",
  "Rain Glass",
  "Mist",
  "Nebula Drift",
  "Event Horizon",
  "Lunar Surface",
  "Deep Ocean",
  "Cyber Tokyo",
  "Solar Storm",
  "Frost",
  "Interstellar",
];
const colors = [
  "#9facce",
  "#73c8ba",
  "#b3a5ed",
  "#f59f79",
  "#7c9bec",
  "#b0c7ca",
  "#4bddb8",
  "#dd93e0",
  "#b1bbd5",
  "#9f84da",
  "#84bfea",
  "#eb956f",
  "#8590e8",
  "#51b1ca",
  "#b2b9bc",
  "#f28d98",
  "#afcfff",
  "#e795b1",
  "#9369e5",
  "#67dfed",
  ...palette,
  "#7ea5fc",
  "#ec8859",
  "#edca9a",
  "#7ac8ff",
  "#c9c6c5",
  "#f3c679",
  "#96dfeb",
  "#c1cfff",
  "#ffb673",
  "#c6e5ff",
  "#89f1cc",
  "#b9a2ff",
  "#f0b887",
  "#b8d5ff",
  "#dee1ed",
  "#64bbe3",
  "#fc79b4",
  "#ffad62",
  "#a5efff",
  "#d4b8ff",
];
const fract = (x: number) => x - Math.floor(x);
const rand = (i: number) => fract(Math.sin(i * 42.54 + 2) * 2364.43);
export const effects = ["Off", "Rain", "Snow", "Fog", "Stars"];
function paint(
  c: HTMLCanvasElement,
  d: Data,
  t: number,
  pulse: number,
  preview = false,
  mx = 0,
  my = 0,
) {
  const w = c.width,
    h = c.height,
    g = c.getContext("2d")!,
    i = d.scene - 1,
    j = i % 4,
    amp = 1 + pulse * 0.5;
  const a = d.cycle
    ? colors[[0, 5, 11, 17][Math.floor(new Date().getHours() / 6)]]
    : d.ink || colors[i] || "#bdd1ff";
  if (i < 45) g.clearRect(0, 0, w, h);
  function glow(x: number, y: number, r: number, alpha: string) {
    let b = g.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, a + alpha);
    b.addColorStop(1, a + "00");
    g.fillStyle = b;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  if (i >= 45) {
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
  } else if (i >= 20) {
    renderRC(
      g,
      i - 20,
      t,
      a,
      Math.min(1, (d.intensity / 100) * (1 + pulse * 0.5)),
      mx,
      my,
    );
  } else if (i >= 0) {
    g.save();
    g.translate(mx * w * 0.015, my * h * 0.015);
    g.fillStyle = "#06070b";
    g.fillRect(-w * 0.03, -h * 0.03, w * 1.06, h * 1.06);
    const x = w * (0.71 + 0.1 * Math.sin(t * 0.09 + j)),
      y = h * (0.34 + 0.09 * Math.sin(t * 0.13));
    glow(x, y, w * 0.55, "60");
    glow(w * 0.14, h * 0.89, h * 0.8, "38");
    g.fillStyle = "#fff";
    for (let n = 0; n < 145; n++) {
      g.globalAlpha = 0.22 + 0.17 * Math.sin(n + t);
      g.fillRect(w * rand(n), h * rand(n + 246), 1.4, 1.4);
    }
    g.globalAlpha = 1;
    if (i < 4) {
      let r = h * (0.1 + j * 0.03) * amp;
      glow(x, y, r * 1.9, "a0");
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = a;
      g.fill();
      if (j !== 1) {
        g.fillStyle = "#121420";
        g.beginPath();
        g.arc(
          x + r * (0.08 + j * 0.24),
          y - r * 0.07,
          r * 0.97,
          0,
          Math.PI * 2,
        );
        g.fill();
      }
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        g.moveTo(0, h);
        for (let z = 0; z <= w + 6; z += 4) {
          let q = (z / w) * 6 + k * 2 + t * (k + 1) * 0.025;
          g.lineTo(
            z,
            h *
              (0.58 +
                k * 0.077 +
                0.1 * Math.sin(q) +
                0.038 * Math.sin(q * (3 + j)) +
                0.012 * Math.sin(24 * q)),
          );
        }
        g.lineTo(w, h);
        g.fillStyle = "#080a10";
        g.fill();
        g.globalAlpha = 0.31 - 0.06 * k;
        g.fillStyle = a;
        g.fill();
        g.globalAlpha = 1;
      }
    } else if (i < 8 || (i >= 12 && i < 16)) {
      let grid = i >= 12;
      for (let k = 0; k < 52; k++) {
        g.beginPath();
        let v = k / 51;
        for (let n = 0; n <= 120; n++) {
          let u = n / 120,
            z = grid ? u * (2 + j) + t * 0.11 : u * 5 + v * 1.8 + t * 0.31;
          let py = grid
            ? 0.51 +
              0.61 * v * v +
              0.13 * Math.cos(z * 4 + j * v * 4) * Math.sin(v * 4 + t * 0.5) +
              0.07 * Math.sin(z * 12 + v * 5)
            : 0.53 +
              0.22 * amp * Math.sin(z) +
              0.17 *
                Math.sin(z * (2 + j * 0.25) - t * 0.54 + v) *
                (j + 1) *
                0.26 +
              (v - 0.5) * 0.49;
          g.lineTo(w * u, h * py);
        }
        g.strokeStyle = a;
        g.globalAlpha = 0.12 + 0.35 * Math.pow(Math.sin(v * 4 + t * 0.26), 4);
        g.stroke();
      }
    } else if (i < 12) {
      g.translate(x, y);
      let r = h * 0.29 * amp;
      glow(0, 0, r * 1.5, "60");
      g.rotate(-0.43 + j * 0.28);
      for (let n = 0; n < 30; n++) {
        g.beginPath();
        g.ellipse(
          0,
          0,
          r * (1 + n / 28),
          r * (0.3 + 0.1 * j + 0.08 * Math.sin(t * 0.26 + n * 0.1)),
          0,
          0,
          7,
        );
        g.strokeStyle = a;
        g.globalAlpha = 0.16;
        g.stroke();
      }
      g.globalAlpha = 1;
      g.fillStyle = "#0a0a12";
      g.beginPath();
      g.arc(0, 0, r * 0.86, 0, 7);
      g.fill();
      g.stroke();
      for (let n = 0; n < j + 1; n++) {
        let z = t * (0.18 + n * 0.04) + n * 3;
        g.fillStyle = a;
        g.beginPath();
        g.arc(r * 1.6 * Math.cos(z), r * 0.62 * Math.sin(z), r * 0.05, 0, 7);
        g.fill();
      }
      g.resetTransform();
    } else {
      for (let k = 0; k < 300; k++) {
        let q = fract(rand(k + 88) + t * 0.045),
          angle = k * 2.4 + t * 0.012 * j;
        let sx = Math.cos(angle) * q * w,
          sy = Math.sin(angle) * q * h;
        g.globalAlpha = q;
        g.strokeStyle = a;
        g.beginPath();
        g.moveTo(x + sx, y + sy);
        let l = 1 + (0.007 + j * 0.016) * q * amp;
        g.lineTo(x + sx * l, y + sy * l);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    g.restore();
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
  // Keep the solar system alive behind panels without drawing or restarting its clock.
  const rebuildOnPause = db.scene < 40 && paused;
  useEffect(() => {
    const c = ref.current!;
    if (db.scene >= 46) {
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
    if (db.scene >= 40) {
      const app = universe(c, {
        scene: db.scene,
        paused: paused || !!preview,
        pace: db.pace,
        fps: db.fps,
        load: loadBody,
      });
      spaceScene.current = app;
      return () => {
        app.dispose();
        spaceScene.current = null;
      };
    }
    if (db.scene >= 33) {
      if (!preview)
        return mountPlanet(
          c,
          db.scene - 32,
          paused,
          db.pace,
          db.fps,
          db.cursorFx,
          () => (db.reactive ? level?.current || 0 : 0),
        );
      return;
    }
    let mx = 0,
      my = 0,
      x = 0,
      y = 0;
    function pointer(e: PointerEvent) {
      const r = c.getBoundingClientRect();
      mx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      my = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    }
    let raf = 0,
      deadline = 0,
      power = 0;
    function draw(now: number) {
      const due = nextFrame(now, deadline, db.fps);
      if (due !== null) {
        deadline = due;
        power = power * 0.78 + (db.reactive ? level?.current || 0 : 0) * 0.22;
        x += (mx - x) * 0.065;
        y += (my - y) * 0.065;
        paint(c, db, (now / 1000) * db.pace, power, preview, x, y);
      }
      if (!paused && !preview) raf = requestAnimationFrame(draw);
    }
    function size() {
      let ratio = Math.min(
        1.5,
        devicePixelRatio,
        1800 / Math.max(1, c.clientWidth),
      );
      c.width = Math.round(c.clientWidth * ratio);
      c.height = Math.round(c.clientHeight * ratio);
      paint(c, db, 0, 0, preview);
    }
    size();
    if (preview) return;
    if (db.cursorFx && !paused) window.addEventListener("pointermove", pointer);
    let o = new ResizeObserver(size);
    o.observe(c);
    draw(performance.now());
    return () => {
      cancelAnimationFrame(raf);
      o.disconnect();
      window.removeEventListener("pointermove", pointer);
    };
  }, [
    db.scene,
    db.particles,
    db.reactive,
    db.cycle,
    db.pace,
    db.ink,
    db.fps,
    db.intensity,
    db.cursorFx,
    rebuildOnPause,
    preview,
  ]);
  useEffect(() => {
    spaceScene.current?.setPaused(paused || preview);
  }, [paused, preview]);
  if (db.scene >= 40)
    return (
      <canvas
        className={preview ? "sample7" : "scene7"}
        ref={ref}
        style={{
          opacity: 0.25 + (0.75 * db.intensity) / 100,
          filter:
            preview || (!db.dim && !db.blur)
              ? undefined
              : "brightness(" +
                (1 - db.dim / 100) +
                ") blur(" +
                db.blur +
                "px)",
        }}
      />
    );
  if (db.scene >= 33)
    return (
      <div
        className={(preview ? "sample7" : "scene7") + " cosmos110"}
        style={
          {
            "--orbit-color": db.ink || colors[db.scene - 1],
            "--orbit-opacity": 0.38 + db.intensity * 0.0062,
            filter: preview
              ? "none"
              : "brightness(" +
                (1 - db.dim / 100) +
                ") blur(" +
                db.blur +
                "px)",
          } as React.CSSProperties
        }
      >
        {!preview && <canvas key={db.scene} ref={ref} />}
        <img alt="" src={"/orbit/" + (db.scene - 22)} />
      </div>
    );
  return (
    <canvas
      className={preview ? "sample7" : "scene7"}
      style={
        !preview
          ? {
              filter:
                "brightness(" +
                (1 - db.dim / 100) +
                ") blur(" +
                db.blur +
                "px)",
              opacity: db.scene <= 20 ? 0.25 + (0.75 * db.intensity) / 100 : 1,
            }
          : undefined
      }
      ref={ref}
    />
  );
}
export function SceneLab({
  tab,
  db,
  save,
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
  const spaceWall = db.spaceWall.map((x, i) => (i === tab.space ? -1 : x));
  const [hover, show] = useState(0);
  const active = db.dayOrbit
    ? localScene(new Date().getHours(), db.pulseDay)
    : db.scene;
  const scene = hover || active || 36;
  const reduced =
    fast || matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <div className="hz">
      <div className="rcStage">
        <Scenery
          db={{ ...db, scene, ink: scene === active ? db.ink : "" }}
          paused={reduced}
        />
        <div>
          <small>VANTA　/　WALLPAPER ENGINE 8.0</small>
          <strong>{scenes[scene - 1]}</strong>
        </div>
        <button
          className="primary"
          onClick={() =>
            save({ scene, ink: scene === active ? db.ink : "", depth: false })
          }
        >
          {scene === active
            ? "✓ " + tr("Активно", "Active")
            : tr("Применить", "Apply")}
        </button>
      </div>
      <div className="nline">
        <button onClick={() => openPanel("solar")}>
          ◎ {tr("Карта планет", "Planet map")}
        </button>
        <button
          aria-pressed={db.dayOrbit}
          onClick={() =>
            save({ dayOrbit: !db.dayOrbit, rotateEvery: 0, depth: false })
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
              rotateEvery: 0,
              depth: false,
            })
          }
        >
          <option value="solar">{tr("Планеты", "Planets")}</option>
          <option value="pulse">Pulse</option>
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
                  ...readPreset(JSON.parse(await f.text())),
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
              ...(!db.scene && +e.target.value ? { scene: 21 } : {}),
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
      <div className="sceneGrid">
        {[...scenes.keys()]
          .sort(
            (a, b) =>
              Number(b >= 50) - Number(a >= 50) ||
              Number(b >= 45) - Number(a >= 45) ||
              Number(b >= 39) - Number(a >= 39) ||
              Number(b >= 32) - Number(a >= 32) ||
              Number(b >= 20) - Number(a >= 20),
          )
          .map((i) => (
            <button
              key={i}
              onMouseEnter={() => show(i + 1)}
              onMouseLeave={() => show(0)}
              onFocus={() => show(i + 1)}
              onBlur={() => show(0)}
              className={i + 1 === active ? "on" : ""}
              onClick={() => save({ scene: i + 1, ink: "", depth: false })}
            >
              <Scenery db={{ ...db, scene: i + 1, ink: "" }} paused preview />
              <span>{scenes[i]}</span>
            </button>
          ))}
      </div>
      <p>Planet maps · Solar System Scope · CC BY 4.0</p>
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
              scene: 0,
              depth: false,
              cycle: false,
              tone: n + 1,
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
