import React, { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import type { GiftCardOrder } from "../../../../../../api/gift-cards-types";
import { formatCents, formatDateTime, ORDER_STATUS_META, plural } from "../../../../../../lib/gift-cards/format";
import { cn } from "../../../../../../ui/shadcn/utils";
import { TonePill } from "../../../../../../ui/feedback/TonePill";
import { DeliveryStatus } from "../../../../../../ui/feedback/DeliveryStatus";

export type PurchaseRowProps = {
  order: GiftCardOrder;
  selected: boolean;
  onSelect: (id: number) => void;
};

export function PurchaseRow({ order: o, selected, onSelect }: PurchaseRowProps) {
  const st = ORDER_STATUS_META[o.status] ?? ORDER_STATUS_META.pending;
  const deliveries = useMemo(() => (o.deliveries ?? []).slice(0, 2), [o.deliveries]);
  const sub = useMemo(
    () => `#${o.number ?? o.id} · ${formatDateTime(o.createdAt)} · ${plural(o.cardsCount ?? 0, "tarjeta")} · ${o.peopleTotal} pers.`,
    [o],
  );
  return (
    <li data-slot="purchase-row-item">
      <button
        type="button"
        onClick={() => onSelect(o.id)}
        aria-pressed={selected}
        className={cn(
          "flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[14px] border border-solid bg-bo-surface px-3 py-2.5 text-left",
          selected ? "border-bo-accent" : "border-bo-border",
        )}
        data-ui="purchase-row"
        data-testid={`purchase-row-${o.id}`}
      >
        <span className="min-w-0 flex-1 basis-56" data-slot="purchase-row-who">
          <span className="block truncate text-sm font-semibold text-bo-fg" data-slot="purchase-row-buyer">
            {o.buyerName} · {o.buyerEmail}
          </span>
          <span className="block truncate text-[11px] text-bo-faint" data-slot="purchase-row-sub">
            {sub}
          </span>
        </span>
        <span className="text-sm font-bold tabular-nums text-bo-fg" data-slot="purchase-row-total">
          {formatCents(o.totalCents, o.currency)}
        </span>
        <TonePill tone={st.tone}>{st.label}</TonePill>
        <span className="flex gap-1" data-slot="purchase-row-deliveries">
          {deliveries.map((d) => (
            <DeliveryStatus key={d.id} channel={d.channel} state={d.status} />
          ))}
        </span>
        <span className="w-16 text-[11px] text-bo-faint" data-slot="purchase-row-used">
          {o.status === "paid" ? `${o.redeemedCount ?? 0}/${o.cardsCount ?? 0} ${(o.cardsCount ?? 0) === 1 ? "usada" : "usadas"}` : "—"}
        </span>
        <ChevronRight size={16} className="text-bo-muted" aria-hidden="true" />
      </button>
    </li>
  );
}
