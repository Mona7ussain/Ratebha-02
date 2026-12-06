import { describe, expect, it } from "vitest";

import { goalStageStatuses } from "@/lib/schedule";

const goal = { id: "g", title: "هدف", total_steps: 3, done_steps: 1, stage_names: ["أ", "ب", "ج"] };

describe("goal steps", () => {
  it("marks each ticked step done one by one", () => {
    expect(goalStageStatuses(goal)).toEqual(["done", "now", "next"]);
  });
  it("starts with nothing done", () => {
    expect(goalStageStatuses({ ...goal, done_steps: 0 })).toEqual(["now", "next", "next"]);
  });
});
