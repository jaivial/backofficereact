import type { GiftCardProduct } from "../../../../../../api/gift-cards-types";

export type ProductFilter = "all" | "published" | "draft" | "archived";

export function filterProducts(products: GiftCardProduct[], q: string, filter: ProductFilter): GiftCardProduct[] {
  const needle = q.trim().toLowerCase();
  return products.filter((p) => {
    if (filter === "archived" && !p.archivedAt) return false;
    if (filter === "published" && (!p.isActive || p.archivedAt)) return false;
    if (filter === "draft" && (p.isActive || p.archivedAt)) return false;
    if (!needle) return true;
    return p.name.toLowerCase().includes(needle) || p.slug.toLowerCase().includes(needle);
  });
}
