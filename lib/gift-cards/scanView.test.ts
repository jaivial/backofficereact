import { describe, expect, it } from "vitest";
import { scanView } from "./scanView";

describe("scanView", () => {
  it("allows redeeming only valid cards", () => {
    expect(scanView("valid", false).canRedeem).toBe(true);
    expect(scanView("already_used", true).canRedeem).toBe(false);
  });

  it("only admins can override holiday rules", () => {
    expect(scanView("holiday_not_allowed", false).canOverride).toBe(false);
    expect(scanView("holiday_not_allowed", true).canOverride).toBe(true);
  });

  it("never allows overriding a used or unknown card", () => {
    expect(scanView("already_used", true).canOverride).toBe(false);
    expect(scanView("not_found", true).canOverride).toBe(false);
  });

  it("shows a voided card as voided, never redeemable", () => {
    const v = scanView("voided", true);
    expect(v.title).toBe("Tarjeta anulada");
    expect(v.canRedeem).toBe(false);
    expect(v.canOverride).toBe(false);
  });
});
