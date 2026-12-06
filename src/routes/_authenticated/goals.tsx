import { useAddress } from "@/lib/use-address";
import type { ReactElement } from "react";

import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays, Check, Leaf, Plus, Settings, X } from "lucide-react";
import { useState } from "react";

import type { Goal } from "@/lib/model";

import { useAppState } from "@/components/app/app-state";
import { Card, FIELD, PRIMARY_BUTTON } from "@/components/app/card";
import { PageFrame } from "@/components/app/page-frame";
import { ProgressRing } from "@/components/app/progress-ring";
import { ItemRow } from "@/components/app/item-row";
import { useAddItem, useSaveGoal, useSetGoalSteps, useStepGoal } from "@/lib/data";
import { addDays, weekStart } from "@/lib/dates";
import { percent, toAr, weekdayName } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { findSlot, goalStageStatuses, slotTime } from "@/lib/schedule";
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
  const [stages, setStages] = useState<Array<string>>(goal?.stage_names ?? []);
  const [stepName, setStepName] = useState("");
  const [error, setError] = useState<string | null>(null);

  function addStep(): void {
    const name = stepName.trim();
    if (name === "") {
      return;
    }
    setStages((current) => [...current, name]);
    setStepName("");
  }

  function submit(): void {
    const names = stages.map((stage) => stage.trim()).filter((stage) => stage !== "");
    if (title.trim() === "" || names.length === 0) {
      setError(t("اكتبي اسم الهدف وأضيفي خطوة واحدة على الأقل."));
      return;
    }
    save.mutate(
      { goal, draft: { title: title.trim(), total_steps: names.length, stage_names: names } },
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
        <div className="flex flex-col gap-2 text-base">
          <span>خطوات الهدف</span>
          {stages.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("ما أضفتي خطوات بعد.")}</p>
          ) : (
            <ol className="flex flex-col gap-2">
              {stages.map((stage, index) => (
                <li
                  key={`${String(index)}-${stage}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-[14px] bg-card px-4 py-3"
                >
                  <span className="min-w-0">
                    {toAr(index + 1)}. {stage}
                  </span>
                  <button
                    type="button"
                    aria-label={`حذف ${stage}`}
                    onClick={() => {
                      setStages((current) => current.filter((_name, position) => position !== index));
                    }}
                    className="flex size-9 items-center justify-center rounded-full text-destructive"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
          )}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input
              aria-label="اسم الخطوة"
              value={stepName}
              onChange={(event) => {
                setStepName(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addStep();
                }
              }}
              placeholder="اسم الخطوة"
              className={FIELD}
            />
            <button
              type="button"
              onClick={addStep}
              disabled={stepName.trim() === ""}
              className="flex h-12 items-center gap-1 rounded-[14px] border border-primary-ring px-4 text-primary-deep disabled:opacity-50"
            >
              <Plus className="size-4" aria-hidden="true" />
              إضافة
            </button>
          </div>
        </div>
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
  const { goal, items, weekly, hours } = usePlanner();
  const { clock } = useAppState();
  const add = useAddItem();
  const [open, setOpen] = useState(false);
  const [anyDay, setAnyDay] = useState(true);
  const thisWeek = weekStart(clock.today);
  const weekTasks = [
    ...weekly.filter((item) => weekStart(item.date) === thisWeek),
    ...items.filter(
      (item) => goal !== null && item.goal_id === goal.id && weekStart(item.date) === thisWeek,
    ),
  ];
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
    if (!anyDay && slot === null) {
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
        date: anyDay || slot === null ? thisWeek : slot.date,
        start_time: anyDay || slot === null ? "00:00" : slotTime(slot),
        duration_min: WEEKLY_DURATION,
        deadline: null,
        auto_schedule: false,
        goal_id: goal.id,
        week_anytime: anyDay,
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
          <label className="flex items-center gap-3 text-base">
            <input
              type="checkbox"
              checked={anyDay}
              onChange={(event) => {
                setAnyDay(event.target.checked);
              }}
              className="size-5 accent-primary"
            />
            {t("أي يوم خلال الأسبوع")}
          </label>
          <p className="text-sm text-muted-foreground">
            {anyDay
              ? t("تظهر كإشارة على أيام الأسبوع في التقويم، وتقدرين تنجزينها متى ما ناسبك.")
              : slot === null
              ? "ما فيه وقت متاح هذا الأسبوع."
              : `٢٠ دقيقة يوم ${weekdayName(slot.date)}؛ يُختار وقت متاح تلقائيًا.`}
          </p>
          <button type="submit" disabled={add.isPending} className={PRIMARY_BUTTON}>
            إضافة إلى الهدف والتقويم
          </button>
        </form>
      ) : null}
      {weekTasks.length === 0 ? null : (
        <ul className="mt-4">
          {weekTasks.map((item) => (
            <ItemRow key={item.id} item={item} conflict={false} showDate={!item.week_anytime} />
          ))}
        </ul>
      )}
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
  const setSteps = useSetGoalSteps();
  const statuses = goal === null ? [] : goalStageStatuses(goal);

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
                  <li key={String(index)}>
                    <button
                      type="button"
                      aria-pressed={status === "done"}
                      disabled={setSteps.isPending}
                      onClick={() => {
                        setSteps.mutate({
                          goal,
                          done: status === "done" ? index : index + 1,
                        });
                      }}
                      className="flex w-full items-center gap-3 text-right"
                    >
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
                    </button>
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
