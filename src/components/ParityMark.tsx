import { cn } from "@/lib/utils";

export const PARITY_UPPER_ARC_PATH =
  "M72.559 17.441L57.689 32.311C54.387 28.449 49.48 26 44 26C34.059 26 26 34.059 26 44C26 49.48 28.449 54.387 32.311 57.689L17.441 72.559C9.787 65.438 5 55.278 5 44C5 22.461 22.461 5 44 5C55.278 5 65.438 9.787 72.559 17.441Z";

export const PARITY_LOWER_ARC_PATH =
  "M95 56C95 77.539 77.539 95 56 95C44.722 95 34.562 90.213 27.441 82.559L42.311 67.689C45.613 71.551 50.52 74 56 74C65.941 74 74 65.941 74 56C74 50.52 71.551 45.613 67.689 42.311L82.559 27.441C90.213 34.562 95 44.722 95 56Z";

interface ParityMarkProps {
  className?: string;
  size?: number;
}

export function ParityMark({ className, size = 20 }: ParityMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <path d={PARITY_UPPER_ARC_PATH} fill="#ededed" />
      <path d={PARITY_LOWER_ARC_PATH} fill="#ededed" fillOpacity="0.46" />
    </svg>
  );
}

interface ParityLockupProps {
  className?: string;
  markSize?: number;
  wordmarkClassName?: string;
}

export function ParityLockup({
  className,
  markSize = 20,
  wordmarkClassName,
}: ParityLockupProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <ParityMark size={markSize} />
      <span
        className={cn(
          "font-sans text-[16px] font-semibold tracking-[-0.015em] text-foreground leading-none",
          wordmarkClassName
        )}
      >
        Parity
      </span>
    </span>
  );
}
