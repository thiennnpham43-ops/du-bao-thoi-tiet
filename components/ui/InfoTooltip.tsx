"use client";

import * as Tooltip from "@radix-ui/react-tooltip";
import { IconInfo } from "@/components/icons/AtmosIcons";

export function InfoTooltip({
  content,
  label,
}: {
  content: string;
  label?: string;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          className="inline-flex h-4 w-4 items-center justify-center rounded-full text-ink-muted transition-colors hover:text-ink focus-visible:text-ink"
          aria-label={label ?? content}
        >
          <IconInfo className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          className="z-50 max-w-xs rounded-lg border border-line-strong bg-elevated px-3 py-2 text-xs leading-relaxed text-ink shadow-xl"
        >
          {content}
          <Tooltip.Arrow className="fill-elevated" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
