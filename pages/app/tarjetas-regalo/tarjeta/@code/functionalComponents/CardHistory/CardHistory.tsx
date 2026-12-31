import React from "react";
import { Ban, CircleCheck, CreditCard, Mail, MessageCircle, RotateCcw, ScanQrCode, Undo2, XCircle } from "lucide-react";
import type { GiftCardEvent } from "../../../../../../../api/gift-cards-types";
import { formatDateTime } from "../../../../../../../lib/gift-cards/format";
import { cn } from "../../../../../../../ui/shadcn/utils";
import { TONE_PILL, type UITone } from "../../../../../../../ui/lib/toneClasses";
import { SectionCard } from "../../../../../../../ui/layout/SectionCard";
import { eventMeta } from "./utils/eventMeta";

const ICON: Record<string, React.ReactNode> = {
  paid: <CreditCard size={14} />,
  email: <Mail size={14} />,
  whatsapp: <MessageCircle size={14} />,
  redeemed: <CircleCheck size={14} />,
  blocked: <Ban size={14} />,
  scanned: <ScanQrCode size={14} />,
  unredeemed: <RotateCcw size={14} />,
  voided: <XCircle size={14} />,
  refunded: <Undo2 size={14} />,
};

export function CardHistory({ events }: { events: GiftCardEvent[] }) {
  return (
    <SectionCard title="Historial" testId="card-history">
      {events.length === 0 ? (
        <p className="m-0 text-xs text-bo-muted" data-slot="history-empty">
          Sin eventos.
        </p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-3 p-0" data-slot="history-list">
          {events.map((e) => {
            const m = eventMeta(e);
            return (
              <li key={e.id} className="flex items-start gap-3" data-slot="history-item">
                <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-lg", TONE_PILL[m.tone as UITone])} aria-hidden="true" data-slot="history-icon">
                  {ICON[m.icon] ?? ICON.paid}
                </span>
                <span className="min-w-0" data-slot="history-text">
                  <span className="block text-[13px] font-medium text-bo-fg" data-slot="history-label">
                    {m.label}
                  </span>
                  <span className="block text-[11px] text-bo-faint" data-slot="history-meta">
                    {formatDateTime(e.createdAt)}
                    {e.actor ? ` · ${e.actor}` : ""}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </SectionCard>
  );
}
