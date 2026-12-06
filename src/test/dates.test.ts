import { describe, expect, it } from "vitest";

import { displayDate, parseDateInput, parseTimeInput } from "@/lib/date-input";
import { addDays, clockOf, weekStart } from "@/lib/dates";
import { toAr } from "@/lib/format";

// Eastern Arabic digits are required everywhere, also in input fields.
describe("Arabic dates and times", () => {
  it("formats all numbers using Eastern Arabic digits", () => {
    expect(toAr("2026 09:30 100%")).toBe("٢٠٢٦ ٠٩:٣٠ ١٠٠%");
    expect(displayDate("2026-12-06")).toBe("٠٦/١٢/٢٠٢٦");
  });
  it("accepts Arabic date and time input and rejects impossible values", () => {
    expect(parseDateInput("٠٦/١٢/٢٠٢٦")).toBe("2026-12-06");
    expect(parseDateInput("٣١/٠٢/٢٠٢٦")).toBeNull();
    expect(parseTimeInput("١٥:٣٠")).toBe("15:30");
    expect(parseTimeInput("٢٤:٠٠")).toBeNull();
  });
  it("starts every week on Sunday", () => {
    expect(weekStart("2026-12-09")).toBe("2026-12-06");
    expect(weekStart("2026-12-06")).toBe("2026-12-06");
  });
  it("reads the actual local device time and rolls dates across months", () => {
    expect(clockOf(new Date(2026, 11, 6, 15, 30))).toEqual({ today: "2026-12-06", nowMin: 930 });
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
