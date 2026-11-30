import type { GiftCardProduct, GiftCardProductInput } from "../../../../../api/gift-cards-types";
import { slugify } from "../../../../../lib/gift-cards/format";

export type ProductForm = {
  name: string;
  slug: string;
  slugTouched: boolean;
  description: string;
  price: string; // euros, coma o punto
  currency: string;
  peoplePerCard: number;
  validityMonths: number;
  maxPerOrder: number;
  stock: string;
  allowDateSelection: boolean;
  requireDateSelection: boolean;
  allowHolidays: boolean;
  holidayExceptions: string[];
  menuIds: number[];
  conditionsMd: string;
  imageUrl: string;
  seoTitle: string;
  seoDescription: string;
  seoH1: string;
  canonicalUrl: string;
  ogImageUrl: string;
  noindex: boolean;
  jsonldEnabled: boolean;
  isActive: boolean;
  /** Orden en el catálogo: no se edita aquí pero se conserva al guardar (QA prod 2026-12-01: se reseteaba a 0). */
  sortOrder: number;
};

export const DEFAULT_CONDITIONS = [
  "- Válida 12 meses desde la compra.",
  "- Canjeable solo en los menús indicados.",
  "- Imprescindible reservar. Sujeto a disponibilidad.",
  "- No canjeable por dinero.",
].join("\n");

export function emptyForm(): ProductForm {
  return {
    name: "",
    slug: "",
    slugTouched: false,
    description: "",
    price: "",
    currency: "EUR",
    peoplePerCard: 2,
    validityMonths: 12,
    maxPerOrder: 10,
    stock: "",
    allowDateSelection: true,
    requireDateSelection: false,
    allowHolidays: false,
    holidayExceptions: [],
    menuIds: [],
    conditionsMd: DEFAULT_CONDITIONS,
    imageUrl: "",
    seoTitle: "",
    seoDescription: "",
    seoH1: "",
    canonicalUrl: "",
    ogImageUrl: "",
    noindex: false,
    jsonldEnabled: true,
    isActive: false,
    sortOrder: 0,
  };
}

export function formFromProduct(p: GiftCardProduct): ProductForm {
  return {
    name: p.name,
    slug: p.slug,
    slugTouched: true,
    description: p.description ?? "",
    price: (p.priceCents / 100).toFixed(2).replace(".", ","),
    currency: p.currency || "EUR",
    peoplePerCard: p.peoplePerCard,
    validityMonths: p.validityMonths,
    maxPerOrder: p.maxPerOrder,
    stock: p.stock == null ? "" : String(p.stock),
    allowDateSelection: p.allowDateSelection,
    requireDateSelection: p.requireDateSelection,
    allowHolidays: p.allowHolidays,
    holidayExceptions: p.holidayExceptions ?? [],
    menuIds: (p.menus ?? []).map((m) => m.id),
    conditionsMd: p.conditionsMd ?? "",
    imageUrl: p.imageUrl ?? "",
    seoTitle: p.seo?.title ?? "",
    seoDescription: p.seo?.description ?? "",
    seoH1: p.seo?.h1 ?? "",
    canonicalUrl: p.seo?.canonicalUrl ?? "",
    ogImageUrl: p.seo?.ogImageUrl ?? "",
    noindex: Boolean(p.seo?.noindex),
    jsonldEnabled: p.seo?.jsonldEnabled ?? true,
    isActive: Boolean(p.isActive),
    sortOrder: p.sortOrder ?? 0,
  };
}

export function parsePriceCents(v: string): number | null {
  const n = Number(String(v).replace(/[€\s]/g, "").replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}

/** Reglas de modo de fecha: require solo si allow. */
export function normalizeDateModes(f: ProductForm): ProductForm {
  return f.allowDateSelection ? f : { ...f, requireDateSelection: false };
}

export function formToInput(f: ProductForm): GiftCardProductInput {
  const n = normalizeDateModes(f);
  const stock = n.stock.trim() === "" ? null : Math.max(0, Math.floor(Number(n.stock)));
  return {
    slug: n.slug || slugify(n.name),
    name: n.name.trim(),
    description: n.description,
    priceCents: parsePriceCents(n.price) ?? 0,
    currency: n.currency,
    peoplePerCard: n.peoplePerCard,
    validityMonths: n.validityMonths,
    maxPerOrder: n.maxPerOrder,
    stock: Number.isFinite(stock as number) ? stock : null,
    allowDateSelection: n.allowDateSelection,
    requireDateSelection: n.requireDateSelection,
    allowHolidays: n.allowHolidays,
    holidayExceptions: n.allowHolidays ? [] : n.holidayExceptions,
    menuIds: n.menuIds,
    conditionsMd: n.conditionsMd,
    imageUrl: n.imageUrl,
    isActive: n.isActive,
    sortOrder: n.sortOrder,
    seo: {
      title: n.seoTitle,
      description: n.seoDescription,
      h1: n.seoH1,
      canonicalUrl: n.canonicalUrl,
      ogImageUrl: n.ogImageUrl || n.imageUrl,
      noindex: n.noindex,
      jsonldEnabled: n.jsonldEnabled,
    },
  };
}

export type FormErrors = Partial<Record<"name" | "slug" | "price" | "peoplePerCard" | "validityMonths" | "maxPerOrder" | "stock", string>>;

export function validateForm(f: ProductForm): FormErrors {
  const e: FormErrors = {};
  if (!f.name.trim()) e.name = "Obligatorio";
  const slug = f.slug || slugify(f.name);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) e.slug = "Solo minúsculas, números y guiones";
  if (parsePriceCents(f.price) == null) e.price = "Precio no válido";
  if (!(f.peoplePerCard >= 1)) e.peoplePerCard = "Mínimo 1";
  if (!(f.validityMonths >= 1)) e.validityMonths = "Mínimo 1";
  if (!(f.maxPerOrder >= 1)) e.maxPerOrder = "Mínimo 1";
  if (f.stock.trim() !== "" && !(Number(f.stock) >= 0)) e.stock = "Número ≥ 0";
  return e;
}

export type SeoCheck = { key: string; label: string; ok: boolean };

export function seoChecklist(f: ProductForm): SeoCheck[] {
  const t = f.seoTitle.length;
  const d = f.seoDescription.length;
  const slug = f.slug || slugify(f.name);
  return [
    { key: "title", label: "Título entre 30 y 60 caracteres", ok: t >= 30 && t <= 60 },
    { key: "desc", label: "Descripción entre 70 y 160 caracteres", ok: d >= 70 && d <= 160 },
    { key: "og", label: "Imagen OG 1200×630 subida a CDN", ok: Boolean(f.ogImageUrl || f.imageUrl) },
    { key: "slug", label: "Slug único y en minúsculas", ok: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) },
    { key: "h1", label: "H1 único en la página", ok: f.seoH1.trim().length > 0 },
  ];
}
