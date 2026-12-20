"use client";

import {
  IconOffline,
  IconRefresh,
  IconWarning,
} from "@/components/icons/AtmosIcons";
import { cn } from "@/lib/utils";

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-surface-2/80",
        className
      )}
      aria-hidden="true"
    />
  );
}

export function ErrorPanel({
  title,
  message,
  retryLabel,
  onRetry,
  className,
}: {
  title: string;
  message: string;
  retryLabel: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "atmos-panel flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <IconWarning className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
        <div>
          <p className="text-sm font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-sm text-ink-2">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-line-strong bg-surface-2 px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-elevated"
        >
          <IconRefresh className="h-3.5 w-3.5" />
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}

export function NoticeBanner({
  kind,
  text,
}: {
  kind: "offline" | "stale" | "partial";
  text: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-medium",
        kind === "offline" && "border-crit/30 bg-crit/10 text-crit",
        kind === "stale" && "border-warn/30 bg-warn/10 text-warn",
        kind === "partial" && "border-accent/30 bg-accent-soft text-accent"
      )}
    >
      {kind === "offline" ? (
        <IconOffline className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <IconWarning className="h-3.5 w-3.5 shrink-0" />
      )}
      <span>{text}</span>
    </div>
  );
}
