import React from "react";
import { cn } from "../shadcn/utils";
import { TONE_PANEL, TONE_PILL, TONE_TEXT, type UITone } from "../lib/toneClasses";

export type ScanDetailRow = { label: string; value: React.ReactNode; mono?: boolean };

export type ScanResultCardProps = {
  tone: UITone;
  icon: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  rows?: ScanDetailRow[];
  action?: React.ReactNode;
  className?: string;
  testId?: string;
};

/** BO/ScanResultCard: cabecera de estado (icono + título coloreado) + detalles + acción principal. */
export function ScanResultCard({ tone, icon, title, subtitle, rows, action, className, testId }: ScanResultCardProps) {
  return (
    <section
      className={cn("rounded-[18px] border border-solid p-4 sm:p-5", TONE_PANEL[tone], className)}
      aria-live="polite"
      data-ui="scan-result-card"
      data-tone={tone}
      data-testid={testId ?? "scan-result-card"}
    >
      <header className="flex items-center gap-3" data-slot="src-header">
        <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-[14px]", TONE_PILL[tone])} aria-hidden="true" data-slot="src-icon">
          {icon}
        </span>
        <div className="min-w-0" data-slot="src-titles">
          <h2 className={cn("m-0 text-lg font-bold", TONE_TEXT[tone])} data-slot="src-title">
            {title}
          </h2>
          {subtitle ? (
            <p className="m-0 mt-0.5 text-xs text-bo-muted" data-slot="src-subtitle">
              {subtitle}
            </p>
          ) : null}
        </div>
      </header>
      {rows && rows.length ? (
        <dl className="m-0 mt-4 grid grid-cols-[110px_1fr] gap-x-4 gap-y-2 rounded-[12px] bg-bo-surface-3 p-3.5" data-slot="src-details">
          {rows.map((r) => (
            <React.Fragment key={r.label}>
              <dt className="text-xs text-bo-faint" data-slot="src-detail-label">
                {r.label}
              </dt>
              <dd className={cn("m-0 text-[13px] font-medium text-bo-fg", r.mono && "font-mono")} data-slot="src-detail-value">
                {r.value}
              </dd>
            </React.Fragment>
          ))}
        </dl>
      ) : null}
      {action ? (
        <div className="mt-3" data-slot="src-action">
          {action}
        </div>
      ) : null}
    </section>
  );
}
