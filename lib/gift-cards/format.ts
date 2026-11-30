import type { DeliveryState, GiftCardStatus, OrderStatus } from "../../api/gift-cards-types";

export function formatCents(cents: number, currency = "EUR"): string {
  const v = Number.isFinite(cents) ? cents / 100 : 0;
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: currency || "EUR", minimumFractionDigits: 2 }).format(v);
}

export function formatCompactCents(cents: number, currency = "EUR"): string {
  const v = Number.isFinite(cents) ? cents / 100 : 0;
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: currency || "EUR", maximumFractionDigits: 0 }).format(v);
}

function toDate(v?: string | null): Date | null {
  if (!v) return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T00:00:00` : v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(v?: string | null): string {
  const d = toDate(v);
  return d ? d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";
}

export function formatDateTime(v?: string | null): string {
  const d = toDate(v);
  if (!d) return "—";
  return `${formatDate(v)} ${d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`;
}

export function formatBooking(date?: string | null, time?: string | null): string {
  const d = toDate(date);
  if (!d) return "Sin fecha";
  const wd = d.toLocaleDateString("es-ES", { weekday: "short" });
  const t = time ? ` · ${String(time).slice(0, 5)}` : "";
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)} ${formatDate(date)}${t}`;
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
