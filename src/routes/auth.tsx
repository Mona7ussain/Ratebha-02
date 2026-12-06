import type { ReactElement } from "react";

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Card, FIELD, PRIMARY_BUTTON } from "@/components/app/card";
import { Logo } from "@/components/app/shell";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/head";
import type { AddressTone } from "@/lib/address";
import { addressToneSchema } from "@/lib/address";

export const Route = createFileRoute("/auth")({
  head: () =>
    pageHead("الدخول وإنشاء حساب", "الدخول إلى رَتّبها بالبريد وكلمة المرور أو حساب Google."),
  component: AuthPage,
});

function AuthPage(): ReactElement {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tone, setTone] = useState<AddressTone>("feminine");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setReady(true);
    const params = new URLSearchParams(window.location.hash.slice(1));
    if (params.has("error") || window.location.hash === "#confirmation-expired") {
      setError("رابط التأكيد غير صالح أو انتهت صلاحيته. يمكن طلب رابط جديد أدناه.");
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  async function submit(): Promise<void> {
    if (mode !== "login" && name.trim() === "") {
      setError("يرجى كتابة الاسم.");
      return;
    }
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "login") {
        const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (result.error !== null) {
          setError(
            result.error.code === "email_not_confirmed"
              ? "يلزم تأكيد البريد أولًا. يمكن طلب رابط جديد أدناه."
              : "تعذّر الدخول. يرجى التحقق من البريد وكلمة المرور.",
          );
          return;
        }
        await navigate({ to: "/today", search: { category: "all" }, replace: true });
      } else {
        const result = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: { name: name.trim(), address_tone: tone },
          },
        });
        if (result.error !== null) {
          setError(
            result.error.code === "over_email_send_rate_limit"
              ? "وصل إرسال رسائل التأكيد إلى الحد المؤقت. يرجى المحاولة لاحقًا."
              : "تعذّر إنشاء الحساب. يرجى التحقق من البيانات أو استخدام تسجيل الدخول إن كان الحساب موجودًا.",
          );
          return;
        }
        if (result.data.session === null) {
          setNotice(
            "تم إرسال طلب تأكيد البريد. يرجى فتح رابط التأكيد من البريد، ثم العودة للدخول بكلمة المرور. إذا كان الحساب موجودًا، يمكن استخدام تبويب تسجيل الدخول.",
          );
        } else {
          await navigate({ to: "/today", search: { category: "all" }, replace: true });
        }
      }
    } catch {
      setError("تعذّر الاتصال. يرجى المحاولة مرة أخرى.");
    } finally {
      setPending(false);
    }
  }

  async function google(): Promise<void> {
    setPending(true);
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error !== undefined && result.error !== null) {
        setError("تعذّر الدخول عبر Google. يرجى المحاولة مرة أخرى.");
      } else if (result.redirected !== true) {
        await navigate({ to: "/today", search: { category: "all" }, replace: true });
      }
    } catch {
      setError("تعذّر الاتصال بحساب Google. يرجى المحاولة مرة أخرى.");
    } finally {
      setPending(false);
    }
  }

  async function resend(): Promise<void> {
    if (email.trim() === "") {
      setError("يرجى كتابة البريد أولًا.");
      return;
    }
    setPending(true);
    try {
      const result = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/` },
      });
      setError(
        result.error === null
          ? null
          : "تعذّر إرسال التأكيد الآن. يرجى التحقق من البريد أو المحاولة لاحقًا.",
      );
      setNotice(
        result.error === null
          ? "تم طلب رابط تأكيد جديد. يرجى مراجعة البريد والرسائل غير المرغوب فيها."
          : null,
      );
    } catch {
      setError("تعذّر الاتصال. يرجى المحاولة مرة أخرى.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-5 pt-6 pb-10 sm:pt-12">
      <Logo />
      <header className="pt-8">
        <p className="text-sm text-muted-foreground">كل شيء في مكانه</p>
        <h1 className="mt-3 text-[2.25rem] leading-tight font-bold">
          أهلًا فيك<span className="text-primary">.</span>
        </h1>
        <p className="mt-3 text-base text-muted-foreground">يومك يمشي معك، مو عليك.</p>
      </header>
      <Card className="mt-6">
        <div
          role="tablist"
          aria-label="الحساب"
          className="mb-6 grid grid-cols-2 gap-2 rounded-[16px] bg-secondary p-1"
        >
          {(["login", "signup"] satisfies Array<"login" | "signup">).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={mode === tab}
              disabled={pending}
              onClick={() => {
                setMode(tab);
                setError(null);
                setNotice(null);
                setPassword("");
              }}
              className={`min-h-12 rounded-[14px] px-2 text-sm font-medium ${mode === tab ? "bg-card text-foreground" : "text-muted-foreground"}`}
            >
              {tab === "login" ? "تسجيل الدخول" : "إنشاء حساب جديد"}
            </button>
          ))}
        </div>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {mode === "signup" ? (
            <label className="flex flex-col gap-2">
              <span>الاسم</span>
              <input
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                }}
                autoComplete="name"
                required
                maxLength={40}
                className={FIELD}
              />
            </label>
          ) : null}
          <label className="flex flex-col gap-2">
            <span>الإيميل</span>
            <input
              type="email"
              dir="ltr"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
              autoComplete="email"
              required
              className={`${FIELD} text-right`}
            />
          </label>
          <label className="flex flex-col gap-2">
            <span>كلمة المرور</span>
            <input
              type="password"
              dir="ltr"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
              minLength={mode === "signup" ? 8 : 1}
              className={`${FIELD} text-right`}
            />
            {mode === "signup" ? (
              <span className="text-xs text-muted-foreground">٨ أحرف على الأقل</span>
            ) : null}
          </label>
          {mode === "signup" ? (
            <label className="flex flex-col gap-2">
              <span>صيغة الخطاب</span>
              <select
                value={tone}
                onChange={(event) => {
                  setTone(addressToneSchema.parse(event.target.value));
                }}
                className={FIELD}
              >
                <option value="feminine">مؤنث</option>
                <option value="masculine">مذكر</option>
              </select>
            </label>
          ) : null}
          {error === null ? null : (
            <p role="alert" className="text-sm leading-7 text-destructive">
              {error}
            </p>
          )}
          {notice === null ? null : (
            <p role="status" className="text-sm leading-7 text-primary-deep">
              {notice}
            </p>
          )}
          <button type="submit" disabled={!ready || pending} className={PRIMARY_BUTTON}>
            {pending ? "لحظة…" : mode === "login" ? "تسجيل الدخول" : "إنشاء الحساب"}
          </button>
        </form>
        {notice !== null || error !== null ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              void resend();
            }}
            className="mt-4 min-h-11 w-full text-sm text-primary-deep"
          >
            إعادة إرسال تأكيد البريد
          </button>
        ) : null}
        <div className="my-5 flex items-center gap-3 text-sm text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          أو
          <span className="h-px flex-1 bg-border" />
        </div>
        <button
          type="button"
          disabled={!ready || pending}
          onClick={() => {
            void google();
          }}
          className="google-button"
        >
          <svg
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="18"
            height="18"
          >
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          المتابعة باستخدام Google
        </button>
      </Card>
      <p className="mt-auto pt-8 text-center text-sm text-muted-foreground">
        رَتّبها… يومك يمشي معك، مو عليك.
      </p>
    </div>
  );
}
