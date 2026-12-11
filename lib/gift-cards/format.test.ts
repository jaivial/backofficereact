import { describe, expect, it } from "vitest";
import { addMonthsIso, formatBooking, formatDate, formatDateTime, nowMadridIso, plural } from "./format";

describe("plural", () => {
  it("uses singular only for 1", () => {
    expect(plural(1, "tarjeta")).toBe("1 tarjeta");
    expect(plural(2, "tarjeta")).toBe("2 tarjetas");
    expect(plural(0, "comensal", "comensales")).toBe("0 comensales");
  });
});

describe("gift card date formatting (Europe/Madrid)", () => {
  it("treats the backend Z suffix as Madrid wall time (no double conversion)", () => {
    expect(formatDateTime("2026-11-30T17:47:07Z")).toBe("30/11/2026 17:47");
  });

  it("converts explicit numeric offsets to Madrid", () => {
    expect(formatDateTime("2026-07-01T10:00:00+00:00")).toBe("01/07/2026 12:00");
    expect(formatDateTime("2026-01-15T10:00:00+00:00")).toBe("15/01/2026 11:00");
  });

  it("formats dates as dd/mm/aaaa", () => {
    expect(formatDate("2027-02-14")).toBe("14/02/2027");
    expect(formatDate(null)).toBe("—");
  });

  it("formats bookings with weekday", () => {
    expect(formatBooking("2027-02-14", "21:00:00")).toBe("Dom 14/02/2027 · 21:00");
  });

  it("computes now in Madrid", () => {
    expect(nowMadridIso(new Date("2026-11-30T16:47:00Z"))).toBe("2026-11-30T17:47:00");
    expect(addMonthsIso("2026-11-30", 12)).toBe("2027-11-30");
  });
});
