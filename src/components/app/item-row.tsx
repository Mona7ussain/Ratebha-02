import { useAddress } from "@/lib/use-address";
import type { ReactElement } from "react";

import { Check, Clock } from "lucide-react";

import type { Category, Item } from "@/lib/model";

import { usePlanner } from "@/lib/use-planner";
import { useToggleItem } from "@/lib/data";
import { dayMonth, toAr } from "@/lib/format";
import { CATEGORY_LABEL } from "@/lib/model";
import { cn } from "@/lib/utils";

const TAG_TONE: Record<Category, string> = {
  work: "bg-primary-soft text-primary-deep",
  personal: "bg-tag-personal text-tag-personal-foreground",
  study: "bg-tag-study text-muted-foreground",
  self: "bg-tag-self text-tag-self-foreground",
};

interface ItemRowProps {
  item: Item;
  conflict: boolean;
  showDate?: boolean;
  showDeadline?: boolean;
}

// One task or appointment: completion circle, title, duration and time, conflict note and category tag.
export function ItemRow({
  item,
  conflict,
  showDate = false,
  showDeadline = false,
}: ItemRowProps): ReactElement {
  const t = useAddress();
  const { goal } = usePlanner();
  const toggle = useToggleItem();
  const date = showDate ? ` · ${dayMonth(item.date)}` : "";
  return (
    <li className="flex items-center gap-4 border-b border-border py-5 last:border-b-0">
      <button
        type="button"
        aria-label={item.done ? `إلغاء إكمال ${item.title}` : `إكمال ${item.title}`}
        aria-pressed={item.done}
        disabled={toggle.isPending}
        onClick={() => {
          toggle.mutate({ item, goal });
        }}
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors",
          item.done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
        )}
      >
        {item.done ? <Check className="size-4" /> : null}
      </button>
      <div className="min-w-0 flex-1">
        <p
          className={cn("text-base font-medium", item.done && "text-muted-foreground line-through")}
        >
          {item.title}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <Clock className="size-3.5 shrink-0" />
          <span>
            {toAr(item.duration_min)} دقيقة ·{" "}
            {item.week_anytime ? "أي وقت هذا الأسبوع" : `${toAr(item.start_time)}${date}`}
          </span>
        </p>
        {showDeadline && item.deadline !== null ? (
          <p className="mt-1 text-sm text-muted-foreground">
            موعد التسليم · {dayMonth(item.deadline)}
          </p>
        ) : null}
        {toggle.isError ? (
          <p role="alert" className="mt-1 text-sm text-destructive">
            {t("ما انحفظ التغيير. حاولي مرة ثانية.")}
          </p>
        ) : null}
        {conflict ? <p className="mt-1 text-sm text-primary-deep">· تعارض في الموعد</p> : null}
      </div>
      <span className={cn("shrink-0 rounded-[10px] px-3 py-1.5 text-sm", TAG_TONE[item.category])}>
        {CATEGORY_LABEL[item.category]}
      </span>
    </li>
  );
}
