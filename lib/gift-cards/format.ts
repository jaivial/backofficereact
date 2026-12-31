import type { DeliveryState, GiftCardStatus, OrderStatus } from "../../api/gift-cards-types";

export function formatCents(cents: number, currency = "EUR"): string {
  const v = Number.isFinite(cents) ? cents / 100 : 0;
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: currency || "EUR", minimumFractionDigits: 2 }).format(v);
}

export function formatCompactCents(cents: number, currency = "EUR"): string {
  const v = Number.isFinite(cents) ? cents / 100 : 0;
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: currency || "EUR", maximumFractionDigits: 0 }).format(v);
}

export const RESTAURANT_TZ = "Europe/Madrid";

type WallTime = { y: number; mo: number; d: number; h: number; mi: number };

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Partes de fecha/hora de un instante real en la zona del restaurante. */
function madridParts(instant: Date): WallTime {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: RESTAURANT_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { y: get("year"), mo: get("month"), d: get("day"), h: get("hour"), mi: get("minute") };
}

/**
 * Lee una fecha del backend como hora de pared de Europe/Madrid, sin doble conversión.
 * El backend serializa DATETIME (guardados en hora local del restaurante) con sufijo "Z":
 * ese sufijo NO es UTC real, así que se ignora. Un offset numérico explícito (+01:00) sí es
 * un instante real y se convierte a Europe/Madrid.
 */
export function parseWallTime(v?: string | null): WallTime | null {
  if (!v) return null;
  const m = String(v).trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/);
  if (!m) return null;
  const [, y, mo, d, h = "0", mi = "0", off] = m;
  if (off && off !== "Z") {
    const inst = new Date(v);
    return Number.isNaN(inst.getTime()) ? null : madridParts(inst);
  }
  return { y: +y, mo: +mo, d: +d, h: +h, mi: +mi };
}

/** "Ahora" como hora de pared de Madrid, mismo formato que el backend (sin zona). */
export function nowMadridIso(now: Date = new Date()): string {
  const p = madridParts(now);
  return `${p.y}-${pad2(p.mo)}-${pad2(p.d)}T${pad2(p.h)}:${pad2(p.mi)}:00`;
}

/** Fecha de hoy (YYYY-MM-DD) en Madrid. */
export function todayMadrid(now: Date = new Date()): string {
  return nowMadridIso(now).slice(0, 10);
}

/** Suma meses a una fecha YYYY-MM-DD (calendario, sin zonas). */
export function addMonthsIso(dateIso: string, months: number): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

/** dd/mm/aaaa */
export function formatDate(v?: string | null): string {
  const p = parseWallTime(v);
  return p ? `${pad2(p.d)}/${pad2(p.mo)}/${p.y}` : "—";
}

/** dd/mm/aaaa HH:MM (hora de Madrid) */
export function formatDateTime(v?: string | null): string {
  const p = parseWallTime(v);
  return p ? `${pad2(p.d)}/${pad2(p.mo)}/${p.y} ${pad2(p.h)}:${pad2(p.mi)}` : "—";
}

const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export function formatBooking(date?: string | null, time?: string | null): string {
  const p = parseWallTime(date);
  if (!p) return "Sin fecha";
  const wd = WEEKDAYS[new Date(Date.UTC(p.y, p.mo - 1, p.d)).getUTCDay()];
  const t = time ? ` · ${String(time).slice(0, 5)}` : "";
  return `${wd} ${formatDate(date)}${t}`;
}

export type Tone = "success" | "warning" | "danger" | "neutral" | "accent" | "info";

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; tone: Tone }> = {
  paid: { label: "Pagado", tone: "success" },
  pending: { label: "Pendiente pago", tone: "warning" },
  failed: { label: "Pago fallido", tone: "danger" },
  refunded: { label: "Reembolsado", tone: "neutral" },
  partially_refunded: { label: "Reembolso parcial", tone: "neutral" },
};

export const CARD_STATUS_META: Record<GiftCardStatus, { label: string; tone: Tone }> = {
  available: { label: "Disponible", tone: "accent" },
  used: { label: "Canjeada", tone: "success" },
  expired: { label: "Caducada", tone: "warning" },
  voided: { label: "Anulada", tone: "danger" },
  pending_payment: { label: "Pendiente pago", tone: "warning" },
};

export const DELIVERY_META: Record<DeliveryState, { label: string; tone: Tone }> = {
  pending: { label: "Pendiente", tone: "neutral" },
  sent: { label: "Enviado", tone: "success" },
  read: { label: "Leído", tone: "info" },
  failed: { label: "Fallido", tone: "danger" },
  retrying: { label: "Reintentando", tone: "warning" },
};

export function productStatus(p: { isActive?: boolean; archivedAt?: string | null; archived?: boolean }): { label: string; tone: Tone } {
  if (p.archived || p.archivedAt) return { label: "Archivada", tone: "warning" };
  if (p.isActive) return { label: "Publicada", tone: "success" };
  return { label: "Borrador", tone: "neutral" };
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** "1 tarjeta" / "2 tarjetas". */
export function plural(n: number, singular: string, pluralForm = singular + "s"): string {
  return n + " " + (n === 1 ? singular : pluralForm);
}
