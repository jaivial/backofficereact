import React, { useCallback, useState } from "react";
import { Ban, Loader2, Receipt, RotateCcw, Ticket, XCircle } from "lucide-react";
import { useGiftCardsContext } from "../../../../../lib/gift-cards/useGiftCardsContext";
import { voucherProps } from "../../../../../lib/gift-cards/cardView";
import { formatDateTime } from "../../../../../lib/gift-cards/format";
import { cn } from "../../../../../ui/shadcn/utils";
import { BTN, TONE_PANEL } from "../../../../../ui/lib/toneClasses";
import { GiftVoucherPreview } from "../../../../../ui/widgets/GiftVoucherPreview";
import { InlineError } from "../../../../../ui/feedback/InlineError";
import { RedeemConfirmDialog } from "../../../../../ui/overlays/RedeemConfirmDialog";
import { useCardDetail } from "./hooks/useCardDetail";
import { CardDetails } from "./functionalComponents/CardDetails/CardDetails";
import { CardHistory } from "./functionalComponents/CardHistory/CardHistory";

type Dialog = null | "redeem" | "unredeem";

/** Q7 · /app/tarjetas-regalo/tarjeta/{code} */
export default function CardDetailPage() {
  const { api, basePath, routeParams, isAdmin } = useGiftCardsContext();
  const code = decodeURIComponent(String(routeParams.code ?? "")).toUpperCase();
  const d = useCardDetail(api, code);
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = useCallback(() => setDialog(null), []);
  const openRedeem = useCallback(() => setDialog("redeem"), []);
  const openUnredeem = useCallback(() => setDialog("unredeem"), []);
  const confirm = useCallback(
    async (reason?: string) => {
      const ok = dialog === "unredeem" ? await d.unredeem(reason) : await d.redeem(reason);
      if (ok) setDialog(null);
    },
    [d, dialog],
  );
  const doVoid = useCallback(() => {
    if (window.confirm("¿Anular esta tarjeta? Dejará de ser válida.")) void d.voidCard();
  }, [d]);

  if (d.loading && !d.detail) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-bo-muted" data-ui="card-detail-loading">
        <Loader2 className="animate-spin" size={22} aria-label="Cargando" />
      </div>
    );
  }
  if (d.error || !d.detail) {
    return (
      <div className="mx-auto w-full max-w-[1320px] p-4 md:p-6" data-ui="card-detail-error">
        <InlineError message={d.error ?? "Tarjeta no encontrada"} onRetry={d.reload} />
      </div>
    );
  }

  const { card, order, events, rules } = d.detail;
  const used = card.status === "used";
  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-4 p-4 md:p-6" data-ui="card-detail" data-testid="card-detail">
      <h1 className="m-0 font-mono text-xl font-bold text-bo-fg md:text-2xl" data-slot="card-detail-title">
        {card.code}
      </h1>
      {used ? (
        <div className={cn("flex items-center gap-3 rounded-[16px] border border-solid p-4", TONE_PANEL.danger)} role="status" data-slot="card-used-banner">
          <Ban size={18} className="text-bo-danger" aria-hidden="true" />
          <div data-slot="card-used-text">
            <div className="text-sm font-bold text-bo-danger" data-slot="card-used-title">
              Esta tarjeta ya ha sido usada
            </div>
            <div className="text-xs text-bo-muted" data-slot="card-used-sub">
              Canjeada el {formatDateTime(card.redeemedAt)}
              {card.redeemedByName ? ` por ${card.redeemedByName}` : ""}
            </div>
          </div>
        </div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-[300px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)]" data-slot="card-detail-grid">
        <GiftVoucherPreview {...voucherProps(card)} />
        <div className="flex min-w-0 flex-col gap-4" data-slot="card-detail-main">
          <CardDetails card={card} order={order} rules={rules} />
          <CardHistory events={events} />
          <RedeemConfirmDialog
            open={dialog !== null}
            requireReason={dialog === "unredeem"}
            title={dialog === "unredeem" ? "Revertir canje" : undefined}
            confirmLabel={dialog === "unredeem" ? "Revertir canje" : "Confirmar canje"}
            description={
              dialog === "unredeem"
                ? "La tarjeta volverá a estar disponible. Quedará registrado con tu usuario y el motivo."
                : `${card.productName} · ${card.code}. Se marcará como usada y no podrá volver a canjearse.`
            }
            busy={Boolean(d.busy)}
            error={d.actionError}
            onConfirm={confirm}
            onCancel={close}
          />
          {d.actionError && dialog === null ? (
            <p role="alert" className="m-0 text-xs text-bo-danger" data-slot="card-action-error">
              {d.actionError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2" data-slot="card-actions">
            <a href={`${basePath}/tarjetas-regalo?tab=compras`} className={cn(BTN.base, BTN.secondary, "no-underline")} data-slot="card-view-order">
              <Receipt size={14} aria-hidden="true" /> Ver compra
            </a>
            {card.status === "available" ? (
              <button type="button" className={cn(BTN.base, BTN.primary)} onClick={openRedeem} data-slot="card-redeem" data-testid="card-redeem">
                <Ticket size={14} aria-hidden="true" /> Canjear
              </button>
            ) : null}
            {used && isAdmin ? (
              <button type="button" className={cn(BTN.base, BTN.danger)} onClick={openUnredeem} data-slot="card-unredeem" data-testid="card-unredeem">
                <RotateCcw size={14} aria-hidden="true" /> Revertir canje (admin)
              </button>
            ) : null}
            {card.status === "available" && isAdmin ? (
              <button type="button" className={cn(BTN.base, BTN.ghost)} onClick={doVoid} disabled={d.busy === "void"} data-slot="card-void">
                <XCircle size={14} aria-hidden="true" /> Anular
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
