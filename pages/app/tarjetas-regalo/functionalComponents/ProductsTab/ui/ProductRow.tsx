import React, { useCallback, useMemo } from "react";
import { ChevronRight } from "lucide-react";
import type { GiftCardProduct } from "../../../../../../api/gift-cards-types";
import { formatCents, productStatus, plural } from "../../../../../../lib/gift-cards/format";
import { cn } from "../../../../../../ui/shadcn/utils";
import { Switch } from "../../../../../../ui/shadcn/Switch";
import { TonePill } from "../../../../../../ui/feedback/TonePill";

export type ProductRowProps = {
  product: GiftCardProduct;
  href: string;
  onToggleActive: (id: number, active: boolean) => void;
};

export function ProductRow({ product: p, href, onToggleActive }: ProductRowProps) {
  const status = useMemo(() => productStatus(p), [p]);
  const meta = useMemo(
    () => `/tarjetas-regalo/${p.slug} · ${p.peoplePerCard} ${p.peoplePerCard === 1 ? "persona" : "personas"} · ${p.menus.length} ${p.menus.length === 1 ? "menú" : "menús"}`,
    [p],
  );
  const onToggle = useCallback((v: boolean) => onToggleActive(p.id, v), [onToggleActive, p.id]);
  const archived = Boolean(p.archived || p.archivedAt);

  return (
    <li
      className={cn("flex items-center gap-3 rounded-[14px] border border-solid border-bo-border bg-bo-surface px-3 py-2.5 md:gap-4", archived && "opacity-70")}
      data-ui="product-row"
      data-testid={`product-row-${p.id}`}
    >
      <span
        className="hidden h-11 w-16 shrink-0 rounded-[10px] bg-gradient-to-br from-bo-surface-2 to-bo-surface-3 bg-cover bg-center md:block"
        style={p.imageUrl ? { backgroundImage: `url("${p.imageUrl}")` } : undefined}
        aria-hidden="true"
        data-slot="product-thumb"
      />
      <a href={href} className="min-w-0 flex-1 text-inherit no-underline" data-slot="product-link">
        <span className="block truncate text-sm font-semibold text-bo-fg" data-slot="product-name">
          {p.name}
        </span>
        <span className="hidden truncate text-[11px] text-bo-faint md:block" data-slot="product-meta">
          {meta}
        </span>
        <span className="mt-1 flex items-center gap-2 md:hidden" data-slot="product-mobile-meta">
          <span className="text-sm font-bold text-bo-fg" data-slot="product-price-mobile">
            {formatCents(p.priceCents, p.currency)}
          </span>
          <TonePill tone={status.tone}>{status.label}</TonePill>
          <span className="ml-auto text-[11px] text-bo-faint" data-slot="product-sold-mobile">
            {p.soldCount != null ? plural(p.soldCount, "vendida") : ""}
          </span>
        </span>
      </a>
      <span className="hidden text-sm font-bold tabular-nums text-bo-fg md:inline" data-slot="product-price">
        {formatCents(p.priceCents, p.currency)}
      </span>
      <span className="hidden md:inline-flex" data-slot="product-status">
        <TonePill tone={status.tone}>{status.label}</TonePill>
      </span>
      <span className="hidden w-20 text-[11px] text-bo-faint md:inline" data-slot="product-sold">
        {p.soldCount != null ? plural(p.soldCount, "vendida") : ""}
      </span>
      <Switch checked={Boolean(p.isActive)} onChange={onToggle} disabled={archived} aria-label={`Publicar ${p.name}`} data-slot="product-active" />
      <a href={href} className="hidden h-8 w-8 place-items-center rounded-lg text-bo-muted md:grid" aria-label={`Editar ${p.name}`} data-slot="product-edit">
        <ChevronRight size={16} aria-hidden="true" />
      </a>
    </li>
  );
}
