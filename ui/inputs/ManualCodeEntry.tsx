import React, { useCallback, useState } from "react";
import { Search } from "lucide-react";
import { cn } from "../shadcn/utils";
import { BTN, FIELD } from "../lib/toneClasses";

export type ManualCodeEntryProps = {
  onSubmit: (code: string) => void;
  title?: string;
  placeholder?: string;
  error?: string | null;
  className?: string;
};

/** BO/ManualCodeEntry: “¿No se puede escanear?” + input monoespaciado + Validar. */
export function ManualCodeEntry({ onSubmit, title = "¿No se puede escanear?", placeholder = "VC-XXXX-XXXX", error, className }: ManualCodeEntryProps) {
  const [value, setValue] = useState("");
  const onChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value.toUpperCase()), []);
  const submit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const v = value.trim();
      if (v) onSubmit(v);
    },
    [onSubmit, value],
  );
  return (
    <form onSubmit={submit} className={cn("rounded-[16px] border border-solid border-bo-border bg-bo-surface p-3.5", className)} data-ui="manual-code-entry">
      <label htmlFor="manual-code" className="mb-2 block text-sm font-semibold text-bo-fg" data-slot="mce-title">
        {title}
      </label>
      <div className="flex gap-2" data-slot="mce-row">
        <input
          id="manual-code"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className={cn(FIELD, "flex-1 font-mono tracking-wide")}
          aria-invalid={Boolean(error)}
          data-slot="mce-input"
          data-testid="manual-code-input"
        />
        <button type="submit" className={cn(BTN.base, BTN.secondary)} disabled={!value.trim()} data-slot="mce-submit" data-testid="manual-code-submit">
          <Search size={14} aria-hidden="true" /> Validar
        </button>
      </div>
      {error ? (
        <p role="alert" className="m-0 mt-2 text-xs text-bo-danger" data-slot="mce-error">
          {error}
        </p>
      ) : null}
    </form>
  );
}
