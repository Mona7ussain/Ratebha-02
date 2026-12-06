import type { ReactElement } from "react";

import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { addressToneSchema } from "@/lib/address";
import { useUpdateProfile } from "@/lib/data";
import { usePlanner } from "@/lib/use-planner";
import { FIELD, PRIMARY_BUTTON } from "./card";

export function ProfileSettings({ onClose }: { onClose: () => void }): ReactElement {
  const { profile } = usePlanner();
  const [name, setName] = useState(profile.name);
  const [tone, setTone] = useState(profile.address_tone);
  const [notice, setNotice] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const update = useUpdateProfile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function leave(): Promise<void> {
    setLeaving(true);
    await queryClient.cancelQueries();
    queryClient.clear();
    const result = await supabase.auth.signOut();
    if (result.error !== null) {
      setNotice("تعذّر تسجيل الخروج. يرجى المحاولة مرة أخرى.");
      setLeaving(false);
      return;
    }
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent
        className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-[28px] bg-card p-6"
        dir="rtl"
      >
        <DialogTitle>إعدادات الملف الشخصي</DialogTitle>
        <DialogDescription>الاسم وصيغة الخطاب المستخدمة في رَتّبها.</DialogDescription>
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            setNotice(null);
            if (name.trim() === "") {
              setNotice("يرجى كتابة الاسم.");
              return;
            }
            update.mutate(
              { id: profile.id, patch: { name: name.trim(), address_tone: tone } },
              {
                onSuccess: () => {
                  setNotice("تم حفظ الملف الشخصي.");
                },
                onError: () => {
                  setNotice("تعذّر الحفظ. يرجى المحاولة مرة أخرى.");
                },
              },
            );
          }}
        >
          <label className="flex flex-col gap-2">
            <span>الاسم</span>
            <input
              className={FIELD}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
              required
              maxLength={40}
              autoComplete="name"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span>صيغة الخطاب</span>
            <select
              className={FIELD}
              value={tone}
              onChange={(event) => {
                setTone(addressToneSchema.parse(event.target.value));
              }}
            >
              <option value="feminine">مؤنث</option>
              <option value="masculine">مذكر</option>
            </select>
          </label>
          <button className={PRIMARY_BUTTON} type="submit" disabled={update.isPending || leaving}>
            حفظ التغييرات
          </button>
          {notice === null ? null : (
            <p role="status" className="text-sm leading-7">
              {notice}
            </p>
          )}
        </form>
        <button
          type="button"
          disabled={leaving || update.isPending}
          onClick={() => {
            void leave();
          }}
          className="min-h-12 text-sm text-destructive"
        >
          تسجيل الخروج
        </button>
      </DialogContent>
    </Dialog>
  );
}
