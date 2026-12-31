import React, { useCallback, useMemo, useState } from "react";
import { AlertTriangle, CircleCheck, Download, ExternalLink, Loader2, Send, Ticket, Undo2, X } from "lucide-react";
import type { GiftCardOrder } from "../../../../../../api/gift-cards-types";
import { CARD_STATUS_META, formatBooking, formatCents, formatDateTime, ORDER_STATUS_META, plural } from "../../../../../../lib/gift-cards/format";
import { cn } from "../../../../../../ui/shadcn/utils";
import { BTN } from "../../../../../../ui/lib/toneClasses";
import { TonePill } from "../../../../../../ui/feedback/TonePill";
import { DeliveryStatus } from "../../../../../../ui/feedback/DeliveryStatus";

export type PurchaseDetailProps = {
  order: GiftCardOrder;
  basePath: string;
  busy: string | null;
  notice: string | null;
  onClose: () => void;
  onResend: (channel: "email" | "whatsapp") => void;
  onRefund: () => Promise<boolean>;
};

export function PurchaseDetail({ order: o, basePath, busy, notice, onClose, onResend, onRefund }: PurchaseDetailProps) {
  const [confirmRefund, setConfirmRefund] = useState(false);
  const st = ORDER_STATUS_META[o.status] ?? ORDER_STATUS_META.pending;
  const cards = useMemo(() => o.cards ?? [], [o.cards]);
  const usedCount = useMemo(() => cards.filter((c) => c.status === "used").length, [cards]);
  const failed = useMemo(() => (o.deliveries ?? []).find((d) => d.status === "failed") ?? null, [o.deliveries]);
  const facts = useMemo(
    () => [
      { k: "Comprador", v: o.buyerName },
      { k: "Email", v: o.buyerEmail },
      { k: "WhatsApp", v: o.buyerPhone || "—" },
      { k: "Total", v: formatCents(o.totalCents, o.currency) },
      { k: "Comensales", v: `${o.peopleTotal} (${plural(cards.length, "tarjeta")})` },
      { k: "Fecha elegida", v: o.bookingDate ? formatBooking(o.bookingDate, o.bookingTime) : "Sin fecha" },
    ],
    [o, cards.length],
  );
  const canRefund = o.status === "paid" || o.status === "partially_refunded";
  const askRefund = useCallback(() => setConfirmRefund(true), []);
  const cancelRefund = useCallback(() => setConfirmRefund(false), []);
  const doRefund = useCallback(async () => {
    if (await onRefund()) setConfirmRefund(false);
  }, [onRefund]);

  return (
    <aside className="flex flex-col gap-4 rounded-[18px] border border-solid border-bo-border-2 bg-bo-surface p-4 sm:p-5" aria-label="Detalle de compra" data-ui="purchase-detail" data-testid="purchase-detail">
      <header className="flex items-start gap-3" data-slot="pd-header">
        <div className="min-w-0 flex-1" data-slot="pd-titles">
          <h2 className="m-0 text-lg font-bold text-bo-fg" data-slot="pd-title">
            Compra #{o.number ?? o.id}
          </h2>
          <p className="m-0 mt-0.5 font-mono text-[11px] text-bo-faint" data-slot="pd-sub">
            {formatDateTime(o.paidAt ?? o.createdAt)}
            {o.stripePaymentIntentId ? ` · ${o.stripePaymentIntentId.slice(0, 8)}…` : ""}
          </p>
        </div>
        <TonePill tone={st.tone}>{st.label}</TonePill>
        <button type="button" onClick={onClose} aria-label="Cerrar detalle" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-bo-muted" data-slot="pd-close">
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <dl className="m-0 grid grid-cols-2 gap-3 sm:grid-cols-3" data-slot="pd-facts">
        {facts.map((f) => (
          <div key={f.k} className="min-w-0" data-slot="pd-fact">
            <dt className="text-[11px] text-bo-faint" data-slot="pd-fact-k">
              {f.k}
            </dt>
            <dd className="m-0 truncate text-[13px] text-bo-fg" data-slot="pd-fact-v">
              {f.v}
            </dd>
          </div>
        ))}
      </dl>
      <div data-slot="pd-deliveries">
        <h3 className="m-0 mb-2 text-sm font-semibold text-bo-fg" data-slot="pd-deliveries-title">
          Envíos
        </h3>
        <div className="flex flex-wrap gap-1.5" data-slot="pd-deliveries-list">
          {(o.deliveries ?? []).map((d) => (
            <DeliveryStatus key={d.id} channel={d.channel} state={d.status} />
          ))}
          {o.receiptPdfUrl ? <DeliveryStatus channel="pdf" state="sent" /> : null}
          {!(o.deliveries ?? []).length && !o.receiptPdfUrl ? (
            <p className="m-0 text-xs text-bo-muted" data-slot="pd-deliveries-empty">
              {o.status === "pending" ? "Sin envíos: se enviarán al confirmarse el pago." : "Sin envíos registrados."}
            </p>
          ) : null}
        </div>
      </div>
      {failed ? (
        <div className="flex flex-wrap items-center gap-3 rounded-[12px] bg-[color-mix(in_srgb,var(--bo-danger)_12%,transparent)] p-3" role="alert" data-slot="pd-failed">
          <AlertTriangle size={16} className="text-bo-danger" aria-hidden="true" />
          <span className="min-w-0 flex-1 text-xs text-bo-fg" data-slot="pd-failed-text">
            {failed.channel === "whatsapp" ? "WhatsApp" : "Email"}: {failed.lastError || "envío fallido"}. {plural(failed.attempts, "intento")}.
          </span>
          <button type="button" className={cn(BTN.base, BTN.secondary, "h-9")} onClick={() => onResend(failed.channel)} disabled={Boolean(busy)} data-slot="pd-resend-failed">
            {busy === `resend-${failed.channel}` ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Send size={14} aria-hidden="true" />} Reenviar
          </button>
        </div>
      ) : null}
      <div data-slot="pd-cards">
        <h3 className="m-0 mb-2 text-sm font-semibold text-bo-fg" data-slot="pd-cards-title">
          Tarjetas ({usedCount}/{cards.length} canjeadas)
        </h3>
        <ul className="m-0 flex list-none flex-col gap-2 p-0" data-slot="pd-cards-list">
          {cards.map((c) => (
            <li key={c.id} data-slot="pd-card-item">
              <a
                href={`${basePath}/tarjetas-regalo/tarjeta/${encodeURIComponent(c.code)}`}
                className="flex items-center gap-3 rounded-[12px] border border-solid border-bo-border bg-bo-surface-3 px-3 py-2.5 text-inherit no-underline"
                data-slot="pd-card-link"
              >
                {c.status === "used" ? (
                  <CircleCheck size={16} className="text-bo-success" aria-hidden="true" />
                ) : (
                  <Ticket size={16} className="text-bo-accent" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1" data-slot="pd-card-text">
                  <span className="block truncate text-[13px] text-bo-fg" data-slot="pd-card-name">
                    {c.productName}
                  </span>
                  <span className="block truncate font-mono text-[11px] text-bo-faint" data-slot="pd-card-meta">
                    {c.code} · {c.status === "used" ? `Canjeada ${formatDateTime(c.redeemedAt)}${c.redeemedByName ? ` · ${c.redeemedByName}` : ""}` : (CARD_STATUS_META[c.status]?.label ?? c.status)}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      {notice ? (
        <p className="m-0 text-xs text-bo-muted" role="status" data-slot="pd-notice">
          {notice}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2" data-slot="pd-actions">
        <button type="button" className={cn(BTN.base, BTN.secondary)} onClick={() => onResend("email")} disabled={Boolean(busy) || o.status !== "paid"} data-slot="pd-resend-email">
          <Send size={14} aria-hidden="true" /> Reenviar email
        </button>
        {o.customerUrl ? (
          <a href={o.customerUrl} target="_blank" rel="noreferrer" className={cn(BTN.base, BTN.secondary, "no-underline")} data-slot="pd-customer-link" data-testid="customer-url">
            <ExternalLink size={14} aria-hidden="true" /> Abrir enlace cliente
          </a>
        ) : null}
        {o.receiptPdfUrl ? (
          <a href={o.receiptPdfUrl} target="_blank" rel="noreferrer" className={cn(BTN.base, BTN.secondary, "no-underline")} data-slot="pd-pdf">
            <Download size={14} aria-hidden="true" /> Descargar PDF
          </a>
        ) : null}
      </div>
      {canRefund ? (
        confirmRefund ? (
          <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-solid border-bo-danger p-3" role="alertdialog" aria-label="Confirmar reembolso" data-slot="pd-refund-confirm">
            <span className="flex-1 text-xs text-bo-fg" data-slot="pd-refund-text">
              Se reembolsarán {formatCents(o.totalCents, o.currency)} vía Stripe y se anularán las tarjetas no usadas.
            </span>
            <button type="button" className={cn(BTN.base, BTN.ghost, "h-9")} onClick={cancelRefund} data-slot="pd-refund-cancel">
              Cancelar
            </button>
            <button type="button" className={cn(BTN.base, BTN.danger, "h-9")} onClick={doRefund} disabled={busy === "refund"} data-slot="pd-refund-ok" data-testid="refund-confirm">
              {busy === "refund" ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Undo2 size={14} aria-hidden="true" />} Confirmar
            </button>
          </div>
        ) : (
          <button type="button" className={cn(BTN.base, BTN.danger, "self-start")} onClick={askRefund} data-slot="pd-refund" data-testid="refund-btn">
            <Undo2 size={14} aria-hidden="true" /> Reembolsar (Stripe)
          </button>
        )
      ) : null}
    </aside>
  );
}
