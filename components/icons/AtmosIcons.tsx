import type { ComponentType, SVGProps } from "react";
import { cn } from "@/lib/utils";

export interface AtmosIconProps
  extends Omit<SVGProps<SVGSVGElement>, "width" | "height" | "strokeWidth"> {
  size?: number | string;
  strokeWidth?: number;
  label?: string;
  animated?: boolean;
}

function SvgBase({
  size,
  strokeWidth = 1.65,
  className,
  label,
  animated,
  children,
  ...rest
}: AtmosIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(
        "shrink-0 select-none",
        animated && "transition-transform duration-300",
        className
      )}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      {...rest}
    >
      {children}
    </svg>
  );
}

/* ==========================================================================
   NAVIGATION & STRUCTURE
   ========================================================================== */

export function IconOverview(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <circle cx="15.5" cy="8.5" r="3" fill="currentColor" fillOpacity="0.14" />
      <path d="M15.5 3.2v1.3M20.8 8.5h-1.3M19.2 4.8l-.9.9" opacity="0.7" />
      <path
        d="M6.8 18.8h9.7a3.5 3.5 0 0 0 .4-6.98A4.8 4.8 0 0 0 7.6 10.6a3.4 3.4 0 0 0-.8 8.2Z"
        fill="currentColor"
        fillOpacity="0.08"
      />
      <path d="M4.5 21h15" opacity="0.32" />
    </SvgBase>
  );
}

export function IconForecast(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M3.5 18.5h17" opacity="0.32" />
      <path d="M3.8 14.8l4.1-4.3 3.7 2.8 4.5-6.2 4.1 2.9" />
      <circle cx="7.9" cy="10.5" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="16.1" cy="7.1" r="1.4" fill="currentColor" stroke="none" />
    </SvgBase>
  );
}

export function IconAir(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M3.5 8.8h10.8a2.3 2.3 0 1 0-2.1-3.2" />
      <path d="M3.5 13h14.7a2.4 2.4 0 1 1-2.2 3.3" />
      <path d="M3.5 17.2h7.6a1.9 1.9 0 1 1-1.7 2.7" opacity="0.75" />
    </SvgBase>
  );
}

export function IconRadar(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <circle cx="12" cy="12" r="9" opacity="0.32" />
      <circle cx="12" cy="12" r="5.2" opacity="0.58" />
      <path d="M12 12l6.2-5.4" />
      <path
        d="M12 12L18.2 6.6A9 9 0 0 1 21 12Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="none"
      />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </SvgBase>
  );
}

export function IconGlobe(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.06" />
      <ellipse cx="12" cy="12" rx="4.2" ry="9" opacity="0.72" />
      <path d="M3.6 9.3h16.8M3.6 14.7h16.8" opacity="0.48" />
      <circle cx="16.2" cy="8.1" r="1.2" fill="currentColor" stroke="none" />
    </SvgBase>
  );
}

export function IconMap(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M3.5 6.4l5.3-2.1 6.4 2.4 5.3-2.2v13.1l-5.3 2.2-6.4-2.4-5.3 2.1V6.4Z"
        fill="currentColor"
        fillOpacity="0.07"
      />
      <path d="M8.8 4.3v13.1M15.2 6.7v13.1" opacity="0.5" />
    </SvgBase>
  );
}

export function IconAstronomy(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M12 3.2l1.6 4.7 4.7 1.6-4.7 1.6L12 15.8l-1.6-4.7-4.7-1.6 4.7-1.6L12 3.2Z"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path d="M18.2 15.2l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2Z" />
      <circle cx="6" cy="17.8" r="1.15" fill="currentColor" stroke="none" opacity="0.75" />
    </SvgBase>
  );
}

export function IconCompare(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M4 8.2h14.5M15.2 5l3.3 3.2-3.3 3.2" />
      <path d="M20 15.8H5.5M8.8 12.6L5.5 15.8 8.8 19" opacity="0.78" />
    </SvgBase>
  );
}

export function IconHistory(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M4.2 12a7.8 7.8 0 1 0 2.3-5.5L4 9" />
      <path d="M4 4.8V9h4.2" />
      <path d="M12 7.8V12l3.1 1.9" />
    </SvgBase>
  );
}

export function IconSettings(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <circle cx="12" cy="12" r="3.2" fill="currentColor" fillOpacity="0.12" />
      <path d="M12 3.4v2M12 18.6v2M3.4 12h2M18.6 12h2M5.9 5.9l1.4 1.4M16.7 16.7l1.4 1.4M18.1 5.9l-1.4 1.4M7.3 16.7l-1.4 1.4" />
      <circle cx="12" cy="12" r="6.6" opacity="0.34" />
    </SvgBase>
  );
}

export function IconMenu(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M4 7.2h16M4 12h12.5M4 16.8h16" />
    </SvgBase>
  );
}

export function IconSidebarClose(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.6" fill="currentColor" fillOpacity="0.06" />
      <path d="M9.4 4.5v15" opacity="0.55" />
      <path d="M15.4 9.5L12.8 12l2.6 2.5" />
    </SvgBase>
  );
}

export function IconSidebarOpen(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.6" fill="currentColor" fillOpacity="0.06" />
      <path d="M9.4 4.5v15" opacity="0.55" />
      <path d="M13 9.5L15.6 12 13 14.5" />
    </SvgBase>
  );
}

export function IconLayoutGrid(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <rect x="4" y="4" width="6.7" height="6.7" rx="1.6" fill="currentColor" fillOpacity="0.1" />
      <rect x="13.3" y="4" width="6.7" height="6.7" rx="1.6" />
      <rect x="4" y="13.3" width="6.7" height="6.7" rx="1.6" />
      <rect x="13.3" y="13.3" width="6.7" height="6.7" rx="1.6" fill="currentColor" fillOpacity="0.1" />
    </SvgBase>
  );
}

export function IconLayers(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M12 4.2l8.2 4.3-8.2 4.3-8.2-4.3L12 4.2Z" fill="currentColor" fillOpacity="0.12" />
      <path d="M3.8 12.6l8.2 4.2 8.2-4.2" opacity="0.78" />
      <path d="M3.8 16.4l8.2 4.2 8.2-4.2" opacity="0.48" />
    </SvgBase>
  );
}

export function IconSliders(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M4 7h4.5M12.5 7H20M4 12h10M18 12h2M4 17h2.5M10.5 17H20" />
      <circle cx="10.5" cy="7" r="1.8" fill="currentColor" fillOpacity="0.15" />
      <circle cx="16" cy="12" r="1.8" fill="currentColor" fillOpacity="0.15" />
      <circle cx="8.5" cy="17" r="1.8" fill="currentColor" fillOpacity="0.15" />
    </SvgBase>
  );
}

export function IconCompass(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <circle cx="12" cy="12" r="8.8" fill="currentColor" fillOpacity="0.06" />
      <path
        d="M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </SvgBase>
  );
}

/* ==========================================================================
   ACTIONS & CONTROLS
   ========================================================================== */

export function IconSearch(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <circle cx="10.7" cy="10.7" r="6.4" fill="currentColor" fillOpacity="0.06" />
      <path d="M15.4 15.4l4.8 4.8" />
    </SvgBase>
  );
}

export function IconClose(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M6.2 6.2l11.6 11.6M17.8 6.2L6.2 17.8" />
    </SvgBase>
  );
}

export function IconPlus(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M12 5.2v13.6M5.2 12h13.6" />
    </SvgBase>
  );
}

export function IconCheck(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M5.2 12.6l4.4 4.4 9.2-9.8" />
    </SvgBase>
  );
}

export function IconCheckCircle(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <circle cx="12" cy="12" r="8.8" fill="currentColor" fillOpacity="0.1" />
      <path d="M8.3 12.4l2.5 2.6 5-5.4" />
    </SvgBase>
  );
}

export function IconRefresh(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M19.5 11.5a7.5 7.5 0 0 0-13.2-4.4L4.5 9" />
      <path d="M4.5 4.8V9h4.2" />
      <path d="M4.5 12.5a7.5 7.5 0 0 0 13.2 4.4l1.8-1.9" opacity="0.72" />
      <path d="M19.5 19.2V15h-4.2" opacity="0.72" />
    </SvgBase>
  );
}

export function IconReset(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M4.6 9.5h4.2V5.3" />
      <path d="M5.1 9.5a7.5 7.5 0 1 1-.6 4.7" />
    </SvgBase>
  );
}

export function IconPlay(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M7.8 5.6l10.6 6.4-10.6 6.4V5.6Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
    </SvgBase>
  );
}

export function IconPause(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <rect x="6.5" y="5.5" width="3.8" height="13" rx="1.2" fill="currentColor" fillOpacity="0.18" />
      <rect x="13.7" y="5.5" width="3.8" height="13" rx="1.2" fill="currentColor" fillOpacity="0.18" />
    </SvgBase>
  );
}

export function IconTrash(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M4.5 7h15" />
      <path d="M9.4 7V5.3a1.3 1.3 0 0 1 1.3-1.3h2.6a1.3 1.3 0 0 1 1.3 1.3V7" />
      <path
        d="M6.8 7l.8 11.4a1.8 1.8 0 0 0 1.8 1.6h5.2a1.8 1.8 0 0 0 1.8-1.6L17.2 7"
        fill="currentColor"
        fillOpacity="0.06"
      />
      <path d="M10.2 11v5.2M13.8 11v5.2" opacity="0.6" />
    </SvgBase>
  );
}

export function IconBookmark(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M6.8 4.4h10.4a1.2 1.2 0 0 1 1.2 1.2v14.2L12 16l-6.4 3.8V5.6a1.2 1.2 0 0 1 1.2-1.2Z"
        fill="currentColor"
        fillOpacity="0.06"
      />
    </SvgBase>
  );
}

export function IconBookmarkFilled(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M6.8 4.4h10.4a1.2 1.2 0 0 1 1.2 1.2v14.2L12 16l-6.4 3.8V5.6a1.2 1.2 0 0 1 1.2-1.2Z"
        fill="currentColor"
        fillOpacity="0.2"
      />
      <path d="M9.5 10.5l1.8 1.8 3.5-3.6" />
    </SvgBase>
  );
}

export function IconEye(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M2.8 12s3.5-6 9.2-6 9.2 6 9.2 6-3.5 6-9.2 6-9.2-6-9.2-6Z"
        fill="currentColor"
        fillOpacity="0.06"
      />
      <circle cx="12" cy="12" r="2.7" fill="currentColor" fillOpacity="0.18" />
    </SvgBase>
  );
}

export function IconEyeOff(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M10 6.3a9.2 9.2 0 0 1 2-.3c5.7 0 9.2 6 9.2 6a15 15 0 0 1-3.1 3.7" />
      <path d="M14.1 17.7a9.4 9.4 0 0 1-2.1.3c-5.7 0-9.2-6-9.2-6a15 15 0 0 1 3.8-4.2" />
      <path d="M4.2 4.2l15.6 15.6" />
    </SvgBase>
  );
}

export function IconLoader({ className, ...props }: AtmosIconProps) {
  return (
    <SvgBase className={cn("animate-spin", className)} {...props}>
      <circle cx="12" cy="12" r="8.2" opacity="0.22" />
      <path d="M12 3.8a8.2 8.2 0 0 1 8.2 8.2" />
    </SvgBase>
  );
}

export function IconBell(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M6.6 15.6V11a5.4 5.4 0 1 1 10.8 0v4.6l1.6 1.8H5l1.6-1.8Z"
        fill="currentColor"
        fillOpacity="0.08"
      />
      <path d="M10 19.6a2.3 2.3 0 0 0 4 0" />
    </SvgBase>
  );
}

export function IconBellRing(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M6.9 15.6V11a5.1 5.1 0 1 1 10.2 0v4.6l1.5 1.7H5.4l1.5-1.7Z"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path d="M10.1 19.6a2.1 2.1 0 0 0 3.8 0" />
      <path d="M4.2 8.2A8 8 0 0 1 6.7 5M19.8 8.2A8 8 0 0 0 17.3 5" opacity="0.7" />
    </SvgBase>
  );
}

export function IconClipboardCheck(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <rect x="5" y="5.4" width="14" height="15.1" rx="2.2" fill="currentColor" fillOpacity="0.06" />
      <path d="M9.2 5.4V4.5a1.5 1.5 0 0 1 1.5-1.5h2.6a1.5 1.5 0 0 1 1.5 1.5v.9" />
      <path d="M8.8 13.4l2.2 2.2 4.4-4.6" />
    </SvgBase>
  );
}

export function IconSigma(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M17.8 6.4V5H6.5l5.9 7-5.9 7h11.3v-1.4" />
    </SvgBase>
  );
}

/* ==========================================================================
   DIRECTIONS & TRENDS
   ========================================================================== */

export function IconArrowRight(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M4.8 12h14.4M13.8 6.8L19.2 12l-5.4 5.2" />
    </SvgBase>
  );
}

export function IconArrowUp(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M12 19.2V4.8M6.8 10.2L12 4.8l5.2 5.4" />
    </SvgBase>
  );
}

export function IconArrowDown(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M12 4.8v14.4M6.8 13.8L12 19.2l5.2-5.4" />
    </SvgBase>
  );
}

export function IconArrowUpRight(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M6.8 17.2L17.2 6.8M9.5 6.8h7.7v7.7" />
    </SvgBase>
  );
}

export function IconArrowDownRight(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M6.8 6.8l10.4 10.4M17.2 9.5v7.7H9.5" />
    </SvgBase>
  );
}

export function IconMinus(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M5.5 12h13" />
    </SvgBase>
  );
}

export function IconChevronDown(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M6.5 9.2L12 14.8l5.5-5.6" />
    </SvgBase>
  );
}

export function IconChevronUp(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M6.5 14.8L12 9.2l5.5 5.6" />
    </SvgBase>
  );
}

export function IconChevronLeft(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M14.8 6.5L9.2 12l5.6 5.5" />
    </SvgBase>
  );
}

export function IconChevronRight(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M9.2 6.5L14.8 12l-5.6 5.5" />
    </SvgBase>
  );
}

/* ==========================================================================
   STATUS & LOCATION
   ========================================================================== */

export function IconInfo(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <circle cx="12" cy="12" r="8.8" fill="currentColor" fillOpacity="0.08" />
      <path d="M12 11v5" />
      <circle cx="12" cy="7.8" r="1.05" fill="currentColor" stroke="none" />
    </SvgBase>
  );
}

export function IconWarning(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M12 4.1L20.4 18.7a1.1 1.1 0 0 1-.95 1.65H4.55a1.1 1.1 0 0 1-.95-1.65L12 4.1Z"
        fill="currentColor"
        fillOpacity="0.11"
      />
      <path d="M12 9.7v4.4" />
      <circle cx="12" cy="16.9" r="1" fill="currentColor" stroke="none" />
    </SvgBase>
  );
}

export function IconError(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <polygon
        points="8.2,3.5 15.8,3.5 20.5,8.2 20.5,15.8 15.8,20.5 8.2,20.5 3.5,15.8 3.5,8.2"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6" />
    </SvgBase>
  );
}

export function IconOffline(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M4.2 9.8a11.4 11.4 0 0 1 5.2-2.8M15 7.1a11.4 11.4 0 0 1 4.8 2.7" opacity="0.65" />
      <path d="M7.4 13.3a6.8 6.8 0 0 1 3.1-1.3M15.4 12.5a6.8 6.8 0 0 1 1.3.9" />
      <circle cx="12" cy="17.6" r="1.25" fill="currentColor" stroke="none" />
      <path d="M4.2 4.2l15.6 15.6" />
    </SvgBase>
  );
}

export function IconMapPin(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M12 20.8s6.4-5.7 6.4-10.6a6.4 6.4 0 1 0-12.8 0c0 4.9 6.4 10.6 6.4 10.6Z"
        fill="currentColor"
        fillOpacity="0.1"
      />
      <circle cx="12" cy="10.2" r="2.2" fill="currentColor" fillOpacity="0.22" />
    </SvgBase>
  );
}

export function IconLocate(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <circle cx="12" cy="12" r="5.6" fill="currentColor" fillOpacity="0.08" />
      <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" />
      <path d="M12 2.8v3.1M12 18.1v3.1M2.8 12h3.1M18.1 12h3.1" />
    </SvgBase>
  );
}

/* ==========================================================================
   ENVIRONMENT, ASTRONOMY & DAILY LIVING
   ========================================================================== */

export function IconDroplets(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M9.4 4.2C7.4 7.7 4.6 10.7 4.6 14a4.8 4.8 0 0 0 9.6 0c0-3.3-2.8-6.3-4.8-9.8Z"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path
        d="M16.9 10.2c-1 1.9-2.4 3.4-2.4 5a2.4 2.4 0 0 0 4.8 0c0-1.6-1.4-3.1-2.4-5Z"
        fill="currentColor"
        fillOpacity="0.1"
        opacity="0.82"
      />
    </SvgBase>
  );
}

export function IconGauge(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M4.8 16.8a8.4 8.4 0 1 1 14.4 0" />
      <path d="M7.6 17.6h8.8" opacity="0.34" />
      <path d="M12 13.6l3.9-4.2" />
      <circle cx="12" cy="13.6" r="1.6" fill="currentColor" stroke="none" />
    </SvgBase>
  );
}

export function IconThermometer(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M14.2 13.5V6.2a2.2 2.2 0 0 0-4.4 0v7.3a3.8 3.8 0 1 0 4.4 0Z"
        fill="currentColor"
        fillOpacity="0.08"
      />
      <path d="M12 10.2v5.4" />
      <circle cx="12" cy="16.5" r="1.8" fill="currentColor" stroke="none" />
    </SvgBase>
  );
}

export function IconThermometerCold(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M10.4 13.8V6.2a2 2 0 1 0-4 0v7.6a3.4 3.4 0 1 0 4 0Z"
        fill="currentColor"
        fillOpacity="0.08"
      />
      <circle cx="8.4" cy="16.5" r="1.5" fill="currentColor" stroke="none" />
      <path d="M16.8 6.5v7M13.8 8.2l6 3.6M19.8 8.2l-6 3.6" opacity="0.85" />
    </SvgBase>
  );
}

export function IconSun(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <circle cx="12" cy="12" r="4.2" fill="currentColor" fillOpacity="0.18" />
      <path d="M12 3.2v2.1M12 18.7v2.1M3.2 12h2.1M18.7 12h2.1M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M18.2 5.8l-1.5 1.5M7.3 16.7l-1.5 1.5" />
    </SvgBase>
  );
}

export function IconMoon(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M19.2 14.8a7.4 7.4 0 0 1-9.9-9.9 7.8 7.8 0 1 0 9.9 9.9Z"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <circle cx="16.4" cy="6.4" r="0.9" fill="currentColor" stroke="none" opacity="0.7" />
    </SvgBase>
  );
}

export function IconSunrise(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M3.5 17.6h17" />
      <path d="M7.5 17.6a4.5 4.5 0 0 1 9 0" fill="currentColor" fillOpacity="0.16" />
      <path d="M12 4.5v4.8M9.4 7.1L12 4.5l2.6 2.6" />
      <path d="M5.4 13.1l1.2.9M18.6 13.1l-1.2.9" opacity="0.65" />
    </SvgBase>
  );
}

export function IconSunset(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M3.5 17.6h17" />
      <path d="M7.5 17.6a4.5 4.5 0 0 1 9 0" fill="currentColor" fillOpacity="0.16" />
      <path d="M12 9.3V4.5M9.4 6.9L12 9.5l2.6-2.6" />
      <path d="M5.4 13.1l1.2.9M18.6 13.1l-1.2.9" opacity="0.65" />
    </SvgBase>
  );
}

export function IconCloud(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M6.8 18.2h10.4a3.8 3.8 0 0 0 .5-7.56A5.2 5.2 0 0 0 7.6 9.3a3.7 3.7 0 0 0-.8 8.9Z"
        fill="currentColor"
        fillOpacity="0.11"
      />
    </SvgBase>
  );
}

export function IconRain(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M6.6 14.8h10.5a3.4 3.4 0 0 0 .4-6.77A4.7 4.7 0 0 0 8.3 6.9a3.4 3.4 0 0 0-1.7 7.9Z"
        fill="currentColor"
        fillOpacity="0.1"
      />
      <path d="M8.5 17.2l-1.1 2.8M12.6 17.2l-1.1 2.8M16.7 17.2l-1.1 2.8" />
    </SvgBase>
  );
}

export function IconBike(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <circle cx="6.2" cy="16.4" r="3.1" fill="currentColor" fillOpacity="0.08" />
      <circle cx="17.8" cy="16.4" r="3.1" fill="currentColor" fillOpacity="0.08" />
      <path d="M6.2 16.4l3.6-6.2h4.2l3.8 6.2M9.8 10.2l2.1 6.2M13.5 7.4h2.5" />
    </SvgBase>
  );
}

export function IconShirt(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path
        d="M8.2 4.8L4 7.5l2.1 3.3 1.9-1V19.2h8V9.8l1.9 1L20 7.5l-4.2-2.7a3.9 3.9 0 0 1-7.6 0Z"
        fill="currentColor"
        fillOpacity="0.08"
      />
    </SvgBase>
  );
}

export function IconSprout(props: AtmosIconProps) {
  return (
    <SvgBase {...props}>
      <path d="M12 20V11" />
      <path
        d="M12 11.4C12 7.5 15 5 19.2 5c0 4.3-2.5 7.2-7.2 7.2"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path
        d="M12 13.8C12 10.4 9.3 8.2 5.2 8.2c0 3.7 2.4 6.2 6.8 6.2"
        fill="currentColor"
        fillOpacity="0.1"
      />
      <path d="M7 20h10" opacity="0.4" />
    </SvgBase>
  );
}

/* ==========================================================================
   ICON CATALOG REGISTRY (Used by /dev/icons & Automated Visual Tests)
   ========================================================================== */

export type AtmosIconCategory =
  | "navigation"
  | "actions"
  | "directions"
  | "status"
  | "environment";

export interface AtmosIconRegistryEntry {
  id: string;
  name: string;
  category: AtmosIconCategory;
  Component: ComponentType<AtmosIconProps>;
}

export const ATMOS_ICON_REGISTRY: readonly AtmosIconRegistryEntry[] = [
  // Navigation
  { id: "overview", name: "IconOverview", category: "navigation", Component: IconOverview },
  { id: "forecast", name: "IconForecast", category: "navigation", Component: IconForecast },
  { id: "air", name: "IconAir", category: "navigation", Component: IconAir },
  { id: "radar", name: "IconRadar", category: "navigation", Component: IconRadar },
  { id: "globe", name: "IconGlobe", category: "navigation", Component: IconGlobe },
  { id: "map", name: "IconMap", category: "navigation", Component: IconMap },
  { id: "astronomy", name: "IconAstronomy", category: "navigation", Component: IconAstronomy },
  { id: "compare", name: "IconCompare", category: "navigation", Component: IconCompare },
  { id: "history", name: "IconHistory", category: "navigation", Component: IconHistory },
  { id: "settings", name: "IconSettings", category: "navigation", Component: IconSettings },
  { id: "menu", name: "IconMenu", category: "navigation", Component: IconMenu },
  { id: "sidebar-close", name: "IconSidebarClose", category: "navigation", Component: IconSidebarClose },
  { id: "sidebar-open", name: "IconSidebarOpen", category: "navigation", Component: IconSidebarOpen },
  { id: "layout-grid", name: "IconLayoutGrid", category: "navigation", Component: IconLayoutGrid },
  { id: "layers", name: "IconLayers", category: "navigation", Component: IconLayers },
  { id: "sliders", name: "IconSliders", category: "navigation", Component: IconSliders },
  { id: "compass", name: "IconCompass", category: "navigation", Component: IconCompass },

  // Actions
  { id: "search", name: "IconSearch", category: "actions", Component: IconSearch },
  { id: "close", name: "IconClose", category: "actions", Component: IconClose },
  { id: "plus", name: "IconPlus", category: "actions", Component: IconPlus },
  { id: "check", name: "IconCheck", category: "actions", Component: IconCheck },
  { id: "check-circle", name: "IconCheckCircle", category: "actions", Component: IconCheckCircle },
  { id: "refresh", name: "IconRefresh", category: "actions", Component: IconRefresh },
  { id: "reset", name: "IconReset", category: "actions", Component: IconReset },
  { id: "play", name: "IconPlay", category: "actions", Component: IconPlay },
  { id: "pause", name: "IconPause", category: "actions", Component: IconPause },
  { id: "trash", name: "IconTrash", category: "actions", Component: IconTrash },
  { id: "bookmark", name: "IconBookmark", category: "actions", Component: IconBookmark },
  { id: "bookmark-filled", name: "IconBookmarkFilled", category: "actions", Component: IconBookmarkFilled },
  { id: "eye", name: "IconEye", category: "actions", Component: IconEye },
  { id: "eye-off", name: "IconEyeOff", category: "actions", Component: IconEyeOff },
  { id: "loader", name: "IconLoader", category: "actions", Component: IconLoader },
  { id: "bell", name: "IconBell", category: "actions", Component: IconBell },
  { id: "bell-ring", name: "IconBellRing", category: "actions", Component: IconBellRing },
  { id: "clipboard-check", name: "IconClipboardCheck", category: "actions", Component: IconClipboardCheck },
  { id: "sigma", name: "IconSigma", category: "actions", Component: IconSigma },

  // Directions
  { id: "arrow-right", name: "IconArrowRight", category: "directions", Component: IconArrowRight },
  { id: "arrow-up", name: "IconArrowUp", category: "directions", Component: IconArrowUp },
  { id: "arrow-down", name: "IconArrowDown", category: "directions", Component: IconArrowDown },
  { id: "arrow-up-right", name: "IconArrowUpRight", category: "directions", Component: IconArrowUpRight },
  { id: "arrow-down-right", name: "IconArrowDownRight", category: "directions", Component: IconArrowDownRight },
  { id: "minus", name: "IconMinus", category: "directions", Component: IconMinus },
  { id: "chevron-down", name: "IconChevronDown", category: "directions", Component: IconChevronDown },
  { id: "chevron-up", name: "IconChevronUp", category: "directions", Component: IconChevronUp },
  { id: "chevron-left", name: "IconChevronLeft", category: "directions", Component: IconChevronLeft },
  { id: "chevron-right", name: "IconChevronRight", category: "directions", Component: IconChevronRight },

  // Status & location
  { id: "info", name: "IconInfo", category: "status", Component: IconInfo },
  { id: "warning", name: "IconWarning", category: "status", Component: IconWarning },
  { id: "error", name: "IconError", category: "status", Component: IconError },
  { id: "offline", name: "IconOffline", category: "status", Component: IconOffline },
  { id: "map-pin", name: "IconMapPin", category: "status", Component: IconMapPin },
  { id: "locate", name: "IconLocate", category: "status", Component: IconLocate },

  // Environment, astronomy & daily living
  { id: "droplets", name: "IconDroplets", category: "environment", Component: IconDroplets },
  { id: "gauge", name: "IconGauge", category: "environment", Component: IconGauge },
  { id: "thermometer", name: "IconThermometer", category: "environment", Component: IconThermometer },
  { id: "thermometer-cold", name: "IconThermometerCold", category: "environment", Component: IconThermometerCold },
  { id: "sun", name: "IconSun", category: "environment", Component: IconSun },
  { id: "moon", name: "IconMoon", category: "environment", Component: IconMoon },
  { id: "sunrise", name: "IconSunrise", category: "environment", Component: IconSunrise },
  { id: "sunset", name: "IconSunset", category: "environment", Component: IconSunset },
  { id: "cloud", name: "IconCloud", category: "environment", Component: IconCloud },
  { id: "rain", name: "IconRain", category: "environment", Component: IconRain },
  { id: "bike", name: "IconBike", category: "environment", Component: IconBike },
  { id: "shirt", name: "IconShirt", category: "environment", Component: IconShirt },
  { id: "sprout", name: "IconSprout", category: "environment", Component: IconSprout },
] as const;
