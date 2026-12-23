import React, { useState } from "react";
import {
  AppWindow,
  ArrowUpRight,
  Download,
  FileText,
  Languages,
  Gamepad2,
  Layers,
  SlidersHorizontal,
  Shield,
  Globe,
  BookOpen,
} from "lucide-react";
import type { Data, Tab } from "./ui";
import { customHosts, translation } from "./ultimate";
import type { Tr } from "./eclipse";
import { QuickLook } from "./library";

type Props = {
  tr: Tr;
  db: Data;
  save: (v: Partial<Data>) => void;
  send: (op: string, d?: any) => void;
};
export function Ultimate({
  tr,
  db,
  save,
  openPanel,
}: Props & { openPanel: (s: string) => void }) {
  return (
    <div className="u99">
      <div className="banner99">
        <small>VANTA　/　1.3.0 Velocity Beta</small>
        <h1>Ultimate</h1>
        <p>{tr("Настройте браузер под себя.", "Make this browser yours.")}</p>
      </div>
      <div className="launch99">
        {[
          ["gaming", "Gaming 6.0", Gamepad2],
          ["pdf", "PDF", FileText],
          ["import7", tr("Импорт", "Import"), Download],
          ["translate", tr("Перевод", "Translate"), Languages],
          ["performance", tr("Производительность", "Performance Lab"), Layers],
          ["privacy", tr("Защита", "Shield"), Shield],
        ].map(([k, label, Icon]: any) => (
          <button key={k} onClick={() => openPanel(k)}>
            <Icon />
            {label}
          </button>
        ))}
      </div>
      <h2>{tr("Панель браузера", "Browser toolbar")}</h2>
      <label>
        {tr("Адресная строка", "Address bar")}
        <select
          value={db.barShape}
          onChange={(e) => save({ barShape: +e.target.value })}
        >
          {[
            tr("Капсула", "Pill"),
            tr("Скруглённая", "Rounded"),
            tr("Прямая", "Square"),
          ].map((s, i) => (
            <option key={i} value={i}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label>
        {tr("Предпросмотр вкладки", "Tab preview")}
        <select
          value={db.tabPeek}
          onChange={(e) => save({ tabPeek: +e.target.value })}
        >
          {[0, 150, 300, 600].map((n) => (
            <option key={n} value={n}>
              {n ? n + " ms" : tr("Выкл.", "Off")}
            </option>
          ))}
        </select>
      </label>
      {(
        [
          [
            "compactURL",
            tr(
              "Скрыть дополнительные кнопки адресной строки",
              "Hide extra address bar actions",
            ),
          ],
          [
            "autoDomains",
            tr("Группировать вкладки по доменам", "Group tabs by domain"),
          ],
          [
            "homeTools",
            tr(
              "Быстрые действия на стартовой странице",
              "Start page shortcuts",
            ),
          ],
          [
            "foregroundMemory",
            tr(
              "Снижать расход памяти фоновых страниц",
              "Lower the memory target for background tabs",
            ),
          ],
          [
            "quietStart",
            tr("Быстрый запуск без заставки", "Skip startup animation"),
          ],
          [
            "downloadNotices",
            tr("Уведомления о загрузках", "Download notifications"),
          ],
          [
            "keepDownloads",
            tr("Хранить имена скачанных файлов", "Keep downloaded file names"),
          ],
        ] as const
      ).map(([k, label]) => (
        <label key={k}>
          {label}
          <input
            type="checkbox"
            checked={db[k]}
            onChange={() => save({ [k]: !db[k] })}
          />
        </label>
      ))}
      <div className="tools">
        <button onClick={() => openPanel("motion")}>
          <SlidersHorizontal />
          {tr("Анимации", "Motion")}
        </button>
        <button onClick={() => openPanel("custom")}>
          <AppWindow />
          {tr("Настроить", "Customize")}
        </button>
        <button onClick={() => openPanel("hub")}>
          VANTA Hub <ArrowUpRight />
        </button>
      </div>
    </div>
  );
}
export function Hosts({ db, save, tr }: Pick<Props, "db" | "save" | "tr">) {
  const [value, set] = useState(db.blockedHosts.join("\n")),
    [status, show] = useState("");
  return (
    <details className="hosts99">
      <summary>
        {tr("Мой список блокировки", "Custom blocklist")} ·{" "}
        {db.blockedHosts.length}
      </summary>
      <p>
        {tr(
          "До 256 доменов, включая поддомены. По одному в строке. Действует при включённом блокировщике, кроме сайтов-исключений.",
          "Enter up to 256 domains, one per line. Subdomains are included. Enable ad blocking to apply, except on allowed sites.",
        )}
      </p>
      <textarea
        aria-label="Domains"
        value={value}
        onChange={(e) => {
          set(e.target.value);
          show("");
        }}
        placeholder="ads.example.org"
      />
      <div className="tools">
        <button
          onClick={() => {
            try {
              const blockedHosts = customHosts(value);
              save({ blockedHosts });
              set(blockedHosts.join("\n"));
              show(tr("Сохранено", "Saved"));
            } catch {
              show(
                tr(
                  "Проверьте домены и лимит списка",
                  "Check domain names and the list limit",
                ),
              );
            }
          }}
        >
          {tr("Применить", "Apply")}
        </button>
        <small role="status">{status}</small>
      </div>
    </details>
  );
}
export function PdfReader({ tr, send }: Pick<Props, "tr" | "send">) {
  const [file, set] = useState<File | null>(null),
    [error, fail] = useState(false);
  function open(f?: File) {
    if (!f) return;
    const ok = f.size <= 12 * 1024 * 1024 && /\.pdf$/i.test(f.name);
    fail(!ok);
    set(ok ? f : null);
  }
  return (
    <div
      className="pdf99"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        open(e.dataTransfer.files[0]);
      }}
    >
      <div className="tools">
        <label>
          <FileText />
          {tr("Открыть PDF", "Open PDF")}
          <input
            type="file"
            accept=".pdf"
            onChange={(e) => open(e.target.files?.[0])}
          />
        </label>
        {file && (
          <button onClick={() => set(null)}>{tr("Закрыть", "Close")}</button>
        )}
      </div>
      {error && (
        <p role="alert">
          {tr("Выберите PDF до 12 МБ", "Choose a PDF up to 12 MB")}
        </p>
      )}
      {file ? (
        <QuickLook
          key={file.name + file.lastModified}
          {...{ file, tr, send }}
        />
      ) : (
        <div className="empty99">
          <BookOpen />
          <h2>{tr("Перетащите PDF сюда", "Drop a PDF here")}</h2>
          <p>
            {tr(
              "До 12 МБ. Документ обрабатывается локально.",
              "Up to 12 MB. Documents are rendered locally.",
            )}
          </p>
        </div>
      )}
    </div>
  );
}
export function Translate99({
  tr,
  tab,
  text,
  translate,
  create,
}: {
  tr: Tr;
  tab: Tab;
  text: string;
  translate: (s: string) => void;
  create: (s: string) => void;
}) {
  const [lang, set] = useState(tr("ru", "en"));
  function run(body: string) {
    const url = translation(tab.url, body, lang);
    if (url) {
      translate("");
      create(url);
    }
  }
  return (
    <div className="trans99">
      <label>
        <Languages />
        {tr("Язык перевода", "Translate to")}
        <select value={lang} onChange={(e) => set(e.target.value)}>
          {Object.entries({
            ru: "Русский",
            en: "English",
            de: "Deutsch",
            es: "Español",
            fr: "Français",
            it: "Italiano",
            pt: "Português",
            ja: "日本語",
            ko: "한국어",
            "zh-CN": "简体中文",
            tr: "Türkçe",
            pl: "Polski",
          }).map(([code, name]) => (
            <option value={code} key={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <p>
        {tr(
          "По нажатию Google Translate получит текст или полный адрес страницы. Приватные страницы и сайты с авторизацией могут не открыться.",
          "Clicking sends the text or the full page URL to Google Translate. Private or signed-in pages may be unavailable.",
        )}
      </p>
      <button className="primary" disabled={!tab.url} onClick={() => run("")}>
        <Globe />
        {tr("Перевести страницу", "Translate page")}
        <ArrowUpRight />
      </button>
      <textarea
        aria-label={tr("Текст", "Text")}
        placeholder={tr("Введите текст", "Enter text")}
        value={text}
        onChange={(e) => translate(e.target.value)}
        maxLength={1500}
      />
      <button disabled={!text.trim()} onClick={() => run(text)}>
        {tr("Перевести текст", "Translate text")} <ArrowUpRight />
      </button>
    </div>
  );
}
