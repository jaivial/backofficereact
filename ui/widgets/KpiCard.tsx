import React from "react";
import { cn } from "../shadcn/utils";

export type KpiCardProps = {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  hintTone?: "success" | "muted";
  className?: string;
};

/** Card KPI (label + icono + valor grande + hint). */
export function KpiCard({ label, value, hint, icon, hintTone = "success", className }: KpiCardProps) {
  return (
    <div className={cn("rounded-[18px] border border-solid border-bo-border bg-bo-surface p-4", className)} data-ui="kpi-card">
      <div className="flex items-start justify-between gap-2" data-slot="kpi-card-head">
        <span className="text-xs text-bo-muted" data-slot="kpi-card-label">
          {label}
        </span>
        {icon ? (
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-bo-accent-alpha text-bo-accent" aria-hidden="true" data-slot="kpi-card-icon">
            {icon}
          </span>
        ) : null}
      </div>
      <div className="mt-2 text-[28px] font-bold leading-tight text-bo-fg tabular-nums" data-slot="kpi-card-value">
        {value}
      </div>
      {hint ? (
        <div className={cn("mt-1.5 text-[11px]", hintTone === "success" ? "text-bo-success" : "text-bo-muted")} data-slot="kpi-card-hint">
          {hint}
        </div>
      ) : null}
    </div>
  );
}
