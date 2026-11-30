import { describe, expect, it } from "vitest";
import { emptyForm, formToInput, parsePriceCents, seoChecklist, validateForm } from "./productForm";

describe("productForm", () => {
  it("parses spanish prices to cents", () => {
    expect(parsePriceCents("90,00 €")).toBe(9000);
    expect(parsePriceCents("1.250,5")).toBe(125050);
    expect(parsePriceCents("0")).toBeNull();
  });

  it("forces require=false when date selection is disabled", () => {
    const f = { ...emptyForm(), name: "Menú", price: "90", allowDateSelection: false, requireDateSelection: true };
    expect(formToInput(f).requireDateSelection).toBe(false);
  });

  it("drops holiday exceptions when holidays are allowed", () => {
    const f = { ...emptyForm(), name: "Menú", price: "90", allowHolidays: true, holidayExceptions: ["2027-12-25"] };
    expect(formToInput(f).holidayExceptions).toEqual([]);
  });

  it("derives slug from name", () => {
    expect(formToInput({ ...emptyForm(), name: "Menú degustación para 2", price: "90" }).slug).toBe("menu-degustacion-para-2");
  });

  it("validates required fields", () => {
    expect(validateForm(emptyForm())).toEqual(expect.objectContaining({ name: "Obligatorio", price: "Precio no válido" }));
  });

  it("builds the SEO checklist", () => {
    const checks = seoChecklist({ ...emptyForm(), name: "x", seoTitle: "Tarjeta regalo: Menú degustación para 2" });
    expect(checks.find((c) => c.key === "title")?.ok).toBe(true);
    expect(checks.find((c) => c.key === "desc")?.ok).toBe(false);
  });
});
