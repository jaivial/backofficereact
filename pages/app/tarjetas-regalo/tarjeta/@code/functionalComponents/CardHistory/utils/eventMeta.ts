import type { GiftCardEvent } from "../../../../../../../../api/gift-cards-types";

type Meta = { label: string; tone: "success" | "info" | "danger" | "warning" | "neutral" | "accent"; icon: string };

const MAP: Record<string, Meta> = {
  paid: { label: "Pagada", tone: "success", icon: "paid" },
  "order.paid": { label: "Pagada", tone: "success", icon: "paid" },
  order_paid: { label: "Pagada", tone: "success", icon: "paid" },
  order_created: { label: "Compra creada", tone: "neutral", icon: "paid" },
  scanned: { label: "Escaneada", tone: "neutral", icon: "scanned" },
  card_redeemed: { label: "Canjeada", tone: "success", icon: "redeemed" },
  email_sent: { label: "Email enviado", tone: "info", icon: "email" },
  email_read: { label: "Email abierto", tone: "info", icon: "email" },
  email_failed: { label: "Email fallido", tone: "danger", icon: "email" },
  whatsapp_sent: { label: "WhatsApp enviado", tone: "success", icon: "whatsapp" },
  whatsapp_failed: { label: "WhatsApp fallido", tone: "danger", icon: "whatsapp" },
  resend: { label: "Reenvío manual", tone: "info", icon: "email" },
  redeemed: { label: "Canjeada", tone: "success", icon: "redeemed" },
  redeem_override: { label: "Canjeada (forzado admin)", tone: "warning", icon: "redeemed" },
  redeemed_override: { label: "Canjeada (forzado admin)", tone: "warning", icon: "redeemed" },
  redeem_blocked: { label: "Intento de re-canje bloqueado", tone: "danger", icon: "blocked" },
  unredeemed: { label: "Canje revertido", tone: "warning", icon: "unredeemed" },
  voided: { label: "Anulada", tone: "danger", icon: "voided" },
  refunded: { label: "Reembolsada", tone: "neutral", icon: "refunded" },
};

export function eventMeta(e: GiftCardEvent): Meta {
  const known = MAP[e.type];
  if (known) return known;
  const pretty = e.type.replace(/[._]/g, " ");
  return { label: pretty.charAt(0).toUpperCase() + pretty.slice(1), tone: "neutral", icon: "paid" };
}
