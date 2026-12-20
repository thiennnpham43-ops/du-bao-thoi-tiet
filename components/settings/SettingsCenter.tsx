"use client";

import * as Switch from "@radix-ui/react-switch";
import { useState } from "react";
import {
  IconBellRing,
  IconChevronDown,
  IconReset,
  IconTrash,
} from "@/components/icons/AtmosIcons";
import { LocationSearch } from "@/components/layout/LocationSearch";
import { triggerTestBrowserNotification } from "@/hooks/useAlertNotifier";
import { useGraphicsDiagnostics } from "@/hooks/useGraphicsController";
import type { GlassDropsMode } from "@/engines/weather-scene/glassDrops";
import {
  convertTemp,
  convertWind,
  formatTempUnit,
  formatWindUnit,
} from "@/lib/calculations/units";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type {
  AnimationMode,
  Locale,
  PrecipUnit,
  PressureUnit,
  TempUnit,
  ThemePreference,
  VisibilityUnit,
  WindUnit,
} from "@/types/weather";
import { cn } from "@/lib/utils";

function SegmentedRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <span className="text-sm text-ink">{label}</span>
      <div className="inline-flex flex-wrap rounded-xl border border-line bg-surface-2/60 p-1">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              value === opt.value
                ? "bg-surface text-accent shadow-xs"
                : "text-ink-muted hover:text-ink"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onCheckedChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (val: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <p className="text-sm text-ink">{label}</p>
        {description ? (
          <p className="mt-0.5 text-xs text-ink-muted">{description}</p>
        ) : null}
      </div>
      <Switch.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative h-6 w-11 shrink-0 cursor-pointer rounded-full border border-line-strong bg-surface-2 transition-colors data-[state=checked]:border-accent data-[state=checked]:bg-accent"
      >
        <Switch.Thumb className="block h-4 w-4 translate-x-1 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-6" />
      </Switch.Root>
    </div>
  );
}

export function SettingsCenter() {
  const s = useAtmosStore();
  const diag = useGraphicsDiagnostics();
  const vi = s.locale === "vi";
  const [resetNotice, setResetNotice] = useState(false);
  const [notifMsg, setNotifMsg] = useState<string | null>(null);

  const handleEnableNotifications = async (enabled: boolean) => {
    if (!enabled) {
      s.setBrowserAlertsEnabled(false);
      setNotifMsg(null);
      return;
    }
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotifMsg(
        vi
          ? "Trình duyệt này chưa hỗ trợ Web Notification."
          : "Web Notifications are not supported in this browser."
      );
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      s.setBrowserAlertsEnabled(true);
      setNotifMsg(
        vi
          ? "Đã bật thông báo trình duyệt khi mở ATMOS."
          : "Browser notifications enabled while ATMOS is open."
      );
    } else {
      s.setBrowserAlertsEnabled(false);
      setNotifMsg(
        vi
          ? "Quyền thông báo bị từ chối trong trình duyệt."
          : "Notification permission was denied."
      );
    }
  };

  const handleTestNotification = () => {
    const res = triggerTestBrowserNotification(
      `ATMOS · ${s.currentLocation.name}`,
      vi
        ? "Thông báo thử nghiệm hoạt động bình thường."
        : "Test weather alert delivered successfully."
    );
    if (res === "sent") {
      setNotifMsg(vi ? "Đã gửi thông báo thử." : "Test notification sent.");
    } else if (res === "denied") {
      setNotifMsg(
        vi
          ? "Hãy bật quyền thông báo trình duyệt trước khi gửi thử."
          : "Enable browser notification permission first."
      );
    } else {
      setNotifMsg(
        vi
          ? "Trình duyệt không hỗ trợ Web Notification."
          : "Notifications unsupported in this browser."
      );
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {vi ? "Cài đặt hệ thống" : "Settings"}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            {vi
              ? "Mọi tùy chọn được lưu cục bộ trên trình duyệt của bạn và tự động khôi phục khi tải lại trang."
              : "All preferences persist locally in your browser and restore automatically on reload."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            s.resetAllSettings();
            setResetNotice(true);
            setTimeout(() => setResetNotice(false), 2500);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink-2 hover:text-ink"
        >
          <IconReset className="h-3.5 w-3.5" />
          <span>{vi ? "Khôi phục mặc định" : "Reset defaults"}</span>
        </button>
      </div>

      {resetNotice ? (
        <p className="rounded-xl border border-ok/30 bg-ok/10 px-3.5 py-2 text-xs text-ok">
          {vi ? "Đã đặt lại các cài đặt về mặc định." : "Settings have been reset to defaults."}
        </p>
      ) : null}

      {/* Appearance & Language */}
      <section className="atmos-panel divide-y divide-line p-5">
        <h2 className="pb-2 text-base font-semibold text-ink">
          {vi ? "Giao diện & ngôn ngữ" : "Appearance & language"}
        </h2>
        <SegmentedRow<ThemePreference>
          label={vi ? "Chủ đề màu" : "Theme"}
          value={s.theme}
          onChange={s.setTheme}
          options={[
            { value: "dark", label: vi ? "Tối" : "Dark" },
            { value: "light", label: vi ? "Sáng" : "Light" },
            { value: "system", label: vi ? "Hệ thống" : "System" },
          ]}
        />
        <SegmentedRow<Locale>
          label={vi ? "Ngôn ngữ" : "Language"}
          value={s.locale}
          onChange={s.setLocale}
          options={[
            { value: "vi", label: "Tiếng Việt" },
            { value: "en", label: "English" },
          ]}
        />
        <ToggleRow
          label={vi ? "Ưu tiên trung vị 6 mô hình trên Hero" : "Prefer 6-model median on Hero"}
          description={
            vi
              ? "Hiển thị trung vị của ECMWF, GFS, ICON, JMA, GEM và UKMO thay vì chỉ một nguồn ECMWF duy nhất."
              : "Shows the median across ECMWF, GFS, ICON, JMA, GEM, and UKMO instead of single ECMWF best_match."
          }
          checked={s.preferModelMedian}
          onCheckedChange={s.setPreferModelMedian}
        />
        <ToggleRow
          label={vi ? "Sắc thái theo thời tiết" : "Dynamic weather tint"}
          description={
            vi
              ? "Điều chỉnh nhẹ ánh sắc nền theo điều kiện bầu trời nhưng vẫn giữ độ tương phản chuẩn."
              : "Gently shifts subtle background tint based on sky conditions while maintaining contrast."
          }
          checked={s.dynamicWeatherTheme}
          onCheckedChange={s.setDynamicWeatherTheme}
        />
      </section>

      {/* Units */}
      <section className="atmos-panel divide-y divide-line p-5">
        <h2 className="pb-2 text-base font-semibold text-ink">
          {vi ? "Đơn vị đo" : "Units"}
        </h2>
        <SegmentedRow<TempUnit>
          label={vi ? "Nhiệt độ" : "Temperature"}
          value={s.units.temp}
          onChange={(temp) => s.updateUnits({ temp })}
          options={[
            { value: "c", label: "°C (Celsius)" },
            { value: "f", label: "°F (Fahrenheit)" },
          ]}
        />
        <SegmentedRow<WindUnit>
          label={vi ? "Tốc độ gió" : "Wind speed"}
          value={s.units.wind}
          onChange={(wind) => s.updateUnits({ wind })}
          options={[
            { value: "kmh", label: "km/h" },
            { value: "ms", label: "m/s" },
            { value: "mph", label: "mph" },
          ]}
        />
        <SegmentedRow<PrecipUnit>
          label={vi ? "Lượng mưa" : "Precipitation"}
          value={s.units.precip}
          onChange={(precip) => s.updateUnits({ precip })}
          options={[
            { value: "mm", label: "mm" },
            { value: "in", label: "inch" },
          ]}
        />
        <SegmentedRow<PressureUnit>
          label={vi ? "Áp suất" : "Pressure"}
          value={s.units.pressure}
          onChange={(pressure) => s.updateUnits({ pressure })}
          options={[
            { value: "hpa", label: "hPa" },
            { value: "inhg", label: "inHg" },
          ]}
        />
        <SegmentedRow<VisibilityUnit>
          label={vi ? "Tầm nhìn" : "Visibility"}
          value={s.units.visibility}
          onChange={(visibility) => s.updateUnits({ visibility })}
          options={[
            { value: "km", label: "km" },
            { value: "mi", label: "mi" },
          ]}
        />
      </section>

      {/* Graphics (MAX AUTO) & Motion */}
      <section className="atmos-panel divide-y divide-line p-5">
        <h2 className="pb-2 text-base font-semibold text-ink">
          {vi ? "Đồ họa 3D tự động & chuyển động" : "Automatic 3D graphics & motion"}
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            <p className="text-sm font-medium text-ink">
              {vi ? "Chất lượng đồ họa 3D" : "3D graphics quality"}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {vi
                ? "MAX AUTO — tự khởi chạy ở mức cao nhất thiết bị hỗ trợ và tự hạ/nâng mượt theo khung hình thực tế mà không cần chỉnh tay."
                : "MAX AUTO — starts at the highest profile your device supports and adapts automatically from live frame times."}
            </p>
          </div>
          <span
            data-testid="max-auto-badge"
            className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent-soft px-3 py-1 font-mono text-xs font-medium text-accent"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            <span>MAX AUTO · {diag.currentProfile}</span>
          </span>
        </div>

        <SegmentedRow<AnimationMode>
          label={vi ? "Mức độ chuyển động" : "Animation level"}
          value={s.animationMode}
          onChange={s.setAnimationMode}
          options={[
            { value: "full", label: vi ? "Đầy đủ" : "Full" },
            { value: "reduced", label: vi ? "Giảm nhẹ" : "Reduced" },
            { value: "off", label: vi ? "Tắt" : "Off" },
          ]}
        />
        <SegmentedRow<GlassDropsMode>
          label={vi ? "Giọt nước trên kính (kiểu iOS)" : "Glass water droplets"}
          value={s.glassDropsMode}
          onChange={s.setGlassDropsMode}
          options={[
            { value: "auto", label: vi ? "Theo mưa thật" : "Auto (rain)" },
            { value: "on", label: vi ? "Luôn bật thử" : "Always on" },
            { value: "off", label: vi ? "Tắt" : "Off" },
          ]}
        />
        <ToggleRow
          label={vi ? "Hiệu ứng chớp sáng khi có dông" : "Thunderstorm lightning flash"}
          description={
            vi
              ? "Tự động tắt khi bạn bật prefers-reduced-motion ở hệ điều hành."
              : "Automatically disabled when system prefers-reduced-motion is enabled."
          }
          checked={s.lightningEnabled}
          onCheckedChange={s.setLightningEnabled}
        />

        {/* Optional Developer Diagnostics (collapsed by default — never required for ordinary users) */}
        <details className="group pt-3" data-testid="graphics-diagnostics">
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg py-1.5 text-xs font-medium text-ink-muted hover:text-ink">
            <span>
              {vi
                ? "Chẩn đoán đồ họa (Developer Diagnostics)"
                : "Developer graphics diagnostics"}
            </span>
            <IconChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface-2/45 p-3 font-mono text-[11px] text-ink-2 sm:grid-cols-3">
            <div>
              <span className="block text-[10px] text-ink-muted">Active / Initial</span>
              <span className="text-ink">
                {diag.currentProfile} / {diag.initialProfile}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-ink-muted">Live FPS / Frame</span>
              <span className="text-ink tabular-nums">
                {diag.avgFps !== null ? `${diag.avgFps} FPS (${diag.avgFrameMs} ms)` : "Idle / probing"}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-ink-muted">Active Scenes</span>
              <span className="text-ink tabular-nums">
                {diag.activeSceneCount} · {diag.tabVisible ? "Visible" : "Paused"}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-ink-muted">WebGL 2 / WebGPU</span>
              <span className="text-ink">
                {diag.capabilities.webgl2Available ? "GL2 OK" : "No GL2"} ·{" "}
                {diag.capabilities.webgpuAvailable ? "WebGPU Ready" : "No WebGPU"}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-ink-muted">Max Texture / DPR</span>
              <span className="text-ink tabular-nums">
                {diag.capabilities.maxTextureSize || "—"}px · {diag.capabilities.devicePixelRatio.toFixed(2)}×
              </span>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <span className="block text-[10px] text-ink-muted">Renderer</span>
              <span className="block break-words text-ink">
                {diag.capabilities.rendererName}
              </span>
            </div>
            {diag.degradationReason ? (
              <div className="col-span-2 sm:col-span-3 text-amber-300">
                Reason: {diag.degradationReason}
              </div>
            ) : null}
          </div>
        </details>
      </section>

      {/* Locations */}
      <section className="atmos-panel space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">
            {vi ? "Địa điểm mặc định & yêu thích" : "Default & saved locations"}
          </h2>
          <LocationSearch
            compact
            onSelect={(loc) => s.setDefaultLocation(loc)}
            className="w-full sm:w-64"
            placeholder={vi ? "Đặt thành phố mặc định..." : "Set default city..."}
          />
        </div>

        <div className="divide-y divide-line">
          {s.savedLocations.map((loc) => {
            const isDefault = loc.id === s.defaultLocationId;
            return (
              <div key={loc.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div>
                  <span className="font-medium text-ink">{loc.name}</span>
                  {loc.country ? (
                    <span className="ml-2 text-xs text-ink-muted">{loc.country}</span>
                  ) : null}
                  {isDefault ? (
                    <span className="ml-2 rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent">
                      {vi ? "Mặc định" : "Default"}
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  {!isDefault ? (
                    <button
                      type="button"
                      onClick={() => s.setDefaultLocation(loc)}
                      className="text-xs font-medium text-accent hover:underline"
                    >
                      {vi ? "Đặt mặc định" : "Make default"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => s.removeSavedLocation(loc.id)}
                    aria-label={`Remove ${loc.name}`}
                    className="rounded p-1 text-ink-muted hover:text-crit"
                  >
                    <IconTrash className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Proactive Browser Notifications */}
      <section className="atmos-panel space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink">
              {vi ? "Thông báo chủ động" : "Proactive alerts"}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {vi
                ? "Báo ngay khi trình duyệt mở và gặp cảnh báo vượt ngưỡng (chống lặp 3 giờ/cảnh báo). Push nền Telegram/Cron cần cấu hình env trên Vercel."
                : "Fires deduplicated browser alerts (3h cooldown) when thresholds trigger. Background Telegram/Cron push requires server env keys."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleTestNotification}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 px-3 py-1.5 text-xs font-medium text-ink hover:border-accent hover:text-accent"
          >
            <IconBellRing className="h-3.5 w-3.5" />
            <span>{vi ? "Gửi thử thông báo" : "Test alert"}</span>
          </button>
        </div>

        <ToggleRow
          label={vi ? "Bật thông báo trình duyệt" : "Enable browser notifications"}
          description={
            vi
              ? "Dùng Web Notification API trực tiếp trên thiết bị của bạn."
              : "Uses the browser Web Notification API directly on this device."
          }
          checked={s.browserAlertsEnabled}
          onCheckedChange={(v) => void handleEnableNotifications(v)}
        />
        {notifMsg ? (
          <p className="rounded-lg border border-line bg-surface-2/60 px-3 py-2 text-xs text-ink-2">
            {notifMsg}
          </p>
        ) : null}
      </section>

      {/* Alert Thresholds */}
      <section className="atmos-panel space-y-4 p-5">
        <div>
          <h2 className="text-base font-semibold text-ink">
            {vi ? "Ngưỡng cảnh báo tự động" : "Alert thresholds"}
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {vi
              ? "Bộ phân tích ATMOS Intelligence dùng trực tiếp các ngưỡng này để tạo nhận định và thông báo."
              : "ATMOS Intelligence evaluates live weather against these thresholds."}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5 text-xs">
            <span className="flex justify-between text-ink-2">
              <span>{vi ? "Xác suất mưa 3h (%)" : "3h rain probability (%)"}</span>
              <span className="font-mono text-ink tabular-nums">
                {s.thresholds.rainProbability}%
              </span>
            </span>
            <input
              type="range"
              min={20}
              max={95}
              step={5}
              value={s.thresholds.rainProbability}
              onChange={(e) =>
                s.updateThresholds({ rainProbability: Number(e.target.value) })
              }
              className="w-full accent-[var(--atmos-accent)]"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="flex justify-between text-ink-2">
              <span>{vi ? "Nhiệt độ cao" : "High temperature"}</span>
              <span className="font-mono text-ink tabular-nums">
                {convertTemp(s.thresholds.highTemperatureC, s.units.temp)?.toFixed(0)}
                {formatTempUnit(s.units.temp)}
              </span>
            </span>
            <input
              type="range"
              min={26}
              max={44}
              step={1}
              value={s.thresholds.highTemperatureC}
              onChange={(e) =>
                s.updateThresholds({ highTemperatureC: Number(e.target.value) })
              }
              className="w-full accent-[var(--atmos-accent)]"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="flex justify-between text-ink-2">
              <span>{vi ? "Chỉ số UV" : "UV index"}</span>
              <span className="font-mono text-ink tabular-nums">{s.thresholds.uvIndex}</span>
            </span>
            <input
              type="range"
              min={3}
              max={11}
              step={1}
              value={s.thresholds.uvIndex}
              onChange={(e) => s.updateThresholds({ uvIndex: Number(e.target.value) })}
              className="w-full accent-[var(--atmos-accent)]"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="flex justify-between text-ink-2">
              <span>US AQI</span>
              <span className="font-mono text-ink tabular-nums">{s.thresholds.usAqi}</span>
            </span>
            <input
              type="range"
              min={50}
              max={200}
              step={10}
              value={s.thresholds.usAqi}
              onChange={(e) => s.updateThresholds({ usAqi: Number(e.target.value) })}
              className="w-full accent-[var(--atmos-accent)]"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="flex justify-between text-ink-2">
              <span>{vi ? "Gió giật" : "Wind gusts"}</span>
              <span className="font-mono text-ink tabular-nums">
                {convertWind(s.thresholds.windGustKmh, s.units.wind)?.toFixed(
                  s.units.wind === "ms" ? 1 : 0
                )}{" "}
                {formatWindUnit(s.units.wind)}
              </span>
            </span>
            <input
              type="range"
              min={20}
              max={90}
              step={5}
              value={s.thresholds.windGustKmh}
              onChange={(e) =>
                s.updateThresholds({ windGustKmh: Number(e.target.value) })
              }
              className="w-full accent-[var(--atmos-accent)]"
            />
          </label>
        </div>
      </section>
    </div>
  );
}
