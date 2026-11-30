import React, { useId } from "react";
import { cn } from "../shadcn/utils";
import { FIELD } from "../lib/toneClasses";

export type TextFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> & {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  onValueChange: (value: string) => void;
  containerClassName?: string;
  mono?: boolean;
};

/** Input con label, hint y error (Tailwind + tokens BO). */
export function TextField({ label, hint, error, onValueChange, containerClassName, className, mono, ...rest }: TextFieldProps) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", containerClassName)} data-ui="text-field">
      <label htmlFor={id} className="text-xs text-bo-muted" data-slot="text-field-label">
        {label}
      </label>
      <input
        id={id}
        className={cn(FIELD, mono && "font-mono", error && "ring-1 ring-bo-danger", className)}
        aria-invalid={Boolean(error)}
        aria-describedby={hint || error ? `${id}-hint` : undefined}
        onChange={(e) => onValueChange(e.target.value)}
        data-slot="text-field-input"
        {...rest}
      />
      {error || hint ? (
        <span id={`${id}-hint`} className={cn("text-[11px]", error ? "text-bo-danger" : "text-bo-faint")} data-slot="text-field-hint">
          {error || hint}
        </span>
      ) : null}
    </div>
  );
}
