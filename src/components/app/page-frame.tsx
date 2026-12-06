import type { ReactElement, ReactNode } from "react";

import { AddCard } from "./add-card";
import { useAppState } from "./app-state";
import { ReminderBanner } from "./reminder-banner";

interface PageFrameProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}

// The top of every screen: small line, big title with its dot, subtitle, reminder banner and add card.
export function PageFrame({ eyebrow, title, subtitle, children }: PageFrameProps): ReactElement {
  const { addOpen, addKey } = useAppState();
  return (
    <div className="flex flex-col gap-5">
      <header className="pt-2">
        <p className="text-sm text-muted-foreground">{eyebrow}</p>
        <h1 className="mt-3 text-[2.25rem] leading-tight font-bold">
          {title}
          <span className="text-primary">.</span>
        </h1>
        <p className="mt-3 text-base text-muted-foreground">{subtitle}</p>
      </header>
      <ReminderBanner />
      {addOpen ? <AddCard key={addKey} /> : null}
      {children}
    </div>
  );
}
