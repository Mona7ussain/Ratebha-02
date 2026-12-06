import { dateParts, weekdayIndex } from "./dates";

const DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

const MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

export const WEEKDAY_LETTERS = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];

// Turns every Latin digit into its Eastern Arabic form.
export function toAr(value: number | string): string {
  return String(value).replaceAll(/\d/gu, (digit) => DIGITS[Number(digit)] ?? digit);
}

export function weekdayName(date: string): string {
  return WEEKDAYS[weekdayIndex(date)] ?? "";
}

export function monthName(month: number): string {
  return MONTHS[month - 1] ?? "";
}

// "١٨ مايو"
export function dayMonth(date: string): string {
  const { day, month } = dateParts(date);
  return `${toAr(day)} ${monthName(month)}`;
}

// "الأحد، ١٨ مايو"
export function fullDate(date: string): string {
  return `${weekdayName(date)}، ${dayMonth(date)}`;
}

// "مايو ٢٠٢٥"
export function monthYear(date: string): string {
  const { month, year } = dateParts(date);
  return `${monthName(month)} ${toAr(year)}`;
}

export function percent(value: number): string {
  return `${toAr(Math.round(value * 100))}%`;
}
