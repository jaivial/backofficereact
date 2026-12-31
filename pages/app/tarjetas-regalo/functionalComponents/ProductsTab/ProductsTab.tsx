import React, { useCallback, useMemo, useState } from "react";
import { Gift, Plus, Search, SlidersHorizontal } from "lucide-react";
import type { GiftCardProduct } from "../../../../../api/gift-cards-types";
import { cn } from "../../../../../ui/shadcn/utils";
import { BTN, FIELD } from "../../../../../ui/lib/toneClasses";
import { ProductRow } from "./ui/ProductRow";
import { filterProducts, type ProductFilter } from "./utils/filterProducts";

export type ProductsTabProps = {
  products: GiftCardProduct[];
  basePath: string;
  onToggleActive: (id: number, active: boolean) => void;
};

const FILTERS: { key: ProductFilter; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "published", label: "Publicadas" },
  { key: "draft", label: "Borradores" },
  { key: "archived", label: "Archivadas" },
];

export function ProductsTab({ products, basePath, onToggleActive }: ProductsTabProps) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<ProductFilter>("all");
  const [showFilters, setShowFilters] = useState(false);
  const visible = useMemo(() => filterProducts(products, q, filter), [products, q, filter]);
  const onQ = useCallback((e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value), []);
  const toggleFilters = useCallback(() => setShowFilters((v) => !v), []);
  const newHref = `${basePath}/tarjetas-regalo/nueva`;

  return (
    <div className="flex flex-col gap-3" data-ui="products-tab">
      <div className="flex items-center gap-2" data-slot="products-toolbar">
        <div className="relative flex-1" data-slot="products-search">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-bo-faint" aria-hidden="true" />
          <input type="search" value={q} onChange={onQ} placeholder="Buscar tarjeta..." aria-label="Buscar tarjeta" className={cn(FIELD, "pl-9")} data-slot="products-search-input" data-testid="products-search" />
        </div>
        <button type="button" className={cn(BTN.base, BTN.secondary, "hidden md:inline-flex")} onClick={toggleFilters} aria-expanded={showFilters} data-slot="products-filters-btn">
          <SlidersHorizontal size={14} aria-hidden="true" /> Filtros
        </button>
        <a href={newHref} className={cn(BTN.base, BTN.primary, "no-underline")} data-slot="products-new" data-testid="products-new">
          <Plus size={14} aria-hidden="true" />
          <span className="md:hidden" data-slot="products-new-short">Nueva</span>
          <span className="hidden md:inline" data-slot="products-new-long">Nueva tarjeta</span>
        </a>
      </div>
      {showFilters ? (
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Filtrar por estado" data-slot="products-filters">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="radio"
              aria-checked={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn("h-7 cursor-pointer rounded-full border-0 px-3 text-xs", filter === f.key ? "bg-bo-accent-alpha text-bo-fg" : "bg-bo-surface-2 text-bo-muted")}
              data-slot="products-filter"
            >
              {f.label}
            </button>
          ))}
        </div>
      ) : null}
      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[16px] border border-dashed border-bo-border-2 p-10 text-center text-sm text-bo-muted" data-slot="products-empty">
          <Gift size={26} aria-hidden="true" />
          {products.length === 0 ? "Aún no hay tarjetas. Crea la primera." : "Ninguna tarjeta coincide con la búsqueda."}
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0" data-slot="products-list">
          {visible.map((p) => (
            <ProductRow key={p.id} product={p} href={`${basePath}/tarjetas-regalo/${p.id}`} onToggleActive={onToggleActive} />
          ))}
        </ul>
      )}
    </div>
  );
}
