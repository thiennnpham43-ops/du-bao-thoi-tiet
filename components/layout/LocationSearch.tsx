"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  IconClose,
  IconLoader,
  IconMapPin,
  IconSearch,
} from "@/components/icons/AtmosIcons";
import { APP_CONFIG } from "@/config/app";
import { getMessages } from "@/config/i18n";
import { useDebouncedValue } from "@/hooks/useEnvironment";
import { useGeocodingQuery } from "@/hooks/useWeatherData";
import { formatCoordinates } from "@/lib/time/timezone";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { LocationRef } from "@/types/weather";
import { cn } from "@/lib/utils";

export function LocationSearch({
  onSelect,
  className,
  placeholder,
  compact = false,
}: {
  onSelect: (loc: LocationRef) => void;
  className?: string;
  placeholder?: string;
  compact?: boolean;
}) {
  const locale = useAtmosStore((s) => s.locale);
  const t = getMessages(locale).header;

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const debounced = useDebouncedValue(query, 260);
  const { data, isFetching } = useGeocodingQuery(debounced, locale);

  const results: LocationRef[] =
    debounced.trim().length >= 2
      ? data?.results ?? []
      : APP_CONFIG.presetCities.slice(0, 6);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const choose = (loc: LocationRef) => {
    onSelect(loc);
    setQuery("");
    setOpen(false);
    setActiveIdx(-1);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      setOpen(true);
      return;
    }
    if (e.key === "Escape") {
      setOpen(false);
      setActiveIdx(-1);
      inputRef.current?.blur();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && activeIdx >= 0 && results[activeIdx]) {
      e.preventDefault();
      choose(results[activeIdx]);
    }
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div className="relative flex items-center">
        <IconSearch
          className="pointer-events-none absolute left-3 h-4 w-4 text-ink-muted"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-controls={listboxId}
          aria-expanded={open}
          aria-autocomplete="list"
          aria-label={t.searchLabel}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIdx(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder ?? t.searchPlaceholder}
          className={cn(
            "w-full rounded-xl border border-line bg-surface-2/70 pl-9 pr-8 text-sm text-ink placeholder:text-ink-muted transition-colors hover:border-line-strong focus:border-accent focus:bg-surface focus:outline-none",
            compact ? "h-9" : "h-10"
          )}
        />
        {isFetching ? (
          <IconLoader
            className="absolute right-2.5 h-4 w-4 text-accent"
            label={t.searching}
          />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveIdx(-1);
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-2 rounded p-0.5 text-ink-muted hover:text-ink"
          >
            <IconClose className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {open ? (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-80 overflow-y-auto rounded-xl border border-line-strong bg-elevated p-1.5 shadow-2xl atmos-scroll"
        >
          {results.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-ink-muted">
              {isFetching ? t.searching : t.noResults}
            </p>
          ) : (
            results.map((loc, idx) => (
              <button
                key={loc.id}
                type="button"
                role="option"
                aria-selected={idx === activeIdx}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => choose(loc)}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                  idx === activeIdx ? "bg-accent-soft text-ink" : "hover:bg-surface-2"
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <IconMapPin className="h-4 w-4 shrink-0 text-accent" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-ink">
                      {loc.name}
                    </div>
                    <div className="truncate text-xs text-ink-muted">
                      {[loc.admin1, loc.country].filter(Boolean).join(", ") ||
                        loc.timezone}
                    </div>
                  </div>
                </div>
                <span className="hidden shrink-0 font-mono text-[11px] text-ink-muted sm:inline tabular-nums">
                  {formatCoordinates(loc.latitude, loc.longitude)}
                </span>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
