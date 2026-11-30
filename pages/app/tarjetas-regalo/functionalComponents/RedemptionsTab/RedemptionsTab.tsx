import React, { useCallback, useState } from "react";
import { ChevronLeft, ChevronRight, CircleCheck, Loader2, ScanQrCode, ShieldAlert } from "lucide-react";
import type { GiftCardsApi } from "../../../../../api/modules/giftCards";
import { cn } from "../../../../../ui/shadcn/utils";
import { BTN, FIELD } from "../../../../../ui/lib/toneClasses";
import { TonePill } from "../../../../../ui/feedback/TonePill";
import { InlineError } from "../../../../../ui/feedback/InlineError";
import { formatDateTime } from "../../../../../lib/gift-cards/format";
import { useRedemptions } from "./hooks/useRedemptions";

/** Canjes: GET /redemptions?date=&page= */
export function RedemptionsTab({ api, basePath }: { api: GiftCardsApi; basePath: string }) {
  const [date, setDate] = useState("");
  const r = useRedemptions(api, date);
  const onDate = useCallback((e: React.ChangeEvent<HTMLInputElement>) => setDate(e.target.value), []);
  const prev = useCallback(() => r.setPage((p) => Math.max(1, p - 1)), [r]);
  const next = useCallback(() => r.setPage((p) => p + 1), [r]);

  return (
    <div className="flex flex-col gap-3" data-ui="redemptions-tab">
      <div className="flex flex-wrap items-center gap-2" data-slot="redemptions-toolbar">
        <input type="date" value={date} onChange={onDate} aria-label="Filtrar por día" className={cn(FIELD, "w-auto")} data-slot="redemptions-date" data-testid="redemptions-date" />
        <span className="text-xs text-bo-muted" data-slot="redemptions-total">
          {r.total} canjes
        </span>
        <a href={`${basePath}/lector-qr`} className={cn(BTN.base, BTN.primary, "ml-auto no-underline")} data-slot="redemptions-scan">
          <ScanQrCode size={14} aria-hidden="true" /> Abrir lector
        </a>
      </div>
      {r.error ? <InlineError message={r.error} onRetry={r.reload} /> : null}
      {r.loading && r.items.length === 0 ? (
        <div className="grid place-items-center p-8 text-bo-muted" data-slot="redemptions-loading">
          <Loader2 className="animate-spin" size={20} aria-label="Cargando" />
        </div>
      ) : r.items.length === 0 ? (
        <div className="rounded-[16px] border border-dashed border-bo-border-2 p-10 text-center text-sm text-bo-muted" data-slot="redemptions-empty">
          Sin canjes {date ? "ese día" : "todavía"}.
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0" data-slot="redemptions-list">
          {r.items.map((it) => (
            <li key={`${it.cardId}-${it.redeemedAt}`} data-slot="redemption-item">
              <a
                href={`${basePath}/tarjetas-regalo/tarjeta/${encodeURIComponent(it.code)}`}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[14px] border border-solid border-bo-border bg-bo-surface px-3 py-2.5 text-inherit no-underline"
                data-slot="redemption-link"
                data-testid={`redemption-${it.cardId}`}
              >
                {it.override ? <ShieldAlert size={16} className="text-bo-warning" aria-hidden="true" /> : <CircleCheck size={16} className="text-bo-success" aria-hidden="true" />}
                <span className="min-w-0 flex-1 basis-48" data-slot="redemption-text">
                  <span className="block truncate text-sm font-semibold text-bo-fg" data-slot="redemption-name">
                    {it.productName} · {it.people} pers.
                  </span>
                  <span className="block truncate font-mono text-[11px] text-bo-faint" data-slot="redemption-meta">
                    {it.code} · {formatDateTime(it.redeemedAt)}
                    {it.redeemedByName ? ` · ${it.redeemedByName}` : ""}
                  </span>
                </span>
                {it.override ? (
                  <span className="max-w-full truncate" title={it.reason} data-slot="redemption-override">
                    <TonePill tone="warning">Forzado{it.reason ? `: ${it.reason}` : ""}</TonePill>
                  </span>
                ) : null}
                <ChevronRight size={16} className="text-bo-muted" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {r.pages > 1 ? (
        <div className="flex items-center justify-end gap-2" data-slot="redemptions-pager">
          <button type="button" className={cn(BTN.base, BTN.ghost, "h-8")} onClick={prev} disabled={r.page <= 1} aria-label="Página anterior" data-slot="redemptions-prev">
            <ChevronLeft size={14} aria-hidden="true" />
          </button>
          <span className="text-xs text-bo-muted" data-slot="redemptions-page">
            {r.page}/{r.pages}
          </span>
          <button type="button" className={cn(BTN.base, BTN.ghost, "h-8")} onClick={next} disabled={r.page >= r.pages} aria-label="Página siguiente" data-slot="redemptions-next">
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
