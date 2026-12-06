import { useAddress } from "@/lib/use-address";
import type { LucideIcon } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

import { Link } from "@tanstack/react-router";
import {
  Bell,
  CalendarDays,
  ListChecks,
  Plus,
  Sparkles,
  Sun,
  Target,
  UserRound,
} from "lucide-react";
import { useState } from "react";

import { useUpdateProfile } from "@/lib/data";
import { toAr } from "@/lib/format";
import { REMIND_OPTIONS } from "@/lib/model";
import { usePlanner } from "@/lib/use-planner";

import { useAppState } from "./app-state";
import { ProfileSettings } from "./profile-settings";
import { reminderText, useReminder } from "./reminder-banner";

const TABS: ReadonlyArray<{
  to: "/today" | "/calendar" | "/tasks" | "/goals" | "/assistant";
  label: string;
  icon: LucideIcon;
}> = [
  { to: "/today", label: "يومك", icon: Sun },
  { to: "/calendar", label: "التقويم", icon: CalendarDays },
  { to: "/tasks", label: "مهامي", icon: ListChecks },
  { to: "/goals", label: "أهدافي", icon: Target },
  { to: "/assistant", label: "المساعد", icon: Sparkles },
];

export function Logo(): ReactElement {
  return (
    <div className="flex items-center gap-2">
      <Sparkles className="size-7 text-primary" aria-hidden="true" />
      <span className="text-3xl font-black">
        رَتّبها<span className="text-primary"> .</span>
      </span>
    </div>
  );
}

function RemindersBox({ onClose }: { onClose: () => void }): ReactElement {
  const t = useAddress();
  const { profile } = usePlanner();
  const reminder = useReminder();
  const update = useUpdateProfile();
  return (
    <>
      <button
        type="button"
        aria-label="إغلاق التذكيرات"
        className="fixed inset-0 z-30 cursor-default"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-label="التذكيرات الاستباقية"
        className="absolute top-16 left-0 z-40 w-[300px] rounded-[24px] border border-border bg-card p-5 shadow-pop"
      >
        <h2 className="text-lg font-bold">التذكيرات الاستباقية</h2>
        <p className="mt-3 text-sm text-muted-foreground">
          {reminder === null ? "ما فيه تذكير قريب" : reminderText(reminder)}
        </p>
        <button
          type="button"
          disabled={update.isPending}
          onClick={() => {
            update.mutate({
              id: profile.id,
              patch: { reminders_enabled: !profile.reminders_enabled },
            });
          }}
          className="mt-4 h-12 w-full rounded-[14px] bg-primary-soft text-base font-medium"
        >
          {profile.reminders_enabled ? "إيقاف التذكيرات" : "تشغيل التذكيرات"}
        </button>
        <label className="mt-4 flex items-center gap-3 text-base">
          <span>{t("ذكّريني قبل")}</span>
          <select
            value={profile.remind_before_min}
            onChange={(event) => {
              update.mutate({
                id: profile.id,
                patch: { remind_before_min: Number(event.target.value) },
              });
            }}
            className="h-9 rounded-[10px] border border-border bg-card px-2 text-sm"
          >
            {REMIND_OPTIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {toAr(minutes)} دقيقة
              </option>
            ))}
          </select>
        </label>
        <p className="mt-4 text-xs leading-6 text-muted-foreground">
          داخل التطبيق فقط أثناء فتحه؛ لا توجد إشعارات خلفية أو رسائل خارجية.
        </p>
      </div>
    </>
  );
}

function Header(): ReactElement {
  const [profileOpen, setProfileOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const reminder = useReminder();
  return (
    <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pb-8">
      <Logo />
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          aria-label="إعدادات الملف الشخصي"
          onClick={() => {
            setProfileOpen(true);
          }}
          className="flex size-12 items-center justify-center rounded-[16px] border border-border bg-card"
        >
          <UserRound className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="التذكيرات"
          aria-expanded={open}
          onClick={() => {
            setOpen((value) => !value);
          }}
          className="relative z-40 flex size-12 items-center justify-center rounded-[16px] border border-border bg-card"
        >
          <Bell className="size-5" />
          {reminder === null ? null : (
            <span
              className="absolute top-2.5 right-2.5 size-2 rounded-full bg-primary"
              data-testid="bell-dot"
            />
          )}
        </button>
      </div>
      {profileOpen ? (
        <ProfileSettings
          onClose={() => {
            setProfileOpen(false);
          }}
        />
      ) : null}
      {open ? (
        <RemindersBox
          onClose={() => {
            setOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function BottomBar(): ReactElement {
  const { openAdd } = useAppState();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20">
      <div className="relative mx-auto w-full planner-nav">
        <button
          type="button"
          aria-label="إضافة"
          onClick={() => {
            openAdd();
          }}
          className="pointer-events-auto absolute -top-18 left-5 flex size-14 items-center justify-center rounded-[16px] bg-action text-action-foreground shadow-fab"
        >
          <Plus className="size-6" />
        </button>
        <nav
          aria-label="التنقل الرئيسي"
          className="pointer-events-auto grid grid-cols-5 gap-1 rounded-t-[28px] border-t border-border bg-card px-3 pt-3 pb-5"
        >
          {TABS.map((tab) => (
            <Link
              key={tab.to}
              to={tab.to}
              search={{}}
              className="flex flex-col items-center gap-1.5 rounded-[18px] py-2.5 text-sm text-muted-foreground"
              activeProps={{ className: "bg-primary-soft text-primary-deep" }}
            >
              <tab.icon className="size-6" aria-hidden="true" />
              <span>{tab.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

// The frame shared by every signed-in screen: header, page content, footer line, add button and tabs.
export function Shell({ children }: { children: ReactNode }): ReactElement {
  return (
    <div className="planner-shell mx-auto min-h-dvh w-full px-5 pt-6 pb-44">
      <Header />
      <main>{children}</main>
      <p className="pt-8 text-center text-sm text-muted-foreground">
        رَتّبها… وخلّ يومك يمشي معك، مو عليك.
      </p>
      <BottomBar />
    </div>
  );
}
