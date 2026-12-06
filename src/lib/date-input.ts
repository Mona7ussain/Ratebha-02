import { dateParts, daysInMonth, makeDate } from "./dates";
import { toAr } from "./format";

export function toLatin(value: string): string {
  return value.replaceAll(/[٠-٩]/gu, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export function displayDate(value: string): string {
  if (value === "") {
    return "";
  }
  const parts = dateParts(value);
  return toAr(
    `${String(parts.day).padStart(2, "0")}/${String(parts.month).padStart(2, "0")}/${String(parts.year)}`,
  );
}

export function parseDateInput(text: string): string | null {
  const latin = toLatin(text);
  if (latin === "") {
    return "";
  }
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/u.exec(latin);
  if (match === null) {
    return null;
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    return null;
  }
  return makeDate(year, month, day);
}

export function parseTimeInput(text: string): string | null {
  const latin = toLatin(text);
  if (latin === "") {
    return "";
  }
  const match = /^(\d{1,2}):(\d{2})$/u.exec(latin);
  if (match === null) {
    return null;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) {
    return null;
  }
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}
