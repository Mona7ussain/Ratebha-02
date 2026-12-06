import { createFileRoute, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
// It only forwards: the sign-in link lands here, and the session lives in the browser.
export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "رَتّبها — خلّي يومك يمشي معك، مو عليك" },
      {
        name: "description",
        content:
          "مساعدك الشخصي يجمع مهام العمل والبيت والدراسة والمواعيد في تقويم واحد ويرتّب يومك.",
      },
      { property: "og:title", content: "رَتّبها — خلّي يومك يمشي معك، مو عليك" },
      {
        property: "og:description",
        content:
          "مساعدك الشخصي يجمع مهام العمل والبيت والدراسة والمواعيد في تقويم واحد ويرتّب يومك.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: async () => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    if (params.has("error")) {
      throw redirect({ to: "/auth", hash: "confirmation-expired", replace: true });
    }
    await supabase.auth.getSession();
    const { data } = await supabase.auth.getUser();
    if (data.user === null) {
      throw redirect({ to: "/auth", replace: true });
    }
    throw redirect({ to: "/today", search: { category: "all" }, replace: true });
  },
});
