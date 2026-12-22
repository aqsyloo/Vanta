import React, { useEffect, useRef, useState } from "react";
import type { Tr } from "./eclipse";
import { colors } from "./conversions";
export * from "./conversions";
export function Bench({
  tr,
  source,
  request,
}: {
  tr: Tr;
  source: string;
  request: () => void;
}) {
  const [a, A] = useState(""),
    [b, B] = useState(""),
    [out, O] = useState(""),
    [hex, H] = useState("#838ea8");
  async function run(i: number) {
    try {
      if (i === 0) O(JSON.stringify(JSON.parse(a), null, 2));
      if (i === 1)
        O(
          btoa(
            Array.from(new TextEncoder().encode(a), (x) =>
              String.fromCharCode(x),
            ).join(""),
          ),
        );
      if (i === 2)
        O(
          new TextDecoder().decode(
            Uint8Array.from(atob(a), (x) => x.charCodeAt(0)),
          ),
        );
      if (i === 3) {
        let x = a.split("\n"),
          y = b.split("\n");
        O(
          Array.from({ length: Math.max(x.length, y.length) }, (_, k) =>
            x[k] === y[k]
              ? ""
              : k + 1 + "  − " + (x[k] ?? "") + "\n    + " + (y[k] ?? ""),
          )
            .filter(Boolean)
            .join("\n") || "=",
        );
      }
      if (i === 4) {
        const u = URL.createObjectURL(
          new Blob(
            [
              'onmessage=({data:[a,b]})=>{try{postMessage((a.match(new RegExp(b,"gu"))||[]).slice(0,200).join("\\n")||"∅")}catch{postMessage("⚠ RegExp")}}',
            ],
            { type: "text/javascript" },
          ),
        );
        const w = new Worker(u);
        let stop = () => {
          w.terminate();
          URL.revokeObjectURL(u);
        };
        let timer = setTimeout(() => {
          stop();
          O("Timeout");
        }, 650);
        w.onmessage = (e) => {
          clearTimeout(timer);
          O(e.data);
          stop();
        };
        w.postMessage([a, b]);
      }
      if (i === 5)
        O(
          Array.from(
            crypto.getRandomValues(new Uint8Array(24)),
            (n) =>
              "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"[
                n % 64
              ],
          ).join(""),
        );
      if (i === 6) {
        let c = document.createElement("canvas").getContext("2d")!;
        if (!CSS.supports("color", a)) throw Error();
        c.fillStyle = a;
        if (!/^#[a-f0-9]{6}$/i.test(c.fillStyle)) throw Error();
        H(c.fillStyle);
        O(colors(c.fillStyle));
      }
      if (i === 7) {
        const x = await new (window as any).EyeDropper().open();
        H(x.sRGBHex);
        O(colors(x.sRGBHex));
      }
    } catch {
      O(
        tr(
          "Проверьте ввод или доступность функции",
          "Check input or feature availability",
        ),
      );
    }
  }
  return (
    <>
      <textarea
        placeholder="A · JSON / Text / HEX / RGB / HSL"
        maxLength={200000}
        value={a}
        onChange={(e) => A(e.target.value)}
      />
      <textarea
        placeholder="B · Text / RegExp"
        maxLength={100000}
        value={b}
        onChange={(e) => B(e.target.value)}
      />
      <div className="pgrid">
        {[
          "JSON",
          "→ Base64",
          "← Base64",
          "Diff",
          "RegExp",
          tr("Пароль", "Password"),
          "RGB ⇄ HEX",
          tr("Пипетка", "Picker"),
        ].map((s, i) => (
          <button key={i} onClick={() => run(i)}>
            {s}
          </button>
        ))}
        <input
          type="color"
          value={hex}
          onChange={(e) => {
            H(e.target.value);
            O(colors(e.target.value));
          }}
        />
      </div>
      <textarea readOnly value={out} />
      <button onClick={request}>{tr("HTML страницы", "Page HTML")}</button>
      {source && <textarea value={source} readOnly />}
    </>
  );
}
let audio: AudioContext | undefined;
export function chime(pack: number, volume: number, i: number) {
  if (!volume) return;
  const c = (audio ??= new AudioContext()),
    o = c.createOscillator(),
    g = c.createGain();
  void c.resume();
  o.type = pack ? "triangle" : "sine";
  o.frequency.value = [530, 420, 310, 670][i] * (pack ? 1.32 : 1);
  o.frequency.exponentialRampToValueAtTime(
    o.frequency.value * (i === 1 ? 0.7 : 1.32),
    c.currentTime + 0.09,
  );
  g.gain.value = volume / 1100;
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.15);
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + 0.16);
}
export function useAmbience(index: number, volume: number) {
  const node = useRef<GainNode | null>(null);
  useEffect(() => {
    if (!index) return;
    const c = (audio ??= new AudioContext()),
      buffer = c.createBuffer(1, c.sampleRate * 8, c.sampleRate),
      d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      let x = i / c.sampleRate;
      d[i] =
        (Math.random() * 2 - 1) *
        (index === 2
          ? Math.random() < 0.001
            ? 1
            : 0.15
          : index === 4
            ? 0.6 + 0.39 * Math.cos((Math.PI * x) / 4)
            : 0.48);
      if (index === 3 && x % 2 < 0.24)
        d[i] +=
          0.06 *
          Math.sin((x % 2) * Math.PI * 2 * (1600 + 540 * (x % 2))) *
          Math.sin((Math.PI * (x % 2)) / 0.24);
    }
    const b = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    node.current = g;
    b.buffer = buffer;
    b.loop = true;
    f.frequency.value = [0, 3700, 2600, 2100, 450][index];
    g.gain.value = volume / 300;
    b.connect(f).connect(g).connect(c.destination);
    b.start();
    void c.resume();
    return () => {
      b.stop();
      g.disconnect();
      node.current = null;
    };
  }, [index]);
  useEffect(() => {
    if (node.current) node.current.gain.value = volume / 300;
  }, [volume]);
}
export function Depth({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!,
      ctx = el.getContext("2d")!;
    let frame = 0,
      x = 0,
      y = 0;
    const move = (e: MouseEvent) => {
      x = e.clientX / innerWidth - 0.5;
      y = e.clientY / innerHeight - 0.5;
    };
    function paint(t: number) {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      for (let k = 45; k > 0; k--) {
        let z = 1 + k / 12;
        ctx.strokeStyle = "rgba(182,200,248," + 0.42 / z + ")";
        ctx.beginPath();
        for (let i = -65; i <= 65; i++) {
          const a = i / 22;
          let px = w / 2 + (w * (a + x * 0.22)) / z,
            py =
              h * 0.4 +
              (h * 0.68 +
                h *
                  (Math.sin(a * 4 + z + t / 3500) * 0.11 +
                    Math.cos(a * 2 - z * 1.4) * 0.1 +
                    y * 0.18)) /
                z;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      if (!paused) frame = requestAnimationFrame(paint);
    }
    paint(0);
    window.addEventListener("mousemove", move);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("mousemove", move);
    };
  }, [paused]);
  return <canvas className="terrain" ref={ref} />;
}
