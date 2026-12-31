import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Loader2, Ticket, X } from "lucide-react";
import { cn } from "../shadcn/utils";
import { BTN, FIELD } from "../lib/toneClasses";

export type RedeemConfirmDialogProps = {
  open: boolean;
  title?: string;
  description: React.ReactNode;
  /** Modo override (admin): motivo obligatorio y estilo de peligro. */
  requireReason?: boolean;
  reasonHint?: string;
  busy?: boolean;
  error?: string | null;
  confirmLabel?: string;
  onConfirm: (reason?: string) => void;
  onCancel: () => void;
  className?: string;
};

/** BO/RedeemConfirmDialog: confirmación inline (no modal) del canje, con override opcional. */
export function RedeemConfirmDialog({
  open,
  title,
  description,
  requireReason = false,
  reasonHint,
  busy,
  error,
  confirmLabel = "Confirmar canje",
  onConfirm,
  onCancel,
  className,
}: RedeemConfirmDialogProps) {
  const [reason, setReason] = useState("");
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);
  const onReason = useCallback((e: React.ChangeEvent<HTMLInputElement>) => setReason(e.target.value), []);
  const confirm = useCallback(() => onConfirm(requireReason ? reason.trim() : undefined), [onConfirm, reason, requireReason]);
  const onKey = useCallback((e: React.KeyboardEvent) => e.key === "Escape" && onCancel(), [onCancel]);
  if (!open) return null;
  const disabled = busy || (requireReason && reason.trim().length < 3);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alertdialog"
      aria-labelledby="redeem-dialog-title"
      onKeyDown={onKey}
      className={cn("rounded-[18px] border border-solid border-bo-border-2 bg-bo-surface p-4 outline-none sm:p-5", className)}
      data-ui="redeem-confirm-dialog"
      data-testid="redeem-confirm-dialog"
    >
      <div className="flex items-start justify-between gap-3" data-slot="rcd-header">
        <h3 id="redeem-dialog-title" className="m-0 flex items-center gap-2 text-lg font-bold text-bo-fg" data-slot="rcd-title">
          {requireReason ? <AlertTriangle size={18} className="text-bo-warning" aria-hidden="true" /> : <Ticket size={18} className="text-bo-accent" aria-hidden="true" />}
          {title ?? (requireReason ? "Forzar canje" : "¿Canjear esta tarjeta?")}
        </h3>
        <button type="button" onClick={onCancel} aria-label="Cerrar" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-bo-muted" data-slot="rcd-close">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <p className="m-0 mt-2 text-sm text-bo-muted" data-slot="rcd-description">
        {description}
      </p>
      {requireReason ? (
        <div className="mt-3" data-slot="rcd-reason">
          <label htmlFor="redeem-reason" className="mb-1 block text-xs text-bo-muted" data-slot="rcd-reason-label">
            Motivo (obligatorio)
          </label>
          <input id="redeem-reason" value={reason} onChange={onReason} className={FIELD} data-slot="rcd-reason-input" data-testid="redeem-reason" />
          {reasonHint ? (
            <span className="mt-1 block text-[11px] text-bo-faint" data-slot="rcd-reason-hint">
              {reasonHint}
            </span>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="m-0 mt-2 text-xs text-bo-danger" data-slot="rcd-error">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex justify-end gap-2" data-slot="rcd-actions">
        <button type="button" className={cn(BTN.base, BTN.ghost)} onClick={onCancel} data-slot="rcd-cancel">
          <X size={14} aria-hidden="true" /> Cancelar
        </button>
        <button type="button" className={cn(BTN.base, requireReason ? BTN.danger : BTN.primary)} onClick={confirm} disabled={disabled} data-slot="rcd-confirm" data-testid="redeem-confirm">
          {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}
