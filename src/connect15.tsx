import {Delivery42,Review42} from "./Prisma42.tsx";
import type {Receipt42} from "./prisma42.ts";
import {clipHeader40} from "./clip40.ts";
import {Send40,Receive40} from "./Clip40.tsx";
import {LookCard} from "./BetaView";
import {parseLook} from "./beta";
import React, { useEffect, useRef, useState } from "react";
import {
  Monitor,
  Smartphone,
  ArrowLeftRight,
  QrCode,
  Paperclip,
  Link,
  Bookmark,
  Send,
  Wifi,
  Power,
} from "lucide-react";
import { decode25, allowed25, type WireNode } from "./relay25";
import { QR } from "./studio";

type Item = {
  seq: number;
  title: string;
  size: number;
  kind: string;
  data: string;
};
type Device = {
  id: number;
  name: string;
  finger: string;
  recognition: string;
  approved: boolean;
  online?: boolean;
  blocked?: number;
  tabs?: string[];
  incoming?: Item;
  outgoing?: Item;
  receipt42?:Receipt42;sent42?:Receipt42;review42?:string;
};
type State = {
  state: string;
  code: string;
  devices: Device[];
  ttl: number;
  payload?: Item & { offset?: number };
  queued26?: boolean;
  uploaded?: number;
  device?: number;
  error?: string;
};
type Tr = (ru: string, en: string) => string;
const safe = (s: string) => {
  try {
    const u = new URL(s);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
};
const PairQR = React.memo(QR);
import {projectHeader,saveDownload,type linkProject} from "./workspace30.ts";
export function Connect15({
  canQueue42,clips,keepClip,project,reviewProject,
  look,applyLook,spaceName,
  inbox, queueLink, removeLink,
  tabId,
  resume,
  tr,
  send,
  url,
  stars,
  group,
  receiveGroup, pages25, trail, receiveTrail,
  remembered,
  remember,
  add,
  open,
}: {
  canQueue42:boolean;
  clips:string[];keepClip?:(text:string)=>void;
  project:ReturnType<typeof linkProject>;reviewProject?:(raw:string)=>void;
  look:string; applyLook:(value:ReturnType<typeof parseLook>)=>void;spaceName:string;
  inbox:{url:string;at:number}[];queueLink:(url:string)=>void;removeLink:(url:string)=>void;
  tabId: number;
  resume: (url: string, ratio: number, seconds: number) => void;
  tr: Tr;
  send: (op: string, data: object) => void;
  url: string;
  stars: { url: string }[];
  group: { name: string; links: string[] };
  pages25: string[];
  trail: WireNode[];
  receiveTrail:(items:WireNode[])=>void;
  receiveGroup: (name: string, links: string[]) => void;
  remembered: string[];
  remember: (ids: string[]) => void;
  add: (links: string[]) => void;
  open: (url: string) => void;
}) {
  const [state, set] = useState<State>(),
    [activity, log] = useState<
      { direction: string; kind: string; size: number; time: string }[]
    >([]),
    [reading, progress] = useState<number>(),
    [incomingGroup, review] = useState<{ name: string; links: string[] }>(),
    [text, note] = useState(""),
    [received, output] = useState(""),
    [info, tell] = useState("");
  const recent19 = useRef(
    new Map<number, Array<{ kind: string; data: string; title: string }>>(),
  );
  const retry = useRef(
    new Map<number, { kind: string; data: string; title: string }>(),
  );
  const receive19 = useRef<{
    seq: number;
    length: number;
    parts: Blob[];
  } | null>(null);
  const tx19 = useRef<{
    token: number;
    complete: (ok: boolean) => void;
  } | null>(null);
  const serial19 = useRef(0);
  type Upload = {device:number; file:File; offset:number; pause:boolean};
  const upload = useRef<Upload | null>(null);
  const [paused, pauseAt] = useState<Upload | null>(null);
  const lastFiles = useRef<number | undefined>(undefined);
  const latestSeq = useRef(new Set<number>());
  function track(direction: string, item: Item) {
    if (latestSeq.current.has(item.seq)) return;
    latestSeq.current.add(item.seq);
    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    log((rows) =>
      [{ direction, kind: item.kind, size: item.size, time }, ...rows].slice(
        0,
        12,
      ),
    );
  }
  const [sharing,listFor] = useState<number[]>([]);
  const table=useRef({sharing,pages25});
  table.current={sharing,pages25};
  const live = useRef(false),
    latest = useRef({ add, open, tr, resume, receiveTrail });
  latest.current = { add, open, tr, resume, receiveTrail };
  const post = (action: string, device = 0, params = {}) =>
    send("connect15", { action, device, ...params });
  const names: Record<string, string> = {
    prisma:"Prisma",
    link: tr("Вкладка", "Tab"),
    resume: tr("Продолжить на устройстве", "Continue on device"),
    text: tr("Текст", "Text"),
    trail: tr("Ветка вкладок","Tab trail"),
    group: tr("Группа вкладок", "Tab group"),
    marks: tr("Закладки", "Bookmarks"),
    large: tr("Большой файл", "Large file"),
    part: tr("Файл", "File"),
    file: tr("Файл", "File"),
  };
  useEffect(() => {
    const onMessage = (e: Event) => {
      const s = (e as CustomEvent<State>).detail;
      live.current = s.state === "ready";
      set(s);
      const current = upload.current;
      if (current) {
        const peer = s.devices?.find(d => d.id === current.device && d.approved);
        if (!live.current || !peer || peer.outgoing) {
          upload.current = null;
          pauseAt(null);
        } else if (peer.online === false) current.pause = true;
      }
      if (
        tx19.current &&
        (s.uploaded === tx19.current.token || s.error || !live.current)
      ) {
        tx19.current.complete(s.uploaded === tx19.current.token);
        tx19.current = null;
      }
      if (
        receive19.current &&
        !s.devices?.some((d) => d.incoming?.seq === receive19.current?.seq) &&
        s.payload?.kind !== "part"
      )
        receive19.current = null;
      if (!live.current) {
        listFor([]);
        latestSeq.current.clear();
        retry.current.clear();
        recent19.current.clear();
        log([]);
        review(undefined);
        output("");
        note("");
        tell("");
        return;
      }
      for (const id of recent19.current.keys())
        if (!s.devices.some((d) => d.approved && d.id === id))
          recent19.current.delete(id);
      for (const id of retry.current.keys())
        if (!s.devices.some((d) => d.approved && d.id === id))
          retry.current.delete(id);
      for (const device of s.devices)
        if (device.outgoing) track("↑", device.outgoing);
      if (s.payload) track("↓", s.payload);
      if (s.error)
        tell(tr("Проверьте размер и формат", "Check the size and format"));
      const p = s.payload;
      if (!p) return;
      try {
        if (p.kind === "link" && safe(p.data)) {
          if(s.queued26)queueLink(p.data);
          else latest.current.open(p.data);
        }
        if (p.kind === "resume") {
          const v = JSON.parse(p.data);
          if (
            !safe(v.url) ||
            !(
              v.ratio >= 0 &&
              v.ratio <= 1 &&
              v.seconds >= 0 &&
              v.seconds <= 604800
            )
          )
            throw Error();
          latest.current.resume(v.url, v.ratio, v.seconds);
        }
        if (p.kind === "text") output(p.data);
        if (p.kind === "trail") {
          const nodes=decode25(p.data);
          if(!nodes.length) throw Error();
          latest.current.receiveTrail(nodes);
        }
        if (p.kind === "group") {
          const links = JSON.parse(p.data);
          if (
            !Array.isArray(links) ||
            links.length < 1 ||
            links.length > 50 ||
            !links.every((s) => typeof s === "string" && safe(s))
          )
            throw Error();
          review({ name: p.title.slice(0, 36) || names.group, links });
        }
        if (p.kind === "marks")
          latest.current.add([
            ...new Set<string>((JSON.parse(p.data) as string[]).filter(safe)),
          ]);
        if (p.kind === "file" || p.kind === "part") {
          const bytes = Uint8Array.from(atob(p.data), (c) => c.charCodeAt(0));
          let parts = [new Blob([bytes])];
          if (p.kind === "part") {
            if (p.offset === 0)
              receive19.current = { seq: p.seq, length: 0, parts: [] };
            const rx = receive19.current;
            if (
              !rx ||
              p.seq !== rx.seq ||
              p.offset !== rx.length ||
              !s.device ||
              p.size > 104857600 ||
              bytes.length !== Math.min(1048576, p.size - rx.length)
            )
              throw Error();
            rx.parts.push(parts[0]);
            rx.length += bytes.length;
            progress(Math.round((100 * rx.length) / p.size));
            if (rx.length < p.size) {
              post("accept", s.device, { seq: p.seq, data: String(rx.length) });
              return;
            }
            progress(undefined);
            parts = rx.parts;
            receive19.current = null;
          }
          const a = document.createElement("a");
          a.download =
            "Vanta-" + (p.title.replace(/[^\p{L}\p{N}_. -]/gu, "_") || "file");
          a.href = URL.createObjectURL(
            new Blob(parts, { type: "application/octet-stream" }),
          );
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        }
      } catch {
        tell(tr("Ошибка приёма", "Could not receive this item"));
      }
    };
    window.addEventListener("pulse15", onMessage);
    const timer = setInterval(() => {
      if (!live.current) return;
      const {sharing,pages25}=table.current;
      if(!sharing.length)post("poll");
      for(const peer of sharing) post("list",peer,{tabs:pages25});
    }, 1300);
    return () => {
      live.current = false;
      upload.current = null;
      tx19.current?.complete(false);
      tx19.current = null;
      receive19.current = null;
      clearInterval(timer);
      window.removeEventListener("pulse15", onMessage);
      post("stop");
    };
  }, []);
  const active = state?.state === "ready";
  function deliver(d: Device, kind: string, data: string, title = names[kind]) {
    tell("");
    if (!live.current || !d.approved || d.outgoing) return;
    if (kind === "files" || kind === "file") {
      const prev = lastFiles.current;
      if (
        prev != null &&
        ["file", "files"].includes(retry.current.get(prev)?.kind || "")
      )
        retry.current.delete(prev);
      lastFiles.current = d.id;
    }
    if (!data.startsWith(clipHeader40) && ["text", "link"].includes(kind) && data.length <= 4096) {
      const past = recent19.current.get(d.id) || [];
      recent19.current.set(
        d.id,
        [{ kind, data, title }, ...past.filter((it) => it.data !== data)].slice(
          0,
          4,
        ),
      );
    }
    retry.current.set(d.id, { kind, data, title });
    post("send", d.id, { kind, data, title });
  }
  useEffect(() => {
    function position(e: Event) {
      const m = (e as CustomEvent).detail,
        d = state?.devices.find((row) => row.id === m.device);
      if (!d || m.address !== url || m.id !== tabId || !safe(url)) return;
      deliver(
        d,
        "resume",
        JSON.stringify({ url, ratio: m.ratio, seconds: m.seconds }),
        new URL(url).hostname,
      );
    }
    window.addEventListener("position18", position);
    return () => window.removeEventListener("position18", position);
  }, [state, url, tabId]);
  async function files(d: Device, items: File[], resume?:Upload) {
    if (!items.length || tx19.current || !live.current || reading !== undefined) return;
    if (upload.current && upload.current !== resume) {
      tell(tr("Сначала завершите передачу", "Finish the current transfer first"));
      return;
    }
    if (resume && (resume !== upload.current || d.id !== resume.device || d.outgoing)) return;
    const file = items[0];
    if (items.length === 1 && file.size > 8388608) {
      if (file.size > 104857600) {
        tell(tr("Максимум 100 МиБ", "100 MiB maximum"));
        return;
      }
      const transfer = resume ?? { device:d.id, file, offset:0, pause:false };
      upload.current = transfer;
      transfer.pause = false;
      pauseAt(null);
      tell("");
      progress(Math.round(100 * transfer.offset / file.size));
      try {
        for (let pos = transfer.offset; pos < file.size; pos += 1048576) {
          if (transfer.pause) { pauseAt(transfer); return; }
          const bytes = await new Promise<string>((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result).split(",")[1]);
            r.onerror = reject;
            r.readAsDataURL(file.slice(pos, pos + 1048576));
          });
          if (!live.current || upload.current !== transfer) return;
          const token = ++serial19.current;
          const ok = await new Promise<boolean>((resolve) => {
            const timer = setTimeout(() => {
              if (tx19.current?.token === token) tx19.current = null;
              resolve(false);
            }, 15000);
            tx19.current = {
              token,
              complete: (flag) => {
                clearTimeout(timer);
                resolve(flag);
              },
            };
            post("send", d.id, {
              kind: "part",
              token,
              title: file.name.slice(0, 96),
              data: file.size + ":" + pos + ":" + bytes,
            });
          });
          if (!ok) throw Error();
          transfer.offset = Math.min(file.size, pos+1048576);
          progress(
            Math.min(100, Math.round(((pos + 1048576) * 100) / file.size)),
          );
        }
        upload.current = null;
        retry.current.delete(d.id);
      } catch {
        if (live.current && upload.current === transfer) {
          pauseAt(transfer);
          tell(tr("Передача прервана. Можно продолжить в этом сеансе.", "Transfer interrupted. Resume during this session."));
        }
      } finally {
        progress(undefined);
      }
      return;
    }
    if (
      items.length > 6 ||
      items.reduce((sum, f) => sum + f.size, 0) > 8388608
    ) {
      tell(
        tr("До 6 файлов общим размером 8 МиБ", "Up to 6 files, 8 MiB total"),
      );
      return;
    }
    progress(0);
    try {
      const batch: { title: string; data: string }[] = [];
      for (const file of items) {
        const data = await new Promise<string>((ok, fail) => {
          const r = new FileReader();
          r.onerror = fail;
          r.onabort = fail;
          r.onload = () => ok(String(r.result).split(",")[1]);
          r.readAsDataURL(file);
        });
        batch.push({ title: file.name.slice(0, 96), data });
        progress(Math.round((100 * batch.length) / items.length));
      }
      if (batch.length === 1) deliver(d, "file", batch[0].data, batch[0].title);
      else deliver(d, "files", JSON.stringify(batch), "Files");
    } catch {
      tell(tr("Не удалось прочитать файл", "File read failed"));
    } finally {
      progress(undefined);
    }
  }
  const projectFile=useRef<HTMLInputElement>(null);
  const loadToken=useRef(0);
  useEffect(()=>()=>{loadToken.current++},[]);
  const pages = group.links.filter(safe);
  const links = stars
    .map((s) => s.url)
    .filter(safe)
    .slice(0, 500);
  return (
    <div className="pair15">
      {inbox.length>0&&<div className="inbox26">
        <h3>{tr("Входящие","Inbox")} · {inbox.length}</h3>
        <p>{tr("До выхода из VANTA, максимум 7 дней","Until VANTA quits, up to 7 days")}</p>
        {inbox.map(item=><div key={item.url}><button title={item.url} onClick={()=>{removeLink(item.url);open(item.url)}}>{new URL(item.url).hostname}</button>
          <button onClick={()=>removeLink(item.url)}>{tr("Удалить","Remove")}</button></div>)}
      </div>}
      {!active ? (
        <div className="linkStart33">
        <div className="linkHero15">
          <div className="pairArt15">
            <Monitor />
            <ArrowLeftRight />
            <Smartphone />
          </div>
          <small>VANTA LINK 5</small>
          <h2>{tr("По Wi-Fi", "Over Wi-Fi")}</h2>
          <p>
            {tr(
              "Продолжите чтение на другом устройстве или передайте целую ветку вкладок. Подключитесь по QR-коду в одной сети Wi-Fi и сверьте код устройства.",
              "Continue reading on a different screen or send an entire tab trail. Scan the QR code on the same Wi-Fi network and verify the device code.",
            )}
          </p>
          <button className="primary15" onClick={() => post("start")}>
            <QrCode />
            {tr("Показать QR-код", "Show QR code")}
          </button>
          {remembered.length > 0 && (
            <button onClick={() => remember([])}>
              {tr("Забыть устройства", "Forget devices")} · {remembered.length}
            </button>
          )}
          {state && (
            <p role="status">
              {tr(
                "Сеанс завершён или нет локальной сети. Проверьте Wi-Fi.",
                "Session expired or no local network. Check Wi-Fi.",
              )}
            </p>
          )}
          <p>
            {tr(
              "Соединение действует 15 минут или до закрытия панели. Вы подтверждаете каждое устройство и каждую входящую передачу.",
              "Closing the panel ends the 15-minute session. Approve each device and each incoming transfer.",
            )}
          </p>
        </div>
        {reviewProject&&<div className="portable33">
          {clips.length>0&&<div className="card40"><strong>VANTA Clipboard</strong>
            <p>{tr("После подключения выберите одну запись для отправки. Содержимое буфера не передаётся автоматически.","After pairing, choose one item to send. Clipboard contents are never sent automatically.")}</p></div>}
          {canQueue42&&<div className="link42">
            <strong><Smartphone size={17}/> Prisma <ArrowLeftRight size={16}/> <Monitor size={17}/> Windows</strong>
            <p>{tr("На телефоне откройте Link → Prisma. Проверьте адрес на ПК и выберите очередь. Загрузка останется на паузе.","Open Link → Prisma on your phone. Review the URL on this PC and choose a queue. The download stays paused.")}</p>
          </div>}
          <small>VANTA　/　JSON</small>
          <h2>{tr("Через файл проекта","Project file")}</h2>
          <p>{tr("Откройте проект с Windows, Android или iOS. Адреса появятся в Машине времени для проверки.","Review a project from Windows, Android or iOS in Time Machine before restoring tabs.")}</p>
          <input hidden ref={projectFile} type="file" accept=".json,application/json" onChange={async e=>{
            const file=e.target.files?.[0];e.target.value="";
            if(!file)return;
            const key=++loadToken.current;
            try{
              const raw=file.size<=524288?await file.text():"";
              if(key===loadToken.current)reviewProject(raw)
            }catch{if(key===loadToken.current)reviewProject("")}
          }}/>
          <button onClick={()=>projectFile.current?.click()}>{tr("Открыть JSON","Open JSON")}</button>
          {project&&<details className="project33">
            <summary>{tr("Экспорт вкладок","Export tabs")} · {project.pages.length}</summary>
            <p>{tr("Проверьте пути и папки. Пропущено","Review paths and groups. Skipped")} · {project.skipped}</p>
            <div className="linkURLs33">{project.pages.map(p=><div key={p.id}><bdi>{p.folder}</bdi> <bdi dir="ltr">{p.url}</bdi></div>)}</div>
            <button onClick={()=>saveDownload(project.data,"VANTA-project.json","application/json")}>{tr("Сохранить JSON","Save JSON")}</button>
          </details>}
        </div>}
        </div>
      ) : (
        <>
          <div className="line15">
            <Wifi /> Wi-Fi · {Math.floor(state.ttl / 60)}:
            {String(state.ttl % 60).padStart(2, "0")}{" "}
            <button
              onClick={() => {
                post("stop");
                live.current = false;
                set(undefined);
                latestSeq.current.clear();
                log([]);
                review(undefined);
                output("");
                note("");
                tell("");
              }}
            >
              <Power />
              {tr("Завершить", "End session")}
            </button>
          </div>
          {reading !== undefined && (
            <label>
              {tr("Передача файла", "Transferring file")}{" "}
              <progress max={100} value={reading} />
              {upload.current && <button onClick={()=>{if(upload.current)upload.current.pause=true}}>{tr("Пауза","Pause")}</button>}
            </label>
          )}
          {!!activity.length && (
            <details className="details17">
              <summary>
                {tr("За сеанс", "Session activity")} · {activity.length}
              </summary>
              <button onClick={() => log([])}>{tr("Очистить список", "Clear activity")}</button>
              {activity.map((a, i) => (
                <div className="activity17" key={i}>
                  <time>{a.time}</time>
                  <b>
                    {a.direction === "↑"
                      ? tr("В очередь", "Queued")
                      : tr("Получено", "Received")}
                  </b>
                  <span>{names[a.kind] || a.kind}</span>
                  <span>{a.size.toLocaleString()} B</span>
                </div>
              ))}
            </details>
          )}
          {incomingGroup && (
            <section className="in15">
              <h3>{incomingGroup.name}</h3>
              <ol className="review17">
                {incomingGroup.links.map((link, index) => (
                  <li key={index}>{link}</li>
                ))}
              </ol>
              <button
                onClick={() => {
                  receiveGroup(incomingGroup.name, incomingGroup.links);
                  review(undefined);
                }}
              >
                {tr("Добавить вкладки", "Add tabs")} ·{" "}
                {incomingGroup.links.length}
              </button>
              <button onClick={() => review(undefined)}>
                {tr("Отмена", "Cancel")}
              </button>
            </section>
          )}
          {state.devices.map((d) => (
            <div key={d.id} className="dev15">
              <div className="line15">
                <Smartphone />
                {d.name} · {d.finger.toUpperCase()}
                {d.approved&&<small className={d.online?"online26":""}>{d.online?tr("В сети","Online"):tr("Нет связи","Offline")}</small>}
                {d.recognition && remembered.includes(d.recognition) && (
                  <span>
                    {tr("Знакомый ID · сверьте код", "Known ID · check code")}
                  </span>
                )}
                <button onClick={() => post("remove", d.id)}>
                  {d.approved
                    ? tr("Отключить", "Disconnect")
                    : tr("Отклонить", "Decline")}
                </button>
              </div>
              {!d.approved ? (
                <button
                  className="primary15"
                  onClick={() => post("approve", d.id)}
                >
                  {tr("Подтвердить устройство", "Approve device")}
                </button>
              ) : (
                <>
                  {d.recognition && (
                    <button
                      onClick={() =>
                        remember(
                          remembered.includes(d.recognition)
                            ? remembered.filter((id) => id !== d.recognition)
                            : [...remembered.slice(-19), d.recognition],
                        )
                      }
                    >
                      {remembered.includes(d.recognition)
                        ? tr("Забыть устройство", "Forget device")
                        : tr("Запомнить устройство", "Remember device")}
                    </button>
                  )}
                  <Delivery42 tr={tr} last={d.receipt42} sent={d.sent42}/>
                  {d.incoming?.kind==="prisma"&&<Review42 key={d.incoming.seq} tr={tr} peer={d.name+" · "+d.finger.toUpperCase()}
                    address={d.review42} allowed={canQueue42} act={(action,target)=>post(action,d.id,{seq:d.incoming!.seq,target})}/>}
                  <div className="peer25">
                    <details className="details17">
                      <summary>{tr("Что можно принимать в этом сеансе","Allow this session")}</summary>
                      {[tr("Файлы","Files"),tr("Текст и оформление","Text and appearance"),tr("Закладки","Bookmarks"),tr("Вкладки, группы и Prisma","Tabs, groups and Prisma")].map((name,i)=>
                        <label key={i}><input type="checkbox" checked={!((d.blocked??0)&(1<<i))}
                          onChange={()=>post("policy",d.id,{blocked:(d.blocked??0)^(1<<i)})}/>{name}</label>)}
                      <p>{tr("Отключение удалит ожидающие элементы этой категории.","Turning a category off discards pending items in it.")}</p>
                    </details>
                    {paused?.device===d.id && <div className="line15">
                      <small>{paused.file.name.slice(0,32)} · {Math.floor(100*paused.offset/paused.file.size)}%</small>
                      <button disabled={!d.online||!!d.outgoing} onClick={()=>files(d,[paused.file],paused)}>{tr("Продолжить","Resume")}</button>
                      {paused.offset > 0 && <button disabled={!d.online || !!d.outgoing || reading !== undefined}
                        onClick={() => {
                          if (upload.current !== paused || tx19.current) return;
                          // Offset zero resets a partial upload for this peer only.
                          const fresh = {...paused, offset: 0};
                          upload.current = fresh;
                          void files(d, [fresh.file], fresh);
                        }}>{tr("Начать заново","Restart")}</button>}
                      <button onClick={()=>{upload.current=null; pauseAt(null); post("discard",d.id);tell("")}}>{tr("Отменить","Cancel")}</button>
                    </div>}
                    <div className="line15">
                      <span className={d.online?"online25":""}>{d.online?tr("На связи","Connected"):tr("Ожидание","Waiting")}</span>
                      <button aria-pressed={sharing.includes(d.id)} onClick={()=>{
                        const toggle=!sharing.includes(d.id);
                        listFor(old=>toggle?[...old,d.id]:old.filter(x=>x!==d.id));
                        post("list",d.id,{tabs:toggle?pages25:[]});
                      }}>{sharing.includes(d.id)?tr("Скрыть мои вкладки","Hide my tabs"):tr("Показывать мои вкладки","Share my open tabs")}</button>
                    </div>
                    <p>{tr("Только в этом сеансе · до 50 HTTPS-адресов текущего пространства","This session only · up to 50 HTTPS addresses in this space")}</p>
                    {!!d.tabs?.length&&<details><summary>{tr("Вкладки на устройстве","Device tabs")} · {d.tabs.length}</summary>
                      {d.tabs.filter(allowed25).map((u,i)=><button key={i} title={u} onClick={()=>open(u)}>{new URL(u).hostname}</button>)}
                    </details>}
                    {trail.length>0&&<details><summary>VANTA Trails · {trail.length}</summary>
                      {trail.map(({url,parent},i)=><p key={i} title={url}>{parent>=0?"↳ "+(parent+1)+"  ":""}{new URL(url).hostname}</p>)}
                      <button disabled={!!d.outgoing} onClick={()=>deliver(d,"trail",JSON.stringify(trail),names.trail+" · "+trail.length)}>{tr("Передать ветку","Send trail")}</button>
                    </details>}
                  </div>
                  {d.incoming && d.incoming.kind!=="prisma" && (
                    <div className="in15">
                      <p>
                        {names[d.incoming.kind]} · {d.incoming.title} ·{" "}
                        {d.incoming.size} B
                      </p>
                      <div className="line15">
                        <button
                          className="primary15"
                          onClick={() =>
                            post("accept", d.id, { seq: d.incoming!.seq })
                          }
                          disabled={
                            !!incomingGroup && d.incoming.kind === "group"
                          }
                        >
                          {d.incoming.kind === "link"
                            ? tr("Открыть", "Open")
                            : tr("Принять", "Accept")}
                        </button>
                        <button
                          onClick={() =>
                            post("reject", d.id, { seq: d.incoming!.seq })
                          }
                        >
                          {tr("Отклонить", "Decline")}
                        </button>
                        {d.incoming.kind==="link"&&<button onClick={()=>{
                          post("accept",d.id,{seq:d.incoming!.seq,queued26:true});
                        }}>{tr("Во входящие","Save to Inbox")}</button>}
                        {d.incoming.kind === "marks" &&
                          !d.outgoing &&
                          links.length > 0 && (
                            <button
                              onClick={() => {
                                post("accept", d.id, { seq: d.incoming!.seq });
                                deliver(d, "marks", JSON.stringify(links));
                              }}
                            >
                              {tr(
                                "Принять и отправить свои",
                                "Merge and send mine",
                              )}
                            </button>
                          )}
                      </div>
                    </div>
                  )}
                  {d.outgoing ? (
                    <div className="line15">
                      {tr("Ожидает", "Pending")} · {names[d.outgoing.kind]}
                      <button
                        onClick={() =>
                          post("cancel", d.id, { seq: d.outgoing!.seq })
                        }
                      >
                        {tr("Отмена", "Cancel")}
                      </button>
                    </div>
                  ) : (
                    <>
                      {keepClip&&<Send40 tr={tr} items={clips} name={d.name+" · "+d.finger} send={raw=>{if(raw)deliver(d,"text",raw,"VANTA Clipboard")}}/>}
                      {look&&<button onClick={()=>deliver(d,"text",look,"Lumen")}>{tr("Передать оформление","Share appearance")}</button>}
                      {pages25.length>0&&<details className="details17"><summary>{tr("Отправить пространство","Send space")} · {spaceName} · {pages25.length}</summary>{pages25.map((url,i)=><p key={i}>{url}</p>)}<button onClick={()=>deliver(d,"group",JSON.stringify(pages25),spaceName)}>{tr("Передать как группу HTTPS-вкладок","Send as HTTPS tab group")}</button></details>}
                      {pages.length > 0 && (
                        <details className="details17">
                          <summary>
                            {group.name ||
                              tr("Текущее пространство", "Current space")}{" "}
                            · {pages.length}
                          </summary>
                          <ol className="review17">
                            {pages.map((link, index) => (
                              <li key={index}>{link}</li>
                            ))}
                          </ol>
                          <button
                            disabled={pages.length > 50}
                            onClick={() =>
                              deliver(
                                d,
                                "group",
                                JSON.stringify(pages),
                                group.name || names.group,
                              )
                            }
                          >
                            {pages.length > 50
                              ? tr("Максимум 50 вкладок", "Limit of 50 tabs")
                              : tr("Отправить группу", "Send group")}
                          </button>
                        </details>
                      )}
                      {project&&<details className="project33">
                        <summary>{tr("Проект вкладок","Workspace project")} · {project.pages.length}</summary>
                        <p>{tr("Проверьте пути и папки. Пропущено","Review paths and groups. Skipped")} · {project.skipped}</p>
                        {project.pages.map(p=><div key={p.id}><bdi>{p.folder}</bdi> <bdi dir="ltr">{p.url}</bdi></div>)}
                        {project.canSend?<button disabled={!!d.outgoing||!d.approved} onClick={()=>{
                          if(confirm(tr("Передать проект на ","Send project to ")+d.name+" · "+d.finger+"?"))
                            deliver(d,"text",project.text,"VANTA Link 5");
                        }}>{tr("Передать проект","Send project")}</button>:<p>{tr("Экспортируйте JSON через Машину времени","Export JSON via Time Machine")}</p>}
                      </details>}
                      <div className="target22"
                        onDragOver={e=>{e.preventDefault(); e.stopPropagation();e.dataTransfer.dropEffect="copy";e.currentTarget.classList.add("over")}}
                        onDragLeave={e=>e.currentTarget.classList.remove("over")}
                        onDrop={e=>{
                          e.preventDefault();e.stopPropagation();e.currentTarget.classList.remove("over");
                          if (reading!==undefined || !d.approved || d.outgoing) return;
                          const files22=Array.from(e.dataTransfer.files);
                          const uri=e.dataTransfer.getData("text/uri-list").split(/\r?\n/).find(v=>v && !v.startsWith("#"));
                          const raw=(uri||e.dataTransfer.getData("text/plain")).trim();
                          if (!files22.length && !raw) return;
                          if (!files22.length && (raw.length>4096 || (uri && !safe(raw)))) {
                            tell(tr("Нужна HTTPS-ссылка или текст до 4096 символов","Use an HTTPS link or text up to 4096 characters"));return;
                          }
                          const what=files22.length ? files22.map(f=>f.name).join(", ") : raw;
                          if (!confirm(tr("Отправить на ","Send to ")+d.name+" · "+d.finger+"?\n\n"+what.slice(0,180))) return;
                          if (files22.length) void files(d,files22);
                          else deliver(d,safe(raw)?"link":"text",raw);
                        }}>{tr("Перетащите сюда файлы, ссылку или текст","Drop files, a link or text here")}</div>
                      <div className="line15">
                        <button
                          disabled={!safe(url)}
                          onClick={() =>
                            deliver(d, "link", url, new URL(url).hostname)
                          }
                        >
                          <Link />
                          {names.link}
                        </button>
                        <button
                          disabled={!safe(url)}
                          onClick={() =>
                            send("share18", { id: tabId, url, device: d.id })
                          }
                        >
                          {names.resume}
                        </button>
                        {retry.current.has(d.id) && (
                          <button
                            onClick={() => {
                              const x = retry.current.get(d.id);
                              if (x) deliver(d, x.kind, x.data, x.title);
                            }}
                          >
                            {tr("Повторить", "Resend")} ·{" "}
                            {retry.current.get(d.id)?.title}
                          </button>
                        )}
                        <button
                          disabled={!links.length}
                          onClick={() =>
                            deliver(d, "marks", JSON.stringify(links))
                          }
                        >
                          <Bookmark />
                          {names.marks} ({links.length})
                        </button>
                        <label>
                          <Paperclip />
                          {names.file}
                          <input
                            type="file"
                            disabled={reading !== undefined}
                            multiple
                            onChange={(e) => {
                              const batch = Array.from(e.target.files || []);
                              e.target.value = "";
                              void files(d, batch);
                            }}
                          />
                        </label>
                      </div>
                      <div className="line15">
                        <button
                          onClick={async () => {
                            try {
                              note(await navigator.clipboard.readText());
                            } catch {
                              tell(
                                tr(
                                  "Вставьте текст вручную",
                                  "Paste text manually",
                                ),
                              );
                            }
                          }}
                        >
                          {tr("Из буфера", "Paste clipboard")}
                        </button>
                        <input
                          aria-label={names.text}
                          value={text}
                          placeholder={names.text}
                          onChange={(e) => note(e.target.value)}
                        />
                        <button
                          disabled={!text}
                          aria-label={tr("Отправить", "Send")}
                          onClick={() => deliver(d, "text", text)}
                        >
                          <Send />
                        </button>
                      </div>
                      {(recent19.current.get(d.id)?.length || 0) > 1 && (
                        <details>
                          <summary>
                            {tr(
                              "Недавние отправки на это устройство",
                              "Recent transfers to this device",
                            )}
                          </summary>
                          {recent19.current.get(d.id)?.map((x) => (
                            <button
                              key={x.data}
                              style={{
                                display: "block",
                                maxWidth: "100%",
                                overflow: "hidden",
                                whiteSpace: "nowrap",
                                textOverflow: "ellipsis",
                              }}
                              onClick={() => note(x.data)}
                            >
                              {x.data.slice(0, 72)}
                            </button>
                          ))}
                        </details>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          ))}
          {received.startsWith(clipHeader40)?<Receive40 raw={received} tr={tr} keep={keepClip} close={()=>output("")}/>:received.startsWith(projectHeader)&&reviewProject?<div className="project33">
            <p>{tr("Проект VANTA. Просмотр завершит сеанс Link. Вкладки откроются только после подтверждения.","VANTA project. Review ends this Link session. Tabs open only after confirmation.")}</p>
            <button onClick={()=>reviewProject(received)}>{tr("Проверить вкладки","Review tabs")}</button>
            <button onClick={()=>output("")}>{tr("Отклонить","Dismiss")}</button>
          </div>:parseLook(received)?<LookCard value={received} tr={tr} cancel={()=>output("")} apply={applyLook}/>:received && (
            <>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(received);
                    tell(tr("Скопировано", "Copied"));
                  } catch {
                    tell(
                      tr(
                        "Выделите и скопируйте текст",
                        "Select and copy the text",
                      ),
                    );
                  }
                }}
              >
                {tr("Скопировать текст", "Copy text")}
              </button>
              <textarea
                readOnly
                value={received}
                onFocus={(e) => e.target.select()}
              />
            </>
          )}
          {info && <p role="status">{info}</p>}
          <div className="scan15">
            <PairQR url={state.code} />
            <p>
              {tr(
                "Откройте QR-код камерой телефона с VANTA. Сверьте код устройства, подтвердите его здесь и нажмите «Обновить» на телефоне.",
                "Scan with the phone camera and open in VANTA. Match the device code, approve it here, then tap Refresh on mobile.",
              )}
            </p>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(state.code);
                  tell(
                    tr(
                      "Ссылка скопирована. Не публикуйте её.",
                      "Link copied. Keep it private.",
                    ),
                  );
                } catch {
                  tell(tr("Используйте QR-код", "Use the QR code"));
                }
              }}
            >
              {tr(
                "Скопировать ссылку подключения",
                "Copy private pairing link",
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function IslandSeek({
  label,
  duration,
  position,
  seek,
}: {
  label: string;
  duration: number;
  position: number;
  seek: (n: number) => void;
}) {
  const [draft, set] = useState<number>();
  const commit = (input: HTMLInputElement) => {
    seek(Math.min(1, Math.max(0, +input.value / duration)));
    set(undefined);
  };
  return (
    <input
      aria-label={label}
      type="range"
      min="0"
      max={duration}
      value={draft ?? position}
      step=".25"
      onChange={(e) => set(+e.currentTarget.value)}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerUp={(e) => commit(e.currentTarget)}
      onPointerCancel={() => set(undefined)}
      onKeyUp={(e) => {
        if (draft !== undefined) commit(e.currentTarget);
      }}
      onBlur={() => set(undefined)}
    />
  );
}
