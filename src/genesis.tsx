import React from "react";
import { Activity, RotateCcw } from "lucide-react";
import { summarize } from "./responsiveness";
import type { Tab } from "./ui";
import type { Tr } from "./eclipse";

export function Genesis({
  rows,
  tr,
  samples,
  reset,
}: {
  rows: Tab[];
  tr: Tr;
  samples: number[];
  reset: () => void;
}) {
  const summary = summarize(samples),
    ms = tr("мс", "ms"),
    peak = Math.max(2, ...samples);
  return (
    <div className="genesis9">
      <div className="ghead9">
        <Activity />
        <b>{tr("Отклик панели","Tab strip response")}</b>
        <button
          title={tr("Сбросить замеры", "Reset measurements")}
          disabled={!summary}
          onClick={reset}
        >
          <RotateCcw />
        </button>
      </div>
      <div className="gstats9">
        {[
          [
            tr("Медиана", "Median response"),
            summary ? summary.median.toFixed(1) + " " + ms : "—",
          ],
          [tr("Панель · p95","Strip · p95"), summary ? summary.tail.toFixed(1) + " " + ms : "—"],
          [
            tr("Загружено", "Loaded"),
            rows.filter((t) => t.url && !t.pending).length,
          ],
          [
            tr("В ожидании", "On standby"),
            rows.filter((t) => t.pending).length,
          ],
        ].map(([label, number]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{number}</strong>
          </div>
        ))}
      </div>
      <div className="gchart9" aria-hidden="true">
        {Array.from({ length: 32 }, (_, i) => {
          const v = samples[i - 32 + samples.length];
          return (
            <i
              key={i}
              style={{
                height:
                  v == null
                    ? 3
                    : Math.max(6, Math.round((v * 100) / peak)) + "%",
                opacity: v == null ? 0.23 : 1,
              }}
            />
          );
        })}
      </div>
      <p>
        {summary
          ? tr(
              "От выбора вкладки до обновления панели. До 32 последних замеров в этом пространстве. Загрузка сайта не учитывается.",
              "Time from tab selection to updating the tab strip. Up to 32 recent switches in this space. Excludes page loading.",
            )
          : tr(
              "Переключайтесь между вкладками, чтобы измерить отклик панели. Замеры хранятся только в памяти.",
              "Switch tabs to measure the response of the tab strip. Measurements stay in memory.",
            )}
      </p>
    </div>
  );
}
