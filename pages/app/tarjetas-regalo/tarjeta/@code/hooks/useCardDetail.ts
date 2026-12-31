import { useCallback, useEffect, useState } from "react";
import type { GiftCardsApi } from "../../../../../../api/modules/giftCards";
import type { GiftCard, GiftCardEvent, GiftCardOrder, ScanRules } from "../../../../../../api/gift-cards-types";

type Detail = { card: GiftCard; order: GiftCardOrder | null; events: GiftCardEvent[]; rules: ScanRules | null };

export function useCardDetail(api: GiftCardsApi, code: string) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await api.cards.get(code);
    setLoading(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setError(null);
    setDetail({ card: res.card, order: res.order ?? null, events: res.events ?? res.order?.events ?? [], rules: res.rules ?? null });
  }, [api, code]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = useCallback(
    async (key: string, fn: () => Promise<{ success: boolean; message?: string }>) => {
      setBusy(key);
      setActionError(null);
      const res = await fn();
      setBusy(null);
      if (!res.success) {
        setActionError(res.message ?? "Error");
        return false;
      }
      await load();
      return true;
    },
    [load],
  );

  const id = detail?.card.id ?? 0;
  const redeem = useCallback((reason?: string) => run("redeem", () => api.cards.redeem(id, reason ? { override: true, reason } : {})), [api, id, run]);
  const unredeem = useCallback((reason?: string) => run("unredeem", () => api.cards.unredeem(id, reason ?? "")), [api, id, run]);
  const voidCard = useCallback(() => run("void", () => api.cards.void(id)), [api, id, run]);

  return { detail, loading, error, busy, actionError, redeem, unredeem, voidCard, reload: load };
}
