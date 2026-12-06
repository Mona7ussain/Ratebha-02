import { streamResponse } from "@lovable.dev/ai-gateway";

import type { ParsedText } from "./model";

import { CATEGORIES, KINDS, parsedTextSchema, PRIORITIES } from "./model";

export interface ParseTextInput {
  text: string;
  today: string;
  timezone: string;
}

const NULLABLE_STRING = { type: ["string", "null"] };

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "intent",
    "kind",
    "title",
    "category",
    "priority",
    "date",
    "start_time",
    "duration_min",
    "deadline",
  ],
  properties: {
    intent: { type: "string", enum: ["add", "plan"] },
    kind: { type: ["string", "null"], enum: [...KINDS, null] },
    title: NULLABLE_STRING,
    category: { type: ["string", "null"], enum: [...CATEGORIES, null] },
    priority: { type: ["string", "null"], enum: [...PRIORITIES, null] },
    date: NULLABLE_STRING,
    start_time: NULLABLE_STRING,
    duration_min: { type: ["integer", "null"] },
    deadline: NULLABLE_STRING,
  },
};

function instructions(input: ParseTextInput): string {
  return [
    "You turn a short note written in Saudi Arabic into a calendar entry for a personal planner.",
    `Today is ${input.today} (YYYY-MM-DD) in the ${input.timezone} time zone. The week starts on Sunday.`,
    'intent is "plan" when the user asks to arrange, organise or redistribute her day or tasks (for example "رتّبي يومي"); otherwise it is "add".',
    'kind is "appointment" for meetings, visits and anything at a fixed time with other people, and "task" for work she does herself.',
    "title is a short Arabic title without the date, time or duration words.",
    "category: work (العمل), personal (شخصي، البيت), study (الدراسة), self (تطوير ذاتي).",
    "date and deadline are YYYY-MM-DD. Resolve relative words such as اليوم, بكرة, بعد بكرة and weekday names to the next matching date. deadline is set only when she names a due date (قبل، تسليم، آخر موعد).",
    "start_time is 24-hour HH:MM. الفجر 05:00, الصبح 09:00, الظهر 12:00, العصر 16:00, المغرب 18:30, العشاء 20:00, الليل 21:00.",
    "duration_min is the length in minutes (ساعتين is 120, نص ساعة is 30).",
    "Leave every field you cannot read from the note as null. Never guess.",
  ].join("\n");
}

async function collectText(input: ParseTextInput): Promise<string> {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions: instructions(input),
    input: input.text,
    text: { format: { type: "json_schema", name: "planner_entry", schema: SCHEMA, strict: true } },
  });
  let text = "";
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      text += event.delta;
    }
  }
  return text;
}

// Asks the AI to read a free-text note. Returns null when it gives no usable answer.
export async function parseTextWithAi(input: ParseTextInput): Promise<ParsedText | null> {
  const text = await collectText(input);
  const parsed = parsedTextSchema.safeParse(JSON.parse(text === "" ? "null" : text));
  return parsed.success ? parsed.data : null;
}
