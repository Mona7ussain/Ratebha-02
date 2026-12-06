// Calendar-date and clock helpers. Dates are "YYYY-MM-DD" strings and times are minutes from midnight.

const DAY_MS = 86_400_000;

function utcMs(date: string): number {
  const [year = "1970", month = "1", day = "1"] = date.split("-");
  return Date.UTC(Number(year), Number(month) - 1, Number(day));
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function toMin(time: string): number {
  const [hours = "0", minutes = "0"] = time.split(":");
  return Number(hours) * 60 + Number(minutes);
}

export function fromMin(total: number): string {
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

export function addDays(date: string, count: number): string {
  return new Date(utcMs(date) + count * DAY_MS).toISOString().slice(0, 10);
}

export function dayDiff(later: string, earlier: string): number {
  return Math.round((utcMs(later) - utcMs(earlier)) / DAY_MS);
}

// 0 is Sunday, the first day of the week.
export function weekdayIndex(date: string): number {
  return new Date(utcMs(date)).getUTCDay();
}

export function weekStart(date: string): string {
  return addDays(date, -weekdayIndex(date));
}

interface DateParts {
  year: number;
  month: number;
  day: number;
}

export function dateParts(date: string): DateParts {
  const [year = "1970", month = "1", day = "1"] = date.split("-");
  return { year: Number(year), month: Number(month), day: Number(day) };
}

export function makeDate(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export interface Clock {
  today: string;
  nowMin: number;
}

// Reads the device's local date and time.
export function clockOf(now: Date): Clock {
  return {
    today: `${String(now.getFullYear())}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`,
    nowMin: now.getHours() * 60 + now.getMinutes(),
  };
}
