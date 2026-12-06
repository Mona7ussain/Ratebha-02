import { GatewayError } from "@lovable.dev/ai-gateway";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import type { ParsedText } from "./model";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { parseTextWithAi } from "./parse-text.server";

const inputSchema = z.object({
  text: z.string().min(1).max(500),
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
  timezone: z.string().max(64),
});

export interface ParseTextResult {
  parsed: ParsedText | null;
  error: string | null;
}

// Turns a free-text note into planner fields. Signed-in users only.
export const parseText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<ParseTextResult> => {
    try {
      const parsed = await parseTextWithAi(data);
      return { parsed, error: parsed === null ? "unreadable" : null };
    } catch (error) {
      if (error instanceof GatewayError || error instanceof SyntaxError) {
        return { parsed: null, error: "unavailable" };
      }
      throw error;
    }
  });
