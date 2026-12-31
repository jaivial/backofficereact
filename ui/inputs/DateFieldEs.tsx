import React, { useCallback, useEffect, useRef, useState } from "react";
import { CalendarDays, X } from "lucide-react";
import { cn } from "../shadcn/utils";
import { FIELD } from "../lib/toneClasses";

export type DateFieldEsProps = {
  /** YYYY-MM-DD o "" */
  value: string;
  onChange: (iso: string) => void;
  ariaLabel: string;
  className?: string;
  testId?: string;
};

export function isoToEs(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

export function esToIso(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Campo de fecha en formato español dd/mm/aaaa (independiente del locale del navegador) con selector nativo. */
export function DateFieldEs({ value, onChange, ariaLabel, className, testId }: DateFieldEsProps) {
  const [text, setText] = useState(() => isoToEs(value));
  const [invalid, setInvalid] = useState(false);
  const nativeRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    setText(isoToEs(value));
    setInvalid(false);
  }, [value]);

  const commit = useCallback(() => {
    if (!text.trim()) {
      setInvalid(false);
      if (value) onChange("");
      return;
    }
    const iso = esToIso(text);
    setInvalid(!iso);
    if (iso && iso !== value) onChange(iso);
  }, [onChange, text, value]);
  const onKey = useCallback((e: React.KeyboardEvent) => e.key === "Enter" && commit(), [commit]);
  const openPicker = useCallback(() => {
    const el = nativeRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
    if (el?.showPicker) el.showPicker();
    else el?.click();
  }, []);
  const clear = useCallback(() => onChange(""), [onChange]);

  return (
    <div className={cn("relative inline-flex items-center", className)} data-ui="date-field-es">
      <input
        type="text"
        inputMode="numeric"
        lang="es"
        placeholder="dd/mm/aaaa"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={onKey}
        aria-label={ariaLabel}
        aria-invalid={invalid}
        className={cn(FIELD, "w-[150px] pr-16 tabular-nums", invalid && "ring-1 ring-bo-danger")}
        data-slot="date-field-text"
        data-testid={testId}
      />
      {value ? (
        <button type="button" onClick={clear} aria-label="Quitar fecha" className="absolute right-8 grid h-7 w-7 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-bo-muted" data-slot="date-field-clear">
          <X size={13} aria-hidden="true" />
        </button>
      ) : null}
      <button type="button" onClick={openPicker} aria-label="Abrir calendario" className="absolute right-1 grid h-7 w-7 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-bo-muted" data-slot="date-field-open">
        <CalendarDays size={14} aria-hidden="true" />
      </button>
      <input
        ref={nativeRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0"
        data-slot="date-field-native"
      />
    </div>
  );
}
