import { describe, expect, it } from "vitest";

import type { Item } from "@/lib/model";

import {
  applyMove,
  findSlot,
  conflictPlans,
  distribute,
  findConflicts,
  stageStatuses,
  startScore,
  suggestStart,
  isOverdue,
  longestFreeToday,
  nextReminder,
} from "@/lib/schedule";

const HOURS = { from: 540, to: 1200 };
const CLOCK = { today: "2025-05-18", nowMin: 480 };

function item(id: string, over: Partial<Item>): Item {
  return {
    id,
    kind: "task",
    title: id,
    category: "work",
    priority: "medium",
    date: "2025-05-18",
    start_time: "10:00",
    duration_min: 60,
    deadline: null,
    done: false,
    auto_schedule: false,
    goal_id: null,
    week_anytime: false,
    ...over,
  };
}

describe("conflicts", () => {
  it("counts two unfinished items that overlap on the same day as one conflict", () => {
    const items = [
      item("meeting", { kind: "appointment" }),
      item("doctor", { kind: "appointment", start_time: "10:30", duration_min: 30 }),
      item("later", { start_time: "12:00" }),
    ];
    expect(findConflicts(items)).toHaveLength(1);
  });

  it("ignores finished items and other days", () => {
    const items = [item("a", {}), item("b", { done: true }), item("c", { date: "2025-05-19" })];
    expect(findConflicts(items)).toHaveLength(0);
  });

  it("plan A moves the first item and plan B the second, and either one clears the conflict", () => {
    const first = item("meeting", { kind: "appointment" });
    const second = item("doctor", { kind: "appointment", start_time: "10:30", duration_min: 30 });
    const plans = conflictPlans([first, second], [first, second], HOURS, CLOCK);
    expect(plans.a?.item.id).toBe("meeting");
    expect(plans.b?.item.id).toBe("doctor");
    const afterA = [{ ...first, date: plans.a?.slot.date ?? "", start_time: "09:00" }, second];
    expect(plans.a?.slot).toEqual({ date: "2025-05-18", start: 540 });
    expect(findConflicts(afterA)).toHaveLength(0);
    if (plans.b === null) {
      throw new Error("Expected plan B");
    }
    expect(findConflicts([first, applyMove(plans.b)])).toHaveLength(0);
  });

  it("never moves a fixed appointment when the other side is a task", () => {
    const meeting = item("meeting", { kind: "appointment" });
    const task = item("report", { start_time: "10:30" });
    const plans = conflictPlans([meeting, task], [meeting, task], HOURS, CLOCK);
    expect(plans.a?.item.id).toBe("report");
    expect(plans.b?.item.id).toBe("report");
    expect(plans.a?.slot).not.toEqual(plans.b?.slot);
  });
});

describe("what to start with", () => {
  it("scores priority x 2 + deadline closeness + 1 when it fits the free time", () => {
    expect(
      startScore(item("a", { priority: "high", deadline: "2025-05-18" }), 60, "2025-05-18"),
    ).toBe(10);
    expect(
      startScore(item("b", { priority: "medium", deadline: "2025-05-20" }), 30, "2025-05-18"),
    ).toBe(6);
    expect(
      startScore(item("c", { priority: "low", deadline: "2025-05-25" }), 0, "2025-05-18"),
    ).toBe(3);
    expect(startScore(item("d", { priority: "low" }), 0, "2025-05-18")).toBe(2);
  });

  it("suggests the highest scoring unfinished task of today", () => {
    const items = [
      item("low", { priority: "low", start_time: "09:00" }),
      item("urgent", { priority: "high", start_time: "13:00", deadline: "2025-05-18" }),
      item("done", { priority: "high", start_time: "15:00", done: true }),
    ];
    expect(suggestStart(items, HOURS, CLOCK)?.id).toBe("urgent");
  });
});

describe("smart distribution", () => {
  it("keeps appointments fixed and places auto-scheduled tasks around them", () => {
    const meeting = item("meeting", {
      kind: "appointment",
      start_time: "09:00",
      duration_min: 120,
    });
    const task = item("report", { auto_schedule: true, start_time: "09:30" });
    const plan = distribute([meeting, task], HOURS, CLOCK);
    expect(plan.placed).toHaveLength(1);
    expect(plan.placed[0]?.item.id).toBe("report");
    expect(plan.placed[0]?.slot).toEqual({ date: "2025-05-18", start: 660 });
  });

  it("orders by deadline, then priority", () => {
    const soon = item("soon", { auto_schedule: true, deadline: "2025-05-19", priority: "low" });
    const high = item("high", { auto_schedule: true, priority: "high" });
    const plan = distribute([high, soon], HOURS, CLOCK);
    expect(plan.placed.map((move) => move.item.id)).toEqual(["soon", "high"]);
  });

  it("never places a task after its deadline and reports it as postponable", () => {
    const blocker = item("all-day", {
      kind: "appointment",
      start_time: "09:00",
      duration_min: 660,
    });
    const task = item("report", { auto_schedule: true, deadline: "2025-05-18" });
    const plan = distribute([blocker, task], HOURS, CLOCK);
    expect(plan.placed).toHaveLength(0);
    expect(plan.unplaced.map((entry) => entry.id)).toEqual(["report"]);
  });

  it("stays inside the available hours and the next 7 days", () => {
    const task = item("long", { auto_schedule: true, duration_min: 120 });
    const plan = distribute([task], { from: 600, to: 660 }, CLOCK);
    expect(plan.unplaced).toHaveLength(1);
  });
});

describe("goal stages", () => {
  it("splits the steps evenly over four stages", () => {
    expect(stageStatuses(4, 10)).toEqual(["done", "now", "next", "next"]);
    expect(stageStatuses(5, 10)).toEqual(["done", "done", "now", "next"]);
    expect(stageStatuses(10, 10)).toEqual(["done", "done", "done", "done"]);
  });
});

describe("current time and reminders", () => {
  it("considers an unfinished task whose starting time has passed overdue", () => {
    const now = { today: "2025-05-18", nowMin: 610 };
    expect(isOverdue(item("past", { start_time: "10:00" }), now)).toBe(true);
    expect(isOverdue(item("done", { start_time: "10:00", done: true }), now)).toBe(false);
  });
  it("counts the longest free stretch left inside the available hours", () => {
    const now = { today: "2025-05-18", nowMin: 601 };
    expect(longestFreeToday([], { from: 540, to: 660 }, now)).toBe(59);
  });
  it("only reminds about the next unfinished item within the chosen lead time", () => {
    const now = { today: "2025-05-18", nowMin: 581 };
    const meeting = item("meeting", { start_time: "10:00", kind: "appointment" });
    expect(nextReminder([meeting], now, 30)?.minutes).toBe(19);
    expect(nextReminder([meeting], now, 15)).toBeNull();
    expect(nextReminder([{ ...meeting, done: true }], now, 30)).toBeNull();
  });
});

describe("weekly goal scheduling", () => {
  it("places a 20-minute step in the earliest available slot in this week", () => {
    const saturday = { today: "2025-05-24", nowMin: 600 };
    const blocker = item("meeting", {
      kind: "appointment",
      date: saturday.today,
      start_time: "10:00",
      duration_min: 60,
    });
    expect(
      findSlot([blocker], 20, HOURS, saturday, {
        fromDate: saturday.today,
        days: 7,
        maxDate: saturday.today,
      }),
    ).toEqual({ date: saturday.today, start: 660 });
  });
  it("does not spill a weekly step into next week when this week is full", () => {
    const saturday = { today: "2025-05-24", nowMin: 1200 };
    expect(
      findSlot([], 20, HOURS, saturday, {
        fromDate: saturday.today,
        days: 7,
        maxDate: saturday.today,
      }),
    ).toBeNull();
  });
});
