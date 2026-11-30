import React from "react";
import { cn } from "../shadcn/utils";
import { TONE_PILL, type UITone } from "../lib/toneClasses";

export type TonePillProps = {
  tone?: UITone;
  dot?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

/** Pastilla de estado (Publicada, Pagado, Canjeada…). */
export function TonePill({ tone = "neutral", dot = true, icon, children, className }: TonePillProps) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", TONE_PILL[tone], className)}
      data-ui="tone-pill"
      data-tone={tone}
    >
      {icon ?? (dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" data-slot="tone-pill-dot" /> : null)}
      <span data-slot="tone-pill-label">{children}</span>
    </span>
  );
}
