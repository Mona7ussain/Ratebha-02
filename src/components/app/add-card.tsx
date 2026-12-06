import { useAddress } from "@/lib/use-address";
import type { ReactElement, ReactNode } from "react";

import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { Category, Kind, ParsedText, Priority } from "@/lib/model";

import { useAddItem } from "@/lib/data";
import { toAr } from "@/lib/format";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  DURATIONS,
  KINDS,
  PRIORITIES,
  PRIORITY_LABEL,
} from "@/lib/model";
import { parseText } from "@/lib/parse-text.functions";
import { findSlot, slotTime } from "@/lib/schedule";
import { usePlanner } from "@/lib/use-planner";
import { cn } from "@/lib/utils";

import { ArabicInput } from "./arabic-input";
import { useAppState } from "./app-state";
import { Card, FIELD, PRIMARY_BUTTON } from "./card";

interface Draft {
  kind: Kind;
  title: string;
  category: Category;
  priority: Priority;
  date: string;
  startTime: string;
  duration: number;
  deadline: string;
  auto: boolean;
}

const AUTO_SEARCH_DAYS = 7;

function closestDuration(minutes: number): number {
  return DURATIONS.reduce((best, option) =>
    Math.abs(option - minutes) < Math.abs(best - minutes) ? option : best,
  );
}

function withParsed(draft: Draft, parsed: ParsedText): Draft {
  return {
    ...draft,
    kind: parsed.kind ?? draft.kind,
    title: parsed.title ?? draft.title,
    category: parsed.category ?? draft.category,
    priority: parsed.priority ?? draft.priority,
    date: parsed.date ?? draft.date,
    startTime: parsed.start_time ?? draft.startTime,
    duration: parsed.duration_min === null ? draft.duration : closestDuration(parsed.duration_min),
    deadline: parsed.deadline ?? draft.deadline,
  };
}

function Labelled({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
      <span>{label}</span>
      {children}
    </label>
  );
}

// The «إضافة وجدولة» card: free text the AI can read into the fields, or the fields filled by hand.
export function AddCard(): ReactElement {
  const t = useAddress();
  const { clock, prefill, closeAdd } = useAppState();
  const { items, hours } = usePlanner();
  const addItem = useAddItem();
  const parse = useServerFn(parseText);
  const cardRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(() =>
    withParsed(
      {
        kind: "task",
        title: "",
        category: "work",
        priority: "medium",
        date: clock.today,
        startTime: "",
        duration: 30,
        deadline: "",
        auto: false,
      },
      prefill ?? {
        intent: "add",
        kind: null,
        title: null,
        category: null,
        priority: null,
        date: null,
        start_time: null,
        duration_min: null,
        deadline: null,
      },
    ),
  );

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const fill = useMutation({
    mutationFn: (note: string) =>
      parse({
        data: {
          text: note,
          today: clock.today,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      }),
    onSuccess: (result) => {
      if (result.parsed === null) {
        setNotice(t("ما قدرنا نقرأ النص، عبّي الحقول بنفسك."));
        return;
      }
      setNotice(null);
      const { parsed } = result;
      setDraft((current) => withParsed(current, parsed));
    },
    onError: () => {
      setNotice(t("ما قدرنا نقرأ النص، عبّي الحقول بنفسك."));
    },
  });

  const isTask = draft.kind === "task";
  const auto = isTask && draft.auto;

  function set<Key extends keyof Draft>(key: Key, value: Draft[Key]): void {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function resolveStart(): { date: string; time: string } | null {
    if (draft.startTime !== "") {
      return { date: draft.date, time: draft.startTime };
    }
    if (!auto) {
      return null;
    }
    const slot = findSlot(items, draft.duration, hours, clock, {
      fromDate: draft.date,
      days: AUTO_SEARCH_DAYS,
      maxDate: draft.deadline === "" ? null : draft.deadline,
    });
    return slot === null ? null : { date: slot.date, time: slotTime(slot) };
  }

  function submit(): void {
    const title = draft.title.trim();
    if (title === "" || draft.date === "") {
      setNotice(t("اكتبي العنوان واختاري اليوم."));
      return;
    }
    const start = resolveStart();
    if (start === null) {
      setNotice(
        auto
          ? t("ما لقينا وقت متاح قبل موعد التسليم. اختاري وقت البداية بنفسك.")
          : t("اختاري وقت البداية، أو فعّلي التوزيع التلقائي."),
      );
      return;
    }
    addItem.mutate(
      {
        kind: draft.kind,
        title,
        category: draft.category,
        priority: draft.priority,
        date: start.date,
        start_time: start.time,
        duration_min: draft.duration,
        deadline: isTask && draft.deadline !== "" ? draft.deadline : null,
        auto_schedule: auto,
        goal_id: null,
        week_anytime: false,
      },
      {
        onSuccess: closeAdd,
        onError: () => {
          setNotice(t("ما انحفظت الإضافة. حاولي مرة ثانية."));
        },
      },
    );
  }

  return (
    <div ref={cardRef} className="scroll-mt-4">
      <Card>
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">إضافة وجدولة</h2>
          <button type="button" onClick={closeAdd} className="text-base text-muted-foreground">
            إغلاق
          </button>
        </div>
        <form
          className="mt-6 flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Labelled label={t("اكتبيها بطريقتك")}>
            <textarea
              value={text}
              onChange={(event) => {
                setText(event.target.value);
              }}
              placeholder="تقرير المبيعات، الخميس، ساعتين"
              rows={3}
              className={cn(FIELD, "h-auto py-3 font-normal")}
            />
          </Labelled>
          <button
            type="button"
            disabled={text.trim() === "" || fill.isPending}
            onClick={() => {
              fill.mutate(text.trim());
            }}
            className="flex h-13 items-center justify-center gap-2 rounded-[14px] bg-primary-soft text-base font-medium disabled:opacity-60"
          >
            <Sparkles className="size-5" aria-hidden="true" />
            {fill.isPending ? "نقرأ النص…" : "تعبئة الحقول من النص"}
          </button>
          <p className="text-center text-sm text-muted-foreground">{t("أو عبّي البيانات")}</p>
          <div className="grid grid-cols-2 gap-3" role="group" aria-label="النوع">
            {KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={draft.kind === kind}
                onClick={() => {
                  set("kind", kind);
                }}
                className={cn(
                  "h-13 rounded-[14px] text-base font-medium",
                  draft.kind === kind ? "bg-foreground text-card" : "bg-secondary text-foreground",
                )}
              >
                {kind === "task" ? "مهمة" : "موعد"}
              </button>
            ))}
          </div>
          <Labelled label="العنوان">
            <input
              value={draft.title}
              onChange={(event) => {
                set("title", event.target.value);
              }}
              placeholder={t("وش ودّك تنجزين؟")}
              className={cn(FIELD, "font-normal")}
            />
          </Labelled>
          <div className="grid grid-cols-2 gap-3">
            <Labelled label="التصنيف">
              <select
                value={draft.category}
                onChange={(event) => {
                  const next = CATEGORIES.find((option) => option === event.target.value);
                  set("category", next ?? draft.category);
                }}
                className={cn(FIELD, "font-normal")}
              >
                {CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {CATEGORY_LABEL[option]}
                  </option>
                ))}
              </select>
            </Labelled>
            <Labelled label="الأولوية">
              <select
                value={draft.priority}
                onChange={(event) => {
                  const next = PRIORITIES.find((option) => option === event.target.value);
                  set("priority", next ?? draft.priority);
                }}
                className={cn(FIELD, "font-normal")}
              >
                {PRIORITIES.map((option) => (
                  <option key={option} value={option}>
                    {PRIORITY_LABEL[option]}
                  </option>
                ))}
              </select>
            </Labelled>
            <Labelled label="اليوم">
              <ArabicInput
                kind="date"
                value={draft.date}
                onChange={(value) => {
                  set("date", value);
                }}
                className={cn(FIELD, "font-normal")}
              />
            </Labelled>
            <Labelled label={auto ? "وقت البداية (اختياري)" : "وقت البداية"}>
              <ArabicInput
                kind="time"
                value={draft.startTime}
                onChange={(value) => {
                  set("startTime", value);
                }}
                className={cn(FIELD, "font-normal")}
              />
            </Labelled>
            <Labelled label="المدة">
              <select
                value={draft.duration}
                onChange={(event) => {
                  set("duration", Number(event.target.value));
                }}
                className={cn(FIELD, "font-normal")}
              >
                {DURATIONS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {toAr(minutes)} دقيقة
                  </option>
                ))}
              </select>
            </Labelled>
            {isTask ? (
              <Labelled label="موعد التسليم">
                <ArabicInput
                  kind="date"
                  value={draft.deadline}
                  onChange={(value) => {
                    set("deadline", value);
                  }}
                  className={cn(FIELD, "font-normal")}
                />
              </Labelled>
            ) : null}
          </div>
          {isTask ? (
            <label className="flex items-start gap-3 text-base">
              <input
                type="checkbox"
                checked={draft.auto}
                onChange={(event) => {
                  set("auto", event.target.checked);
                }}
                className="mt-1.5 size-5 shrink-0 accent-primary"
              />
              <span>توزيع المهام تلقائيًا حسب الأولوية، مع تثبيت الاجتماعات</span>
            </label>
          ) : null}
          {notice === null ? null : (
            <p role="alert" className="text-sm text-destructive">
              {notice}
            </p>
          )}
          <button type="submit" disabled={addItem.isPending} className={PRIMARY_BUTTON}>
            إضافة وجدولة
          </button>
        </form>
      </Card>
    </div>
  );
}
