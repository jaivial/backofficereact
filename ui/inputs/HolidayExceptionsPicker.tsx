import React, { useCallback, useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "../shadcn/utils";

export type HolidayScopeKey = "ES" | "CV" | "LOCAL" | "IMPORTANT";
export type HolidayItem = { date: string; name: string; scope: HolidayScopeKey };

export type HolidayExceptionsPickerProps = {
  holidays: HolidayItem[];
  /** Fechas (YYYY-MM-DD) habilitadas como excepción. */
  value: string[];
  onChange: (next: string[]) => void;
  closedDates?: string[];
  initialMonth?: string; // YYYY-MM
  className?: string;
};

const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"];
const SCOPE_STYLE: Record<HolidayScopeKey, { cell: string; dot: string; label: string }> = {
  ES: { cell: "bg-[color-mix(in_srgb,var(--bo-danger)_18%,transparent)] text-bo-danger", dot: "bg-bo-danger", label: "Festivo nacional" },
  CV: { cell: "bg-bo-warning-bg text-bo-warning", dot: "bg-bo-warning", label: "Festivo CV/local" },
  LOCAL: { cell: "bg-bo-warning-bg text-bo-warning", dot: "bg-bo-warning", label: "Festivo CV/local" },
  IMPORTANT: {
    cell: "bg-[color-mix(in_srgb,var(--bo-color-info)_18%,transparent)] text-[var(--bo-color-info)]",
    dot: "bg-[var(--bo-color-info)]",
    label: "Fecha importante",
  },
};

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function monthMatrix(year: number, month: number) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const cells: { date: string; day: number; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(year, month, 1 - offset + i);
    cells.push({ date: iso(d.getFullYear(), d.getMonth(), d.getDate()), day: d.getDate(), inMonth: d.getMonth() === month });
  }
  const lastRowUsed = cells.slice(35).some((c) => c.inMonth);
  return lastRowUsed ? cells : cells.slice(0, 35);
}

function shortDate(dateIso: string) {
  const [y, m, d] = dateIso.split("-");
  return `${d}/${m}/${y}`;
}

/** BO/HolidayExceptionsPicker: calendario de festivos; clic en festivo = habilitar/deshabilitar excepción. */
export function HolidayExceptionsPicker({ holidays, value, onChange, closedDates, initialMonth, className }: HolidayExceptionsPickerProps) {
  const [cursor, setCursor] = useState(() => {
    const base = initialMonth ? new Date(`${initialMonth}-01T00:00:00`) : new Date();
    return { y: base.getFullYear(), m: base.getMonth() };
  });
  const byDate = useMemo(() => new Map(holidays.map((h) => [h.date, h] as const)), [holidays]);
  const selected = useMemo(() => new Set(value), [value]);
  const closed = useMemo(() => new Set(closedDates ?? []), [closedDates]);
  const cells = useMemo(() => monthMatrix(cursor.y, cursor.m), [cursor]);
  const title = useMemo(() => {
    const s = new Date(cursor.y, cursor.m, 1).toLocaleDateString("es-ES", { month: "long", year: "numeric" });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }, [cursor]);
  const chips = useMemo(
    () => [...value].sort().map((d) => ({ date: d, name: byDate.get(d)?.name ?? "" })),
    [value, byDate],
  );

  const move = useCallback((delta: number) => {
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }, []);
  const prev = useCallback(() => move(-1), [move]);
  const next = useCallback(() => move(1), [move]);
  const toggle = useCallback(
    (date: string) => {
      if (!byDate.has(date)) return;
      onChange(selected.has(date) ? value.filter((d) => d !== date) : [...value, date]);
    },
    [byDate, onChange, selected, value],
  );

  return (
    <div className={cn("w-full max-w-[340px] rounded-[16px] border border-solid border-bo-border bg-bo-surface-3 p-3", className)} data-ui="holiday-exceptions-picker">
      <div className="mb-2 flex items-center justify-between" data-slot="hep-header">
        <button type="button" className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-bo-surface-2 text-bo-fg" onClick={prev} aria-label="Mes anterior" data-slot="hep-prev">
          <ChevronLeft size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
        <span className="text-sm font-semibold text-bo-fg" data-slot="hep-title" aria-live="polite">
          {title}
        </span>
        <button type="button" className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-bo-surface-2 text-bo-fg" onClick={next} aria-label="Mes siguiente" data-slot="hep-next">
          <ChevronRight size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center" role="grid" data-slot="hep-grid">
        {WEEKDAYS.map((w) => (
          <span key={w} className="py-1 text-[10px] text-bo-faint" data-slot="hep-weekday">
            {w}
          </span>
        ))}
        {cells.map((c) => {
          const h = byDate.get(c.date);
          const isExc = selected.has(c.date);
          const isClosed = closed.has(c.date);
          const scope = h ? SCOPE_STYLE[h.scope] : null;
          return (
            <button
              key={c.date}
              type="button"
              disabled={!h || !c.inMonth}
              onClick={() => toggle(c.date)}
              title={h ? `${h.name}${isExc ? " · excepción permitida" : ""}` : undefined}
              aria-pressed={h ? isExc : undefined}
              className={cn(
                "relative flex h-9 flex-col items-center justify-center rounded-[10px] border-0 bg-transparent text-xs text-bo-fg",
                !c.inMonth && "text-bo-faint opacity-50",
                isClosed && "text-bo-faint line-through",
                h && c.inMonth && "cursor-pointer font-semibold",
                h && c.inMonth && !isExc && scope?.cell,
                isExc && c.inMonth && "bg-bo-success-bg text-bo-success ring-1 ring-bo-success",
              )}
              data-slot="hep-day"
              data-date={c.date}
            >
              <span data-slot="hep-day-num">{c.day}</span>
              {h && c.inMonth ? <span className={cn("mt-0.5 h-1 w-1 rounded-full", isExc ? "bg-bo-success" : scope?.dot)} aria-hidden="true" data-slot="hep-day-dot" /> : null}
              {isExc && c.inMonth ? <Check size={10} className="absolute right-0.5 top-0.5" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      <ul className="m-0 mt-2 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-[10px] text-bo-muted" data-slot="hep-legend">
        {[
          ["bg-bo-danger", "Festivo nacional"],
          ["bg-bo-warning", "Festivo CV/local"],
          ["bg-[var(--bo-color-info)]", "Fecha importante"],
          ["bg-bo-success", "Excepción permitida"],
          ["bg-bo-faint", "Cerrado"],
        ].map(([dot, label]) => (
          <li key={label} className="flex items-center gap-1" data-slot="hep-legend-item">
            <span className={cn("h-1.5 w-1.5 rounded-full", dot)} aria-hidden="true" data-slot="hep-legend-dot" />
            {label}
          </li>
        ))}
      </ul>
      <div className="mt-2 text-[11px] text-bo-muted" data-slot="hep-exceptions-title">
        Excepciones habilitadas ({chips.length})
      </div>
      <div className="mt-1 flex flex-wrap gap-1.5" data-slot="hep-chips">
        {chips.map((c) => (
          <span key={c.date} className="inline-flex items-center gap-1 rounded-full bg-bo-success-bg px-2 py-0.5 text-[11px] text-bo-success" data-slot="hep-chip">
            {shortDate(c.date)}
            {c.name ? ` · ${c.name}` : ""}
            <button
              type="button"
              className="grid cursor-pointer place-items-center border-0 bg-transparent p-0 text-current"
              aria-label={`Quitar excepción ${shortDate(c.date)}`}
              onClick={() => onChange(value.filter((d) => d !== c.date))}
              data-slot="hep-chip-remove"
            >
              <X size={11} aria-hidden="true" />
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}
