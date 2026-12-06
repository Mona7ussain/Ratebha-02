import { useAddress } from "@/lib/use-address";
import type { ReactElement } from "react";

import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, CalendarDays, Sparkles } from "lucide-react";
import { useState } from "react";

import type { Move } from "@/lib/schedule";

import { ArabicInput } from "@/components/app/arabic-input";
import { useAppState } from "@/components/app/app-state";
import { Card, FIELD, PRIMARY_BUTTON } from "@/components/app/card";
import { PageFrame } from "@/components/app/page-frame";
import { useApplyMoves, useUpdateProfile } from "@/lib/data";
import { toMin } from "@/lib/dates";
import { dayMonth, fullDate, toAr } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { parseText } from "@/lib/parse-text.functions";
import { conflictPlans, distribute, findConflicts, slotTime } from "@/lib/schedule";
import { usePlanner } from "@/lib/use-planner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () =>
    pageHead("المساعد الذكي", "خطتان لحل التعارض وتوزيع يناسب وقتك، للمراجعة قبل الاعتماد."),
  component: AssistantPage,
});

function PlanChoice({
  label,
  move,
  onApprove,
  pending,
}: {
  label: string;
  move: Move | null;
  onApprove: (move: Move) => void;
  pending: boolean;
}): ReactElement {
  const t = useAddress();
  return (
    <div className="mt-4 rounded-[20px] border border-primary-ring bg-primary-soft p-4">
      <h3 className="text-xl font-bold">الخطة {label}</h3>
      {move === null ? (
        <p className="mt-3 text-base text-muted-foreground">
          {t("ما لقينا وقت متاح يكفي. غيّري ساعاتك المتاحة.")}
        </p>
      ) : (
        <>
          <p className="mt-3 text-base leading-8">
            نقل «{move.item.title}» إلى {fullDate(move.slot.date)}، الساعة{" "}
            {toAr(slotTime(move.slot))}.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">بقية المواعيد تبقى كما هي.</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              onApprove(move);
            }}
            className={`${PRIMARY_BUTTON} mt-5`}
          >
            اعتماد {label}
          </button>
        </>
      )}
    </div>
  );
}

function AssistantPage(): ReactElement {
  const t = useAddress();
  const { items, profile } = usePlanner();
  const { clock, openAdd } = useAppState();
  const update = useUpdateProfile();
  const apply = useApplyMoves();
  const parse = useServerFn(parseText);
  const [from, setFrom] = useState(profile.available_from);
  const [to, setTo] = useState(profile.available_to);
  const [showPlan, setShowPlan] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [text, setText] = useState("");
  const hours = { from: toMin(from), to: toMin(to) };
  const validHours = hours.to > hours.from;
  const [pair] = findConflicts(items);
  const choices = pair === undefined ? null : conflictPlans(pair, items, hours, clock);
  const plan = distribute(items, hours, clock);

  function propose(): void {
    if (!validHours) {
      setNotice("وقت النهاية لازم يكون بعد وقت البداية.");
      return;
    }
    update.mutate(
      { id: profile.id, patch: { available_from: from, available_to: to } },
      {
        onSuccess: () => {
          setShowPlan(true);
        },
        onError: () => {
          setNotice(t("ما انحفظت الساعات المتاحة. حاولي مرة ثانية."));
        },
      },
    );
    setNotice(null);
  }

  function approve(moves: ReadonlyArray<Move>, message: string): void {
    if (!validHours || update.isPending) {
      return;
    }
    apply.mutate(moves, {
      onSuccess: () => {
        setNotice(message);
        setShowPlan(false);
      },
      onError: () => {
        setNotice(t("ما انحفظت الخطة. حاولي مرة ثانية."));
      },
    });
  }

  const send = useMutation({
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
        setNotice(t("ما قدرنا نقرأ الطلب. جرّبي مرة ثانية أو أضيفيه من زر الإضافة."));
        return;
      }
      if (result.parsed.intent === "plan") {
        propose();
      } else {
        openAdd(result.parsed);
      }
      setText("");
    },
    onError: () => {
      setNotice(t("ما قدرنا نقرأ الطلب. جرّبي مرة ثانية أو أضيفيه من زر الإضافة."));
    },
  });

  return (
    <PageFrame
      eyebrow="كل شيء في مكانه"
      title="المساعد الذكي"
      subtitle={t("خلّي يومك يمشي معك، مو عليك.")}
    >
      {notice === null ? null : (
        <p role="status" className="rounded-[18px] bg-primary-soft px-5 py-4 text-base">
          {notice}
        </p>
      )}
      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">
            {pair === undefined ? "جدولك بدون تعارض" : t("اختاري خطة تناسبك")}
          </h2>
          <CalendarDays className="size-5 shrink-0" aria-hidden="true" />
        </div>
        {pair === undefined || choices === null ? (
          <p className="mt-4 text-base leading-8 text-muted-foreground">
            ما فيه مواعيد متداخلة ضمن مهامك غير المكتملة. أي تعارض جديد يظهر هنا تلقائيًا.
          </p>
        ) : (
          <>
            <p className="mt-4 text-base leading-8 text-muted-foreground">
              يتداخل «{pair[0].title}» مع «{pair[1].title}» يوم {fullDate(pair[0].date)}. كل خطة
              تغيّر موعدًا واحدًا فقط.
            </p>
            <PlanChoice
              label="أ"
              move={choices.a}
              pending={apply.isPending || update.isPending || !validHours}
              onApprove={(move) => {
                approve([move], "تم اعتماد الخطة");
              }}
            />
            <PlanChoice
              label="ب"
              move={choices.b}
              pending={apply.isPending || update.isPending || !validHours}
              onApprove={(move) => {
                approve([move], "تم اعتماد الخطة");
              }}
            />
          </>
        )}
      </Card>
      <Card tone="ink">
        <Sparkles className="size-8 text-primary-ring" aria-hidden="true" />
        <h2 className="mt-6 text-[1.75rem] leading-snug font-bold">جدول يتكيّف مع يومك.</h2>
        <p className="mt-4 text-base leading-8 text-primary-soft">
          {t(
            "حدّدي وقتك، ونوزّع المهام حسب الأولوية والتسليم. الاجتماعات ثابتة، وأي تغيير في وقتك ينتج خطة بديلة للمراجعة.",
          )}
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <label className="flex min-w-0 flex-col gap-2 text-base">
            {t("متاحة من")}
            <ArabicInput
              kind="time"
              value={from}
              disabled={update.isPending || apply.isPending}
              onChange={(value) => {
                setFrom(value);
                setShowPlan(false);
              }}
              className={cn(FIELD, "border-ink-field bg-ink-field text-ink-foreground")}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-2 text-base">
            إلى
            <ArabicInput
              kind="time"
              value={to}
              disabled={update.isPending || apply.isPending}
              onChange={(value) => {
                setTo(value);
                setShowPlan(false);
              }}
              className={cn(FIELD, "border-ink-field bg-ink-field text-ink-foreground")}
            />
          </label>
        </div>
        <p className="mt-4 text-sm leading-7 text-primary-soft">
          التوزيع خلال ٧ أيام، وقبل موعد التسليم إن وُجد.
        </p>
        <button
          type="button"
          disabled={update.isPending || apply.isPending}
          onClick={propose}
          className="mt-5 h-13 w-full rounded-[14px] bg-primary text-primary-foreground text-base font-medium"
        >
          اقتراح توزيع ذكي
        </button>
      </Card>
      {showPlan ? (
        <Card>
          <h2 className="text-2xl font-bold">الخطة المتكيفة مع وقتك</h2>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            {t("هذه معاينة حسب الساعات المحفوظة. لن تتغير مواعيدك حتى تعتمديها.")}
          </p>
          {plan.placed.length === 0 && plan.unplaced.length === 0 ? (
            <p className="mt-5 text-base">ما فيه مهام تحتاج إعادة توزيع.</p>
          ) : null}
          <ul className="mt-4">
            {plan.placed.map((move) => (
              <li key={move.item.id} className="border-b border-border py-4 text-base">
                <p className="font-medium">{move.item.title}</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  ← {dayMonth(move.slot.date)} · {toAr(slotTime(move.slot))}
                </p>
              </li>
            ))}
            {plan.unplaced.map((item) => (
              <li key={item.id} className="border-b border-border py-4 text-base">
                <p className="font-medium">{item.title}</p>
                <p className="mt-2 text-sm text-primary-deep">{t("تقدرين تأجّلينها")}</p>
              </li>
            ))}
          </ul>
          {plan.placed.length === 0 ? null : (
            <button
              type="button"
              disabled={apply.isPending || update.isPending || !validHours}
              onClick={() => {
                approve(plan.placed, "تم اعتماد التوزيع");
              }}
              className={`${PRIMARY_BUTTON} mt-5`}
            >
              اعتماد التوزيع
            </button>
          )}
        </Card>
      ) : null}
      <form
        className="grid grid-cols-[minmax(0,1fr)_52px] gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim() !== "") {
            send.mutate(text.trim());
          }
        }}
      >
        <input
          aria-label="طلب للمساعد"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
          placeholder={t("أضيفي موعد، أو رتّبي يومي…")}
          className={FIELD}
        />
        <button
          type="submit"
          aria-label="إرسال"
          disabled={send.isPending || text.trim() === ""}
          className="flex h-12 items-center justify-center rounded-[14px] bg-action text-action-foreground disabled:opacity-50"
        >
          <ArrowLeft className="size-5" />
        </button>
      </form>
      {send.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          نقرأ طلبك…
        </p>
      ) : null}
    </PageFrame>
  );
}
