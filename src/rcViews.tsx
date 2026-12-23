import React, { useEffect, useRef, useState } from "react";
import {
  FolderOpen,
  RotateCcw,
  ShieldCheck,
  ArrowRight,
  Monitor,
  Layers,
  FileDown,
  Image,
  Clipboard,
  Check,
} from "lucide-react";
import type { Data } from "./ui";
import { preset } from "./alpha";
import { PaletteAlpha } from "./alphaHome";
import { lensLink, validDir, cleanTracking, inWindow } from "./candidate";
import { risk } from "./conversions";
import { bookmarks } from "./studio";
import { download } from "./capture";
import type { Tr } from "./eclipse";
type Base = { db: Data; tr: Tr; save: (v: Partial<Data>) => void };
export function Welcome({
  db,
  tr,
  save,
  logo,
  finish,
}: Base & { logo: string; finish: (i: number) => void }) {
  const [step, advance] = useState(0),
    [space, choose] = useState(0),
    [result, report] = useState(""),
    [busy, setBusy] = useState(false);
  const steps = [
    tr("Добро пожаловать", "Welcome to VANTA"),
    tr("Оформление", "Appearance"),
    tr("Поиск", "Search engine"),
    tr("Ваши закладки", "Your bookmarks"),
    tr("Стартовая страница", "Start page"),
    tr("Конфиденциальность", "Privacy"),
    tr("Всё готово", "Ready to browse"),
  ];
  const chips = (
    names: string[],
    selected: number,
    select: (i: number) => void,
  ) => (
    <div className="rcChips">
      {names.map((n, i) => (
        <button key={i} aria-pressed={i === selected} onClick={() => select(i)}>
          {i === selected && <Check />}
          {n}
        </button>
      ))}
    </div>
  );
  function done() {
    save({ onboard: true });
    finish(space);
  }
  const list = ["Minimal", "Gaming", "Productivity", "Cinema", "Custom"];
  return (
    <div className="rcWelcome">
      <div className="rcProgress">
        {steps.map((s, i) => (
          <button
            disabled={busy}
            key={s}
            title={s}
            className={i <= step ? "active" : ""}
            onClick={() => advance(i)}
          />
        ))}
      </div>
      <div className="rcBanner" key={step}>
        <img src={logo} alt="" />
        <small>
          VANTA　/　ECLIPSE　 ·　0{step + 1} {tr("ИЗ", "OF")} 07
        </small>
        <h2>{steps[step]}</h2>
      </div>
      <div className="rcChoices">
        {step === 0 && (
          <>
            {chips(["Русский", "English"], db.lang === "ru" ? 0 : 1, (i) =>
              save({ lang: i ? "en" : "ru" }),
            )}
            <p>
              {tr(
                "Версия для тестирования. Данные хранятся в отдельном профиле RC.",
                "Preview build. Your data stays in a separate RC profile.",
              )}
            </p>
          </>
        )}
        {step === 1 && <PaletteAlpha {...{ db, save, tr }} />}
        {step === 2 &&
          chips(
            ["DuckDuckGo", "Google", "Яндекс"],
            ["DuckDuckGo", "Google", "Яндекс"].indexOf(db.engine),
            (i) =>
              save({
                engine: (["DuckDuckGo", "Google", "Яндекс"] as const)[i],
              }),
          )}
        {step === 3 && (
          <>
            <p>
              {tr(
                "Выберите HTML-файл закладок, экспортированный из браузера.",
                "Select an HTML bookmark export from your browser.",
              )}
            </p>
            <label className="rcFile">
              <FileDown />
              {tr("Импорт закладок", "Import bookmarks")}
              <input
                type="file"
                accept=".htm,.html"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setBusy(true);
                  try {
                    const next = await bookmarks(f);
                    const seen = new Set(db.stars.map((x) => x.url));
                    const extra = next.filter(
                      (x) => !seen.has(x.url) && seen.add(x.url),
                    );
                    save({ stars: [...db.stars, ...extra] });
                    report("✓ " + extra.length);
                  } catch {
                    report(tr("Ошибка импорта", "Import failed"));
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </label>
            {result}
          </>
        )}
        {step === 4 && (
          <>
            {chips(
              [
                tr("Личное", "Personal"),
                tr("Работа", "Work"),
                tr("Игры", "Gaming"),
              ],
              space,
              choose,
            )}
            <p>VANTA Home</p>
            {chips(
              db.lang === "ru"
                ? ["Минимализм", "Игры", "Работа", "Кино", "Свой"]
                : list,
              list.indexOf(db.boards[space]?.preset || "Minimal"),
              (i) =>
                save({
                  boards: { ...db.boards, [space]: preset(list[i]) },
                  homeTools: true,
                }),
            )}
          </>
        )}
        {step === 5 && (
          <>
            {(
              ["block", "strict", "stripTracking", "keepDownloads"] as const
            ).map((k, i) => (
              <label key={k}>
                {
                  [
                    tr("Блокировка рекламы", "Block ads"),
                    tr(
                      "Строгая защита от слежения",
                      "Strict tracking prevention",
                    ),
                    tr(
                      "Убирать метки отслеживания из введённых ссылок",
                      "Strip trackers from entered URLs",
                    ),
                    tr(
                      "Сохранять имена скачанных файлов",
                      "Keep downloaded file names",
                    ),
                  ][i]
                }
                <input
                  type="checkbox"
                  checked={db[k]}
                  onChange={() => save({ [k]: !db[k] })}
                />
              </label>
            ))}
          </>
        )}
        {step === 6 && (
          <>
            <b>Ctrl + Space</b>
            <p>
              {tr(
                "Открывает палитру команд. Введите название функции или настройки.",
                "Open the command palette and type a feature or setting.",
              )}
            </p>
          </>
        )}
      </div>
      <div className="rcFoot">
        <button disabled={busy} onClick={done}>
          {tr("Пропустить", "Skip")}
        </button>
        <button disabled={!step || busy} onClick={() => advance(step - 1)}>
          {tr("Назад", "Back")}
        </button>
        <button
          className="primary"
          disabled={busy}
          onClick={() => (step === 6 ? done() : advance(step + 1))}
        >
          {step === 6 ? tr("Начать", "Start") : tr("Далее", "Next")}{" "}
          <ArrowRight />
        </button>
      </div>
    </div>
  );
}
export function ShieldRC({
  db,
  tr,
  save,
  url,
  reset,
}: Base & { url: string; reset: () => void }) {
  const [text, input] = useState(url);
  const clean = cleanTracking(text);
  return (
    <>
      <div className="rcIntro">
        <ShieldCheck />
        <div>
          <b>Shield 2.0</b>
          <p>
            {tr(
              "Блокировки за день, неделю и месяц. Приватные вкладки исключены.",
              "Blocked requests over a day, week and month. Private tabs are excluded.",
            )}
          </p>
        </div>
      </div>
      <details className="rcBox">
        <summary>
          {tr(
            "Проверка ссылки и очистка данных",
            "Link checks and data cleanup",
          )}
        </summary>
        <input
          type="url"
          placeholder="https://…"
          value={text}
          onChange={(e) => input(e.target.value)}
        />
        {text && (
          <p>
            {!/^https?:\/\//i.test(text)
              ? tr("Введите полный URL", "Enter a full URL")
              : risk(text)
                ? tr(
                    "Проверьте протокол, домен и тип файла перед переходом.",
                    "Check the scheme, domain and file type before visiting.",
                  )
                : tr(
                    "Проверьте адрес сайта. Анализ URL не проверяет содержимое.",
                    "Check the site address. URL analysis does not inspect content.",
                  )}
          </p>
        )}
        {clean !== text && (
          <button onClick={() => input(clean)}>
            {tr("Убрать метки", "Strip trackers")}
          </button>
        )}
        {(["stripTracking", "clearFiles", "clearShield"] as const).map(
          (k, i) => (
            <label key={k}>
              {
                [
                  tr(
                    "Очищать введённые ссылки от меток",
                    "Clean tracking parameters on address entry",
                  ),
                  tr(
                    "Не сохранять историю загрузок на диск",
                    "Keep download history off disk",
                  ),
                  tr(
                    "Не сохранять статистику Shield",
                    "Do not retain Shield statistics",
                  ),
                ][i]
              }
              <input
                type="checkbox"
                checked={db[k]}
                onChange={() => {
                  if (
                    !db[k] &&
                    k !== "stripTracking" &&
                    !confirm(
                      tr(
                        "Удалить сохранённые записи этой категории?",
                        "Remove saved entries in this category?",
                      ),
                    )
                  )
                    return;
                  if (k === "clearShield") reset();
                  save({
                    [k]: !db[k],
                    ...(!db[k] && k === "clearFiles" ? { files: [] } : {}),
                    ...(!db[k] && k === "clearShield" ? { days: {} } : {}),
                  });
                }}
              />
            </label>
          ),
        )}
        <button
          onClick={() => {
            if (
              confirm(
                tr("Сбросить статистику Shield?", "Reset Shield statistics?"),
              )
            ) {
              reset();
              save({ days: {} });
            }
          }}
        >
          {tr("Сбросить статистику", "Reset statistics")}
        </button>
      </details>
    </>
  );
}
export type Receipt = {
  key: number;
  name: string;
  retry: boolean;
  complete: boolean;
  at: number;
};
export function DownloadRC({
  db,
  tr,
  save,
  receipts,
  send,
  clear,
}: Base & {
  receipts: Receipt[];
  send: (op: string, d?: any) => void;
  clear: () => void;
}) {
  const [expected, compare] = useState(""),
    [sum, hash] = useState(""),
    [file, name] = useState(""),
    [draft, change] = useState(db.directories);
  const token = useRef(0);
  return (
    <>
      <div className="rcIntro">
        <FileDown />
        <div>
          <b>Downloads 2.0</b>
          <p>
            {db.hours
              ? db.from +
                " → " +
                db.untilHour +
                " · " +
                (inWindow(db.from, db.untilHour, new Date())
                  ? tr("Окно открыто", "Window open")
                  : tr("Пауза по расписанию", "Scheduled pause"))
              : tr(
                  "Управление загрузками, расписание и проверка файлов",
                  "Manage transfers, schedule downloads and verify files",
                )}
          </p>
        </div>
      </div>
      <details className="rcBox">
        <summary>{tr("Расписание и папки", "Schedule and folders")}</summary>
        <label>
          {tr(
            "Разрешать загрузки по времени",
            "Allow downloads during these hours",
          )}
          <input
            type="checkbox"
            checked={db.hours}
            onChange={() => save({ hours: !db.hours })}
          />
        </label>
        <div className="rcChips">
          {(["from", "untilHour"] as const).map((k) => (
            <input
              type="time"
              key={k}
              value={db[k]}
              onChange={(e) => {
                if (e.target.value) save({ [k]: e.target.value });
              }}
            />
          ))}
        </div>
        <p>
          {tr(
            "По местному времени. Одинаковое время разрешает весь день. Пауза работает при открытом браузере, если её поддерживает сервер.",
            "Local time. Equal times allow the whole day. Pausing requires a running browser and server support.",
          )}
        </p>
        {draft.map((v, i) => (
          <label key={i}>
            {
              [
                tr("Изображения", "Images"),
                tr("Медиа", "Media"),
                tr("Архивы", "Archives"),
                tr("Документы", "Documents"),
                tr("Приложения", "Apps"),
                tr("Прочее", "Other"),
              ][i]
            }
            <input
              value={v}
              maxLength={48}
              aria-invalid={!validDir(v)}
              onChange={(e) =>
                change(draft.map((x, j) => (i === j ? e.target.value : x)))
              }
            />
          </label>
        ))}
        <button
          disabled={!draft.every(validDir)}
          onClick={() => save({ directories: draft, sortDownloads: true })}
        >
          {tr("Применить и включить сортировку", "Apply and enable sorting")}
        </button>
      </details>
      <details className="rcBox">
        <summary>SHA-256 · {tr("Проверить файл", "Verify file")}</summary>
        <p>
          {tr(
            "Файл до 256 МиБ. Вычисление на этом компьютере.",
            "Select a file up to 256 MiB. Checked on this computer.",
          )}
        </p>
        <input
          type="file"
          onChange={async (e) => {
            const f = e.target.files?.[0],
              ticket = ++token.current;
            hash("");
            if (!f) {
              name("");
              return;
            }
            name(f.name);
            if (f.size > 268435456) {
              name(tr("Файл больше 256 МиБ", "File over 256 MiB"));
              return;
            }
            try {
              const bytes = await crypto.subtle.digest(
                "SHA-256",
                await f.arrayBuffer(),
              );
              if (ticket === token.current)
                hash(
                  [...new Uint8Array(bytes)]
                    .map((n) => n.toString(16).padStart(2, "0"))
                    .join(""),
                );
            } catch {
              if (ticket === token.current)
                name(tr("Ошибка чтения", "Read failed"));
            }
          }}
        />
        <p>{file}</p>
        <code>{sum}</code>
        <input
          placeholder={tr("Ожидаемая SHA-256", "Expected SHA-256")}
          value={expected}
          onChange={(e) => compare(e.target.value)}
        />
        {sum && expected && (
          <b role="status">
            {sum === expected.trim().toLowerCase()
              ? tr("✓ Совпадает", "✓ Match")
              : tr("Не совпадает", "Mismatch")}
          </b>
        )}
      </details>
      {receipts.length > 0 && (
        <>
          <div className="rcFoot">
            <b>{tr("Этот сеанс", "This session")}</b>
            <button onClick={clear}>
              {tr("Очистить за сеанс", "Clear session list")}
            </button>
          </div>
          {receipts.map((x) => (
            <div className="rcReceipt" key={x.key}>
              <span>{x.name}</span>
              <small>
                {x.complete ? "✓" : tr("Ошибка", "Failed")} ·{" "}
                {new Date(x.at).toLocaleTimeString()}
              </small>
              {x.complete && (
                <button
                  title={tr("Показать в папке", "Show in folder")}
                  onClick={() => send("revealRC", { key: x.key })}
                >
                  <FolderOpen />
                </button>
              )}
              {x.retry && (
                <button
                  title={tr("Повторить", "Retry")}
                  onClick={() => send("retryRC", { key: x.key })}
                >
                  <RotateCcw />
                </button>
              )}
            </div>
          ))}
        </>
      )}
    </>
  );
}
export function Extras({
  db,
  tr,
  save,
  open,
  go,
  clips,
  store,
  privateMode,
}: {
  open: (s: string) => void;
  go: (s: string) => void;
  clips: string[];
  store: (s: string[]) => void;
  privateMode: boolean;
} & Base) {
  const [url, input] = useState(""),
    [status, info] = useState("");
  const [recording, setRecording] = useState(false),
    [video, preview] = useState("");
  const active = useRef<MediaRecorder | null>(null),
    alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const a = active.current;
      if (a && a.state !== "inactive") a.stop();
      a?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(
    () => () => {
      if (video) URL.revokeObjectURL(video);
    },
    [video],
  );
  const lens = lensLink(url);
  async function record() {
    if (active.current) {
      if (active.current.state !== "inactive") active.current.stop();
      return;
    }
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: false,
      });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const rec = new MediaRecorder(stream, { mimeType: "video/webm" }),
        chunks: Blob[] = [];
      active.current = rec;
      let size = 0;
      info("");
      preview("");
      rec.ondataavailable = (e) => {
        if (e.data.size) {
          chunks.push(e.data);
          size += e.data.size;
          if (size > 180 * 1024 * 1024 && rec.state === "recording") rec.stop();
        }
      };
      stream.getVideoTracks()[0].onended = () => {
        if (rec.state === "recording") rec.stop();
      };
      rec.onstop = () => {
        rec.stream.getTracks().forEach((t) => t.stop());
        active.current = null;
        if (alive.current) {
          setRecording(false);
          if (chunks.length)
            preview(
              URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })),
            );
        }
      };
      rec.start(500);
      setRecording(true);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      active.current = null;
      info(
        tr(
          "Запись отменена или недоступна в этой версии WebView2.",
          "Recording cancelled or unavailable in this WebView2 runtime.",
        ),
      );
    }
  }
  return (
    <div className="rcExtras">
      <div className="rcIntro">
        <Layers />
        <div>
          <b>VANTA Tools</b>
          <p>
            {tr(
              "Рабочие инструменты · Ctrl + Space",
              "Everyday tools · Ctrl + Space",
            )}
          </p>
        </div>
      </div>
      <div className="rcChips">
        {[
          ["bench", tr("Цвет и конвертер", "Color & units")],
          ["journal", tr("Заметки", "Notes")],
          ["capture", tr("Снимок вкладки", "Capture tab")],
          ["pdf", "PDF"],
          ["translate", tr("Перевод", "Translate")],
          ["offline", tr("Чтение", "Offline")],
        ].map(([k, v]) => (
          <button
            key={k}
            disabled={privateMode && k === "offline"}
            onClick={() => open(k)}
          >
            {v}
          </button>
        ))}
      </div>
      <details className="rcBox">
        <summary>{tr("Поиск по изображению", "Search by image")}</summary>
        <p>
          {tr(
            "По кнопке ниже публичный адрес картинки отправится в Google Lens. Не вставляйте личные ссылки.",
            "The button sends the public image URL to Google Lens. Avoid personal URLs.",
          )}
        </p>
        <input
          type="url"
          placeholder="https://example.com/image.jpg"
          value={url}
          onChange={(e) => input(e.target.value)}
        />
        <button disabled={!lens} onClick={() => go(lens)}>
          <Image />
          Google Lens ↗
        </button>
      </details>
      <details className="rcBox">
        <summary>{tr("История буфера обмена", "Clipboard history")}</summary>
        <p>
          {tr(
            "Добавляйте текст вручную. До 20 записей остаются в памяти до выхода или блокировки. Не добавляйте пароли.",
            "Add text manually. Up to 20 entries stay in memory until exit or lock. Avoid passwords.",
          )}
        </p>
        <label>
          {tr("Включить", "Enable")}
          <input
            type="checkbox"
            checked={!privateMode && db.clipboardShelf}
            disabled={privateMode}
            onChange={() => {
              save({ clipboardShelf: !db.clipboardShelf });
              store([]);
            }}
          />
        </label>
        {db.clipboardShelf && !privateMode && (
          <>
            <div className="rcChips">
              <button
                onClick={async () => {
                  try {
                    const t = await navigator.clipboard.readText();
                    if (t.trim() && alive.current)
                      store(
                        [
                          t.slice(0, 8000),
                          ...clips.filter((x) => x !== t),
                        ].slice(0, 20),
                      );
                  } catch {
                    info(tr("Буфер недоступен", "Clipboard unavailable"));
                  }
                }}
              >
                <Clipboard />
                {tr("Добавить текст", "Add text")}
              </button>
              <button onClick={() => store([])}>
                {tr("Очистить", "Clear")}
              </button>
            </div>
            {clips.map((t, i) => (
              <button
                key={i}
                onClick={() =>
                  navigator.clipboard
                    .writeText(t)
                    .then(() => info(tr("Скопировано", "Copied")))
                    .catch(() =>
                      info(tr("Буфер недоступен", "Clipboard unavailable")),
                    )
                }
              >
                <span>{t}</span>
              </button>
            ))}
          </>
        )}
      </details>
      <details className="rcBox">
        <summary>
          {tr("Запись окна или экрана", "Window or screen recording")}
        </summary>
        <p>
          {tr(
            "Выберите источник в системном окне. Без звука. Лимит 180 МиБ. Сохраните запись перед выходом из инструментов.",
            "Choose a surface in the system picker. Silent video, 180 MiB limit. Save it before leaving Tools.",
          )}
        </p>
        <button onClick={record} disabled={privateMode}>
          <Monitor />
          {recording
            ? tr("Остановить", "Stop")
            : tr("Выбрать источник", "Choose source")}
        </button>
        {video && (
          <>
            <video controls src={video} />
            <button onClick={() => download(video, "Vanta-screen.webm")}>
              ↓ WebM
            </button>
          </>
        )}
      </details>
      <p role="status">{status}</p>
    </div>
  );
}
