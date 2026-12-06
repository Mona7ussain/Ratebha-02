import { useAddress } from "@/lib/use-address";
import type { ReactElement } from "react";

import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { useAppState } from "@/components/app/app-state";
import { Card, CHIP_ON } from "@/components/app/card";
import { ItemRow } from "@/components/app/item-row";
import { PageFrame } from "@/components/app/page-frame";
import { addDays, dateParts, daysInMonth, makeDate, weekStart, weekdayIndex } from "@/lib/dates";
import { dayMonth, monthYear, toAr, WEEKDAY_LETTERS, weekdayName } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { conflictIds, sortItems } from "@/lib/schedule";
import { usePlanner } from "@/lib/use-planner";
import { z } from "zod";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/calendar")({
  validateSearch: (search) => ({
    view: z.string().safeParse(search["view"]).data ?? "month",
    date: z.string().safeParse(search["date"]).data ?? "",
  }),
  head: () => pageHead("التقويم", "مهامك ومواعيدك باليوم والأسبوع والشهر."),
  component: CalendarPage,
});

type View = "day" | "week" | "month";

const VIEWS: ReadonlyArray<{ value: View; label: string }> = [
  { value: "day", label: "اليوم" },
  { value: "week", label: "الأسبوع" },
  { value: "month", label: "الشهر" },
];

function shiftMonth(date: string, count: number): string {
  const { year, month, day } = dateParts(date);
  const target = makeDate(year, month + count, 1);
  const parts = dateParts(target);
  return makeDate(parts.year, parts.month, Math.min(day, daysInMonth(parts.year, parts.month)));
}

function shift(date: string, view: View, direction: number): string {
  if (view === "month") {
    return shiftMonth(date, direction);
  }
  return addDays(date, view === "week" ? direction * 7 : direction);
}

// The cells of the grid; null is an empty cell before the first day of the month.
function cellsOf(selected: string, view: View): Array<string | null> {
  if (view === "day") {
    return [selected];
  }
  if (view === "week") {
    const start = weekStart(selected);
    return Array.from({ length: 7 }, (_unused, index) => addDays(start, index));
  }
  const { year, month } = dateParts(selected);
  const first = makeDate(year, month, 1);
  const blanks = Array.from({ length: weekdayIndex(first) }, () => null);
  const days = Array.from({ length: daysInMonth(year, month) }, (_unused, index) =>
    addDays(first, index),
  );
  return [...blanks, ...days];
}

function CalendarPage(): ReactElement {
  const t = useAddress();
  const { items, weekly } = usePlanner();
  const { clock } = useAppState();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const view = VIEWS.find((option) => option.value === search.view)?.value ?? "month";
  const validDate = /^\d{4}-\d{2}-\d{2}$/u.test(search.date);
  const selected = validDate ? search.date : clock.today;
  function setView(next: View): void {
    void navigate({ search: (previous) => ({ ...previous, view: next }), replace: true });
  }
  function setSelected(date: string): void {
    void navigate({ search: (previous) => ({ ...previous, date }), replace: true });
  }
  const busyDays = new Set(items.map((item) => item.date));
  const weeklyWeeks = new Set(weekly.filter((item) => !item.done).map((item) => weekStart(item.date)));
  const selectedWeekly = weekly.filter((item) => weekStart(item.date) === weekStart(selected));
  const clashing = conflictIds(items);
  const dayItems = sortItems(items.filter((item) => item.date === selected));

  return (
    <PageFrame
      eyebrow="كل شيء في مكانه"
      title="التقويم"
      subtitle={t("خلّي يومك يمشي معك، مو عليك.")}
    >
      <Card>
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">{monthYear(selected)}</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="السابق"
              onClick={() => {
                setSelected(shift(selected, view, -1));
              }}
              className="flex size-10 items-center justify-center rounded-full"
            >
              <ArrowRight className="size-5" />
            </button>
            <button
              type="button"
              aria-label="التالي"
              onClick={() => {
                setSelected(shift(selected, view, 1));
              }}
              className="flex size-10 items-center justify-center rounded-full"
            >
              <ArrowLeft className="size-5" />
            </button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-1 rounded-[18px] bg-secondary p-1" role="tablist">
          {VIEWS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={view === option.value}
              onClick={() => {
                setView(option.value);
              }}
              className={cn(
                "h-12 rounded-[14px] text-base",
                view === option.value ? CHIP_ON : "text-muted-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        {view === "day" ? (
          <p className="mt-6 text-center text-base text-muted-foreground">
            {weekdayName(selected)}
          </p>
        ) : (
          <div
            className="mt-6 grid grid-cols-7 text-center text-sm text-muted-foreground"
            aria-hidden="true"
          >
            {WEEKDAY_LETTERS.map((letter) => (
              <span key={letter}>{letter}</span>
            ))}
          </div>
        )}
        <div
          className={cn(
            "mt-3 grid gap-y-1",
            view === "day" ? "grid-cols-1 justify-items-center" : "grid-cols-7",
          )}
        >
          {cellsOf(selected, view).map((date, index) =>
            date === null ? (
              <span key={`blank-${String(index)}`} />
            ) : (
              <button
                key={date}
                type="button"
                aria-label={dayMonth(date)}
                aria-pressed={date === selected}
                onClick={() => {
                  setSelected(date);
                }}
                className={cn(
                  "relative mx-auto flex size-11 flex-col items-center justify-center rounded-[14px] text-base",
                  date === selected && "bg-primary text-primary-foreground",
                  date === clock.today && date !== selected && "font-bold text-primary-deep",
                )}
              >
                {toAr(dateParts(date).day)}
                {busyDays.has(date) ? (
                  <span
                    className="absolute bottom-1 size-1 rounded-full bg-action"
                    data-testid="day-dot"
                  />
                ) : null}
                {weeklyWeeks.has(weekStart(date)) ? (
                  <span
                    className="absolute top-1 h-0.5 w-5 rounded-full bg-primary"
                    data-testid="week-mark"
                  />
                ) : null}
              </button>
            ),
          )}
        </div>
        {selectedWeekly.length === 0 ? null : (
          <div className="mt-8 rounded-[20px] bg-primary-soft p-4">
            <h3 className="text-xl font-bold">مهام هذا الأسبوع</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("بدون يوم محدد، أنجزيها في أي وقت خلال الأسبوع.")}
            </p>
            <ul>
              {selectedWeekly.map((item) => (
                <ItemRow key={item.id} item={item} conflict={false} />
              ))}
            </ul>
          </div>
        )}
        <h3 className="mt-8 text-xl font-bold">جدول {dayMonth(selected)}</h3>
        {dayItems.length === 0 ? (
          <p className="pt-4 text-base text-muted-foreground">ما فيه شيء في هذا اليوم.</p>
        ) : (
          <ul>
            {dayItems.map((item) => (
              <ItemRow key={item.id} item={item} conflict={clashing.has(item.id)} showDate />
            ))}
          </ul>
        )}
      </Card>
    </PageFrame>
  );
}
