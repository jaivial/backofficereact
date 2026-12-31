import React, { useMemo } from "react";
import type { GiftCard, GiftCardOrder, ScanRules } from "../../../../../../../api/gift-cards-types";
import { CARD_STATUS_META, formatDate, plural } from "../../../../../../../lib/gift-cards/format";
import { SectionCard } from "../../../../../../../ui/layout/SectionCard";
import { TonePill } from "../../../../../../../ui/feedback/TonePill";

export function CardDetails({ card, order, rules }: { card: GiftCard; order: GiftCardOrder | null; rules: ScanRules | null }) {
  const st = CARD_STATUS_META[card.status] ?? CARD_STATUS_META.available;
  const rows = useMemo(
    () => [
      { k: "Tipo", v: `${card.productName} · ${plural(card.peoplePerCard, "persona")}` },
      { k: "Estado", v: <TonePill tone={st.tone}>{st.label}</TonePill> },
      { k: "Compra", v: order ? `#${order.number ?? order.id} · ${order.buyerName}${card.index && card.total ? ` · ${card.index}/${card.total}` : ""}` : "—" },
      { k: "Menús válidos", v: card.menus?.length ? card.menus.join(", ") : "Cualquiera" },
      {
        k: "Festivos",
        v:
          rules?.allowHolidays == null
            ? "—"
            : rules.allowHolidays
              ? "Permitidos"
              : `No permitidos${rules.holidayExceptions?.length ? ` · excepciones: ${rules.holidayExceptions.map((d) => d.slice(8, 10) + "/" + d.slice(5, 7)).join(", ")}` : ""}`,
      },
      { k: "Caducidad", v: formatDate(card.expiresAt) },
      { k: "QR (CDN)", v: card.qrImageUrl ? <span className="break-all font-mono text-xs" data-slot="details-qr-url">{card.qrImageUrl}</span> : "—" },
    ],
    [card, order, rules, st],
  );
  return (
    <SectionCard title="Detalles" testId="card-details">
      <dl className="m-0 grid grid-cols-[110px_1fr] gap-x-4 gap-y-2" data-slot="details-list">
        {rows.map((r) => (
          <React.Fragment key={r.k}>
            <dt className="text-xs text-bo-faint" data-slot="details-k">
              {r.k}
            </dt>
            <dd className="m-0 text-[13px] text-bo-fg" data-slot="details-v">
              {r.v}
            </dd>
          </React.Fragment>
        ))}
      </dl>
    </SectionCard>
  );
}
