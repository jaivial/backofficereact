import { useCallback, useEffect, useState } from "react";
import type { GiftCardsApi } from "../../../../api/modules/giftCards";
import type { GiftCardProduct, GiftCardStats, StripeConnectStatusData } from "../../../../api/gift-cards-types";

export type OverviewState = {
  loading: boolean;
  error: string | null;
  stripe: StripeConnectStatusData | null;
  stats: GiftCardStats | null;
  products: GiftCardProduct[];
};

export function useGiftCardsOverview(api: GiftCardsApi) {
  const [state, setState] = useState<OverviewState>({ loading: true, error: null, stripe: null, stats: null, products: [] });
  const [connecting, setConnecting] = useState(false);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    const stripe = await api.stripe.status();
    if (stripe.success && !stripe.chargesEnabled) {
      setState({ loading: false, error: null, stripe, stats: null, products: [] });
      return;
    }
    const [stats, products] = await Promise.all([api.stats(), api.products.list()]);
    // Estado de Connect ilegible (p.ej. sin vault en local): el backend aplica su propio gating
    // (fallback restaurant_stripe_accounts), así que no bloqueamos el módulo.
    const stripeData: StripeConnectStatusData = stripe.success ? stripe : { chargesEnabled: true, status: "unknown" };
    setState({
      loading: false,
      error: !products.success ? products.message : null,
      stripe: stripeData,
      stats: stats.success ? stats : null,
      products: products.success ? products.products ?? [] : [],
    });
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  const connect = useCallback(async () => {
    setConnecting(true);
    const res = await api.stripe.onboarding();
    setConnecting(false);
    if (res.success && res.url) window.location.assign(res.url);
    else if (!res.success) setState((s) => ({ ...s, error: res.message }));
  }, [api]);

  const setActive = useCallback(
    async (id: number, isActive: boolean) => {
      setState((s) => ({ ...s, products: s.products.map((p) => (p.id === id ? { ...p, isActive } : p)) }));
      const res = await api.products.setActive(id, isActive);
      if (!res.success) {
        setState((s) => ({ ...s, error: res.message, products: s.products.map((p) => (p.id === id ? { ...p, isActive: !isActive } : p)) }));
      }
    },
    [api],
  );

  return { ...state, reload: load, connect, connecting, setActive };
}
