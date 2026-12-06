import { useAddress } from "@/lib/use-address";
import type { ReactElement } from "react";

import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays, Check, Leaf, Plus, Settings } from "lucide-react";
import { useState } from "react";

import type { Goal } from "@/lib/model";

import { useAppState } from "@/components/app/app-state";
import { Card, FIELD, PRIMARY_BUTTON } from "@/components/app/card";
import { PageFrame } from "@/components/app/page-frame";
import { ProgressRing } from "@/components/app/progress-ring";
import { useAddItem, useSaveGoal, useStepGoal } from "@/lib/data";
import { addDays, weekStart } from "@/lib/dates";
import { percent, toAr, weekdayName } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { DEFAULT_STAGES } from "@/lib/model";
import { findSlot, slotTime, stageStatuses } from "@/lib/schedule";
import { usePlanner } from "@/lib/use-planner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/goals")({
  head: () => pageHead("أهدافي", "خطوة صغيرة كل يوم لهدفك، في جدولك مو بس في بالك."),
  component: GoalsPage,
});

const WEEKLY_DURATION = 20;
const WEEKLY_CATEGORY = "self";
const WEEK_DAYS = 7;

function GoalEditor({ goal, onClose }: { goal: Goal | null; onClose: () => void }): ReactElement {
  const t = useAddress();
  const save = useSaveGoal();
  const [title, setTitle] = useState(goal?.title ?? "");
  const [steps, setSteps] = useState(String(goal?.total_steps ?? 10));
  const [stages, setStages] = useState(goal?.stage_names ?? DEFAULT_STAGES);
  const [error, setError] = useState<string | null>(null);

  function submit(): void {
    const total = Number(steps);
    if (
      title.trim() === "" ||
      !Number.isInteger(total) ||
      total < 1 ||
      stages.some((stage) => stage.trim() === "")
    ) {
      setError(t("اكتبي اسم الهدف والمراحل، وعدد خطوات أكبر من صفر."));
      return;
    }
    save.mutate(
      {
        goal,
        draft: {
          title: title.trim(),
          total_steps: total,
          stage_names: stages.map((stage) => stage.trim()),
        },
      },
      {
        onSuccess: onClose,
        onError: () => {
          setError(t("ما انحفظ الهدف. حاولي مرة ثانية."));
        },
      },
    );
  }

  return (
    <div
      role="dialog"
      aria-label="تعديل الهدف"
      className="mt-5 rounded-[20px] border border-primary-ring bg-primary-soft p-4"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold">تعديل الهدف</h3>
        <button type="button" onClick={onClose} className="text-sm text-primary-deep">
          إغلاق
        </button>
      </div>
      <form
        className="mt-4 flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label className="flex flex-col gap-2 text-base">
          اسم الهدف
          <input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
            className={FIELD}
            required
          />
        </label>
        <label className="flex flex-col gap-2 text-base">
          عدد الخطوات الكلي
          <input
            type="text"
            inputMode="numeric"
            value={toAr(steps)}
            onChange={(event) => {
              setSteps(
                event.target.value.replaceAll(/[٠-٩]/gu, (digit) =>
                  String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)),
                ),
              );
            }}
            className={FIELD}
            required
          />
        </label>
        {stages.map((stage, index) => (
          <label key={String(index)} className="flex flex-col gap-2 text-base">
            المرحلة {toAr(index + 1)}
            <input
              value={stage}
              onChange={(event) => {
                setStages((current) =>
                  current.map((name, position) => (position === index ? event.target.value : name)),
                );
              }}
              className={FIELD}
              required
            />
          </label>
        ))}
        {error === null ? null : (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <button type="submit" disabled={save.isPending} className={PRIMARY_BUTTON}>
          حفظ الهدف
        </button>
      </form>
    </div>
  );
}

function WeeklyTask(): ReactElement {
  const t = useAddress();
  const { goal, items, hours } = usePlanner();
  const { clock } = useAppState();
  const add = useAddItem();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const slot = findSlot(items, WEEKLY_DURATION, hours, clock, {
    fromDate: clock.today,
    days: WEEK_DAYS,
    maxDate: addDays(weekStart(clock.today), 6),
  });

  function submit(): void {
    setMessage(null);
    if (goal === null) {
      setMessage(t("حدّدي هدفك أولًا."));
      return;
    }
    if (slot === null) {
      setMessage(t("ما فيه وقت متاح يكفي هذا الأسبوع. جرّبي تغيّرين ساعاتك المتاحة."));
      return;
    }
    if (title.trim() === "") {
      setMessage(t("اكتبي الخطوة القادمة."));
      return;
    }
    add.mutate(
      {
        kind: "task",
        title: title.trim(),
        category: WEEKLY_CATEGORY,
        priority: "medium",
        date: slot.date,
        start_time: slotTime(slot),
        duration_min: WEEKLY_DURATION,
        deadline: null,
        auto_schedule: false,
        goal_id: goal.id,
      },
      {
        onSuccess: () => {
          setOpen(false);
          setTitle("");
          setMessage("أضفنا الخطوة لهدفك والتقويم.");
        },
        onError: () => {
          setMessage(t("ما انحفظت الخطوة. حاولي مرة ثانية."));
        },
      },
    );
  }

  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">مهام هذا الأسبوع</h2>
        <CalendarDays className="size-5" aria-hidden="true" />
      </div>
      <p className="mt-4 text-base leading-7 text-muted-foreground">
        {t("أضيفي خطوة صغيرة لهدفك، وتظهر تلقائيًا في جدولك.")}
      </p>
      <button
        type="button"
        onClick={() => {
          setOpen((value) => !value);
          setMessage(null);
        }}
        className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border border-primary-ring text-base text-primary-deep"
      >
        <Plus className="size-5" aria-hidden="true" />
        مهمة أسبوعية
      </button>
      {open ? (
        <form
          className="mt-5 flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <label className="flex flex-col gap-2 text-base">
            الخطوة القادمة
            <input
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
              }}
              placeholder="مثال: تمرين مقابلة مستخدم"
              className={FIELD}
            />
          </label>
          <p className="text-sm text-muted-foreground">
            {slot === null
              ? "ما فيه وقت متاح هذا الأسبوع."
              : `٢٠ دقيقة يوم ${weekdayName(slot.date)}؛ يُختار وقت متاح تلقائيًا.`}
          </p>
          <button type="submit" disabled={add.isPending} className={PRIMARY_BUTTON}>
            إضافة إلى الهدف والتقويم
          </button>
        </form>
      ) : null}
      {add.isError ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {t("ما انحفظت الخطوة. حاولي مرة ثانية.")}
        </p>
      ) : null}
      {message === null ? null : (
        <p role="status" className="mt-4 text-sm text-primary-deep">
          {message}
        </p>
      )}
    </Card>
  );
}

function GoalsPage(): ReactElement {
  const t = useAddress();
  const { goal } = usePlanner();
  const [edit, setEdit] = useState(false);
  const step = useStepGoal();
  const progress = goal === null ? 0 : Math.min(1, goal.done_steps / goal.total_steps);
  const statuses = goal === null ? [] : stageStatuses(goal.done_steps, goal.total_steps);

  return (
    <PageFrame
      eyebrow="كل شيء في مكانه"
      title="أهدافي"
      subtitle={t("خلّي يومك يمشي معك، مو عليك.")}
    >
      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 text-2xl font-bold">{goal?.title ?? t("حدّدي هدفك")}</h2>
          {goal === null ? null : (
            <button
              type="button"
              aria-label="تعديل الهدف"
              onClick={() => {
                setEdit((value) => !value);
              }}
              className="flex size-9 shrink-0 items-center justify-center"
            >
              <Settings className="size-5" />
            </button>
          )}
        </div>
        <p className="mt-5 text-base leading-7 text-muted-foreground">
          طموحك يستحق مكان في جدولك، مو بس في بالك.
        </p>
        {goal === null ? (
          <button
            type="button"
            className={`${PRIMARY_BUTTON} mt-6`}
            onClick={() => {
              setEdit(true);
            }}
          >
            {t("حدّدي هدفك")}
          </button>
        ) : (
          <>
            <div className="my-7 flex justify-center">
              <ProgressRing
                value={progress}
                size={184}
                stroke={16}
                trackClassName="text-primary-soft"
                barClassName="text-primary"
              >
                <span className="text-4xl font-bold" data-testid="goal-percentage">
                  {percent(progress)}
                </span>
                <span className="mt-2 text-base text-muted-foreground">من رحلتك</span>
              </ProgressRing>
            </div>
            <button
              type="button"
              disabled={step.isPending || goal.done_steps >= goal.total_steps}
              onClick={() => {
                step.mutate(goal);
              }}
              className={PRIMARY_BUTTON}
            >
              أنجزت خطوة جديدة
            </button>
            {step.isError ? (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {t("ما انحفظت الخطوة. حاولي مرة ثانية.")}
              </p>
            ) : null}
            <p className="mt-3 text-center text-sm text-muted-foreground">
              {toAr(goal.done_steps)} من {toAr(goal.total_steps)} خطوات
            </p>
          </>
        )}
        {edit ? (
          <GoalEditor
            key={goal?.id ?? "new"}
            goal={goal}
            onClose={() => {
              setEdit(false);
            }}
          />
        ) : null}
        {goal === null ? null : (
          <div className="mt-7">
            <h3 className="text-xl font-bold">مراحل الرحلة</h3>
            <ol className="mt-4 flex flex-col gap-4">
              {goal.stage_names.map((stage, index) => {
                const status = statuses[index] ?? "next";
                return (
                  <li key={String(index)} className="flex items-center gap-3">
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-full text-base",
                        status === "done" ? "bg-primary" : "bg-primary-soft",
                      )}
                    >
                      {status === "done" ? (
                        <Check className="size-5" aria-hidden="true" />
                      ) : (
                        toAr(index + 1)
                      )}
                    </span>
                    <span className="min-w-0 flex-1 text-base font-medium">{stage}</span>
                    <span className="shrink-0 text-sm text-primary-deep">
                      {status === "done" ? "تمت" : status === "now" ? "الآن" : "قادمة"}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </Card>
      <WeeklyTask />
      <Card>
        <h2 className="text-2xl font-bold">مساحة لطموحك</h2>
        <Leaf className="mt-7 size-11 text-primary" aria-hidden="true" />
        <h3 className="mt-6 text-[1.75rem] leading-snug font-bold">
          مو لازم قفزة كبيرة،
          <br />
          خطوة كل يوم تكفي.
        </h3>
        <p className="mt-5 text-base leading-8 text-muted-foreground">
          {t("خلّي لهدفك مساحة جنب التزاماتك اليومية. كل مهمة أسبوعية تضيفينها تظهر في تقويمك.")}
        </p>
        <Link
          to="/calendar"
          search={{ view: "month", date: "" }}
          className="mt-7 flex items-center gap-2 text-base text-primary-deep"
        >
          {t("شوفيها في التقويم")}
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
      </Card>
    </PageFrame>
  );
}
