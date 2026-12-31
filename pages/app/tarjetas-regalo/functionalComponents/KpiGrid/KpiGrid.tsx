import React, { useMemo } from "react";
import { Euro, Gift, ScanQrCode, Ticket } from "lucide-react";
import type { GiftCardStats } from "../../../../../api/gift-cards-types";
import { formatCompactCents, plural } from "../../../../../lib/gift-cards/format";
import { KpiCard } from "../../../../../ui/widgets/KpiCard";

export function KpiGrid({ stats }: { stats: GiftCardStats | null }) {
  const items = useMemo(
    () => [
      { key: "sold", label: "Vendidas (30 días)", value: stats ? String(stats.soldLast30) : "—", icon: <Gift size={16} />, hint: undefined },
      { key: "rev", label: "Ingresos (30 días)", value: stats ? formatCompactCents(stats.revenueLast30Cents) : "—", icon: <Euro size={16} />, hint: undefined },
      {
        key: "pending",
        label: "Pendientes de canjear",
        value: stats ? String(stats.pendingCards) : "—",
        icon: <Ticket size={16} />,
        hint: stats ? `≈ ${plural(stats.pendingPeople, "comensal", "comensales")}` : undefined,
      },
      { key: "today", label: "Canjeadas hoy", value: stats ? String(stats.redeemedToday) : "—", icon: <ScanQrCode size={16} />, hint: undefined },
    ],
    [stats],
  );
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-ui="kpi-grid">
      {items.map((i) => (
        <KpiCard key={i.key} label={i.label} value={i.value} icon={i.icon} hint={i.hint} />
      ))}
    </div>
  );
}
