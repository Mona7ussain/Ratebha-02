import { z } from "zod";
import { addressToneSchema } from "./address";

export const KINDS = ["task", "appointment"] satisfies ["task", "appointment"];
export const CATEGORIES = ["work", "personal", "study", "self"] satisfies [
  "work",
  "personal",
  "study",
  "self",
];
export const PRIORITIES = ["high", "medium", "low"] satisfies ["high", "medium", "low"];
export const DURATIONS = [15, 30, 45, 60, 90, 120];
export const REMIND_OPTIONS = [10, 15, 30, 60];

export type Kind = (typeof KINDS)[number];
export type Category = (typeof CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  work: "العمل",
  personal: "شخصي",
  study: "الدراسة",
  self: "تطوير ذاتي",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  high: "عالية",
  medium: "متوسطة",
  low: "منخفضة",
};

export const DEFAULT_STAGES = [
  "الأساسيات",
  "التعلّم والممارسة",
  "تطبيق المهارة",
  "المشروع النهائي",
];

const timeField = z.string().transform((value) => value.slice(0, 5));

export const itemSchema = z.object({
  id: z.string(),
  kind: z.enum(KINDS),
  title: z.string(),
  category: z.enum(CATEGORIES),
  priority: z.enum(PRIORITIES),
  date: z.string(),
  start_time: timeField,
  duration_min: z.number(),
  deadline: z.string().nullable(),
  done: z.boolean(),
  auto_schedule: z.boolean(),
  goal_id: z.string().nullable(),
  week_anytime: z.boolean(),
});

export const profileSchema = z.object({
  id: z.string(),
  name: z.string(),
  address_tone: addressToneSchema,
  available_from: timeField,
  available_to: timeField,
  remind_before_min: z.number(),
  reminders_enabled: z.boolean(),
});

export const goalSchema = z.object({
  id: z.string(),
  title: z.string(),
  total_steps: z.number(),
  done_steps: z.number(),
  stage_names: z.array(z.string()),
});

export type Item = z.infer<typeof itemSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Goal = z.infer<typeof goalSchema>;

export type NewItem = Omit<Item, "id" | "done">;

// What the free-text parser understood; a field it could not read is null.
export const parsedTextSchema = z.object({
  intent: z.enum(["add", "plan"]),
  kind: z.enum(KINDS).nullable(),
  title: z.string().nullable(),
  category: z.enum(CATEGORIES).nullable(),
  priority: z.enum(PRIORITIES).nullable(),
  date: z.string().nullable(),
  start_time: z.string().nullable(),
  duration_min: z.number().nullable(),
  deadline: z.string().nullable(),
});

export type ParsedText = z.infer<typeof parsedTextSchema>;
