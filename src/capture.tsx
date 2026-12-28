import React, { useEffect, useRef, useState } from "react";
import { Studio32 } from "./Studio32.tsx";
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
  scope: string,
) {
  const [minutes, duration] = useState(2);
  const [image, set] = useState(""),
    [live, status] = useState(false),
    [clip, save] = useState(""),
    [waiting, wait] = useState(false);
  const local = useRef<HTMLInputElement>(null);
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
  }, [url, id, locked, scope]);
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
  function importImage(file:File){
    if(locked||live||waiting)return;
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>16*1024*1024){
      message(tr("Выберите PNG, JPEG или WebP до 16 МиБ","Choose PNG, JPEG or WebP up to 16 MiB"));return;
    }
    const ticket=++job.current.key;
    const reader=new FileReader();
    reader.onload=()=>{if(job.current.key===ticket){set(String(reader.result));pane("capture")}};
    reader.onerror=()=>{if(job.current.key===ticket)fail()};
    reader.readAsDataURL(file);
  }
  return {
    importImage,
    live,
    waiting,
    stop,
    frame,
    editor: image ? <Studio32 {...{image, tr, message, send}} close={()=>set("")}/> : (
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
              <input ref={local} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={e=>{
                const file=e.target.files?.[0];
                e.target.value="";
                if(file)importImage(file);
              }}/>
              <button disabled={locked||waiting} onClick={()=>local.current?.click()}>{tr("Открыть снимок","Open image")}</button>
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
      </>
    ),
  };
}
