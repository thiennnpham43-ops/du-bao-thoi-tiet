"use client";

import {
  IconCheckCircle,
  IconClipboardCheck,
} from "@/components/icons/AtmosIcons";
import { useEffect, useMemo } from "react";
import {
  evaluateForecastAccuracy,
  loadForecastLog,
  recordForecastSnapshot,
} from "@/engines/verification";
import { useHistoryQuery } from "@/hooks/useWeatherData";
import type { MultiModelComparison } from "@/services/models-provider";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { LocationRef } from "@/types/weather";

function isoDaysAgo(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

export function ForecastVerificationPanel({
  location,
  comparison,
}: {
  location: LocationRef;
  comparison: MultiModelComparison | null;
}) {
  const locale = useAtmosStore((s) => s.locale);
  const units = useAtmosStore((s) => s.units);

  // Persist snapshot to localStorage as a pure external side effect
  useEffect(() => {
    if (!comparison) return;
    recordForecastSnapshot({
      locationKey: location.id,
      locationName: location.name,
      comparison,
    });
  }, [comparison, location.id, location.name]);

  const locSnapshots = useMemo(() => {
    if (!comparison) return [];
    const stored = loadForecastLog();
    const todayDate = comparison.models[0]?.daily[0]?.date;
    const base = stored.filter((s) => s.locationKey === location.id);
    if (todayDate && !base.some((s) => s.issuedDate === todayDate)) {
      return [
        {
          locationKey: location.id,
          locationName: location.name,
          issuedDate: todayDate,
          issuedAt: new Date().toISOString(),
          models: comparison.models.map((m) => ({
            id: m.id,
            label: m.label,
            daily: m.daily.slice(0, 5),
          })),
        },
        ...base,
      ];
    }
    return base;
  }, [comparison, location.id, location.name]);

  // Check if any logged snapshot has lead dates old enough for ERA5 reanalysis verification (~6 days lag)
  const oldestIssued = locSnapshots[locSnapshots.length - 1]?.issuedDate;
  const shouldFetchArchive =
    oldestIssued !== undefined && oldestIssued <= isoDaysAgo(7);

  const { data: archive } = useHistoryQuery(
    shouldFetchArchive ? location : null,
    oldestIssued ?? isoDaysAgo(30),
    isoDaysAgo(6)
  );

  const scores = useMemo(() => {
    if (!archive) return [];
    return evaluateForecastAccuracy({
      snapshots: locSnapshots,
      locationKey: location.id,
      observedDaily: archive.daily,
    }).filter((r) => r.samples > 0);
  }, [archive, locSnapshots, location.id]);

  if (locSnapshots.length === 0) return null;

  const latest = locSnapshots[0]!;
  const tUnit = units.temp === "f" ? "°F" : "°C";

  return (
    <section className="atmos-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconClipboardCheck className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold text-ink">
            {locale === "vi"
              ? `Nhật ký kiểm chứng độ chính xác mô hình — ${location.name}`
              : `Forecast verification log — ${location.name}`}
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-ok tabular-nums">
          <IconCheckCircle className="h-3.5 w-3.5" />
          {locSnapshots.length}{" "}
          {locale === "vi" ? "mốc đã lưu" : "snapshots logged"}
        </span>
      </div>

      {scores.length === 0 ? (
        <p className="mt-2 text-xs leading-relaxed text-ink-2">
          {locale === "vi"
            ? `Đã tự động lưu mốc dự báo của 6 mô hình ngày ${latest.issuedDate} tại trình duyệt (localStorage). Khi qua khoảng 7 ngày để dữ liệu tái phân tích ERA5 cập nhật, ATMOS sẽ tự tính sai số nhiệt (MAE) và tỷ lệ đoán đúng ngày mưa cho từng mô hình — không tự tạo điểm giả.`
            : `Logged 6-model forecast issued ${latest.issuedDate} locally. Once ~7 days pass for ERA5 reanalysis verification, ATMOS will compute real MAE and rain hit rate per model — never fabricating accuracy scores.`}
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto atmos-scroll">
          <table className="w-full min-w-[420px] text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-line text-ink-muted">
                <th className="py-1.5 pr-3 font-medium">
                  {locale === "vi" ? "Mô hình" : "Model"}
                </th>
                <th className="px-2 py-1.5 font-medium">
                  {locale === "vi" ? `Sai số Max (${tUnit})` : `Max MAE (${tUnit})`}
                </th>
                <th className="px-2 py-1.5 font-medium">
                  {locale === "vi" ? `Sai số Min (${tUnit})` : `Min MAE (${tUnit})`}
                </th>
                <th className="px-2 py-1.5 font-medium">
                  {locale === "vi" ? "Đoán đúng mưa" : "Rain hit rate"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {scores.map((row) => (
                <tr key={row.modelId}>
                  <td className="py-1.5 pr-3 font-medium text-ink">{row.label}</td>
                  <td className="px-2 py-1.5 font-mono text-ink">
                    {row.tempMaxMaeC !== null
                      ? (units.temp === "f" ? row.tempMaxMaeC * 1.8 : row.tempMaxMaeC).toFixed(2)
                      : "—"}
                  </td>
                  <td className="px-2 py-1.5 font-mono text-ink">
                    {row.tempMinMaeC !== null
                      ? (units.temp === "f" ? row.tempMinMaeC * 1.8 : row.tempMinMaeC).toFixed(2)
                      : "—"}
                  </td>
                  <td className="px-2 py-1.5 font-mono text-accent">
                    {row.rainTotal > 0 ? `${row.rainHits}/${row.rainTotal}` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
