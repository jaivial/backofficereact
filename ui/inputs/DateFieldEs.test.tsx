import { describe, expect, it } from "vitest";
import { esToIso, isoToEs } from "./DateFieldEs";

describe("DateFieldEs", () => {
  it("renders iso as dd/mm/aaaa", () => {
    expect(isoToEs("2026-11-30")).toBe("30/11/2026");
  });
  it("parses spanish dates and rejects invalid ones", () => {
    expect(esToIso("3/2/2027")).toBe("2027-02-03");
    expect(esToIso("31/02/2027")).toBeNull();
  });
});
