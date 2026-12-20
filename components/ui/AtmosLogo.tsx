import { cn } from "@/lib/utils";

export function AtmosLogo({
  size = 26,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <circle
        cx="14"
        cy="14"
        r="11.25"
        stroke="currentColor"
        strokeWidth="1.6"
        opacity="0.35"
      />
      <path
        d="M5.5 18.5C8 13.8 11.4 11.5 14 11.5C16.6 11.5 20 13.8 22.5 18.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="4.5"
        y1="19.5"
        x2="23.5"
        y2="19.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="14" cy="7.2" r="2.1" fill="currentColor" />
    </svg>
  );
}
