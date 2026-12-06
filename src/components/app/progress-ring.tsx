import type { ReactElement, ReactNode } from "react";

import { cn } from "@/lib/utils";

interface ProgressRingProps {
  value: number;
  size: number;
  stroke: number;
  trackClassName: string;
  barClassName: string;
  children: ReactNode;
}

// A circular progress bar that fills clockwise from the top; value runs from 0 to 1.
export function ProgressRing({
  value,
  size,
  stroke,
  trackClassName,
  barClassName,
  children,
}: ProgressRingProps): ReactElement {
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const filled = Math.max(0, Math.min(1, value)) * length;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className={cn("stroke-current", trackClassName)}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeDasharray={`${String(filled)} ${String(length)}`}
          className={cn("stroke-current transition-all", barClassName)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}
