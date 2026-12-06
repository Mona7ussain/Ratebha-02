import type { Clock } from "./dates";
import type { Goal, Item, Priority } from "./model";

import { addDays, dayDiff, toMin } from "./dates";

// The hours of the day the user is available, in minutes from midnight.
export interface DayWindow {
  from: number;
  to: number;
}

export interface Slot {
  date: string;
  start: number;
}

export interface ConflictPlans {
  a: Move | null;
  b: Move | null;
}

export interface Distribution {
  placed: Array<Move>;
  unplaced: Array<Item>;
}

export interface Move {
  item: Item;
  slot: Slot;
}

interface Gap {
  start: number;
  end: number;
}

interface SlotSearch {
  fromDate: string;
  days: number;
  maxDate?: string | null;
  notBefore?: Slot;
}

const PRIORITY_POINTS: Record<Priority, number> = { high: 3, medium: 2, low: 1 };
const PLAN_SEARCH_DAYS = 14;
const DISTRIBUTE_DAYS = 7;
const STAGES = 4;

function endMin(item: Item): number {
  return toMin(item.start_time) + item.duration_min;
}

function overlaps(first: Item, second: Item): boolean {
  return (
    first.date === second.date &&
    toMin(first.start_time) < endMin(second) &&
    toMin(second.start_time) < endMin(first)
  );
}

function byDateTime(first: Item, second: Item): number {
  return (
    first.date.localeCompare(second.date) || toMin(first.start_time) - toMin(second.start_time)
  );
}

export function sortItems(items: ReadonlyArray<Item>): Array<Item> {
  return items.toSorted((first, second) => byDateTime(first, second));
}

// Every pair of unfinished items on the same day whose times overlap, earliest first.
export function findConflicts(items: ReadonlyArray<Item>): Array<[Item, Item]> {
  const open = sortItems(items.filter((item) => !item.done));
  return open.flatMap((first, index) =>
    open
      .slice(index + 1)
      .filter((second) => overlaps(first, second))
      .map((second): [Item, Item] => [first, second]),
  );
}

export function conflictIds(items: ReadonlyArray<Item>): Set<string> {
  return new Set(findConflicts(items).flatMap(([first, second]) => [first.id, second.id]));
}

// The free stretches of one day inside the available hours; today starts from the current time.
export function freeGaps(
  items: ReadonlyArray<Item>,
  date: string,
  hours: DayWindow,
  clock: Clock,
): Array<Gap> {
  if (date < clock.today) {
    return [];
  }
  const opening = date === clock.today ? Math.max(hours.from, clock.nowMin) : hours.from;
  const busy = sortItems(items.filter((item) => !item.done && item.date === date));
  const gaps: Array<Gap> = [];
  let cursor = opening;
  for (const item of busy) {
    const start = toMin(item.start_time);
    if (start > cursor) {
      gaps.push({ start: cursor, end: Math.min(start, hours.to) });
    }
    cursor = Math.max(cursor, endMin(item));
  }
  gaps.push({ start: cursor, end: hours.to });
  return gaps.filter((gap) => gap.end > gap.start);
}

function slotInDay(gaps: ReadonlyArray<Gap>, duration: number, earliest: number): number | null {
  for (const gap of gaps) {
    const start = Math.max(gap.start, earliest);
    if (gap.end - start >= duration) {
      return start;
    }
  }
  return null;
}

// The first free stretch long enough for the duration, on the starting day and then the days after it.
export function findSlot(
  items: ReadonlyArray<Item>,
  duration: number,
  hours: DayWindow,
  clock: Clock,
  search: SlotSearch,
): Slot | null {
  const first = search.fromDate < clock.today ? clock.today : search.fromDate;
  for (let offset = 0; offset < search.days; offset += 1) {
    const date = addDays(first, offset);
    const pastLimit =
      search.maxDate !== undefined && search.maxDate !== null && date > search.maxDate;
    if (pastLimit) {
      return null;
    }
    const tooEarly = search.notBefore !== undefined && date < search.notBefore.date;
    if (!tooEarly) {
      const earliest = search.notBefore?.date === date ? search.notBefore.start : 0;
      const start = slotInDay(freeGaps(items, date, hours, clock), duration, earliest);
      if (start !== null) {
        return { date, start };
      }
    }
  }
  return null;
}

function moveOf(
  target: Item,
  items: ReadonlyArray<Item>,
  hours: DayWindow,
  clock: Clock,
  notBefore?: Slot,
): Move | null {
  const others = items.filter((item) => item.id !== target.id);
  const search: SlotSearch = { fromDate: target.date, days: PLAN_SEARCH_DAYS };
  const slot = findSlot(
    others,
    target.duration_min,
    hours,
    clock,
    notBefore === undefined ? search : { ...search, notBefore },
  );
  return slot === null ? null : { item: target, slot };
}

// Two ways out of a conflict, each moving one item. A fixed appointment is never moved when the
// other side is a task: both plans then move the task, to two different times.
export function conflictPlans(
  pair: readonly [Item, Item],
  items: ReadonlyArray<Item>,
  hours: DayWindow,
  clock: Clock,
): ConflictPlans {
  const [first, second] = pair;
  if (first.kind === second.kind) {
    return { a: moveOf(first, items, hours, clock), b: moveOf(second, items, hours, clock) };
  }
  const task = first.kind === "task" ? first : second;
  const planA = moveOf(task, items, hours, clock);
  if (planA === null) {
    return { a: null, b: null };
  }
  const after: Slot = { date: planA.slot.date, start: planA.slot.start + task.duration_min };
  return { a: planA, b: moveOf(task, items, hours, clock, after) };
}

// Minutes of the longest free stretch left today inside the available hours.
export function longestFreeToday(
  items: ReadonlyArray<Item>,
  hours: DayWindow,
  clock: Clock,
): number {
  return freeGaps(items, clock.today, hours, clock).reduce(
    (longest, gap) => Math.max(longest, gap.end - gap.start),
    0,
  );
}

function deadlinePoints(deadline: string | null, today: string): number {
  if (deadline === null) {
    return 0;
  }
  const days = dayDiff(deadline, today);
  if (days <= 0) {
    return 3;
  }
  if (days <= 2) {
    return 2;
  }
  return days <= 7 ? 1 : 0;
}

// Priority x 2, plus how close the deadline is, plus 1 when the task fits the free time right now.
export function startScore(item: Item, freeNow: number, today: string): number {
  const fits = item.duration_min <= freeNow ? 1 : 0;
  return PRIORITY_POINTS[item.priority] * 2 + deadlinePoints(item.deadline, today) + fits;
}

// The unfinished task of today worth starting first.
export function suggestStart(
  items: ReadonlyArray<Item>,
  hours: DayWindow,
  clock: Clock,
): Item | null {
  const todays = sortItems(
    items.filter((item) => item.kind === "task" && !item.done && item.date === clock.today),
  );
  const gap = freeGaps(items, clock.today, hours, clock).find(
    (entry) => entry.start <= clock.nowMin && entry.end > clock.nowMin,
  );
  const freeNow = gap === undefined ? 0 : gap.end - clock.nowMin;
  let best: Item | null = null;
  let bestScore = -1;
  for (const item of todays) {
    const score = startScore(item, freeNow, clock.today);
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return best;
}

export function isOverdue(item: Item, clock: Clock): boolean {
  if (item.done) {
    return false;
  }
  return (
    item.date < clock.today || (item.date === clock.today && toMin(item.start_time) < clock.nowMin)
  );
}

function byUrgency(first: Item, second: Item): number {
  if (first.deadline !== second.deadline) {
    if (first.deadline === null) {
      return 1;
    }
    if (second.deadline === null) {
      return -1;
    }
    return first.deadline.localeCompare(second.deadline);
  }
  return PRIORITY_POINTS[second.priority] - PRIORITY_POINTS[first.priority];
}

// Proposes new times for the tasks that are auto-scheduled or overdue. Appointments and the other
// tasks stay where they are. Nothing is saved: the caller applies the moves once approved.
export function distribute(
  items: ReadonlyArray<Item>,
  hours: DayWindow,
  clock: Clock,
): Distribution {
  const movable = (item: Item): boolean =>
    item.kind === "task" && !item.done && (item.auto_schedule || isOverdue(item, clock));
  const queue = items
    .filter((item) => movable(item))
    .toSorted((first, second) => byUrgency(first, second));
  const fixed = items.filter((item) => !movable(item));
  const placed: Array<Move> = [];
  const unplaced: Array<Item> = [];
  for (const item of queue) {
    const taken = placed.map((move) => applyMove(move));
    const slot = findSlot([...fixed, ...taken], item.duration_min, hours, clock, {
      fromDate: clock.today,
      days: DISTRIBUTE_DAYS,
      maxDate: item.deadline,
    });
    if (slot === null) {
      unplaced.push(item);
    } else {
      placed.push({ item, slot });
    }
  }
  return { placed, unplaced };
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function slotTime(slot: Slot): string {
  return `${pad2(Math.floor(slot.start / 60))}:${pad2(slot.start % 60)}`;
}

export function applyMove(move: Move): Item {
  return { ...move.item, date: move.slot.date, start_time: slotTime(move.slot) };
}

export type StageStatus = "done" | "now" | "next";

// The goal's steps are split evenly over four stages; the first unfinished stage is the current one.
export function stageStatuses(doneSteps: number, totalSteps: number): Array<StageStatus> {
  const perStage = totalSteps / STAGES;
  const finished = Math.min(STAGES, Math.floor(doneSteps / perStage + 1e-9));
  return Array.from({ length: STAGES }, (_unused, index): StageStatus => {
    if (index < finished) {
      return "done";
    }
    return index === finished ? "now" : "next";
  });
}

// One status per named step. When each step counts once, done steps map 1:1; older goals spread steps over their stages.
export function goalStageStatuses(goal: Goal): Array<StageStatus> {
  const count = goal.stage_names.length;
  if (count === goal.total_steps) {
    return Array.from({ length: count }, (_unused, index): StageStatus => {
      if (index < goal.done_steps) {
        return "done";
      }
      return index === goal.done_steps ? "now" : "next";
    });
  }
  const perStage = goal.total_steps / Math.max(1, count);
  const finished = Math.min(count, Math.floor(goal.done_steps / perStage + 1e-9));
  return Array.from({ length: count }, (_unused, index): StageStatus => {
    if (index < finished) {
      return "done";
    }
    return index === finished ? "now" : "next";
  });
}

// The next unfinished item of today that starts within the reminder lead time.
export function nextReminder(
  items: ReadonlyArray<Item>,
  clock: Clock,
  leadMin: number,
): { item: Item; minutes: number } | null {
  const upcoming = sortItems(
    items.filter((item) => {
      const wait = toMin(item.start_time) - clock.nowMin;
      return !item.done && item.date === clock.today && wait >= 0 && wait <= leadMin;
    }),
  );
  const [item] = upcoming;
  return item === undefined ? null : { item, minutes: toMin(item.start_time) - clock.nowMin };
}
