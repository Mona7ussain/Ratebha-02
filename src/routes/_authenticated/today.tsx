import { useAddress } from "@/lib/use-address";
import type { ReactElement } from "react";

import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Leaf, ListChecks, Sparkles, Target } from "lucide-react";

import type { Category } from "@/lib/model";

import { AddCard } from "@/components/app/add-card";
import { useAppState } from "@/components/app/app-state";
import { Card, CHIP, CHIP_OFF, CHIP_ON } from "@/components/app/card";
import { ItemRow } from "@/components/app/item-row";
import { ProgressRing } from "@/components/app/progress-ring";
import { ReminderBanner } from "@/components/app/reminder-banner";
import { toMin } from "@/lib/dates";
import { fullDate, percent, toAr } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/model";
import {
  conflictIds,
  findConflicts,
  isOverdue,
  sortItems,
  suggestStart,
} from "@/lib/schedule";
import { usePlanner } from "@/lib/use-planner";
import { z } from "zod";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/today")({
  validateSearch: (search) => ({
    category: z.string().safeParse(search["category"]).data ?? "all",
  }),
  head: () => pageHead("يومك", "مهام اليوم ومواعيده والخطوة القادمة."),
  component: TodayPage,
});

const FILTERS: ReadonlyArray<Category> = ["work", "personal", "self"];
const NOON = 720;

function TodayPage(): ReactElement {
  const t = useAddress();
  const { items, profile, goal, hours } = usePlanner();
  const { clock, addOpen, addKey } = useAppState();
  // Minutes given to the goal today: starts at 0 and grows with the goal tasks added for today.
  const goalMinutesToday =
    goal === null
      ? 0
      : items
          .filter((item) => item.goal_id === goal.id && item.date === clock.today)
          .reduce((sum, item) => sum + item.duration_min, 0);
  const { category: selectedCategory } = Route.useSearch();
  const filter = CATEGORIES.find((category) => category === selectedCategory) ?? null;
  const navigate = Route.useNavigate();
  function setFilter(category: Category | null): void {
    void navigate({
      search: (previous) => ({ ...previous, category: category ?? "all" }),
      replace: true,
    });
  }

  const todays = sortItems(items.filter((item) => item.date === clock.today));
  const done = todays.filter((item) => item.done);
  const open = todays.filter((item) => !item.done);
  const late = open.filter((item) => isOverdue(item, clock));
  const shown = filter === null ? todays : todays.filter((item) => item.category === filter);
  const conflicts = findConflicts(items);
  const clashing = conflictIds(items);
  const next = open.find((item) => toMin(item.start_time) >= clock.nowMin);
  const suggestion = suggestStart(items, hours, clock);
  const greeting = clock.nowMin >= NOON ? "مساء الخير" : "صباح الخير";
  const progress = todays.length === 0 ? 0 : done.length / todays.length;
  const goalProgress = goal === null ? 0 : goal.done_steps / goal.total_steps;

  return (
    <div className="flex flex-col gap-5">
      <header className="pt-2">
        <p className="text-sm text-muted-foreground">{fullDate(clock.today)}</p>
        <h1 className="mt-3 text-[2.25rem] leading-tight font-bold">
          {profile.name === "" ? greeting : `${greeting}، ${profile.name}`}
          <span className="text-primary">.</span>
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          {t("يوم جديد، وخطوة أقرب للي تبينه.")}
        </p>
      </header>
      <ReminderBanner />
      {addOpen ? <AddCard key={addKey} /> : null}

      <Card tone="primary">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-base">
            <Leaf className="size-5" aria-hidden="true" />
            {t("على مهلك، أنتِ في الطريق")}
          </p>
          <Sparkles className="size-5" aria-hidden="true" />
        </div>
        <div className="mt-6 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[1.75rem] leading-snug font-bold">أقل تشتّت، أكثر إنجاز.</h2>
            <p className="mt-3 text-sm">
              {t("أنجزتِ")}
              {toAr(done.length)} من {toAr(todays.length)} مهام اليوم
            </p>
          </div>
          <ProgressRing
            value={progress}
            size={104}
            stroke={9}
            trackClassName="text-primary-ring"
            barClassName="text-foreground"
          >
            <span className="text-xl font-bold">{percent(progress)}</span>
          </ProgressRing>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card className="flex items-start gap-3 p-5">
          <ListChecks className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="text-3xl font-bold" data-testid="pending-count">
              {toAr(open.length)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">مهام بانتظارك</p>
          </div>
        </Card>
        <Card className="flex items-start gap-3 p-5">
          <Target className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="text-3xl font-bold">{toAr(goalMinutesToday)}</p>
            <p className="mt-1 text-sm text-muted-foreground">دقيقة متاحة لهدفك</p>
          </div>
        </Card>
      </div>

      <ul className="grid grid-cols-3 gap-3 text-center text-base">
        <li className="rounded-[16px] border border-border bg-card py-3.5">
          القادمة · {toAr(open.length - late.length)}
        </li>
        <li className="rounded-[16px] border border-border bg-card py-3.5">
          المتأخرة · {toAr(late.length)}
        </li>
        <li className="rounded-[16px] border border-border bg-card py-3.5">
          المكتملة · {toAr(done.length)}
        </li>
      </ul>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">على جدولك اليوم</h2>
          <Link
            to="/tasks"
            search={{ tab: "tasks", category: "all" }}
            className="flex shrink-0 items-center gap-1.5 text-sm text-primary-deep"
          >
            كل المهام
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <div
          className="mt-5 flex flex-wrap gap-2 border-b border-border pb-5"
          role="group"
          aria-label="تصفية جدول اليوم"
        >
          <button
            type="button"
            aria-pressed={filter === null}
            onClick={() => {
              setFilter(null);
            }}
            className={cn(CHIP, filter === null ? CHIP_ON : "text-muted-foreground")}
          >
            الكل
          </button>
          {FILTERS.map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={filter === category}
              onClick={() => {
                setFilter(category);
              }}
              className={cn(CHIP, filter === category ? CHIP_ON : "text-muted-foreground")}
            >
              {CATEGORY_LABEL[category]}
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="py-6 text-base text-muted-foreground">ما فيه شيء على جدولك اليوم.</p>
        ) : (
          <ul>
            {shown.map((item) => (
              <ItemRow key={item.id} item={item} conflict={clashing.has(item.id)} />
            ))}
          </ul>
        )}
        <p
          className={cn(
            "mt-2 flex items-center gap-2.5 rounded-[16px] px-4 py-3.5 text-sm text-muted-foreground",
            CHIP_OFF,
          )}
        >
          <Leaf className="size-4 shrink-0" aria-hidden="true" />
          {t("بين كل مهمة ومهمة، خذي لك نفس.")}
        </p>
        <div className="mt-5 border-t border-border pt-5">
          <p className="text-base text-muted-foreground">الموعد القادم في جدول اليوم</p>
          {next === undefined ? (
            <p className="mt-3 text-base">ما فيه موعد قادم اليوم.</p>
          ) : (
            <p className="mt-3 flex items-center justify-between gap-3 text-base font-medium">
              <span className="min-w-0">{next.title}</span>
              <span className="shrink-0">{toAr(next.start_time)}</span>
            </p>
          )}
        </div>
        {conflicts.length === 0 ? null : (
          <Link
            to="/assistant"
            className="mt-5 flex items-center justify-between gap-3 rounded-[16px] bg-primary-soft px-4 py-4 text-base"
          >
            <span>{toAr(conflicts.length)} تعارض في الجدول</span>
            <span className="flex items-center gap-1.5">
              {t("شوفي الخطتين")}
              <ArrowLeft className="size-4" aria-hidden="true" />
            </span>
          </Link>
        )}
      </Card>

      <Card tone="ink">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg text-primary-ring">
            <Sparkles className="size-5" aria-hidden="true" />
            وش أبدأ فيه؟
          </h2>
          <span className="rounded-full border border-primary-deep px-3 py-1 text-xs text-primary-ring">
            اقتراح ذكي
          </span>
        </div>
        <p className="mt-4 text-xl font-bold">
          {suggestion === null ? "ما عندك مهام اليوم." : suggestion.title}
        </p>
        <p className="mt-3 text-sm leading-7 text-primary-soft">
          نوازن الأولوية وموعد التسليم والوقت المتاح، ونقترح توزيعًا بديلًا إذا تغيّرت خطتك.
        </p>
        <Link
          to="/assistant"
          className="mt-5 flex h-13 items-center justify-between rounded-[14px] bg-ink-field px-5 text-base"
        >
          {t("رتّبي يومي")}
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">خطوة لهدفك</h2>
          <Target className="size-5 text-primary" aria-hidden="true" />
        </div>
        {goal === null ? (
          <Link to="/goals" className="mt-5 flex items-center gap-1.5 text-base text-primary-deep">
            {t("حدّدي هدفك")}
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        ) : (
          <>
            <p className="mt-4 text-base font-medium">{goal.title}</p>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-primary-soft">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${String(goalProgress * 100)}%` }}
              />
            </div>
            <div className="mt-5 flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">
                {toAr(goal.done_steps)} من {toAr(goal.total_steps)} خطوات
              </span>
              <Link to="/goals" className="flex items-center gap-1.5 text-primary-deep">
                {t("كمّلي الرحلة")}
                <ArrowLeft className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
