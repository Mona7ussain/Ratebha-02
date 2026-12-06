import { z } from "zod";

export const addressToneSchema = z.enum(["feminine", "masculine"]);
export type AddressTone = z.infer<typeof addressToneSchema>;

const WORDS: ReadonlyArray<readonly [string, string]> = [
  ["أضيفيه", "أضفه"],
  ["تعتمديها", "تعتمدها"],
  ["تأجّلينها", "تأجّلها"],
  ["تضيفينها", "تضيفها"],
  ["تغيّرين", "تغيّر"],
  ["تنجزين", "تنجز"],
  ["تبدئين", "تبدأ"],
  ["تقدرين", "تقدر"],
  ["تبينه", "تبيه"],
  ["أنتِ", "أنتَ"],
  ["أنجزتِ", "أنجزتَ"],
  ["ذكّريني", "ذكّرني"],
  ["متاحة من", "متاح من"],
  ["اكتبيها", "اكتبها"],
  ["شوفيها", "شوفها"],
  ["اكتبي", "اكتب"],
  ["اختاري", "اختر"],
  ["فعّلي", "فعّل"],
  ["حاولي", "حاول"],
  ["جرّبي", "جرّب"],
  ["أضيفي", "أضف"],
  ["حدّدي", "حدّد"],
  ["غيّري", "غيّر"],
  ["خلّي", "خلّ"],
  ["عبّي", "عبّ"],
  ["خذي", "خذ"],
  ["شوفي", "شوف"],
  ["رتّبي", "رتّب"],
  ["كمّلي", "كمّل"],
];

// Only app-authored copy is passed here; names and task titles are never rewritten.
export function addressText(text: string, tone: AddressTone): string {
  if (tone === "feminine") {
    return text;
  }
  return WORDS.reduce(
    (result, [feminine, masculine]) => result.replaceAll(feminine, masculine),
    text,
  );
}
