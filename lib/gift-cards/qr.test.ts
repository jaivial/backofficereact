import { describe, expect, it } from "vitest";
import { isGiftCode, normalizeGiftCode, parseQrPayload } from "./qr";

const TOKEN = "0190f3b2-7c1a-7d22-9a1b-1234567890ab"; // gitleaks:allow (fake UUIDv7 test token)

describe("parseQrPayload", () => {
  it("routes a gift card QR url to the lector subpage", () => {
    expect(parseQrPayload(`https://alqueriavillacarmen.com/gc/v/${TOKEN}`)).toEqual({
      kind: "gift-card-token",
      token: TOKEN,
      href: `/app/lector-qr/${TOKEN}`,
    });
  });

  it("honours the mobile base path", () => {
    const r = parseQrPayload(TOKEN.toUpperCase(), "/m/app");
    expect(r).toEqual({ kind: "gift-card-token", token: TOKEN, href: `/m/app/lector-qr/${TOKEN}` });
  });

  it("routes a typed code to the card page", () => {
    expect(parseQrPayload("vc 7f3a 91kd")).toEqual({
      kind: "gift-card-code",
      code: "VC-7F3A-91KD",
      href: "/app/tarjetas-regalo/tarjeta/VC-7F3A-91KD",
    });
  });

  it("returns unknown for foreign payloads", () => {
    expect(parseQrPayload("https://example.com/whatever")).toEqual({ kind: "unknown", raw: "https://example.com/whatever" });
  });
});

describe("normalizeGiftCode", () => {
  it("formats loose input", () => {
    expect(normalizeGiftCode("7f3a91kd")).toBe("VC-7F3A-91KD");
    expect(isGiftCode("VC-7F3A-91K")).toBe(false);
  });
});
