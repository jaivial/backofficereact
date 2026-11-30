import React, { useCallback, useMemo, useState } from "react";
import { Ban, CalendarX, ChevronRight, CircleCheck, Clock, PartyPopper, ScanQrCode, Ticket, UtensilsCrossed, XCircle } from "lucide-react";
import type { ScanResponse } from "../../../../../../api/gift-cards-types";
import { scanView, type ScanViewKey } from "../../../../../../lib/gift-cards/scanView";
import { scanRows } from "../../../../../../lib/gift-cards/cardView";
import { formatDateTime, nowMadridIso } from "../../../../../../lib/gift-cards/format";
import { cn } from "../../../../../../ui/shadcn/utils";
import { BTN } from "../../../../../../ui/lib/toneClasses";
import { ScanResultCard } from "../../../../../../ui/widgets/ScanResultCard";
import { RedeemConfirmDialog } from "../../../../../../ui/overlays/RedeemConfirmDialog";

const ICONS = {
  check: <CircleCheck size={22} />,
  party: <PartyPopper size={22} />,
  ban: <Ban size={22} />,
  x: <XCircle size={22} />,
  calendar: <CalendarX size={22} />,
  clock: <Clock size={22} />,
  utensils: <UtensilsCrossed size={22} />,
};

export type ResultPanelProps = {
  data: ScanResponse;
  view: ScanViewKey;
  isAdmin: boolean;
  basePath: string;
  busy: boolean;
  redeemError: string | null;
  onRedeem: (reason?: string) => Promise<boolean>;
};

function subtitleFor(view: ScanViewKey, data: ScanResponse): string {
  const c = data.card;
  if (view === "valid") return "Lista para canjear";
  if (view === "redeemed") return `Marcada como usada · ${formatDateTime(c?.redeemedAt ?? nowMadridIso())}`;
  if (view === "already_used") return `Canjeada el ${formatDateTime(c?.redeemedAt)}${c?.redeemedByName ? ` por ${c.redeemedByName}` : ""}`;
  if (view === "not_found") return "No corresponde a ninguna tarjeta de este restaurante.";
  if (view === "voided") return "Esta tarjeta fue anulada y no se puede canjear.";
  if (view === "holiday_not_allowed")
    return `${data.rules?.holidayName ? `Hoy es festivo (${data.rules.holidayName})` : "Hoy es festivo"} y esta tarjeta no lo permite. Un admin puede forzar el canje.`;
  if (view === "expired") return `Caducó el ${formatDateTime(c?.expiresAt)}.`;
  if (view === "menu_not_included") return data.rules?.message ?? "El menú de hoy no está incluido en esta tarjeta.";
  if (view === "pending_payment") return "El pago aún no se ha confirmado.";
  return "";
}

export function ResultPanel({ data, view, isAdmin, basePath, busy, redeemError, onRedeem }: ResultPanelProps) {
  const v = useMemo(() => scanView(view, isAdmin), [view, isAdmin]);
  const [confirm, setConfirm] = useState(false);
  const rows = useMemo(() => (data.card ? scanRows(data.card, data.order) : undefined), [data]);
  const open = useCallback(() => setConfirm(true), []);
  const cancel = useCallback(() => setConfirm(false), []);
  const submit = useCallback(
    async (reason?: string) => {
      if (await onRedeem(reason)) setConfirm(false);
    },
    [onRedeem],
  );
  const scanAgain = `${basePath}/lector-qr`;
  const cardHref = data.card ? `${basePath}/tarjetas-regalo/tarjeta/${encodeURIComponent(data.card.code)}` : scanAgain;

  const action = v.canRedeem ? (
    <button type="button" className={cn(BTN.base, BTN.primary, "w-full")} onClick={open} disabled={confirm} data-slot="result-redeem" data-testid="result-redeem">
      <Ticket size={14} aria-hidden="true" /> Canjear ahora
    </button>
  ) : v.canOverride ? (
    <button type="button" className={cn(BTN.base, BTN.danger, "w-full")} onClick={open} disabled={confirm} data-slot="result-override" data-testid="result-override">
      <ChevronRight size={14} aria-hidden="true" /> Forzar canje (admin)
    </button>
  ) : view === "already_used" ? (
    <a href={cardHref} className={cn(BTN.base, BTN.secondary, "w-full no-underline")} data-slot="result-detail">
      <ChevronRight size={14} aria-hidden="true" /> Ver detalle
    </a>
  ) : (
    <a href={scanAgain} className={cn(BTN.base, BTN.secondary, "w-full no-underline")} data-slot="result-scan-again">
      {view === "redeemed" ? <ScanQrCode size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />} Escanear otra
    </a>
  );

  return (
    <div className="flex flex-col gap-4" data-ui="result-panel">
      <ScanResultCard tone={v.tone} icon={ICONS[v.icon]} title={v.title} subtitle={subtitleFor(view, data)} rows={rows} action={action} testId={`scan-result-${view}`} />
      <RedeemConfirmDialog
        open={confirm}
        requireReason={!v.canRedeem && v.canOverride}
        title={!v.canRedeem && v.canOverride ? (view === "holiday_not_allowed" ? "Forzar canje en festivo" : "Forzar canje") : undefined}
        description={
          !v.canRedeem && v.canOverride
            ? "Esta acción salta la regla. Quedará registrada con tu usuario y el motivo."
            : `${data.card?.productName ?? ""} · ${data.card?.code ?? ""}. Se marcará como usada y no podrá volver a canjearse.`
        }
        reasonHint="Se guarda en el historial de la tarjeta."
        busy={busy}
        error={redeemError}
        onConfirm={submit}
        onCancel={cancel}
      />
    </div>
  );
}
