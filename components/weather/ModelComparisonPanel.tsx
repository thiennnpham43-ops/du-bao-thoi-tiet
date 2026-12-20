"use client";

import { IconLayers, IconSigma } from "@/components/icons/AtmosIcons";
import { useEnsembleQuery, useMultiModelQuery } from "@/hooks/useWeatherData";
import {
  convertPrecip,
  convertTemp,
  formatPrecipUnit,
  formatTempUnit,
} from "@/lib/calculations/units";
import { formatLocalDateShort } from "@/lib/time/timezone";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { LocationRef } from "@/types/weather";

export function ModelComparisonPanel({ location }: { location: LocationRef }) {
  const locale = useAtmosStore((s) => s.locale);
  const units = useAtmosStore((s) => s.units);
  const { data, isLoading, isError } = useMultiModelQuery(location, 7);
  const { data: ensemble } = useEnsembleQuery(location, 10);

  if (isError) return null;

  const tUnit = formatTempUnit(units.temp);
  const pUnit = formatPrecipUnit(units.precip);
  const days = data?.models[0]?.daily.slice(0, 7) ?? [];

  const summary = data?.currentTempSummary;
  const spreadC = summary?.spread ?? null;
  const highDisagreement = spreadC !== null && spreadC >= 1.5;
  const modelCount = data?.models.length ?? 6;

  return (
    <section className="atmos-panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <IconLayers className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">
              {locale === "vi"
                ? `Đối chiếu ${modelCount} mô hình toàn cầu — ${location.name}`
                : `${modelCount}-model consensus — ${location.name}`}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">
            {locale === "vi"
              ? "So sánh trực tiếp ECMWF (Châu Âu), GFS (Mỹ), ICON (Đức), JMA (Nhật), GEM (Canada) và UKMO (Anh)."
              : "Compares ECMWF, GFS, ICON, JMA, GEM, and UKMO side-by-side to expose real spread and rain agreement."}
          </p>
        </div>

        {summary && summary.median !== null ? (
          <div className="rounded-xl border border-line bg-surface-2/60 px-3.5 py-2 text-right tabular-nums">
            <p className="text-[11px] text-ink-muted">
              {locale === "vi" ? "Trung vị hiện tại" : "Current median"}
            </p>
            <p className="text-lg font-semibold text-ink">
              {convertTemp(summary.median, units.temp)?.toFixed(1)}{tUnit}
              <span className="ml-2 font-mono text-xs font-normal text-ink-2">
                ({convertTemp(summary.min, units.temp)?.toFixed(1)}–
                {convertTemp(summary.max, units.temp)?.toFixed(1)}{tUnit})
              </span>
            </p>
          </div>
        ) : null}
      </div>

      {highDisagreement ? (
        <p className="mt-3 rounded-xl border border-temp/30 bg-temp/10 px-3.5 py-2 text-xs text-ink">
          {locale === "vi"
            ? `Lưu ý độ lệch nhiệt: Các mô hình đang chênh nhau ${spreadC !== null ? (units.temp === "f" ? (spreadC * 1.8).toFixed(1) : spreadC.toFixed(1)) : "—"}${tUnit} lúc này (thường gặp ở thung lũng miền Bắc khi nghịch nhiệt/mây biến đổi). Nên ưu tiên trung vị ${modelCount} mô hình thay vì chỉ một nguồn.`
            : `Spread alert: Global models diverge by ${spreadC !== null ? (units.temp === "f" ? (spreadC * 1.8).toFixed(1) : spreadC.toFixed(1)) : "—"}${tUnit}. Prefer the ${modelCount}-model median over a single model.`}
        </p>
      ) : null}

      {isLoading && !data ? (
        <div className="mt-4 h-28 animate-pulse rounded-xl bg-surface-2/70" />
      ) : data ? (
        <>
          {/* Current readings per model */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {data.models.map((m) => (
              <div key={m.id} className="atmos-panel-subtle p-3 tabular-nums">
                <div className="flex items-baseline justify-between gap-1">
                  <span className="truncate text-xs font-semibold text-ink">{m.label}</span>
                  <span className="shrink-0 font-mono text-[10px] text-ink-muted">{m.origin}</span>
                </div>
                <p className="mt-1.5 text-xl font-semibold text-ink">
                  {m.currentTemp !== null
                    ? `${convertTemp(m.currentTemp, units.temp)?.toFixed(1)}${tUnit}`
                    : "—"}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-2">
                  {locale === "vi" ? "Cảm nhận" : "Feels"}{" "}
                  {m.currentFeelsLike !== null
                    ? `${convertTemp(m.currentFeelsLike, units.temp)?.toFixed(0)}${tUnit}`
                    : "—"}{" "}
                  · {m.currentHumidity ?? "—"}%
                </p>
              </div>
            ))}
          </div>

          {/* 7-day rain agreement matrix */}
          <div className="mt-4 overflow-x-auto atmos-scroll">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-line text-ink-muted">
                  <th className="py-2 pr-3 font-medium">
                    {locale === "vi" ? "Ngày" : "Date"}
                  </th>
                  {data.models.map((m) => (
                    <th key={m.id} className="px-2 py-2 font-medium text-ink-2">
                      {m.label} ({pUnit})
                    </th>
                  ))}
                  <th className="py-2 pl-2 font-medium">
                    {locale === "vi" ? "Đồng thuận mưa" : "Rain agreement"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular-nums">
                {days.map((day, idx) => {
                  const vals = data.models
                    .map((m) => m.daily[idx]?.precipSum ?? null)
                    .filter((v): v is number => v !== null);
                  const wetCount = vals.filter((v) => v >= 0.5).length;
                  const heavyCount = vals.filter((v) => v >= 3.0).length;
                  const agreement =
                    vals.length === 0
                      ? "—"
                      : wetCount === 0
                      ? locale === "vi"
                        ? `${vals.length}/${vals.length} khô ráo`
                        : `${vals.length}/${vals.length} dry`
                      : heavyCount >= Math.ceil(vals.length / 2)
                      ? locale === "vi"
                        ? `${wetCount}/${vals.length} báo mưa (${heavyCount} vừa+)`
                        : `${wetCount}/${vals.length} wet (${heavyCount} mod+)`
                      : locale === "vi"
                      ? `${wetCount}/${vals.length} báo mưa nhẹ`
                      : `${wetCount}/${vals.length} light rain`;

                  return (
                    <tr key={day.date}>
                      <td className="py-2 pr-3 font-mono font-medium text-ink">
                        {formatLocalDateShort(day.date, locale)}
                      </td>
                      {data.models.map((m) => {
                        const mm = m.daily[idx]?.precipSum ?? null;
                        const wet = mm !== null && mm >= 0.5;
                        return (
                          <td
                            key={m.id}
                            className={`px-2 py-2 font-mono ${
                              mm !== null && mm >= 3
                                ? "font-semibold text-rain"
                                : wet
                                ? "text-temp"
                                : "text-ink-muted"
                            }`}
                          >
                            {mm !== null
                              ? convertPrecip(mm, units.precip)?.toFixed(
                                  units.precip === "in" ? 2 : 1
                                )
                              : "—"}
                          </td>
                        );
                      })}
                      <td className="py-2 pl-2 font-medium text-ink-2">
                        {agreement}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {/* Real 51-member ECMWF Ensemble probability table */}
      {ensemble && ensemble.daily.length > 0 ? (
        <div className="mt-5 border-t border-line pt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <IconSigma className="h-4 w-4 text-accent-2" />
              <h3 className="text-sm font-semibold text-ink">
                {locale === "vi"
                  ? `Tổ hợp xác suất ECMWF (${ensemble.memberCount} thành viên)`
                  : `ECMWF Ensemble (${ensemble.memberCount} members)`}
              </h3>
            </div>
            <span className="font-mono text-[10px] text-ink-muted">
              Open-Meteo Ensemble API · P10 / P50 / P90
            </span>
          </div>

          <div className="overflow-x-auto atmos-scroll">
            <table className="w-full min-w-[600px] text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-line text-ink-muted">
                  <th className="py-1.5 pr-3 font-medium">
                    {locale === "vi" ? "Ngày" : "Date"}
                  </th>
                  <th className="px-2 py-1.5 font-medium">
                    {locale === "vi" ? `Nhiệt cao P10–P90 (${tUnit})` : `Max P10–P90 (${tUnit})`}
                  </th>
                  <th className="px-2 py-1.5 font-medium">
                    {locale === "vi" ? `Thành viên ≥ 0.5mm` : `Members ≥ 0.5mm`}
                  </th>
                  <th className="px-2 py-1.5 font-medium">
                    {locale === "vi" ? `Thành viên ≥ 3mm` : `Members ≥ 3mm`}
                  </th>
                  <th className="py-1.5 pl-2 font-medium">
                    {locale === "vi" ? `Trung vị / P90 mưa (${pUnit})` : `Median / P90 rain (${pUnit})`}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ensemble.daily.slice(0, 7).map((d) => (
                  <tr key={d.date}>
                    <td className="py-1.5 pr-3 font-mono font-medium text-ink">
                      {formatLocalDateShort(d.date, locale)}
                    </td>
                    <td className="px-2 py-1.5 font-mono text-ink-2">
                      {d.tempMaxP10 !== null && d.tempMaxP90 !== null
                        ? `${convertTemp(d.tempMaxP10, units.temp)?.toFixed(0)}–${convertTemp(d.tempMaxP90, units.temp)?.toFixed(0)}${tUnit}`
                        : "—"}
                      {d.tempMaxP50 !== null ? (
                        <span className="ml-1.5 text-ink">
                          (P50 {convertTemp(d.tempMaxP50, units.temp)?.toFixed(1)})
                        </span>
                      ) : null}
                    </td>
                    <td
                      className={`px-2 py-1.5 font-mono ${
                        (d.rainProbGe05Pct ?? 0) >= 60 ? "font-semibold text-rain" : "text-ink-2"
                      }`}
                    >
                      {d.rainMembersGe05}/{d.memberCount} ({d.rainProbGe05Pct ?? 0}%)
                    </td>
                    <td
                      className={`px-2 py-1.5 font-mono ${
                        (d.rainProbGe30Pct ?? 0) >= 50 ? "font-semibold text-crit" : "text-ink-muted"
                      }`}
                    >
                      {d.rainMembersGe30}/{d.memberCount} ({d.rainProbGe30Pct ?? 0}%)
                    </td>
                    <td className="py-1.5 pl-2 font-mono text-ink-2">
                      {d.precipMedianMm !== null
                        ? convertPrecip(d.precipMedianMm, units.precip)?.toFixed(
                            units.precip === "in" ? 2 : 1
                          )
                        : "—"}{" "}
                      /{" "}
                      {d.precipP90Mm !== null
                        ? convertPrecip(d.precipP90Mm, units.precip)?.toFixed(
                            units.precip === "in" ? 2 : 1
                          )
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </section>
  );
}
