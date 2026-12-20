import { getWmoDescriptor } from "@/config/wmo";
import { cn } from "@/lib/utils";

/**
 * Original ATMOS custom meteorological artwork.
 * Uses multi-layer precision vector geometry aligned with the ATMOS
 * observatory brand mark, zero third-party icon libraries.
 */
export function WeatherIcon({
  code,
  isDay = true,
  className,
  strokeWidth = 1.65,
  label,
}: {
  code: number | null | undefined;
  isDay?: boolean | null;
  className?: string;
  strokeWidth?: number;
  label?: string;
}) {
  const desc = getWmoDescriptor(code);
  const day = isDay !== false;
  const cls = cn("shrink-0 select-none", className);
  const a11y = label
    ? ({ role: "img", "aria-label": label } as const)
    : ({ "aria-hidden": true } as const);

  switch (desc.icon) {
    case "sun":
      return day ? (
        <svg viewBox="0 0 24 24" fill="none" className={cn(cls, "text-temp")} {...a11y}>
          <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1" opacity="0.22" />
          <circle
            cx="12"
            cy="12"
            r="4.3"
            fill="currentColor"
            fillOpacity="0.26"
            stroke="currentColor"
            strokeWidth={strokeWidth}
          />
          <path
            d="M12 2.6v2.1M12 19.3v2.1M2.6 12h2.1M19.3 12h2.1M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" className={cn(cls, "text-accent")} {...a11y}>
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1" opacity="0.2" />
          <path
            d="M18.6 14.5a7 7 0 0 1-9.1-9.1 7.4 7.4 0 1 0 9.1 9.1Z"
            fill="currentColor"
            fillOpacity="0.24"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <circle cx="16.8" cy="6.2" r="1.05" fill="currentColor" />
          <circle cx="19.2" cy="9.4" r="0.7" fill="currentColor" opacity="0.65" />
        </svg>
      );

    case "cloud-sun":
      return day ? (
        <svg viewBox="0 0 24 24" fill="none" className={cls} {...a11y}>
          <g className="text-temp">
            <circle
              cx="15.4"
              cy="8.6"
              r="3.2"
              fill="currentColor"
              fillOpacity="0.28"
              stroke="currentColor"
              strokeWidth={strokeWidth}
            />
            <path
              d="M15.4 3.1v1.4M20.9 8.6h-1.4M19.3 4.7l-1 1M11.5 4.7l1 1"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </g>
          <path
            d="M6.4 19.2h10.2a3.4 3.4 0 0 0 .45-6.77A4.9 4.9 0 0 0 7.6 11.1a3.4 3.4 0 0 0-1.2 8.1Z"
            className="text-ink-2"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" className={cls} {...a11y}>
          <path
            d="M19.6 10.6a4.4 4.4 0 0 1-5.6-5.6 4.7 4.7 0 1 0 5.6 5.6Z"
            className="text-accent"
            fill="currentColor"
            fillOpacity="0.24"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="M6.3 19.2h10.1a3.4 3.4 0 0 0 .4-6.77A4.9 4.9 0 0 0 7.5 11.2a3.4 3.4 0 0 0-1.2 8Z"
            className="text-ink-2"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        </svg>
      );

    case "cloudy":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cn(cls, "text-ink-2")} {...a11y}>
          <path
            d="M10.2 13.8h7.5a2.8 2.8 0 0 0 .35-5.57A4.1 4.1 0 0 0 10.3 7.2"
            fill="currentColor"
            fillOpacity="0.09"
            stroke="currentColor"
            strokeWidth={strokeWidth * 0.9}
            strokeLinecap="round"
            opacity="0.6"
          />
          <path
            d="M6.2 19h10.4a3.5 3.5 0 0 0 .45-6.97A4.9 4.9 0 0 0 7.6 10.8a3.5 3.5 0 0 0-1.4 8.2Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        </svg>
      );

    case "cloud-fog":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cn(cls, "text-ink-muted")} {...a11y}>
          <path
            d="M6.5 13.4h11a3.1 3.1 0 0 0 .4-6.17A4.4 4.4 0 0 0 9.4 6.2a3.1 3.1 0 0 0-2.9 7.2Z"
            fill="currentColor"
            fillOpacity="0.15"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="M4.2 16.5h15.6M6 19.6h12"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </svg>
      );

    case "cloud-drizzle":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cls} {...a11y}>
          <path
            d="M6.4 14.3h10.6a3.3 3.3 0 0 0 .42-6.58A4.8 4.8 0 0 0 8.2 6.5a3.4 3.4 0 0 0-1.8 7.8Z"
            className="text-ink-2"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <g className="text-rain" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round">
            <path d="M8.8 17.2l-.7 1.6M12.6 17.8l-.7 1.6M16.2 17.2l-.7 1.6" />
          </g>
        </svg>
      );

    case "cloud-rain":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cls} {...a11y}>
          <path
            d="M6.4 14h10.7a3.3 3.3 0 0 0 .42-6.58A4.8 4.8 0 0 0 8.2 6.2a3.4 3.4 0 0 0-1.8 7.8Z"
            className="text-ink-2"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <g className="text-rain" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round">
            <path d="M8.5 16.6l-1.2 3.5M12.6 16.6l-1.2 3.5M16.7 16.6l-1.2 3.5" />
          </g>
        </svg>
      );

    case "cloud-rain-wind":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cls} {...a11y}>
          <path
            d="M6.2 13.6h10.9a3.2 3.2 0 0 0 .4-6.38A4.7 4.7 0 0 0 8.3 6a3.3 3.3 0 0 0-2.1 7.6Z"
            className="text-ink-2"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <g className="text-rain" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round">
            <path d="M8.4 16.1l-2.3 4.3M12.4 16.1l-2.3 4.3M16.4 16.1l-2.3 4.3M19.8 16.2l-1.7 3.2" />
          </g>
        </svg>
      );

    case "snowflake":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cn(cls, "text-accent")} {...a11y}>
          <path
            d="M12 3.2v17.6M4.4 7.6l15.2 8.8M19.6 7.6L4.4 16.4"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          <path
            d="M9.8 5.2L12 7.2l2.2-2M9.8 18.8L12 16.8l2.2 2M5.7 10.6l2.4-.7-.5-2.5M18.3 13.4l-2.4.7.5 2.5"
            stroke="currentColor"
            strokeWidth={strokeWidth * 0.9}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.82"
          />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );

    case "cloud-lightning":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cls} {...a11y}>
          <path
            d="M6.2 14h10.9a3.3 3.3 0 0 0 .4-6.58A4.8 4.8 0 0 0 8.2 6.2a3.4 3.4 0 0 0-2 7.8Z"
            className="text-ink-2"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="M13 13.2L9.8 18h3.1l-1.5 3.6 4.7-5.5h-3.1l1.2-2.9Z"
            className="text-temp"
            fill="currentColor"
            fillOpacity="0.34"
            stroke="currentColor"
            strokeWidth={strokeWidth * 0.9}
            strokeLinejoin="round"
          />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cn(cls, "text-ink-2")} {...a11y}>
          <path
            d="M6.4 18.2h10.8a3.6 3.6 0 0 0 .45-7.17A5.1 5.1 0 0 0 7.7 9.6a3.6 3.6 0 0 0-1.3 8.6Z"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export const WEATHER_ICON_CATALOG_SAMPLES = [
  { id: "clear-day", label: "Nắng quang (WMO 0 · Day)", code: 0, isDay: true },
  { id: "clear-night", label: "Trời quang (WMO 0 · Night)", code: 0, isDay: false },
  { id: "partly-day", label: "Ít mây (WMO 2 · Day)", code: 2, isDay: true },
  { id: "partly-night", label: "Ít mây (WMO 2 · Night)", code: 2, isDay: false },
  { id: "overcast", label: "U ám (WMO 3)", code: 3, isDay: true },
  { id: "fog", label: "Sương mù (WMO 45)", code: 45, isDay: true },
  { id: "drizzle", label: "Mưa phùn (WMO 53)", code: 53, isDay: true },
  { id: "rain", label: "Mưa vừa (WMO 63)", code: 63, isDay: true },
  { id: "heavy-rain", label: "Mưa lớn (WMO 65)", code: 65, isDay: true },
  { id: "snow", label: "Tuyết rơi (WMO 73)", code: 73, isDay: true },
  { id: "thunderstorm", label: "Mưa giông (WMO 95)", code: 95, isDay: true },
  { id: "unknown", label: "Mặc định (Null)", code: null, isDay: true },
] as const;
