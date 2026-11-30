import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { cn } from "../shadcn/utils";

export type MultiOption = { id: number; name: string };

export type MenuMultiSelectProps = {
  options: MultiOption[];
  value: number[];
  onChange: (ids: number[]) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
};

/** BO/MenuMultiSelect: chips + desplegable con checks (N:M menús). */
export function MenuMultiSelect({ options, value, onChange, placeholder = "Selecciona menús", ariaLabel = "Menús", className }: MenuMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const selected = useMemo(() => new Set(value), [value]);
  const chips = useMemo(() => options.filter((o) => selected.has(o.id)), [options, selected]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && e.target instanceof Node && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = useCallback(
    (id: number) => onChange(selected.has(id) ? value.filter((v) => v !== id) : [...value, id]),
    [onChange, selected, value],
  );
  const toggleOpen = useCallback(() => setOpen((o) => !o), []);

  return (
    <div ref={ref} className={cn("relative", className)} data-ui="menu-multi-select">
      <div
        className="flex min-h-10 w-full items-center gap-1.5 rounded-[10px] border border-solid border-bo-border-2 bg-bo-surface-3 py-1.5 pl-2 pr-1"
        data-slot="mms-control"
      >
        <div className="flex flex-1 flex-wrap gap-1.5" data-slot="mms-chips">
          {chips.length === 0 ? (
            <span className="px-1 text-sm text-bo-faint" data-slot="mms-placeholder">
              {placeholder}
            </span>
          ) : (
            chips.map((c) => (
              <span key={c.id} className="inline-flex items-center gap-1 rounded-full bg-bo-accent-alpha px-2 py-0.5 text-xs text-bo-fg" data-slot="mms-chip">
                {c.name}
                <button
                  type="button"
                  className="grid cursor-pointer place-items-center border-0 bg-transparent p-0 text-bo-muted"
                  aria-label={`Quitar ${c.name}`}
                  onClick={() => toggle(c.id)}
                  data-slot="mms-chip-remove"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            ))
          )}
        </div>
        <button
          type="button"
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-bo-muted"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={ariaLabel}
          onClick={toggleOpen}
          data-slot="mms-trigger"
          data-testid="menu-multi-select-trigger"
        >
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
      {open ? (
        <ul
          role="listbox"
          aria-multiselectable="true"
          className="absolute left-0 right-0 z-20 m-0 mt-1 max-h-64 list-none overflow-auto rounded-[12px] border border-solid border-bo-border-2 bg-bo-surface-2 p-1 shadow-lg"
          data-slot="mms-listbox"
        >
          {options.length === 0 ? (
            <li className="px-3 py-2 text-sm text-bo-muted" data-slot="mms-empty">
              No hay menús
            </li>
          ) : (
            options.map((o) => {
              const on = selected.has(o.id);
              return (
                <li key={o.id} role="option" aria-selected={on} data-slot="mms-option">
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center justify-between rounded-lg border-0 bg-transparent px-3 py-2 text-left text-sm text-bo-fg hover:bg-[var(--bo-surface-hover)]"
                    onClick={() => toggle(o.id)}
                    data-slot="mms-option-btn"
                  >
                    {o.name}
                    {on ? <Check size={14} className="text-bo-accent" aria-hidden="true" /> : null}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}
