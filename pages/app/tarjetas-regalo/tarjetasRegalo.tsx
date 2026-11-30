import React, { useCallback, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { useGiftCardsContext } from "../../../lib/gift-cards/useGiftCardsContext";
import { PillTabs } from "../../../ui/nav/PillTabs";
import { StripeConnectStatus } from "../../../ui/widgets/StripeConnectStatus";
import { InlineError } from "../../../ui/feedback/InlineError";
import { GIFT_TABS, parseGiftTab, type GiftTab } from "./constants/tabs";
import { useGiftCardsOverview } from "./hooks/useGiftCardsOverview";
import { StripeGate } from "./functionalComponents/StripeGate/StripeGate";
import { KpiGrid } from "./functionalComponents/KpiGrid/KpiGrid";
import { ProductsTab } from "./functionalComponents/ProductsTab/ProductsTab";
import { PurchasesTab } from "./functionalComponents/PurchasesTab/PurchasesTab";
import { RedemptionsTab } from "./functionalComponents/RedemptionsTab/RedemptionsTab";

const LABELS: Record<GiftTab, string> = { tarjetas: "Tarjetas", compras: "Compras", canjes: "Canjes" };

/** B1/B3/B4 · /app/tarjetas-regalo */
export default function TarjetasRegaloPage() {
  const { api, basePath, search } = useGiftCardsContext();
  const ov = useGiftCardsOverview(api);
  const [tab, setTab] = useState<GiftTab>(() => parseGiftTab(search.tab));
  const [ordersTotal, setOrdersTotal] = useState<number | null>(null);

  const changeTab = useCallback((t: GiftTab) => {
    setTab(t);
    const url = new URL(window.location.href);
    if (t === "tarjetas") url.searchParams.delete("tab");
    else url.searchParams.set("tab", t);
    window.history.replaceState(window.history.state, "", url.toString());
  }, []);

  const tabs = useMemo(
    () =>
      GIFT_TABS.map((k) => ({
        key: k,
        label: k === "tarjetas" ? `${LABELS[k]} (${ov.products.length})` : k === "compras" && ordersTotal != null ? `${LABELS[k]} (${ordersTotal})` : LABELS[k],
      })),
    [ov.products.length, ordersTotal],
  );

  if (ov.loading && !ov.stripe) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-bo-muted" data-ui="gift-cards-loading">
        <Loader2 className="animate-spin" size={22} aria-label="Cargando" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-4 p-4 md:p-6" data-ui="gift-cards-page" data-testid="gift-cards-page">
      {ov.error ? <InlineError message={ov.error} onRetry={ov.reload} /> : null}
      {ov.stripe && !ov.stripe.chargesEnabled ? (
        <StripeGate onConnect={ov.connect} connecting={ov.connecting} />
      ) : ov.stripe ? (
        <>
          {tab === "tarjetas" && ov.stripe.status !== "unknown" ? <StripeConnectStatus chargesEnabled accountId={ov.stripe.accountId} dashboardUrl={ov.stripe.dashboardUrl} /> : null}
          {tab === "tarjetas" ? <KpiGrid stats={ov.stats} /> : null}
          <PillTabs tabs={tabs} value={tab} onChange={changeTab} ariaLabel="Secciones de tarjetas regalo" />
          {tab === "tarjetas" ? <ProductsTab products={ov.products} basePath={basePath} onToggleActive={ov.setActive} /> : null}
          {tab === "compras" ? <PurchasesTab api={api} basePath={basePath} onTotal={setOrdersTotal} /> : null}
          {tab === "canjes" ? <RedemptionsTab api={api} basePath={basePath} /> : null}
        </>
      ) : null}
    </div>
  );
}
