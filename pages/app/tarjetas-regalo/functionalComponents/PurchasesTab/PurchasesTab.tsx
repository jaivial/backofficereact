import React, { useCallback, useState } from "react";
import { Loader2, Receipt, Search } from "lucide-react";
import type { GiftCardsApi } from "../../../../../api/modules/giftCards";
import { cn } from "../../../../../ui/shadcn/utils";
import { FIELD } from "../../../../../ui/lib/toneClasses";
import { usePurchases, useOrderDetail } from "./hooks/usePurchases";
import { PurchaseRow } from "./ui/PurchaseRow";
import { PurchaseDetail } from "./ui/PurchaseDetail";

const STATUSES = [
  { v: "", l: "Todos" },
  { v: "paid", l: "Pagados" },
  { v: "pending", l: "Pendientes" },
  { v: "failed", l: "Fallidos" },
  { v: "refunded", l: "Reembolsados" },
];

export function PurchasesTab({ api, basePath, onTotal }: { api: GiftCardsApi; basePath: string; onTotal?: (n: number) => void }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const list = usePurchases(api, { q, status });
  const detail = useOrderDetail(api, selected);
  const onQ = useCallback((e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value), []);
  const onStatus = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => setStatus(e.target.value), []);
  const close = useCallback(() => setSelected(null), []);
  React.useEffect(() => onTotal?.(list.total), [list.total, onTotal]);

  return (
    <div className={cn("grid gap-4", selected && "xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")} data-ui="purchases-tab">
      <div className={cn("flex flex-col gap-3", selected && "hidden xl:flex")} data-slot="purchases-list-col">
        <div className="flex gap-2" data-slot="purchases-toolbar">
          <div className="relative flex-1" data-slot="purchases-search">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-bo-faint" aria-hidden="true" />
            <input type="search" value={q} onChange={onQ} placeholder="Buscar por email, nombre o código..." aria-label="Buscar compra" className={cn(FIELD, "pl-9")} data-slot="purchases-search-input" />
          </div>
          <select value={status} onChange={onStatus} aria-label="Estado" className={cn(FIELD, "w-auto")} data-slot="purchases-status">
            {STATUSES.map((s) => (
              <option key={s.v} value={s.v} data-slot="purchases-status-option">
                {s.l}
              </option>
            ))}
          </select>
        </div>
        {list.error ? (
          <p role="alert" className="m-0 text-sm text-bo-danger" data-slot="purchases-error">
            {list.error}
          </p>
        ) : null}
        {list.loading && list.orders.length === 0 ? (
          <div className="grid place-items-center p-8 text-bo-muted" data-slot="purchases-loading">
            <Loader2 className="animate-spin" size={20} aria-label="Cargando" />
          </div>
        ) : list.orders.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-[16px] border border-dashed border-bo-border-2 p-10 text-sm text-bo-muted" data-slot="purchases-empty">
            <Receipt size={24} aria-hidden="true" /> Sin compras todavía.
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0" data-slot="purchases-list">
            {list.orders.map((o) => (
              <PurchaseRow key={o.id} order={o} selected={o.id === selected} onSelect={setSelected} />
            ))}
          </ul>
        )}
      </div>
      {selected ? (
        detail.order ? (
          <PurchaseDetail
            order={detail.order}
            basePath={basePath}
            busy={detail.busy}
            notice={detail.notice}
            onClose={close}
            onResend={detail.resend}
            onRefund={detail.refund}
          />
        ) : (
          <div className="grid place-items-center rounded-[18px] border border-solid border-bo-border bg-bo-surface p-10 text-sm text-bo-muted" data-slot="purchase-detail-loading">
            {detail.error ?? <Loader2 className="animate-spin" size={20} aria-label="Cargando" />}
          </div>
        )
      ) : null}
    </div>
  );
}
