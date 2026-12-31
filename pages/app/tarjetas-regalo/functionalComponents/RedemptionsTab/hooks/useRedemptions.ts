import { useCallback, useEffect, useState } from "react";
import type { GiftCardsApi } from "../../../../../../api/modules/giftCards";
import type { GiftCardRedemption } from "../../../../../../api/gift-cards-types";

export function useRedemptions(api: GiftCardsApi, date: string) {
  const [items, setItems] = useState<GiftCardRedemption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await api.redemptions({ date: date || undefined, page });
    setLoading(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setError(null);
    setItems(res.items ?? []);
    setTotal(res.total ?? 0);
    setPageSize(res.pageSize ?? 50);
  }, [api, date, page]);

  useEffect(() => {
    setPage(1);
  }, [date]);
  useEffect(() => {
    void load();
  }, [load]);

  return { items, total, page, setPage, pages: Math.max(1, Math.ceil(total / pageSize)), loading, error, reload: load };
}
