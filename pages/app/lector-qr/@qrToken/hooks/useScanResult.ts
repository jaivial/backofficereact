import { useCallback, useEffect, useState } from "react";
import type { GiftCardsApi } from "../../../../../api/modules/giftCards";
import type { ScanResponse } from "../../../../../api/gift-cards-types";
import { nowMadridIso } from "../../../../../lib/gift-cards/format";
import { pushRecentScan } from "../../../../../lib/gift-cards/recentScans";
import type { ScanViewKey } from "../../../../../lib/gift-cards/scanView";

export function useScanResult(api: GiftCardsApi, token: string) {
  const [data, setData] = useState<ScanResponse | null>(null);
  const [view, setView] = useState<ScanViewKey | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await api.cards.scan(token);
    setLoading(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setError(null);
    setData(res);
    setView(res.result);
    pushRecentScan({ token, code: res.card?.code, label: res.card?.productName ?? "QR no válido", result: res.result, at: nowMadridIso() });
  }, [api, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const redeem = useCallback(
    async (reason?: string) => {
      if (!data?.card) return false;
      setBusy(true);
      setRedeemError(null);
      const res = await api.cards.redeem(data.card.id, reason ? { override: true, reason } : {});
      setBusy(false);
      if (!res.success) {
        setRedeemError(res.message);
        return false;
      }
      setData((d) => (d ? { ...d, card: res.card ?? d.card } : d));
      setView("redeemed");
      pushRecentScan({ token, code: data.card.code, label: data.card.productName, result: "redeemed", at: nowMadridIso() });
      return true;
    },
    [api, data, token],
  );

  return { data, view, loading, error, busy, redeemError, redeem, reload: load };
}
