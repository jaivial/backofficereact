import type { GiftCard, GiftCardOrder } from "../../api/gift-cards-types";
import { formatBooking, formatDate, formatDateTime } from "./format";

/** Props comunes para GiftVoucherPreview a partir de una tarjeta. */
export function voucherProps(card: GiftCard) {
  return {
    title: card.productName,
    people: card.peoplePerCard,
    menus: card.menus ?? [],
    booking: card.bookingDate ? formatBooking(card.bookingDate, card.bookingTime) : null,
    expires: formatDate(card.expiresAt),
    code: card.code,
    dedication: card.recipientName || card.senderName ? `Para: ${card.recipientName ?? "—"} · De: ${card.senderName ?? "—"}${card.dedication ? ` — «${card.dedication}»` : ""}` : card.dedication ?? null,
    qrImageUrl: card.qrImageUrl,
    qrValue: card.qrUrl || null,
    index: card.index && card.total ? `${card.index}/${card.total}` : null,
    usedLabel: card.status === "used" ? `USADA · ${formatDateTime(card.redeemedAt)}` : null,
  };
}

/** Filas de detalle del resultado de escaneo. */
export function scanRows(card: GiftCard, order: GiftCardOrder | null) {
  return [
    { label: "Tarjeta", value: card.productName },
    { label: "Personas", value: String(card.peoplePerCard) },
    { label: "Código", value: card.code, mono: true },
    { label: "Menús", value: card.menus?.length ? card.menus.join(" · ") : "Cualquiera" },
    { label: "Reserva", value: card.bookingDate ? formatBooking(card.bookingDate, card.bookingTime) : "Sin fecha" },
    {
      label: "Comprador",
      value: order ? `${order.buyerName}${card.index && card.total ? ` · ${card.index}/${card.total} de la compra` : ""}` : "—",
    },
  ];
}
