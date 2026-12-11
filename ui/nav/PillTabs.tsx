import React, { useCallback } from "react";
import { cn } from "../shadcn/utils";

export type PillTab<K extends string> = { key: K; label: React.ReactNode; href?: string };

export type PillTabsProps<K extends string> = {
  tabs: PillTab<K>[];
  value: K;
  onChange?: (key: K) => void;
  ariaLabel: string;
  className?: string;
};

/** Tabs tipo pastilla (Tarjetas / Compras / Canjes, secciones del editor). */
export function PillTabs<K extends string>({ tabs, value, onChange, ariaLabel, className }: PillTabsProps<K>) {
  const handle = useCallback(
    (key: K) => (e: React.MouseEvent) => {
      if (!onChange) return;
      e.preventDefault();
      onChange(key);
    },
    [onChange],
  );
  return (
    <div role="tablist" aria-label={ariaLabel} className={cn("flex flex-wrap items-center gap-1", className)} data-ui="pill-tabs">
      {tabs.map((t) => {
        const active = t.key === value;
        const cls = cn(
          "inline-flex h-8 items-center rounded-[10px] px-3 text-[13px] font-medium no-underline border-0 cursor-pointer transition-colors",
          active ? "bg-bo-accent-alpha text-bo-fg" : "bg-transparent text-bo-muted hover:text-bo-fg",
        );
        return t.href ? (
          <a key={t.key} href={t.href} role="tab" aria-selected={active} className={cls} onClick={handle(t.key)} data-slot="pill-tab" data-testid={`tab-${t.key}`}>
            {t.label}
          </a>
        ) : (
          <button key={t.key} type="button" role="tab" aria-selected={active} className={cls} onClick={handle(t.key)} data-slot="pill-tab" data-testid={`tab-${t.key}`}>
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
