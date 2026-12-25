import React, { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Pause,
  Play,
  PictureInPicture,
  SkipBack,
  SkipForward,
  Volume2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { Tab, Data } from "./ui";
import { minutes, wallTint, pageJobs } from "./phantom14";
type Tr = (ru: string, en: string) => string;
type Settings = { db: Data; save: (d: Partial<Data>) => void; tr: Tr };
type Send = (op: string, data: Record<string, unknown>) => void;

export function usePageMatches(rows: Tab[], term: string, send: Send) {
  const generation = useRef(0);
  const [hits, result] = useState<Set<number>>(new Set());
  const [pending, waiting] = useState(false);
  const jobs = term.length >= 2 ? JSON.stringify(pageJobs(rows)) : "";
  useEffect(() => {
    const id = ++generation.current;
    result((old) => (old.size ? new Set() : old));
    waiting(false);
    if (!jobs) return;
    const targets: [number, string][] = JSON.parse(jobs);
    if (!targets.length) return;
    let timer = 0,
      stop = 0,
      awaiting = targets.length;
    const next = () => {
      const t = targets.shift();
      if (!t) return;
      send("find14", { generation: id, id: t[0], url: t[1], needle: term });
      if (targets.length) timer = window.setTimeout(next, 30);
      else stop = window.setTimeout(() => waiting(false), 1500);
    };
    const reply = (e: Event) => {
      const data = (e as CustomEvent).detail;
      if (data.generation !== id) return;
      if (data.hit) result((old) => new Set(old).add(data.id));
      if (--awaiting === 0) waiting(false);
    };
    window.addEventListener("phantom-match", reply);
    waiting(true);
    timer = window.setTimeout(next, 280);
    return () => {
      clearTimeout(timer);
      clearTimeout(stop);
      window.removeEventListener("phantom-match", reply);
    };
  }, [jobs, term, send]);
  return { hits, pending };
}

// Advance between metadata samples without rerendering the tab strip.
export function Playhead({
  track,
  paused,
}: {
  track: NonNullable<Tab["track"]>;
  paused: boolean;
}) {
  const bar = useRef<HTMLElement>(null);
  React.useLayoutEffect(() => {
    const el = bar.current!;
    const rate = track.rate || 0,
      duration = track.duration || 0;
    const played =
      (track.position || 0) +
      (rate * Math.max(0, Date.now() - (track.at || Date.now()))) / 1000;
    const start = "scaleX(" + Math.min(1, played / duration) + ")";
    el.style.transform = start;
    if (paused || !rate || played >= duration) return;
    const motion = el.animate(
      [{ transform: start }, { transform: "scaleX(1)" }],
      {
        duration: Math.min(86400000, ((duration - played) * 1000) / rate),
        fill: "forwards",
      },
    );
    return () => motion.cancel();
  }, [track, paused]);
  return <i ref={bar} className="playhead14" aria-hidden />;
}

export function MediaDeck({
  tracks,
  current,
  choose,
  send,
  volume,
  setVolume,
  tr,
  close,
}: {
  tracks: Tab[];
  current?: Tab;
  choose: (id: number) => void;
  send: Send;
  volume: Record<number, number>;
  setVolume: (id: number, v: number) => void;
  tr: Tr;
  close: () => void;
}) {
  const art = current?.track?.png || current?.icon;
  const meta = current?.track;
  const [scrub, move] = useState<number | null>(null);
  const [time, tick] = useState(Date.now);
  useEffect(() => {
    tick(Date.now());
    if (!meta?.rate || !meta?.duration) return;
    const i = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(i);
  }, [current?.id, current?.playing, meta?.at]);
  useEffect(() => move(null), [current?.id, meta?.title]);
  const total = meta?.duration || 0;
  function seek(
    event:
      | React.PointerEvent<HTMLInputElement>
      | React.KeyboardEvent<HTMLInputElement>,
  ) {
    if (!current || !total) return;
    send("media", {
      id: current.id,
      action: "seek",
      fraction: +event.currentTarget.value / total,
    });
    move(null);
    send("track", { id: current.id });
  }
  const elapsed = Math.min(
    total,
    (meta?.position || 0) +
      (meta?.rate
        ? (Math.max(0, time - (meta?.at || time)) * (meta?.rate || 0)) / 1000
        : 0),
  );
  const control = (action: string) =>
    send("media", { id: current?.id, action });
  return (
    <div className="deck14">
      <div className="cap14">
        <AudioLines size={17} />
        VANTA MEDIA
        {tracks.length > 1 && (
          <select
            aria-label={tr("Источник", "Source")}
            value={current?.id}
            onChange={(e) => choose(+e.target.value)}
          >
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.track?.title || t.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {!current ? (
        <p>
          {tr(
            "Запустите музыку или видео на сайте. Здесь появятся источники звука.",
            "Play music or video on a site to see its controls here.",
          )}
        </p>
      ) : (
        <>
          <div className="song14">
            {art ? <img src={art} alt="" /> : <AudioLines size={36} />}
            <div>
              <b>{meta?.title || current.title}</b>
              <small>{meta?.artist || current.title}</small>
            </div>
            <button
              title={tr("Поверх окон", "Picture in picture")}
              onClick={() => {
                control("pip");
                close();
              }}
            >
              <PictureInPicture />
            </button>
          </div>
          {total > 0 && (
            <div className="seek14">
              <small>{minutes(scrub ?? elapsed)}</small>
              <input
                aria-label={tr("Позиция", "Seek")}
                type="range"
                min={0}
                step={0.1}
                max={total}
                value={scrub ?? elapsed}
                onChange={(e) => move(+e.target.value)}
                onBlur={() => move(null)}
                onPointerUp={seek}
                onPointerCancel={() => move(null)}
                onKeyUp={(e) => {
                  if (/^(Arrow|Page|Home|End)/.test(e.key)) seek(e);
                }}
              />
              <small>{minutes(total)}</small>
            </div>
          )}
          <div className="transport14">
            <button
              title={tr("Назад", "Previous")}
              onClick={() => control("prev")}
            >
              <SkipBack />
            </button>
            <button
              className="primary"
              title={tr("Воспроизведение", "Playback")}
              onClick={() => control("toggle")}
            >
              {(meta ? meta.rate : current.playing) ? <Pause /> : <Play />}
            </button>
            <button title={tr("Далее", "Next")} onClick={() => control("next")}>
              <SkipForward />
            </button>
            <Volume2 size={16} />
            <input
              aria-label={tr("Громкость источника", "Source volume")}
              type="range"
              value={volume[current.id] ?? 100}
              onChange={(e) => setVolume(current.id, +e.target.value)}
            />
          </div>
        </>
      )}
    </div>
  );
}

export function ShieldStats({ db, tr }: { db: Data; tr: Tr }) {
  const totals = Object.values(db.days).reduce(
    (a, d) => ({
      ads: a.ads + (d.ads || 0),
      tracking: a.tracking + (d.tracking || 0),
      other: a.other + Math.max(0, d.total - (d.ads || 0) - (d.tracking || 0)),
    }),
    { ads: 0, tracking: 0, other: 0 },
  );
  const count = totals.ads + totals.tracking + totals.other;
  return (
    <div className="stats14">
      <div className="cap14">
        <ShieldCheck size={17} />
        {tr("Сохранённые блокировки", "Retained blocks")}
      </div>
      <div className="meter14">
        {Object.values(totals).map((v, i) => (
          <i key={i} style={{ width: (100 * v) / (count || 1) + "%" }} />
        ))}
      </div>
      <div className="cats14">
        {[
          tr("Реклама", "Ads"),
          tr("Трекеры", "Trackers"),
          tr("Другие", "Other"),
        ].map((s, i) => (
          <div key={s}>
            <b>{Object.values(totals)[i]}</b>
            <small>{s}</small>
          </div>
        ))}
      </div>
      <small>
        {tr(
          "По известным доменам. Другие включают фильтры, майнеры и записи старых версий.",
          "Based on known domains. Other includes custom filters, miners and older entries.",
        )}
      </small>
    </div>
  );
}

export function WallpaperTools({ db, save, tr }: Settings) {
  return (
    <div className="stats14">
      <div className="cap14">
        <Sparkles size={16} />
        MIRAGE　/　{tr("Эффекты", "Effects")}
      </div>
      <label>
        {tr("Реакция звёзд на курсор", "Interactive stardust")}
        <input
          type="checkbox"
          checked={db.spark14}
          onChange={() => save({ spark14: !db.spark14 })}
        />
      </label>
      <label>
        {tr("Акцент из обоев", "Accent from wallpaper")}
        <input
          type="checkbox"
          checked={db.wallpaperTint}
          onChange={() => save({ wallpaperTint: !db.wallpaperTint })}
        />
      </label>
      <label>
        {tr("Нагрузка от сцен", "Scene budget")}
        <select
          value={db.wallBudget}
          onChange={(e) =>
            save({ wallBudget: e.target.value as Data["wallBudget"] })
          }
        >
          <option value="auto">
            {tr("Авто · до 144 FPS, до 30 под нагрузкой", "Auto · up to 144 FPS, 30 under load")}
          </option>
          <option value="eco">Eco · 24 FPS</option>
          <option value="full">
            {tr("Выбранная частота", "Selected FPS")}
          </option>
        </select>
      </label>
      <small>
        {tr(
          "Анимация приостанавливается в игре и при сворачивании. Частота видео зависит от файла.",
          "Motion pauses while gaming or minimized. Videos use their native frame rate.",
        )}
      </small>
    </div>
  );
}

export function useWallTint(enabled: boolean, source: string) {
  const [sampled,set] = useState({accent:"",bright:false});
  useEffect(() => {
    set(prev=>prev.accent || prev.bright ? {accent:"",bright:false} : prev);
    if (!enabled) return;
    let timer = 0;
    let tries = 0;
    function sample() {
      const el =
        document.querySelector<
          HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
        >(".wall video, .wall img") ||
        document.querySelector<HTMLCanvasElement>(
          "main canvas.scene7,main .scene7 canvas,.windowScene canvas.scene7,.windowScene .scene7 canvas,.wall canvas",
        );
      if (!el) return;
      try {
        const ctx = document.createElement("canvas").getContext("2d")!;
        ctx.canvas.width = ctx.canvas.height = 18;
        ctx.drawImage(el, 0, 0, 18, 18);
        const data = ctx.getImageData(0,0,18,18).data;
        const value = wallTint(data);
        // Reuse the tint sample to assess the central controls. No extra GPU readback.
        let brightPixels=0;
        for(let y=4;y<14;y++) for(let x=3;x<15;x++){
          const i=4*(18*y+x);
          if(data[i+3]>170 && data[i]*.213+data[i+1]*.715+data[i+2]*.072>154) brightPixels++;
        }
        if (value || brightPixels>12) {
          set({accent:value||"",bright:brightPixels>12});
          return;
        }
      } catch {}
      if (++tries < 4) timer = window.setTimeout(sample, 450);
    }
    timer = window.setTimeout(sample, 350);
    return () => clearTimeout(timer);
  }, [enabled, source]);
  return sampled;
}

export function Stardust({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (paused) return;
    const c = ref.current!,
      ctx = c.getContext("2d")!;
    let px = -300,
      py = -300,
      frame = 0,
      last = 0;
    const dots = Array.from({ length: 96 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + (i % 6) / 5,
    }));
    function resize() {
      c.width = c.clientWidth;
      c.height = c.clientHeight;
    }
    function move(e: PointerEvent) {
      const r = c.getBoundingClientRect();
      px = e.clientX - r.left;
      py = e.clientY - r.top;
    }
    function paint(t: number) {
      frame = requestAnimationFrame(paint);
      if (t - last < 40) return;
      last = t;
      ctx.clearRect(0, 0, c.width, c.height);
      for (const d of dots) {
        const x = d.x * c.width + Math.sin(t / 4500 + 30 * d.y) * 10,
          y = d.y * c.height + Math.cos(t / 7000 + 14 * d.x) * 8;
        const dx = px - x,
          dy = py - y,
          near = Math.max(0, 1 - Math.hypot(dx, dy) / 200) ** 2;
        ctx.fillStyle = "rgba(220,241,255," + (0.3 + near * 0.65) + ")";
        ctx.beginPath();
        ctx.arc(
          x + dx * near * 0.75,
          y + dy * near * 0.75,
          d.r * (1 + near),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move);
    frame = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
    };
  }, [paused]);
  return <canvas aria-hidden className="dust14" ref={ref} />;
}
