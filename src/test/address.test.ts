import { describe, expect, it } from "vitest";
import { addressText } from "@/lib/address";

describe("account address tone", () => {
  it("keeps feminine address chosen by the account", () => {
    expect(addressText("أنتِ في الطريق، كمّلي الرحلة", "feminine")).toBe(
      "أنتِ في الطريق، كمّلي الرحلة",
    );
  });
  it("uses masculine address throughout prompts, actions and errors", () => {
    expect(addressText("حدّدي هدفك، أضيفي خطوة، حاولي مرة ثانية", "masculine")).toBe(
      "حدّد هدفك، أضف خطوة، حاول مرة ثانية",
    );
    expect(addressText("تقدرين تأجّلينها حتى تعتمديها", "masculine")).toBe(
      "تقدر تأجّلها حتى تعتمدها",
    );
  });
});
