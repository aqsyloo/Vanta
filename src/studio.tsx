import React, { useState, useRef } from "react";
import qr from "qrcode-generator";
import {
  PanelLeft,
  GripVertical,
  Check,
  Upload,
  Download,
  Activity,
} from "lucide-react";
type T = (a: string, b: string) => string;
export const layout = {
  pos: [
    [50, 46],
    [15, 92],
    [88, 10],
  ],
  scale: [100, 100, 100],
  opacity: [100, 100, 90],
  analog: false,
  stats: true,
  font: "Segoe UI Variable",
};
export type Layout = typeof layout;
const fonts = ["Segoe UI Variable", "Georgia", "Consolas", "Arial"];
export function Widget({
  i,
  children,
  l,
  change,
  editing,
  selected,
  choose,
}: {
  i: number;
  children: React.ReactNode;
  l: Layout;
  change: (l: Layout) => void;
  editing: boolean;
  selected: number;
  choose: (n: number) => void;
}) {
  const ref = useRef([0, 0]);
  const [x, y] = l.pos[i];
  return (
    <div
      className={
        "widget widget" +
        i +
        (editing ? " editing" : "") +
        (selected === i ? " chosen" : "")
      }
      style={{
        left: x + "%",
        top: y + "%",
        fontFamily: l.font,
        transform: "translate(-50%,-50%) scale(" + l.scale[i] / 100 + ")",
        opacity: l.opacity[i] / 100,
      }}
      onPointerDown={(e) => {
        if (!editing) return;
        e.preventDefault();
        choose(i);
        e.currentTarget.setPointerCapture(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        ref.current = [
          e.clientX - r.left - r.width / 2,
          e.clientY - r.top - r.height / 2,
        ];
      }}
      onPointerMove={(e) => {
        const el = e.currentTarget;
        if (!editing || !el.hasPointerCapture(e.pointerId)) return;
        let b = el.parentElement!.getBoundingClientRect(),
          r = el.getBoundingClientRect();
        const pos = l.pos.slice();
        pos[i] = [
          (Math.min(
            b.width - r.width / 2,
            Math.max(r.width / 2, e.clientX - ref.current[0] - b.left),
          ) *
            100) /
            b.width,
          (Math.min(
            b.height - r.height / 2,
            Math.max(r.height / 2, e.clientY - ref.current[1] - b.top),
          ) *
            100) /
            b.height,
        ].map((v) => Math.max(3, Math.min(97, Math.round(v * 10) / 10)));
        change({ ...l, pos });
      }}
    >
      {children}
    </div>
  );
}
export function Dial({ date }: { date: Date }) {
  return (
    <svg
      width="64"
      height="64"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
    >
      <circle cx={32} cy={32} r={30} opacity=".35" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M32 5v3" transform={"rotate(" + i * 30 + " 32 32)"} />
      ))}
      {[
        ((date.getHours() % 12) + date.getMinutes() / 60) * 30,
        date.getMinutes() * 6,
      ].map((a, i) => (
        <path
          key={i}
          strokeWidth={i ? 2 : 3}
          strokeLinecap="round"
          d={"M32 32v-" + (i ? 21 : 14)}
          transform={"rotate(" + a + " 32 32)"}
        />
      ))}
    </svg>
  );
}
export function Meter({ cpu, ram }: { cpu: number; ram: number }) {
  return (
    <div className="meter">
      <Activity />
      {[cpu, ram].map((v, i) => (
        <div key={i}>
          {i ? "RAM" : "CPU"} <b>{v < 0 ? "—" : v + "%"}</b>
          <div>
            <i style={{ transform: "scaleX(" + Math.max(0, v) / 100 + ")" }} />
          </div>
        </div>
      ))}
    </div>
  );
}
export function Studio({
  l,
  change,
  done,
  tr,
  i,
  choose,
}: {
  l: Layout;
  change: (l: Layout) => void;
  done: () => void;
  tr: T;
  i: number;
  choose: (i: number) => void;
}) {
  const [left, side] = useState(false);
  const [err, error] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  return (
    <div className={"studio " + (left ? "left" : "")}>
      <div className="tools">
        <button
          title={tr("Переместить панель", "Move panel")}
          onClick={() => side(!left)}
        >
          <PanelLeft />
        </button>
        <b>VANTA Studio</b>
        <button onClick={done}>
          <Check />
          {tr("Готово", "Done")}
        </button>
      </div>
      <p>
        <GripVertical />
        {tr("Перетащите блок мышью", "Drag a widget to move it")}
      </p>
      <div className="tools">
        {[tr("Поиск", "Search"), tr("Часы", "Clock"), "CPU"].map((n, j) => (
          <button
            key={j}
            className={j === i ? "on" : ""}
            onClick={() => choose(j)}
          >
            {n}
          </button>
        ))}
      </div>
      {(["scale", "opacity"] as const).map((k, j) => (
        <label key={k}>
          {j ? tr("Видимость", "Opacity") : tr("Размер", "Size")}
          <input
            type="range"
            min={j ? 25 : 60}
            max={j ? 100 : 125}
            value={l[k][i]}
            onChange={(e) =>
              change({
                ...l,
                [k]: l[k].map((v, m) => (m === i ? +e.target.value : v)),
              })
            }
          />
        </label>
      ))}
      <label>
        {tr("Шрифт", "Font")}
        <select
          value={l.font}
          onChange={(e) => change({ ...l, font: e.target.value })}
        >
          {fonts.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </label>
      <label>
        {tr("Стрелочные часы", "Analog clock")}
        <input
          type="checkbox"
          checked={l.analog}
          onChange={() => change({ ...l, analog: !l.analog })}
        />
      </label>
      <label>
        {tr("Монитор ресурсов", "System monitor")}
        <input
          type="checkbox"
          checked={l.stats}
          onChange={() => change({ ...l, stats: !l.stats })}
        />
      </label>
      <div className="presets">
        {["Core", "Zen", "Flow"].map((n, j) => (
          <button
            key={j}
            onClick={() =>
              change(
                j === 0
                  ? layout
                  : j === 1
                    ? {
                        ...layout,
                        stats: false,
                        analog: true,
                        scale: [80, 100, 100],
                        pos: [
                          [50, 50],
                          [50, 10],
                          [88, 10],
                        ],
                      }
                    : {
                        ...layout,
                        pos: [
                          [39, 47],
                          [82, 61],
                          [82, 41],
                        ],
                        scale: [78, 105, 95],
                        font: "Consolas",
                      },
              )
            }
          >
            <i />
            {n}
          </button>
        ))}
      </div>
      <div className="tools">
        <button onClick={() => file.current?.click()}>
          <Upload />
          {tr("Импорт", "Import")}
        </button>
        <button
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([JSON.stringify(l)], { type: "application/json" }),
            );
            a.download = "Vanta-Studio.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 3000);
          }}
        >
          <Download />
          {tr("Экспорт", "Export")}
        </button>
      </div>
      <input
        hidden
        ref={file}
        type="file"
        accept=".json"
        onChange={async (e) => {
          try {
            let f = e.target.files![0];
            if (f.size > 10000) throw Error();
            let { font, analog, stats, pos, scale, opacity } = JSON.parse(
              await f.text(),
            );
            const ok = (a: any, n: number, min: number, max: number) =>
              Array.isArray(a) &&
              a.length === n &&
              a.every((v) => Number.isFinite(v) && v >= min && v <= max);
            if (
              !fonts.includes(font) ||
              !Array.isArray(pos) ||
              pos.length !== 3 ||
              !pos.every((v) => ok(v, 2, 3, 97)) ||
              !ok(scale, 3, 60, 125) ||
              !ok(opacity, 3, 25, 100)
            )
              throw Error();
            change({
              font,
              analog: !!analog,
              stats: !!stats,
              pos,
              scale,
              opacity,
            });
            error(false);
          } catch {
            error(true);
          }
        }}
      />
      {err && tr("Ошибка файла", "Invalid layout")}
    </div>
  );
}
export function QR({ url }: { url: string }) {
  try {
    const code = qr(0, "M");
    code.addData(url);
    code.make();
    return <img width="224" src={code.createDataURL(6)} alt="QR" />;
  } catch {
    return <>URL too long</>;
  }
}
export async function wallpaper(f?: File | null): Promise<File | undefined> {
  return new Promise((resolve, reject) => {
    let r = indexedDB.open("vanta-studio", 1);
    r.onerror = () => reject();
    r.onupgradeneeded = () => r.result.createObjectStore("background");
    r.onsuccess = () => {
      let db = r.result,
        tx = db.transaction(
          "background",
          f === undefined ? "readonly" : "readwrite",
        ),
        s = tx.objectStore("background");
      if (f) s.put(f, 1);
      if (f === null) s.delete(1);
      const q = s.get(1);
      tx.oncomplete = () => {
        resolve(q.result);
        db.close();
      };
      tx.onabort = () => {
        reject();
        db.close();
      };
    };
  });
}
export async function bookmarks(file: File) {
  if (file.size > 16000000) throw Error();
  const raw = await file.text(),
    out = new Map<string, string>();
  function add(url: string, title: string) {
    try {
      let u = new URL(url);
      if (
        /^https?:$/.test(u.protocol) &&
        !u.username &&
        !u.password &&
        u.href.length <= 4096 &&
        out.size < 3000
      )
        out.set(u.href, String(title || u.hostname).slice(0, 160));
    } catch {}
  }
  if (raw.trimStart().startsWith("{")) {
    function walk(x: any) {
      if (!x) return;
      if (x.url || x.uri) add(x.url || x.uri, x.name || x.title);
      if (Array.isArray(x.children)) x.children.forEach(walk);
    }
    let data = JSON.parse(raw);
    if (data.roots) Object.values(data.roots).forEach(walk);
    else walk(data);
  } else {
    const t = document.createElement("template");
    t.innerHTML = raw;
    t.content
      .querySelectorAll("a[href]")
      .forEach((a) => add(a.getAttribute("href")!, a.textContent || ""));
  }
  return Array.from(out, ([url, title]) => ({ url, title }));
}
