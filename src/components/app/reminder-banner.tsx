import type { ReactElement } from "react";

import { Bell } from "lucide-react";

import type { Item } from "@/lib/model";

import { toAr } from "@/lib/format";
import { nextReminder } from "@/lib/schedule";
import { usePlanner } from "@/lib/use-planner";

import { useAppState } from "./app-state";

// The reminder due now, or null when reminders are off or nothing starts within the lead time.
export function useReminder(): { item: Item; minutes: number } | null {
  const { items, profile } = usePlanner();
  const { clock } = useAppState();
  if (!profile.reminders_enabled) {
    return null;
  }
  return nextReminder(items, clock, profile.remind_before_min);
}

export function reminderText(reminder: { item: Item; minutes: number }): string {
  return `${reminder.item.title} بعد ${toAr(reminder.minutes)} دقيقة`;
}

export function ReminderBanner(): ReactElement | null {
  const reminder = useReminder();
  if (reminder === null) {
    return null;
  }
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-[20px] border border-primary-ring bg-primary-soft px-5 py-4 text-base"
    >
      <Bell className="size-5 shrink-0" />
      <span className="min-w-0">{reminderText(reminder)}</span>
    </div>
  );
}
