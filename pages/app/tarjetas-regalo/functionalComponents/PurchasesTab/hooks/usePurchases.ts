import { useCallback, useEffect, useRef, useState } from "react";
import type { GiftCardsApi } from "../../../../../../api/modules/giftCards";
import type { GiftCardOrder } from "../../../../../../api/gift-cards-types";

export function usePurchases(api: GiftCardsApi, query: { q: string; status: string }) {
  const [orders, setOrders] = useState<GiftCardOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const id = ++seq.current;
    setLoading(true);
    const res = await api.orders.list({ q: query.q || undefined, status: query.status || undefined });
    if (id !== seq.current) return;
    setLoading(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setError(null);
    setOrders(res.orders ?? []);
    setTotal(res.total ?? res.orders?.length ?? 0);
  }, [api, query.q, query.status]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(t);
  }, [load]);

  return { orders, total, loading, error, reload: load };
}

export function useOrderDetail(api: GiftCardsApi, orderId: number | null) {
  const [order, setOrder] = useState<GiftCardOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orderId) {
      setOrder(null);
      return;
    }
    setLoading(true);
    const res = await api.orders.get(orderId);
    setLoading(false);
    if (res.success) {
      setOrder(res.order);
      setError(null);
    } else setError(res.message);
  }, [api, orderId]);

  useEffect(() => {
    setNotice(null);
    void load();
  }, [load]);

  const resend = useCallback(
    async (channel: "email" | "whatsapp") => {
      if (!orderId) return;
      setBusy(`resend-${channel}`);
      const res = await api.orders.resend(orderId, channel);
      setBusy(null);
      setNotice(res.success ? "Reenvío en cola." : res.message);
      if (res.success) void load();
    },
    [api, load, orderId],
  );

  const refund = useCallback(async () => {
    if (!orderId) return false;
    setBusy("refund");
    const res = await api.orders.refund(orderId);
    setBusy(null);
    setNotice(res.success ? "Reembolso solicitado a Stripe." : res.message);
    if (res.success) void load();
    return res.success;
  }, [api, load, orderId]);

  return { order, loading, error, busy, notice, resend, refund };
}
