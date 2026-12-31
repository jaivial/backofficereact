import React, { useEffect, useState } from "react";
import { ChevronRight, History } from "lucide-react";
import { DisclosureAccordion } from "../../../../../ui/layout/Accordion";
import { readRecentScans, type RecentScan } from "../../../../../lib/gift-cards/recentScans";
import { formatDateTime } from "../../../../../lib/gift-cards/format";

export function RecentScans({ basePath }: { basePath: string }) {
  const [items, setItems] = useState<RecentScan[]>([]);
  useEffect(() => setItems(readRecentScans()), []);
  return (
    <DisclosureAccordion title={`Últimos escaneos (${items.length})`} icon={<History size={16} />} testId="recent-scans">
      {items.length === 0 ? (
        <p className="m-0 text-xs text-bo-muted" data-slot="recent-empty">
          Aún no has escaneado tarjetas en este dispositivo.
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1 p-0" data-slot="recent-list">
          {items.map((s) => (
            <li key={s.token} data-slot="recent-item">
              <a href={`${basePath}/lector-qr/${s.token}`} className="flex items-center gap-2 rounded-lg px-2 py-2 text-inherit no-underline hover:bg-[var(--bo-surface-hover)]" data-slot="recent-link">
                <span className="min-w-0 flex-1" data-slot="recent-text">
                  <span className="block truncate text-[13px] text-bo-fg" data-slot="recent-label">
                    {s.label}
                  </span>
                  <span className="block font-mono text-[11px] text-bo-faint" data-slot="recent-meta">
                    {s.code ?? "—"} · {s.result} · {formatDateTime(s.at)}
                  </span>
                </span>
                <ChevronRight size={14} className="text-bo-muted" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </DisclosureAccordion>
  );
}
