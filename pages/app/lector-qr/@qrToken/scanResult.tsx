import React from "react";
import { ChevronLeft, Loader2 } from "lucide-react";
import { useGiftCardsContext } from "../../../../lib/gift-cards/useGiftCardsContext";
import { voucherProps } from "../../../../lib/gift-cards/cardView";
import { GiftVoucherPreview } from "../../../../ui/widgets/GiftVoucherPreview";
import { InlineError } from "../../../../ui/feedback/InlineError";
import { useScanResult } from "./hooks/useScanResult";
import { ResultPanel } from "./functionalComponents/ResultPanel/ResultPanel";

/** Q2–Q6 · /app/lector-qr/{qrToken} */
export default function ScanResultPage() {
  const { api, basePath, routeParams, isAdmin } = useGiftCardsContext();
  const token = String(routeParams.qrToken ?? "");
  const s = useScanResult(api, token);
  const card = s.data?.card ?? null;

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-4 p-4 md:p-6" data-ui="scan-result-page" data-testid="scan-result-page">
      <a href={`${basePath}/lector-qr`} className="inline-flex items-center gap-1 self-start text-sm font-semibold text-bo-fg no-underline" data-slot="scan-back">
        <ChevronLeft size={16} aria-hidden="true" /> Escanear otro QR
      </a>
      {s.loading && !s.data ? (
        <div className="grid min-h-[30vh] place-items-center text-bo-muted" data-slot="scan-loading">
          <Loader2 className="animate-spin" size={22} aria-label="Consultando tarjeta" />
        </div>
      ) : s.error ? (
        <InlineError message={s.error} onRetry={s.reload} />
      ) : s.data && s.view ? (
        <div className={card ? "grid gap-4 md:grid-cols-[300px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)]" : ""} data-slot="scan-grid">
          {card ? (
            <div className="order-2 md:order-none" data-slot="scan-voucher">
              <GiftVoucherPreview {...voucherProps(card)} />
            </div>
          ) : null}
          <ResultPanel data={s.data} view={s.view} isAdmin={isAdmin} basePath={basePath} busy={s.busy} redeemError={s.redeemError} onRedeem={s.redeem} />
        </div>
      ) : null}
    </div>
  );
}
