import React, { useMemo } from "react";
import { cn } from "../shadcn/utils";

export type CharCounterProps = {
  value: string;
  min: number;
  max: number;
  className?: string;
};

export function charCounterState(length: number, min: number, max: number): "short" | "ok" | "long" {
  if (length > max) return "long";
  if (length < min) return "short";
  return "ok";
}

/** BO/CharCounter: barra + n/max con color por rango recomendado. */
export function CharCounter({ value, min, max, className }: CharCounterProps) {
  const len = value.length;
  const state = useMemo(() => charCounterState(len, min, max), [len, min, max]);
  const pct = useMemo(() => Math.min(100, Math.round((len / max) * 100)), [len, max]);
  const color = state === "ok" ? "bg-bo-success" : state === "long" ? "bg-bo-danger" : "bg-bo-warning";
  const text = state === "ok" ? "text-bo-success" : state === "long" ? "text-bo-danger" : "text-bo-warning";
  return (
    <div className={cn("flex items-center gap-3", className)} data-ui="char-counter" data-state={state}>
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-bo-surface-2" data-slot="char-counter-track">
        <div className={cn("h-full rounded-full transition-[width]", color)} style={{ width: `${pct}%` }} data-slot="char-counter-bar" />
      </div>
      <span className={cn("font-mono text-[11px] tabular-nums", text)} data-slot="char-counter-value" data-testid="char-counter-value">
        {len}/{max}
      </span>
    </div>
  );
}
