import React, { useId } from "react";
import { Switch } from "../shadcn/Switch";
import { cn } from "../shadcn/utils";

export type ToggleRowProps = {
  label: React.ReactNode;
  description?: React.ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  testId?: string;
  /** Contenido extra bajo la fila (p.ej. picker dependiente). */
  children?: React.ReactNode;
};

/** BO/ToggleRow: título + descripción + switch, card interior. */
export function ToggleRow({ label, description, checked, onChange, disabled, className, testId, children }: ToggleRowProps) {
  const id = useId();
  return (
    <div
      className={cn("rounded-[14px] border border-solid border-bo-border bg-bo-surface-3 p-3.5", disabled && "opacity-60", className)}
      data-ui="toggle-row"
      data-testid={testId}
    >
      <div className="flex items-center justify-between gap-4" data-slot="toggle-row-main">
        <div className="min-w-0" data-slot="toggle-row-text">
          <label htmlFor={id} className="block text-sm font-semibold text-bo-fg" data-slot="toggle-row-label">
            {label}
          </label>
          {description ? (
            <p className="m-0 mt-0.5 text-xs text-bo-muted" data-slot="toggle-row-description">
              {description}
            </p>
          ) : null}
        </div>
        <Switch id={id} checked={checked} onChange={onChange} disabled={disabled} aria-label={typeof label === "string" ? label : undefined} data-slot="toggle-row-switch" />
      </div>
      {children ? (
        <div className="mt-3" data-slot="toggle-row-extra">
          {children}
        </div>
      ) : null}
    </div>
  );
}
