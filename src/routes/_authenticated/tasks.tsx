import { useAddress } from "@/lib/use-address";
import type { ReactElement } from "react";

import { createFileRoute } from "@tanstack/react-router";

import type { Category, Item } from "@/lib/model";

import { Card, CHIP, CHIP_OFF, CHIP_ON } from "@/components/app/card";
import { ItemRow } from "@/components/app/item-row";
import { PageFrame } from "@/components/app/page-frame";
import { toAr } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/model";
import { conflictIds, sortItems } from "@/lib/schedule";
import { usePlanner } from "@/lib/use-planner";
import { z } from "zod";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/tasks")({
  validateSearch: (search) => ({
    tab: z.string().safeParse(search["tab"]).data ?? "tasks",
    category: z.string().safeParse(search["category"]).data ?? "all",
  }),
  head: () => pageHead("مهامي", "كل مهامك ومواعيدك النهائية في مكان واحد."),
  component: TasksPage,
});

type Filter = Category | "all" | "done";

const FILTERS: ReadonlyArray<{ value: Filter; label: string }> = [
  { value: "all", label: "الكل" },
  ...CATEGORIES.map((category) => ({ value: category, label: CATEGORY_LABEL[category] })),
  { value: "done", label: "المكتملة" },
];

function matches(item: Item, filter: Filter): boolean {
  if (filter === "all") {
    return true;
  }
  return filter === "done" ? item.done : item.category === filter;
}

function TasksPage(): ReactElement {
  const t = useAddress();
  const { items } = usePlanner();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab = search.tab === "deadlines" ? "deadlines" : "tasks";
  const filter = FILTERS.find((option) => option.value === search.category)?.value ?? "all";
  function setTab(value: string): void {
    void navigate({ search: (previous) => ({ ...previous, tab: value }), replace: true });
  }
  function setFilter(category: Filter): void {
    void navigate({ search: (previous) => ({ ...previous, category }), replace: true });
  }
  const clashing = conflictIds(items);
  const all = sortItems(items);
  const shown = all.filter((item) => matches(item, filter));
  const due = items
    .filter((item) => item.deadline !== null)
    .toSorted((first, second) => (first.deadline ?? "").localeCompare(second.deadline ?? ""));

  return (
    <PageFrame eyebrow="كل شيء في مكانه" title="مهامي" subtitle={t("خلّي يومك يمشي معك، مو عليك.")}>
      <div className="grid grid-cols-2 gap-1 rounded-[18px] bg-secondary p-1" role="tablist">
        {(
          [
            ["tasks", "المهام"],
            ["deadlines", "المواعيد النهائية"],
          ] satisfies ReadonlyArray<["tasks" | "deadlines", string]>
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => {
              setTab(value);
            }}
            className={cn("h-13 rounded-[14px] text-base font-medium", tab === value && CHIP_ON)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "tasks" ? (
        <Card>
          <h2 className="text-2xl font-bold">كل مهامك · {toAr(all.length)}</h2>
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="تصفية المهام">
            {FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                onClick={() => {
                  setFilter(option.value);
                }}
                className={cn(CHIP, filter === option.value ? CHIP_ON : CHIP_OFF)}
              >
                {option.label}
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className="pt-6 text-base text-muted-foreground">ما فيه مهام هنا.</p>
          ) : (
            <ul className="mt-2">
              {shown.map((item) => (
                <ItemRow key={item.id} item={item} conflict={clashing.has(item.id)} showDate />
              ))}
            </ul>
          )}
        </Card>
      ) : (
        <Card>
          <h2 className="text-2xl font-bold">المواعيد النهائية · {toAr(due.length)}</h2>
          {due.length === 0 ? (
            <p className="pt-6 text-base text-muted-foreground">ما فيه مهام لها موعد تسليم.</p>
          ) : (
            <ul className="mt-2">
              {due.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  conflict={clashing.has(item.id)}
                  showDate
                  showDeadline
                />
              ))}
            </ul>
          )}
        </Card>
      )}
    </PageFrame>
  );
}
