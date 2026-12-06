import type { ReactElement, ReactNode } from "react";

import { cn } from "@/lib/utils";

interface CardProps {
  children: ReactNode;
  className?: string;
  tone?: "light" | "ink" | "primary";
}

const TONES = {
  light: "border border-border bg-card text-card-foreground",
  ink: "bg-ink text-ink-foreground",
  primary: "bg-primary text-primary-foreground",
};

export function Card({ children, className, tone = "light" }: CardProps): ReactElement {
  return <section className={cn("rounded-[28px] p-6", TONES[tone], className)}>{children}</section>;
}

export const PRIMARY_BUTTON =
  "flex h-13 w-full items-center justify-center gap-2 rounded-[14px] bg-action px-4 text-base font-medium text-action-foreground transition-opacity hover:opacity-90 disabled:opacity-50";

export const FIELD =
  "h-12 w-full rounded-[14px] border border-border bg-card px-4 text-base text-foreground outline-hidden placeholder:text-muted-foreground focus:border-primary focus:ring-3 focus:ring-primary-ring";

export const CHIP = "rounded-[14px] px-4 py-2.5 text-sm transition-colors";
export const CHIP_ON = "bg-foreground text-card";
export const CHIP_OFF = "bg-secondary text-foreground";
