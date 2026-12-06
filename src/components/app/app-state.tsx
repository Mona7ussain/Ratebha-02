import type { ReactElement, ReactNode } from "react";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

import type { Clock } from "@/lib/dates";
import type { ParsedText } from "@/lib/model";

import { clockOf } from "@/lib/dates";

interface AppState {
  clock: Clock;
  addOpen: boolean;
  addKey: number;
  prefill: ParsedText | null;
  openAdd: (prefill?: ParsedText) => void;
  closeAdd: () => void;
}

const AppStateContext = createContext<AppState | null>(null);

const TICK_MS = 30_000;

// Holds the device clock, refreshed twice a minute, and whether the add card is open.
export function AppStateProvider({ children }: { children: ReactNode }): ReactElement {
  const [now, setNow] = useState(() => new Date());
  const [addOpen, setAddOpen] = useState(false);
  const [addKey, setAddKey] = useState(0);
  const [prefill, setPrefill] = useState<ParsedText | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, TICK_MS);
    return (): void => {
      clearInterval(timer);
    };
  }, []);

  const clock = clockOf(now);
  const { today, nowMin } = clock;
  const value = useMemo(
    (): AppState => ({
      clock: { today, nowMin },
      addOpen,
      addKey,
      prefill,
      openAdd: (next?: ParsedText): void => {
        setPrefill(next ?? null);
        setAddOpen(true);
        setAddKey((key) => key + 1);
      },
      closeAdd: (): void => {
        setAddOpen(false);
        setPrefill(null);
      },
    }),
    [today, nowMin, addOpen, addKey, prefill],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const state = useContext(AppStateContext);
  if (state === null) {
    throw new Error("useAppState must be used inside AppStateProvider");
  }
  return state;
}
