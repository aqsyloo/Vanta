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
  incoming?: Item;
  outgoing?: Item;
};
type State = {
  state: string;
  code: string;
  devices: Device[];
  ttl: number;
  payload?: Item;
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
export function Connect15({
  tr,
  send,
  url,
  stars,
  group,
  receiveGroup,
  remembered,
  remember,
  add,
  open,
}: {
  tr: Tr;
  send: (op: string, data: object) => void;
  url: string;
  stars: { url: string }[];
  group: { name: string; links: string[] };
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
  const live = useRef(false),
    latest = useRef({ add, open, tr });
  latest.current = { add, open, tr };
  const post = (action: string, device = 0, params = {}) =>
    send("connect15", { action, device, ...params });
  const names: Record<string, string> = {
    link: tr("Вкладка", "Tab"),
    text: tr("Текст", "Text"),
    group: tr("Группа вкладок", "Tab group"),
    marks: tr("Закладки", "Bookmarks"),
    file: tr("Файл", "File"),
  };
  useEffect(() => {
    const onMessage = (e: Event) => {
      const s = (e as CustomEvent<State>).detail;
      live.current = s.state === "ready";
      set(s);
      if (!live.current) {
        latestSeq.current.clear();
        log([]);
        review(undefined);
        output("");
        note("");
        tell("");
        return;
      }
      for (const device of s.devices)
        if (device.outgoing) track("↑", device.outgoing);
      if (s.payload) track("↓", s.payload);
      if (s.error)
        tell(tr("Проверьте размер и формат", "Check the size and format"));
      const p = s.payload;
      if (!p) return;
      try {
        if (p.kind === "link" && safe(p.data)) latest.current.open(p.data);
        if (p.kind === "text") output(p.data);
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
        if (p.kind === "file") {
          const bytes = Uint8Array.from(atob(p.data), (c) => c.charCodeAt(0));
          const a = document.createElement("a");
          a.download =
            "Vanta-" + (p.title.replace(/[^\p{L}\p{N}_. -]/gu, "_") || "file");
          a.href = URL.createObjectURL(
            new Blob([bytes], { type: "application/octet-stream" }),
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
      if (live.current) post("poll");
    }, 1300);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pulse15", onMessage);
      post("stop");
    };
  }, []);
  const active = state?.state === "ready";
  function deliver(d: Device, kind: string, data: string, title = names[kind]) {
    tell("");
    post("send", d.id, { kind, data, title });
  }
  const pages = group.links.filter(safe);
  const links = stars
    .map((s) => s.url)
    .filter(safe)
    .slice(0, 500);
  return (
    <div className="pair15">
      {!active ? (
        <div className="linkHero15">
          <div className="pairArt15">
            <Monitor />
            <ArrowLeftRight />
            <Smartphone />
          </div>
          <small>VANTA / CONNECT</small>
          <h2>{tr("С компьютера на телефон", "From desktop to mobile")}</h2>
          <p>
            {tr(
              "Отправляйте вкладки, текст, закладки и файлы до 4 МиБ в одной сети Wi-Fi. Облачный аккаунт не нужен.",
              "Share tabs, text, bookmarks and files up to 4 MiB on the same Wi-Fi network. No cloud account needed.",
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
              {tr("Чтение файла", "Reading file")}{" "}
              <progress max={100} value={reading} />
            </label>
          )}
          {!!activity.length && (
            <details className="details17">
              <summary>
                {tr("За сеанс", "Session activity")} · {activity.length}
              </summary>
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
                  {d.incoming && (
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
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (!file) return;
                              if (file.size > 4194304) {
                                tell(tr("Лимит 4 МиБ", "4 MiB limit"));
                                return;
                              }
                              const reader = new FileReader();
                              progress(0);
                              reader.onprogress = (e) => {
                                if (e.lengthComputable)
                                  progress(
                                    Math.round((100 * e.loaded) / e.total),
                                  );
                              };
                              reader.onloadend = () => progress(undefined);
                              reader.onload = () => {
                                if (live.current)
                                  deliver(
                                    d,
                                    "file",
                                    String(reader.result).split(",")[1],
                                    file.name,
                                  );
                              };
                              reader.onerror = () =>
                                tell(
                                  tr(
                                    "Не удалось прочитать файл",
                                    "File read failed",
                                  ),
                                );
                              reader.readAsDataURL(file);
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
                          {tr("Вставить", "Paste")}
                        </button>
                        <input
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
                    </>
                  )}
                </>
              )}
            </div>
          ))}
          {received && (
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
                "Откройте QR-код камерой телефона с VANTA 1.7. Сверьте код устройства, подтвердите его здесь и нажмите «Обновить» на телефоне.",
                "Scan with the phone camera and open in VANTA 1.7. Match the device code, approve it here, then tap Refresh on mobile.",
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
