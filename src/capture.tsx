import React, { useEffect, useRef, useState } from "react";
import type { Tr } from "./eclipse";
type Send = (op: string, data?: any) => void;
export function download(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
export function useCapture(
  id: number,
  url: string,
  locked: boolean,
  send: Send,
  pane: (s: string) => void,
  message: (s: string) => void,
  tr: Tr,
) {
  const [minutes, duration] = useState(2);
  const [image, set] = useState(""),
    [live, status] = useState(false),
    [clip, save] = useState(""),
    [waiting, wait] = useState(false);
  const job = useRef({
    key: 0,
    id,
    video: false,
    canvas: null as HTMLCanvasElement | null,
    rec: null as MediaRecorder | null,
    timer: 0,
    at: 0,
  });
  function stop(discard = false, resetState = true) {
    let j = job.current;
    clearTimeout(j.timer);
    j.key++;
    if (j.rec) {
      if (discard) j.rec.onstop = null;
      j.rec.stop();
      j.rec.stream.getTracks().forEach((x) => x.stop());
      j.rec = null;
    }
    if (resetState) {
      status(false);
      wait(false);
    }
  }
  useEffect(() => {
    // Always invalidate asynchronous captures, even when the controls are idle.
    stop(true, live || waiting);
    if (image) set("");
    if (clip) save("");
  }, [url, id, locked]);
  useEffect(
    () => () => {
      if (clip) URL.revokeObjectURL(clip);
    },
    [clip],
  );
  function fail() {
    stop(true);
    pane("capture");
    message(tr("Снимок недоступен", "Capture unavailable"));
  }
  function start(full: boolean, video = false) {
    stop(true);
    set("");
    save("");
    pane("");
    wait(true);
    status(video);
    const j = job.current;
    j.id = id;
    j.video = video;
    j.at = Date.now();
    j.canvas = document.createElement("canvas");
    j.timer = window.setTimeout(() => {
      send("shoot", { id, full, token: j.key });
      j.timer = window.setTimeout(fail, 12000);
    }, 280);
  }
  function frame(m: any) {
    const j = job.current;
    if (j.key !== m.token || m.id !== id || locked) return;
    clearTimeout(j.timer);
    wait(false);
    if (!m.data) return fail();
    let data = "data:image/" + (m.full ? "png" : "jpeg") + ";base64," + m.data;
    if (!j.video) {
      set(data);
      pane("capture");
      return;
    }
    const el = new Image();
    el.onerror = fail;
    el.onload = () => {
      if (m.token !== j.key) return;
      try {
        const c = j.canvas!;
        if (!j.rec) {
          c.width = el.width;
          c.height = el.height;
          const chunks: Blob[] = [];
          const recorder = new MediaRecorder(c.captureStream(12), {
            mimeType: "video/webm",
            videoBitsPerSecond: 4500000,
          });
          j.rec = recorder;
          let size = 0;
          recorder.ondataavailable = (e) => {
            if (j.key !== m.token && j.key !== m.token + 1) return;
            chunks.push(e.data);
            size += e.data.size;
            if (
              size >= 180 * 1024 * 1024 &&
              recorder.state === "recording" &&
              j.key === m.token
            )
              stop();
          };
          recorder.onstop = () => {
            if (j.key !== m.token + 1) return;
            save(URL.createObjectURL(new Blob(chunks, { type: "video/webm" })));
            pane("capture");
          };
          recorder.start(1000);
        }
        c.getContext("2d")!.drawImage(el, 0, 0, c.width, c.height);
        if (Date.now() - j.at >= minutes * 60000) return stop();
        j.timer = window.setTimeout(() => {
          send("shoot", { id, token: j.key });
          j.timer = window.setTimeout(fail, 6000);
        }, 80);
      } catch {
        fail();
      }
    };
    el.src = data;
  }
  return {
    live,
    waiting,
    stop,
    frame,
    editor: (
      <>
        <label>
          {tr("Лимит записи", "Recording limit")}
          <select
            disabled={live}
            value={minutes}
            onChange={(e) => duration(+e.target.value)}
          >
            {[1, 2, 5, 10].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </label>
        <div className="pgrid">
          {live ? (
            <button onClick={() => stop()}>■ {tr("Стоп", "Stop")}</button>
          ) : (
            <>
              <button disabled={!url} onClick={() => start(true)}>
                {tr("Вся страница", "Full page")}
              </button>
              <button disabled={!url} onClick={() => start(false)}>
                {tr("Область", "Region")}
              </button>
              <button disabled={!url} onClick={() => start(false, true)}>
                ● WebM
              </button>
            </>
          )}
        </div>
        <p>
          {tr(
            "Без звука. Автостоп при 180 МиБ. Смена страницы отменит запись.",
            "Silent video. Auto-stop at 180 MiB. Changing pages cancels recording.",
          )}
        </p>
        {clip && (
          <>
            <video style={{ width: "100%" }} src={clip} controls />
            <button onClick={() => download(clip, "Vanta.webm")}>↓ WebM</button>
          </>
        )}
        {image && <Editor {...{ image, tr, message, send }} />}
      </>
    ),
  };
}
function Editor({
  send,
  image,
  tr,
  message,
}: {
  send: Send;
  image: string;
  tr: Tr;
  message: (s: string) => void;
}) {
  const [recognized,result]=useState(""), [working,think]=useState(false);
  const request=useRef("");
  useEffect(()=>{
    result("");think(false);
    const receive=(e:Event)=>{
      const data=(e as CustomEvent).detail;
      if(data.request!==request.current)return;
      think(false);result(data.text||"");
      if(!data.text)message(data.text==null?tr("Проверьте языки распознавания Windows","Check Windows OCR language packs"):tr("Текст не найден","No text detected"));
    };
    window.addEventListener("lens18",receive);
    return ()=>{request.current="";window.removeEventListener("lens18",receive)};
  },[image]);
  function scan(){
    const c=ref.current;if(!c||!c.width||working)return;
    const source=c.toDataURL("image/png").split(",")[1];
    if(!source || source.length>16000000 || Math.max(c.width,c.height)>4096){message(tr("Сначала обрежьте область","Crop a smaller area first"));return}
    request.current=Date.now().toString();think(true);send("lens18",{request:request.current,image:source});
  }
  const ref = useRef<HTMLCanvasElement>(null),
    from = useRef<number[]>([]),
    undo = useRef<string[]>([]);
  const [mode, pick] = useState(0),
    [label, set] = useState("VANTA"),
    [color, tint] = useState("#ff655b");
  function load(src: string) {
    let i = new Image();
    i.onload = () => {
      let c = ref.current;
      if (c) {
        c.width = i.width;
        c.height = i.height;
        c.getContext("2d")!.drawImage(i, 0, 0);
      }
    };
    i.src = src;
  }
  useEffect(() => {
    load(image);
  }, [image]);
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    let c = e.currentTarget,
      r = c.getBoundingClientRect();
    return [
      Math.max(
        0,
        Math.min(c.width, ((e.clientX - r.left) * c.width) / r.width),
      ),
      Math.max(
        0,
        Math.min(c.height, ((e.clientY - r.top) * c.height) / r.height),
      ),
    ];
  }
  return (
    <>
      <div className="pgrid">
        {[
          tr("Обрезать", "Crop"),
          tr("Стрелка", "Arrow"),
          tr("Размыть", "Blur"),
          tr("Текст", "Text"),
        ].map((s, i) => (
          <button
            key={i}
            className={mode === i ? "on" : ""}
            onClick={() => pick(i)}
          >
            {s}
          </button>
        ))}
        <input
          type="color"
          value={color}
          onChange={(e) => tint(e.target.value)}
        />
        {mode === 3 && (
          <input value={label} onChange={(e) => set(e.target.value)} />
        )}
        <button onClick={() => load(undo.current.pop() || image)}>↶</button>
        <button
          onClick={() =>
            ref.current!.toBlob((b) => {
              if (b) {
                const u = URL.createObjectURL(b);
                download(u, "Vanta.png");
                setTimeout(() => URL.revokeObjectURL(u), 30000);
              }
            })
          }
        >
          ↓ PNG
        </button>
        <button
          onClick={() =>
            ref.current!.toBlob(
              (b) =>
                b &&
                navigator.clipboard
                  .write([new ClipboardItem({ "image/png": b })])
                  .then(() => message("✓"))
                  .catch(() =>
                    message(tr("Нет доступа", "Clipboard unavailable")),
                  ),
            )
          }
        >
          {tr("Копировать", "Copy")}
        </button>
      </div>
      <div className="tools"><button onClick={scan} disabled={working}>{working?"…":"VANTA Lens"} · {tr("Распознать текст","Read text")}</button>
      {recognized&&<><button onClick={()=>navigator.clipboard.writeText(recognized).catch(()=>message(tr("Не удалось скопировать","Copy failed")))}>{tr("Копировать","Copy")}</button>
      <button onClick={()=>window.dispatchEvent(new CustomEvent("translate18",{detail:recognized}))}>{tr("Перевести","Translate")}</button></>}</div>
      {recognized&&<textarea style={{width:"100%"}} rows={4} value={recognized} onChange={e=>result(e.target.value)}/>}
      <p>{tr("Сначала выделите область инструментом «Обрезать». Текст распознаётся на ПК.","Crop the area first. Recognition runs on this PC.")}</p>
      <canvas
        ref={ref}
        style={{ width: "100%", cursor: "crosshair", touchAction: "none" }}
        onPointerDown={(e) => {
          request.current=""; result(""); think(false);
          from.current = point(e);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          let c = e.currentTarget,
            g = c.getContext("2d")!,
            [x, y] = from.current,
            [a, b] = point(e),
            w = Math.abs(a - x),
            h = Math.abs(b - y),
            l = Math.min(a, x),
            t = Math.min(b, y),
            s = Math.max(2, c.width / 320);
          if (!from.current.length || (mode !== 3 && w + h < 3)) return;
          undo.current = [...undo.current.slice(-2), c.toDataURL()];
          g.fillStyle = g.strokeStyle = color;
          g.lineWidth = s;
          g.lineCap = "round";
          if (mode === 3) {
            g.font = "bold " + s * 7 + "px Segoe UI";
            g.fillText(label, x, y);
          } else if (mode === 1) {
            let z = Math.atan2(b - y, a - x);
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(a, b);
            for (let u of [-0.5, 0.5]) {
              g.moveTo(a, b);
              g.lineTo(
                a - s * 6 * Math.cos(z + u),
                b - s * 6 * Math.sin(z + u),
              );
            }
            g.stroke();
          } else if (w >= 2 && h >= 2) {
            if (!mode) {
              let d = g.getImageData(l, t, w, h);
              c.width = d.width;
              c.height = d.height;
              g.putImageData(d, 0, 0);
            } else {
              g.save();
              g.beginPath();
              g.rect(l, t, w, h);
              g.clip();
              g.filter = "blur(14px)";
              g.drawImage(c, 0, 0);
              g.restore();
            }
          }
        }}
      />
    </>
  );
}
