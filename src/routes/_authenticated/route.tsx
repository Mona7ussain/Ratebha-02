import type { ReactElement } from "react";

import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useEffect } from "react";

import { AppStateProvider } from "@/components/app/app-state";
import { Shell } from "@/components/app/shell";
import { supabase } from "@/integrations/supabase/client";
import { goalQuery, itemsQuery, profileQuery } from "@/lib/data";
import { RETURNING_KEY } from "@/lib/returning";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user === null) {
      throw redirect({ to: "/auth" });
    }
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(itemsQuery),
      context.queryClient.ensureQueryData(profileQuery),
      context.queryClient.ensureQueryData(goalQuery),
    ]);
  },
  component: SignedInLayout,
  errorComponent: ({ reset }) => (
    <div className="mx-auto max-w-[390px] px-5 py-12 text-center">
      <p className="text-lg">ما قدرنا نحمّل بياناتك.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 rounded-[14px] bg-action px-5 py-3 text-action-foreground"
      >
        حاولي مرة ثانية
      </button>
    </div>
  ),
  notFoundComponent: () => <p className="py-10 text-center">الصفحة غير موجودة.</p>,
});

function SignedInLayout(): ReactElement {
  useEffect(() => {
    window.localStorage.setItem(RETURNING_KEY, "1");
  }, []);

  return (
    <AppStateProvider>
      <Shell>
        <Outlet />
      </Shell>
    </AppStateProvider>
  );
}
