"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { MotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import { AlertNotifier } from "@/hooks/useAlertNotifier";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import { useAtmosStore } from "@/stores/useAtmosStore";

function ThemeSynchronizer() {
  const theme = useAtmosStore((s) => s.theme);
  const locale = useAtmosStore((s) => s.locale);

  useEffect(() => {
    const root = document.documentElement;
    const apply = (resolved: "dark" | "light") => {
      root.setAttribute("data-theme", resolved);
      root.classList.toggle("dark", resolved === "dark");
    };

    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      apply(mq.matches ? "dark" : "light");
      const handler = (e: MediaQueryListEvent) =>
        apply(e.matches ? "dark" : "light");
      mq.addEventListener("change", handler);
      return () => mq.removeEventListener("change", handler);
    }

    apply(theme);
    return undefined;
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            staleTime: 5 * 60 * 1000,
          },
        },
      })
  );

  const animationMode = useAtmosStore((s) => s.animationMode);
  const reducedMotion =
    animationMode === "reduced" || animationMode === "off"
      ? "always"
      : "never";

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion={reducedMotion}>
        <TooltipProvider delayDuration={180}>
          <ThemeSynchronizer />
          <PwaRegister />
          <AlertNotifier />
          {children}
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
